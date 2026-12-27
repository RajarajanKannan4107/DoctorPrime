import { AppError } from "../utils/httpError.js";
import { verifyDoctorAccess } from "../services/doctorStore.js";

function extractBearerToken(headerValue) {
  if (!headerValue || typeof headerValue !== "string") {
    return null;
  }
  const match = headerValue.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Authenticates the Supabase access token and verifies the caller is a doctor (and not staff).
 */
export function createRequireDoctor(supabase) {
  return async function requireDoctor(req, res, next) {
    try {
      const token = extractBearerToken(req.headers.authorization);
      if (!token) {
        throw new AppError(401, "Missing Bearer access token", "UNAUTHORIZED");
      }

      const { user, doctor } = await verifyDoctorAccess(supabase, token);
      req.user = user;
      req.doctor = doctor;
      next();
    } catch (err) {
      next(err);
    }
  };
}
