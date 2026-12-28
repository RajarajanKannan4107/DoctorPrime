import { requireSupabase } from "../lib/supabase";

const PATIENT_SELECT = [
  "id",
  "full_name",
  "phone_number",
  "consent_status",
  "med_miss_threshold",
  "join_token",
  "join_token_expires_at",
  "telegram_chat_id",
  "telegram_username",
  "telegram_status",
  "telegram_joined_at",
  "telegram_stopped_at",
  "created_at",
].join(", ");

export function getPatientDoctorId(authProfile, role) {
  return role === "staff" ? authProfile?.doctor_id : authProfile?.id;
}

export async function listPatients(doctorId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("patients")
    .select(PATIENT_SELECT)
    .eq("doctor_id", doctorId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createPatient({ doctorId, fullName, phoneNumber, consentStatus }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("patients")
    .insert({
      doctor_id: doctorId,
      full_name: fullName,
      phone_number: phoneNumber,
      consent_status: consentStatus,
    })
    .select(PATIENT_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function createInitialFollowUp({ doctorId, patientId, dueDate, reason }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("follow_ups")
    .insert({
      doctor_id: doctorId,
      patient_id: patientId,
      due_date: dueDate,
      reason,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) throw error;
  return data;
}
