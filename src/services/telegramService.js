import { requireSupabase } from "../lib/supabase";

const TOKEN_TTL_DAYS = 7;

const DEFAULT_BOT_USERNAME = "doctorprime4107bot";

export function getBotUsername() {
  return String(import.meta.env.VITE_BOT_USERNAME || DEFAULT_BOT_USERNAME).trim().replace(/^@+/, "");
}

export function buildTelegramJoinLink(joinToken) {
  const botUsername = getBotUsername();
  if (!botUsername || !joinToken) return "";
  return `https://t.me/${botUsername}?start=${encodeURIComponent(joinToken)}`;
}

export function getTelegramStatusInfo(patient) {
  const raw = String(patient?.telegram_status || "not_joined").trim().toLowerCase();
  const hasChatId = Boolean(String(patient?.telegram_chat_id || "").trim());
  const joinedTs = patient?.telegram_joined_at ? new Date(patient.telegram_joined_at).getTime() : 0;
  const stoppedTs = patient?.telegram_stopped_at ? new Date(patient.telegram_stopped_at).getTime() : 0;

  // If the bot reconnected the patient (newer joined timestamp) or populated chat_id without updating status
  if (raw === "stopped") {
    if (hasChatId && Number.isFinite(joinedTs) && joinedTs > 0 && (!Number.isFinite(stoppedTs) || joinedTs > stoppedTs)) {
      return { key: "joined", label: "Joined", badgeClass: "badge-emerald" };
    }
    return { key: "stopped", label: "Stopped", badgeClass: "badge-rose" };
  }

  if (
    raw === "joined"
    || raw === "connected"
    || raw === "active"
    || raw === "verified"
    || hasChatId
    || (Number.isFinite(joinedTs) && joinedTs > 0)
  ) {
    return { key: "joined", label: "Joined", badgeClass: "badge-emerald" };
  }

  return { key: "not_joined", label: "Not joined", badgeClass: "badge-amber" };
}

export async function fetchPatientTelegramState(patientId, isDemo = false) {
  if (!patientId) return null;
  const supabase = requireSupabase();
  const table = isDemo ? "demo_patients" : "patients";
  const { data, error } = await supabase
    .from(table)
    .select("id, join_token, join_token_expires_at, telegram_chat_id, telegram_username, telegram_status, telegram_joined_at, telegram_stopped_at")
    .eq("id", patientId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export function isJoinTokenExpired(expiresAt) {
  if (!expiresAt) return true;
  const ts = new Date(expiresAt).getTime();
  return !Number.isFinite(ts) || ts <= Date.now();
}

function generateSecureHexToken() {
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
    throw new Error("Secure random generator is unavailable in this browser.");
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function ensurePatientJoinToken({ patient, isDemo = false, force = false }) {
  if (!patient?.id) {
    throw new Error("Patient ID is required to load a Telegram join link.");
  }

  if (!force && patient.join_token && !isJoinTokenExpired(patient.join_token_expires_at)) {
    return {
      id: patient.id,
      join_token: patient.join_token,
      join_token_expires_at: patient.join_token_expires_at,
      telegram_status: patient.telegram_status || "not_joined",
      telegram_chat_id: patient.telegram_chat_id ?? null,
      telegram_username: patient.telegram_username ?? null,
      telegram_joined_at: patient.telegram_joined_at ?? null,
      telegram_stopped_at: patient.telegram_stopped_at ?? null,
    };
  }

  const supabase = requireSupabase();
  const rpcName = isDemo ? "ensure_demo_patient_join_token" : "ensure_patient_join_token";
  const rpcArgs = isDemo
    ? { p_demo_patient_id: patient.id, p_force: force }
    : { p_patient_id: patient.id, p_force: force };

  const { data: rpcData, error: rpcError } = await supabase.rpc(rpcName, rpcArgs);
  if (!rpcError) {
    const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (row?.join_token) return row;
  }

  const rpcMissing = rpcError && (
    rpcError.code === "PGRST202"
    || String(rpcError.message || "").toLowerCase().includes("could not find the function")
  );
  if (rpcError && !rpcMissing) {
    throw rpcError;
  }

  // Fallback under RLS if the RPC function is not deployed yet, but columns exist.
  const table = isDemo ? "demo_patients" : "patients";
  const newToken = generateSecureHexToken();
  const newExpiry = new Date(Date.now() + TOKEN_TTL_DAYS * 86400_000).toISOString();

  const { data: updated, error: updateError } = await supabase
    .from(table)
    .update({
      join_token: newToken,
      join_token_expires_at: newExpiry,
    })
    .eq("id", patient.id)
    .select("id, join_token, join_token_expires_at, telegram_status")
    .single();

  if (updateError) {
    throw new Error(
      `Unable to store Telegram join token in database (${updateError.message}). Ensure the Telegram schema migration is applied.`
    );
  }
  return updated;
}
