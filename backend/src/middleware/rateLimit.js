import rateLimit from "express-rate-limit";

/**
 * Rate-limits POST /whatsapp/connect per authenticated doctor (falling back to IP).
 */
export function createConnectRateLimiter({ windowMs, max }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.doctor?.id || req.ip || "unknown",
    message: { error: "Too many connection attempts. Please wait and try again." },
  });
}
