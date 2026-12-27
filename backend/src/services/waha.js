import { AppError } from "../utils/httpError.js";

const WAHA_TIMEOUT_MS = 15_000;

/**
 * Maps WAHA session status strings to the API's four canonical statuses.
 */
export function mapWahaStatus(wahaStatus) {
  switch (wahaStatus) {
    case "WORKING":
      return "connected";
    case "SCAN_QR_CODE":
    case "STARTING":
      return "waiting";
    case "FAILED":
      return "failed";
    case "STOPPED":
    default:
      return "not_connected";
  }
}

/**
 * Normalizes a WhatsApp JID/ID (e.g. "919876543210@c.us" or "919876543210:12@s.whatsapp.net")
 * into the "91XXXXXXXXXX" format stored in doctors.whatsapp_number.
 */
export function normalizeWhatsappNumber(rawId) {
  if (!rawId || typeof rawId !== "string") {
    return null;
  }

  const withoutDomain = rawId.split("@")[0];
  const withoutDevice = withoutDomain.split(":")[0];
  const digits = withoutDevice.replace(/\D/g, "");

  if (/^91\d{10}$/.test(digits)) {
    return digits;
  }
  if (/^\d{10}$/.test(digits)) {
    return `91${digits}`;
  }
  if (/^0\d{10}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }
  return null;
}

/**
 * Builds desired WAHA webhook definitions from .env settings.
 * Empty URLs are omitted so existing session webhooks are never wiped.
 */
export function buildDesiredWebhooks({ n8nInboundUrl = "", n8nAckUrl = "", n8nWebhookSecret = "" }) {
  const inbound = n8nInboundUrl.trim();
  const ack = n8nAckUrl.trim();
  const secret = n8nWebhookSecret.trim();

  const entries = [];
  const configuredEvents = new Set();
  const hmacPart = secret ? { hmac: { key: secret } } : {};

  if (inbound && ack && inbound === ack) {
    entries.push({ url: inbound, events: ["message", "message.ack"], ...hmacPart });
    configuredEvents.add("message");
    configuredEvents.add("message.ack");
    return { entries, configuredEvents };
  }

  if (inbound) {
    entries.push({ url: inbound, events: ["message"], ...hmacPart });
    configuredEvents.add("message");
  }
  if (ack) {
    entries.push({ url: ack, events: ["message.ack"], ...hmacPart });
    configuredEvents.add("message.ack");
  }

  return { entries, configuredEvents };
}

/**
 * Merges desired webhooks into an existing session's webhook list without
 * removing webhooks for events not configured in .env.
 */
export function mergeWebhooks(existingWebhooks, desired) {
  const existing = Array.isArray(existingWebhooks) ? existingWebhooks : [];
  if (desired.entries.length === 0) {
    return existing;
  }

  const preserved = [];
  for (const wh of existing) {
    if (!wh || typeof wh !== "object") continue;
    const events = Array.isArray(wh.events) ? wh.events : [];
    const remainingEvents = events.filter((ev) => !desired.configuredEvents.has(ev));
    if (remainingEvents.length > 0) {
      preserved.push({ ...wh, events: remainingEvents });
    }
  }

  return [...preserved, ...desired.entries];
}

function stableWebhookSignature(wh) {
  return {
    url: wh.url ?? "",
    events: Array.isArray(wh.events) ? [...wh.events].sort() : [],
    hmacKey: wh.hmac?.key ?? "",
  };
}

export function webhooksEqual(a, b) {
  const left = (Array.isArray(a) ? a : []).map(stableWebhookSignature);
  const right = (Array.isArray(b) ? b : []).map(stableWebhookSignature);
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Creates a WAHA HTTP client bound to WAHA_URL and WAHA_API_KEY.
 */
export function createWahaClient({ wahaUrl, wahaApiKey = "", fetchImpl = fetch }) {
  const baseUrl = wahaUrl.replace(/\/+$/, "");

  async function request(path, { method = "GET", body, headers = {}, allow404 = false } = {}) {
    const requestHeaders = { ...headers };
    if (wahaApiKey) {
      requestHeaders["X-Api-Key"] = wahaApiKey;
    }
    if (body !== undefined) {
      requestHeaders["Content-Type"] = "application/json";
    }

    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers: requestHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(WAHA_TIMEOUT_MS),
      });
    } catch {
      throw new AppError(502, "Unable to reach WAHA service", "WAHA_UNREACHABLE");
    }

    if (allow404 && response.status === 404) {
      return null;
    }

    if (!response.ok) {
      const error = new AppError(502, "WAHA request failed", "WAHA_ERROR");
      error.upstreamStatus = response.status;
      throw error;
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      return response.json();
    }
    if (contentType.startsWith("image/")) {
      const buffer = Buffer.from(await response.arrayBuffer());
      return {
        mimetype: contentType.split(";")[0].trim(),
        data: buffer.toString("base64"),
      };
    }

    const text = await response.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text };
    }
  }

  async function getSession(sessionName) {
    return request(`/api/sessions/${encodeURIComponent(sessionName)}`, { allow404: true });
  }

  async function getMe(sessionName) {
    return request(`/api/sessions/${encodeURIComponent(sessionName)}/me`, { allow404: true });
  }

  async function createAndStartSession(sessionName, webhooks) {
    const payload = {
      name: sessionName,
      start: true,
    };
    if (webhooks.length > 0) {
      payload.config = { webhooks };
    }
    return request("/api/sessions", { method: "POST", body: payload });
  }

  async function updateSessionConfig(sessionName, config) {
    return request(`/api/sessions/${encodeURIComponent(sessionName)}`, {
      method: "PUT",
      body: { name: sessionName, config },
    });
  }

  async function startSession(sessionName) {
    return request(`/api/sessions/${encodeURIComponent(sessionName)}/start`, { method: "POST" });
  }

  async function stopSession(sessionName) {
    return request(`/api/sessions/${encodeURIComponent(sessionName)}/stop`, { method: "POST" });
  }

  async function restartSession(sessionName) {
    return request(`/api/sessions/${encodeURIComponent(sessionName)}/restart`, { method: "POST" });
  }

  async function logoutSession(sessionName) {
    return request(`/api/sessions/${encodeURIComponent(sessionName)}/logout`, {
      method: "POST",
      allow404: true,
    });
  }

  async function getQrCode(sessionName) {
    let result;
    try {
      result = await request(`/api/${encodeURIComponent(sessionName)}/auth/qr`, {
        headers: { Accept: "image/png, application/json" },
        allow404: true,
      });
    } catch (err) {
      if (err instanceof AppError && err.upstreamStatus === 422) {
        throw new AppError(409, "QR code is only available while waiting for a scan", "QR_UNAVAILABLE");
      }
      throw err;
    }
    if (!result?.data) {
      throw new AppError(409, "QR code is only available while waiting for a scan", "QR_UNAVAILABLE");
    }
    const mimetype = result.mimetype || "image/png";
    return {
      qr: `data:${mimetype};base64,${result.data}`,
      mimetype,
      data: result.data,
    };
  }

  async function connectSession(sessionName, webhookSettings) {
    const desired = buildDesiredWebhooks(webhookSettings);
    let session = await getSession(sessionName);

    if (!session) {
      return createAndStartSession(sessionName, desired.entries);
    }

    if (desired.entries.length > 0) {
      const existingWebhooks = session.config?.webhooks || [];
      const mergedWebhooks = mergeWebhooks(existingWebhooks, desired);
      if (!webhooksEqual(existingWebhooks, mergedWebhooks)) {
        session = await updateSessionConfig(sessionName, {
          ...(session.config || {}),
          webhooks: mergedWebhooks,
        });
      }
    }

    if (session.status === "STOPPED") {
      return startSession(sessionName);
    }

    if (session.status === "FAILED") {
      try {
        return await restartSession(sessionName);
      } catch (err) {
        if (err instanceof AppError && err.code === "WAHA_ERROR") {
          await stopSession(sessionName);
          return startSession(sessionName);
        }
        throw err;
      }
    }

    return session;
  }

  return {
    getSession,
    getMe,
    logoutSession,
    getQrCode,
    connectSession,
  };
}
