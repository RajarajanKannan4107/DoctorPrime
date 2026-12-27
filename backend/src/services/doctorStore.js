import { createClient } from "@supabase/supabase-js";
import { AppError } from "../utils/httpError.js";

/**
 * Creates a server-side Supabase admin client using the secret/service-role key.
 */
export function createSupabaseAdmin(supabaseUrl, supabaseSecretKey) {
  return createClient(supabaseUrl, supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Verifies the Supabase access token and confirms the user is a doctor and NOT in staff.
 */
export async function verifyDoctorAccess(supabase, accessToken) {
  const { data: authData, error: authError } = await supabase.auth.getUser(accessToken);
  if (authError || !authData?.user?.id) {
    throw new AppError(401, "Invalid or expired access token", "UNAUTHORIZED");
  }

  const userId = authData.user.id;

  // Staff accounts are explicitly barred even if a matching doctors row exists.
  const { data: staffRow, error: staffError } = await supabase
    .from("staff")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  if (staffError) {
    throw new AppError(500, "Failed to verify account permissions", "DB_ERROR");
  }
  if (staffRow) {
    throw new AppError(403, "Doctors only", "FORBIDDEN");
  }

  const { data: doctorRow, error: doctorError } = await supabase
    .from("doctors")
    .select("id, waha_session, whatsapp_number")
    .eq("id", userId)
    .maybeSingle();

  if (doctorError) {
    throw new AppError(500, "Failed to load doctor record", "DB_ERROR");
  }
  if (!doctorRow) {
    throw new AppError(403, "Doctors only", "FORBIDDEN");
  }
  if (!doctorRow.waha_session || typeof doctorRow.waha_session !== "string") {
    throw new AppError(500, "Doctor WAHA session is missing", "INVALID_DOCTOR_SESSION");
  }

  return {
    user: authData.user,
    doctor: doctorRow,
  };
}

/**
 * Updates doctors.whatsapp_number for the authenticated doctor.
 */
export async function saveDoctorWhatsappNumber(supabase, doctorId, whatsappNumber) {
  const { error } = await supabase
    .from("doctors")
    .update({ whatsapp_number: whatsappNumber })
    .eq("id", doctorId);

  if (error) {
    throw new AppError(500, "Failed to save WhatsApp number", "DB_ERROR");
  }
}
