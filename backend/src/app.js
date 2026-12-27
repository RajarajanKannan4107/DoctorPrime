import cors from "cors";
import express from "express";
import { createRequireDoctor } from "./middleware/auth.js";
import { createConnectRateLimiter } from "./middleware/rateLimit.js";
import { createWhatsappRouter } from "./routes/whatsapp.js";
import { AppError } from "./utils/httpError.js";

/**
 * Creates the Express application with injected dependencies for clean testing.
 */
export function createApp({ config, supabase, wahaClient }) {
  const app = express();
  app.disable("x-powered-by");

  const allowedOrigins = config.frontendUrl
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, "Origin not allowed by CORS", "CORS_FORBIDDEN"));
      },
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type"],
      credentials: true,
    })
  );

  app.use(express.json());

  const requireDoctor = createRequireDoctor(supabase);
  const connectLimiter = createConnectRateLimiter({
    windowMs: config.connectRateLimitWindowMs,
    max: config.connectRateLimitMax,
  });

  app.use(
    "/whatsapp",
    createWhatsappRouter({
      config,
      supabase,
      wahaClient,
      requireDoctor,
      connectLimiter,
    })
  );

  app.use((req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err, req, res, _next) => {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
