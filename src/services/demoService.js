import { requireSupabase } from "../lib/supabase";

const DEMO_PATIENT_SELECT = [
  "id",
  "visitor_id",
  "full_name",
  "phone_number",
  "care_note",
  "join_token",
  "join_token_expires_at",
  "telegram_chat_id",
  "telegram_username",
  "telegram_status",
  "telegram_joined_at",
  "telegram_stopped_at",
  "created_at",
].join(", ");

export const DEMO_SAMPLE_PATIENTS = [
  {
    id: "sample-joined",
    isSample: true,
    full_name: "Sample Patient A (Example)",
    care_note: "Routine follow-up · Sample only",
    telegram_status: "joined",
    sampleHint: "Shows how a patient appears once they scan the QR and tap Start in Telegram.",
  },
  {
    id: "sample-not-joined",
    isSample: true,
    full_name: "Sample Patient B (Example)",
    care_note: "Medication check-in · Sample only",
    telegram_status: "not_joined",
    sampleHint: "Shows a newly added patient waiting to scan their Telegram join link.",
  },
  {
    id: "sample-stopped",
    isSample: true,
    full_name: "Sample Patient C (Example)",
    care_note: "Post-visit follow-up · Sample only",
    telegram_status: "stopped",
    sampleHint: "Shows a patient who ran /stop or blocked the Telegram bot.",
  },
];

export async function ensureDemoVisitorSession() {
  const supabase = requireSupabase();
  const { data: current, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;

  if (current?.session?.user?.id) {
    return current.session.user;
  }

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    const msg = String(error.message || "");
    if (msg.toLowerCase().includes("anonymous")) {
      throw new Error(
        "Demo visitor isolation requires Anonymous Sign-Ins enabled in Supabase Auth settings (Authentication → Providers → Anonymous)."
      );
    }
    throw error;
  }
  return data.user;
}

export async function listDemoPatients(visitorId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("demo_patients")
    .select(DEMO_PATIENT_SELECT)
    .eq("visitor_id", visitorId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function listDemoReminders(visitorId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("demo_reminders")
    .select("id, demo_patient_id, reminder_type, message_text, delivery_status, reply_status, telegram_message_id, sent_at, created_at")
    .eq("visitor_id", visitorId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createDemoPatient({ visitorId, fullName, phoneNumber, careNote }) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("demo_patients")
    .insert({
      visitor_id: visitorId,
      full_name: fullName,
      phone_number: phoneNumber || null,
      care_note: careNote || null,
    })
    .select(DEMO_PATIENT_SELECT)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteDemoPatient(visitorId, id) {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("demo_patients")
    .delete()
    .eq("id", id)
    .eq("visitor_id", visitorId);

  if (error) throw error;
}

export function subscribeDemoUpdates(visitorId, onChange) {
  const supabase = requireSupabase();
  const channel = supabase
    .channel(`doctorprime:demo:${visitorId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "demo_patients", filter: `visitor_id=eq.${visitorId}` },
      onChange
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "demo_reminders", filter: `visitor_id=eq.${visitorId}` },
      onChange
    )
    .subscribe();

  return () => supabase.removeChannel(channel);
}
