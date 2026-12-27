import assert from "node:assert/strict";
import http from "node:http";
import { after, beforeEach, describe, it } from "node:test";
import { createApp } from "../src/app.js";
import { createWahaClient, normalizeWhatsappNumber } from "../src/services/waha.js";

/**
 * Starts a local HTTP mock WAHA server that records every request and simulates WAHA endpoints.
 */
function createMockWahaServer() {
  const state = {
    sessions: new Map(),
    qrBySession: new Map(),
    meBySession: new Map(),
    requests: [],
    expectedApiKey: "test-waha-secret",
  };

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    const rawBody = Buffer.concat(chunks).toString("utf8");
    const parsedBody = rawBody ? JSON.parse(rawBody) : null;

    state.requests.push({
      method: req.method,
      url: req.url,
      headers: req.headers,
      body: parsedBody,
    });

    if (req.headers["x-api-key"] !== state.expectedApiKey) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized" }));
      return;
    }

    const url = new URL(req.url, "http://127.0.0.1");
    const path = url.pathname;

    // POST /api/sessions
    if (req.method === "POST" && path === "/api/sessions") {
      const name = parsedBody.name;
      const session = {
        name,
        status: parsedBody.start === false ? "STOPPED" : "SCAN_QR_CODE",
        config: parsedBody.config || {},
        me: null,
      };
      state.sessions.set(name, session);
      res.writeHead(201, { "Content-Type": "application/json" });
      res.end(JSON.stringify(session));
      return;
    }

    // GET /api/sessions/:session
    let match = path.match(/^\/api\/sessions\/([^/]+)$/);
    if (req.method === "GET" && match) {
      const name = decodeURIComponent(match[1]);
      const session = state.sessions.get(name);
      if (!session) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Session not found" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(session));
      return;
    }

    // PUT /api/sessions/:session
    if (req.method === "PUT" && match) {
      const name = decodeURIComponent(match[1]);
      const session = state.sessions.get(name);
      if (!session) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Session not found" }));
        return;
      }
      // Updating session config preserves existing authentication status/me without new QR scan.
      session.config = parsedBody.config || {};
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(session));
      return;
    }

    // GET /api/sessions/:session/me
    match = path.match(/^\/api\/sessions\/([^/]+)\/me$/);
    if (req.method === "GET" && match) {
      const name = decodeURIComponent(match[1]);
      const me = state.meBySession.get(name);
      if (!me) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Not connected" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(me));
      return;
    }

    // POST /api/sessions/:session/start
    match = path.match(/^\/api\/sessions\/([^/]+)\/start$/);
    if (req.method === "POST" && match) {
      const name = decodeURIComponent(match[1]);
      const session = state.sessions.get(name);
      if (!session) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Session not found" }));
        return;
      }
      if (session.status !== "STOPPED") {
        res.writeHead(422, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Session already started" }));
        return;
      }
      session.status = "SCAN_QR_CODE";
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(session));
      return;
    }

    // POST /api/sessions/:session/restart
    match = path.match(/^\/api\/sessions\/([^/]+)\/restart$/);
    if (req.method === "POST" && match) {
      const name = decodeURIComponent(match[1]);
      const session = state.sessions.get(name);
      if (!session) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Session not found" }));
        return;
      }
      session.status = "SCAN_QR_CODE";
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(session));
      return;
    }

    // POST /api/sessions/:session/logout
    match = path.match(/^\/api\/sessions\/([^/]+)\/logout$/);
    if (req.method === "POST" && match) {
      const name = decodeURIComponent(match[1]);
      const session = state.sessions.get(name);
      if (!session) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Session not found" }));
        return;
      }
      session.status = "STOPPED";
      session.me = null;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "STOPPED" }));
      return;
    }

    // GET /api/:session/auth/qr
    match = path.match(/^\/api\/([^/]+)\/auth\/qr$/);
    if (req.method === "GET" && match) {
      const name = decodeURIComponent(match[1]);
      const session = state.sessions.get(name);
      if (!session || session.status !== "SCAN_QR_CODE") {
        res.writeHead(422, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "QR not available" }));
        return;
      }
      const qr = state.qrBySession.get(name) || {
        mimetype: "image/png",
        data: Buffer.from("fake-png-qr").toString("base64"),
      };
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(qr));
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Unknown WAHA route" }));
  });

  return {
    state,
    async start() {
      await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
      const { port } = server.address();
      return `http://127.0.0.1:${port}`;
    },
    async stop() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

/**
 * Creates an in-memory mock Supabase client supporting auth.getUser and staff/doctors queries.
 */
function createMockSupabase() {
  const usersByToken = new Map([
    ["doc-token", { id: "doc-1", email: "doc1@example.com", user_metadata: { role: "doctor" } }],
    ["staff-token", { id: "staff-1", email: "staff1@example.com", user_metadata: { role: "doctor" } }],
    ["dual-token", { id: "dual-1", email: "dual@example.com", user_metadata: { role: "doctor" } }],
    ["unknown-token", { id: "other-1", email: "other@example.com", user_metadata: { role: "doctor" } }],
  ]);

  const staffRows = new Map([
    ["staff-1", { id: "staff-1", doctor_id: "doc-1" }],
    // User present in BOTH staff and doctors must still be refused with 403.
    ["dual-1", { id: "dual-1", doctor_id: "doc-1" }],
  ]);

  const doctorRows = new Map([
    ["doc-1", { id: "doc-1", waha_session: "default", whatsapp_number: null }],
    ["dual-1", { id: "dual-1", waha_session: "dual-session", whatsapp_number: null }],
  ]);

  const updates = [];

  return {
    doctorRows,
    updates,
    auth: {
      async getUser(token) {
        const user = usersByToken.get(token);
        if (!user) {
          return { data: { user: null }, error: new Error("Invalid JWT") };
        }
        return { data: { user }, error: null };
      },
    },
    from(table) {
      return {
        select() {
          return {
            eq(_col, id) {
              return {
                async maybeSingle() {
                  if (table === "staff") {
                    return { data: staffRows.get(id) || null, error: null };
                  }
                  if (table === "doctors") {
                    return { data: doctorRows.get(id) || null, error: null };
                  }
                  return { data: null, error: new Error(`Unexpected table ${table}`) };
                },
              };
            },
          };
        },
        update(patch) {
          return {
            async eq(_col, id) {
              if (table !== "doctors") {
                return { error: new Error(`Unexpected update table ${table}`) };
              }
              const row = doctorRows.get(id);
              if (!row) {
                return { error: new Error("Doctor not found") };
              }
              Object.assign(row, patch);
              updates.push({ id, patch });
              return { error: null };
            },
          };
        },
      };
    },
  };
}

describe("DoctorPrime WhatsApp backend", () => {
  let mockWaha;
  let wahaUrl;
  let supabase;
  let config;
  let server;
  let baseUrl;

  async function startTestApp(configOverrides = {}) {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    config = {
      port: 0,
      frontendUrl: "http://localhost:5173",
      supabaseUrl: "https://mock.supabase.co",
      supabaseSecretKey: "sb_secret_mock_key_never_leak",
      wahaUrl,
      wahaApiKey: "test-waha-secret",
      n8nInboundUrl: "",
      n8nAckUrl: "",
      n8nWebhookSecret: "",
      connectRateLimitWindowMs: 60_000,
      connectRateLimitMax: 10,
      ...configOverrides,
    };

    const wahaClient = createWahaClient({
      wahaUrl: config.wahaUrl,
      wahaApiKey: config.wahaApiKey,
    });
    const app = createApp({ config, supabase, wahaClient });
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  }

  beforeEach(async () => {
    if (mockWaha) {
      await mockWaha.stop();
    }
    mockWaha = createMockWahaServer();
    wahaUrl = await mockWaha.start();
    supabase = createMockSupabase();
    await startTestApp();
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mockWaha) {
      await mockWaha.stop();
    }
  });

  it("normalizes Indian WhatsApp JIDs to 91XXXXXXXXXX", () => {
    assert.equal(normalizeWhatsappNumber("919876543210@c.us"), "919876543210");
    assert.equal(normalizeWhatsappNumber("919876543210:14@s.whatsapp.net"), "919876543210");
    assert.equal(normalizeWhatsappNumber("9876543210@c.us"), "919876543210");
    assert.equal(normalizeWhatsappNumber("09876543210"), "919876543210");
    assert.equal(normalizeWhatsappNumber("invalid"), null);
  });

  it("rejects missing or invalid Supabase access tokens with 401 on every route", async () => {
    const routes = [
      ["POST", "/whatsapp/connect"],
      ["GET", "/whatsapp/qr"],
      ["GET", "/whatsapp/status"],
      ["POST", "/whatsapp/disconnect"],
    ];

    for (const [method, path] of routes) {
      const noAuth = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(noAuth.status, 401);

      const badAuth = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: "Bearer bad-token" },
      });
      assert.equal(badAuth.status, 401);
    }
  });

  it("refuses staff accounts (even if in doctors) and non-doctors with 403", async () => {
    for (const token of ["staff-token", "dual-token", "unknown-token"]) {
      const res = await fetch(`${baseUrl}/whatsapp/status`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(res.status, 403);
      const body = await res.json();
      assert.equal(body.error, "Doctors only");
    }
  });

  it("enforces CORS strictly for FRONTEND_URL", async () => {
    const allowed = await fetch(`${baseUrl}/whatsapp/status`, {
      headers: {
        Authorization: "Bearer doc-token",
        Origin: "http://localhost:5173",
      },
    });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get("access-control-allow-origin"), "http://localhost:5173");

    const blocked = await fetch(`${baseUrl}/whatsapp/status`, {
      headers: {
        Authorization: "Bearer doc-token",
        Origin: "https://evil.example.com",
      },
    });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.headers.get("access-control-allow-origin"), null);
  });

  it("creates and starts doctor's WAHA session on connect, ignoring client session names, and is safe to call twice", async () => {
    const first = await fetch(`${baseUrl}/whatsapp/connect`, {
      method: "POST",
      headers: {
        Authorization: "Bearer doc-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ session: "evil-hijack-session", waha_session: "other" }),
    });
    assert.equal(first.status, 200);
    assert.deepEqual(await first.json(), { status: "waiting" });

    assert.ok(mockWaha.state.sessions.has("default"));
    assert.ok(!mockWaha.state.sessions.has("evil-hijack-session"));

    const second = await fetch(`${baseUrl}/whatsapp/connect`, {
      method: "POST",
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(second.status, 200);
    assert.deepEqual(await second.json(), { status: "waiting" });

    // Second call must not POST /api/sessions or POST /start again while already SCAN_QR_CODE.
    const postCreates = mockWaha.state.requests.filter(
      (r) => r.method === "POST" && r.url === "/api/sessions"
    );
    const postStarts = mockWaha.state.requests.filter(
      (r) => r.method === "POST" && r.url.endsWith("/start")
    );
    assert.equal(postCreates.length, 1);
    assert.equal(postStarts.length, 0);
  });

  it("updates webhooks on existing connected session without requiring a new QR scan, and never wipes existing webhooks when env vars are empty", async () => {
    mockWaha.state.sessions.set("default", {
      name: "default",
      status: "WORKING",
      config: {
        metadata: { clinic: "prime" },
        webhooks: [{ url: "https://existing.example/ack", events: ["message.ack"] }],
      },
      me: { id: "919876543210@c.us" },
    });

    // 1) Empty webhook env vars must NOT overwrite existing webhooks.
    const noEnvRes = await fetch(`${baseUrl}/whatsapp/connect`, {
      method: "POST",
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(noEnvRes.status, 200);
    assert.deepEqual(await noEnvRes.json(), { status: "connected" });
    assert.equal(
      mockWaha.state.requests.filter((r) => r.method === "PUT").length,
      0
    );
    assert.deepEqual(mockWaha.state.sessions.get("default").config.webhooks, [
      { url: "https://existing.example/ack", events: ["message.ack"] },
    ]);

    // 2) Setting N8N_INBOUND_URL + secret later updates session via PUT without losing auth or message.ack webhook.
    await startTestApp({
      n8nInboundUrl: "https://n8n.example/webhook/inbound",
      n8nAckUrl: "",
      n8nWebhookSecret: "n8n-secret-xyz",
    });

    const addInboundRes = await fetch(`${baseUrl}/whatsapp/connect`, {
      method: "POST",
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(addInboundRes.status, 200);
    assert.deepEqual(await addInboundRes.json(), { status: "connected" });

    const updated = mockWaha.state.sessions.get("default");
    assert.equal(updated.status, "WORKING");
    assert.deepEqual(updated.config.metadata, { clinic: "prime" });
    assert.deepEqual(updated.config.webhooks, [
      { url: "https://existing.example/ack", events: ["message.ack"] },
      {
        url: "https://n8n.example/webhook/inbound",
        events: ["message"],
        hmac: { key: "n8n-secret-xyz" },
      },
    ]);

    // 3) Calling connect again with same env vars is a no-op (no extra PUT).
    mockWaha.state.requests.length = 0;
    const repeatRes = await fetch(`${baseUrl}/whatsapp/connect`, {
      method: "POST",
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(repeatRes.status, 200);
    assert.equal(mockWaha.state.requests.filter((r) => r.method === "PUT").length, 0);
  });

  it("returns QR only while waiting for a scan", async () => {
    // Not connected yet -> 409
    const beforeConnect = await fetch(`${baseUrl}/whatsapp/qr`, {
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(beforeConnect.status, 409);

    // STARTING -> 409
    mockWaha.state.sessions.set("default", { name: "default", status: "STARTING", config: {} });
    const whileStarting = await fetch(`${baseUrl}/whatsapp/qr`, {
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(whileStarting.status, 409);

    // SCAN_QR_CODE -> 200 with data URI QR
    mockWaha.state.sessions.get("default").status = "SCAN_QR_CODE";
    const whileWaiting = await fetch(`${baseUrl}/whatsapp/qr`, {
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(whileWaiting.status, 200);
    const qrBody = await whileWaiting.json();
    assert.equal(qrBody.mimetype, "image/png");
    assert.ok(qrBody.qr.startsWith("data:image/png;base64,"));

    // WORKING -> 409
    mockWaha.state.sessions.get("default").status = "WORKING";
    const whileConnected = await fetch(`${baseUrl}/whatsapp/qr`, {
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(whileConnected.status, 409);
  });

  it("reports status and saves normalized 91XXXXXXXXXX number when connected", async () => {
    // Missing session -> not_connected
    let res = await fetch(`${baseUrl}/whatsapp/status`, {
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "not_connected", whatsapp_number: null });

    // FAILED -> failed
    mockWaha.state.sessions.set("default", { name: "default", status: "FAILED", config: {} });
    res = await fetch(`${baseUrl}/whatsapp/status`, {
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.deepEqual(await res.json(), { status: "failed", whatsapp_number: null });

    // WORKING (with me fetched from /me fallback) -> connected + saves 91XXXXXXXXXX
    mockWaha.state.sessions.set("default", { name: "default", status: "WORKING", config: {}, me: null });
    mockWaha.state.meBySession.set("default", { id: "919988776655:2@s.whatsapp.net" });

    res = await fetch(`${baseUrl}/whatsapp/status`, {
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "connected", whatsapp_number: "919988776655" });
    assert.equal(supabase.doctorRows.get("doc-1").whatsapp_number, "919988776655");
    assert.equal(supabase.updates.length, 1);

    // Polling again when number unchanged does not write redundantly to Supabase.
    await fetch(`${baseUrl}/whatsapp/status`, {
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(supabase.updates.length, 1);
  });

  it("logs out the doctor's session on disconnect", async () => {
    mockWaha.state.sessions.set("default", {
      name: "default",
      status: "WORKING",
      config: {},
      me: { id: "919876543210@c.us" },
    });

    const res = await fetch(`${baseUrl}/whatsapp/disconnect`, {
      method: "POST",
      headers: { Authorization: "Bearer doc-token" },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "not_connected" });
    assert.equal(mockWaha.state.sessions.get("default").status, "STOPPED");
  });

  it("rate-limits POST /whatsapp/connect and never exposes server secrets", async () => {
    await startTestApp({ connectRateLimitMax: 2, connectRateLimitWindowMs: 60_000 });

    const r1 = await fetch(`${baseUrl}/whatsapp/connect`, {
      method: "POST",
      headers: { Authorization: "Bearer doc-token" },
    });
    const r2 = await fetch(`${baseUrl}/whatsapp/connect`, {
      method: "POST",
      headers: { Authorization: "Bearer doc-token" },
    });
    const r3 = await fetch(`${baseUrl}/whatsapp/connect`, {
      method: "POST",
      headers: { Authorization: "Bearer doc-token" },
    });

    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429);

    const bodyText = await r3.text();
    assert.ok(!bodyText.includes(config.wahaApiKey));
    assert.ok(!bodyText.includes(config.supabaseSecretKey));
  });

  it("exposes no other routes", async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 404);
  });
});
