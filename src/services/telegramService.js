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
  const raw = String(patient?.telegram_status || "not_joined").toLowerCase();
  if (raw === "joined") {
    return { key: "joined", label: "Joined", badgeClass: "badge-emerald" };
  }
  if (raw === "stopped") {
    return { key: "stopped", label: "Stopped", badgeClass: "badge-rose" };
  }
  return { key: "not_joined", label: "Not joined", badgeClass: "badge-amber" };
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
