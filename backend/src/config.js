import "dotenv/config";

function parsePositiveInt(value, fallback) {
  if (value === undefined || value === null || String(value).trim() === "") {
    return fallback;
  }
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Loads and validates server configuration from environment variables.
 */
export function loadConfig(env = process.env) {
  const required = ["FRONTEND_URL", "SUPABASE_URL", "SUPABASE_SECRET_KEY", "WAHA_URL"];
  const missing = required.filter((key) => !env[key] || !String(env[key]).trim());
  if (missing.length > 0) {
    throw new Error(`Missing required environment variable(s): ${missing.join(", ")}`);
  }

  return {
    port: parsePositiveInt(env.PORT, 3001),
    frontendUrl: String(env.FRONTEND_URL).trim(),
    supabaseUrl: String(env.SUPABASE_URL).trim().replace(/\/+$/, ""),
    supabaseSecretKey: String(env.SUPABASE_SECRET_KEY).trim(),
    wahaUrl: String(env.WAHA_URL).trim().replace(/\/+$/, ""),
    wahaApiKey: env.WAHA_API_KEY ? String(env.WAHA_API_KEY).trim() : "",
    n8nInboundUrl: env.N8N_INBOUND_URL ? String(env.N8N_INBOUND_URL).trim() : "",
    n8nAckUrl: env.N8N_ACK_URL ? String(env.N8N_ACK_URL).trim() : "",
    n8nWebhookSecret: env.N8N_WEBHOOK_SECRET
      ? String(env.N8N_WEBHOOK_SECRET).trim()
      : env.WEBHOOK_SECRET
        ? String(env.WEBHOOK_SECRET).trim()
        : "",
    connectRateLimitWindowMs: parsePositiveInt(env.CONNECT_RATE_LIMIT_WINDOW_MS, 60_000),
    connectRateLimitMax: parsePositiveInt(env.CONNECT_RATE_LIMIT_MAX, 10),
  };
}
