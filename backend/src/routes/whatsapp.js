import { Router } from "express";
import { AppError } from "../utils/httpError.js";
import { saveDoctorWhatsappNumber } from "../services/doctorStore.js";
import { mapWahaStatus, normalizeWhatsappNumber } from "../services/waha.js";

/**
 * Builds the /whatsapp router handling connect, qr, status, and disconnect.
 */
export function createWhatsappRouter({ config, supabase, wahaClient, requireDoctor, connectLimiter }) {
  const router = Router();

  router.use(requireDoctor);

  router.post("/connect", connectLimiter, async (req, res, next) => {
    try {
      const sessionName = req.doctor.waha_session;
      const session = await wahaClient.connectSession(sessionName, {
        n8nInboundUrl: config.n8nInboundUrl,
        n8nAckUrl: config.n8nAckUrl,
        n8nWebhookSecret: config.n8nWebhookSecret,
      });

      res.json({
        status: mapWahaStatus(session?.status),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get("/qr", async (req, res, next) => {
    try {
      const sessionName = req.doctor.waha_session;
      const session = await wahaClient.getSession(sessionName);

      if (!session || session.status !== "SCAN_QR_CODE") {
        const status = mapWahaStatus(session?.status);
        throw new AppError(
          409,
          status === "connected"
            ? "WhatsApp is already connected"
            : "QR code is only available while waiting for a scan",
          "QR_UNAVAILABLE"
        );
      }

      const qrPayload = await wahaClient.getQrCode(sessionName);
      res.json(qrPayload);
    } catch (err) {
      next(err);
    }
  });

  router.get("/status", async (req, res, next) => {
    try {
      const sessionName = req.doctor.waha_session;
      const session = await wahaClient.getSession(sessionName);
      const status = mapWahaStatus(session?.status);

      if (status !== "connected") {
        res.json({
          status,
          whatsapp_number: null,
        });
        return;
      }

      let rawMeId = session?.me?.id;
      if (!rawMeId) {
        const me = await wahaClient.getMe(sessionName);
        rawMeId = me?.id;
      }

      const normalizedNumber = normalizeWhatsappNumber(rawMeId);
      if (normalizedNumber && normalizedNumber !== req.doctor.whatsapp_number) {
        await saveDoctorWhatsappNumber(supabase, req.doctor.id, normalizedNumber);
      }

      res.json({
        status,
        whatsapp_number: normalizedNumber || req.doctor.whatsapp_number || null,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/disconnect", async (req, res, next) => {
    try {
      const sessionName = req.doctor.waha_session;
      await wahaClient.logoutSession(sessionName);
      res.json({
        status: "not_connected",
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
