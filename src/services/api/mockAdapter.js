/**
 * Temporary mock persistence adapter used ONLY when `USE_REMOTE_API` is false.
 *
 * Keeping all `localStorage` access isolated inside this single module makes
 * migrating to a real backend trivial: point `VITE_API_BASE_URL` at your server
 * or swap these adapter functions for Supabase/REST calls.
 */
const KEYS = {
  patients: "dp_patients_v1",
  tasks: "dp_tasks_v2",
  doctors: "dp_doctors_v1",
  selectedDoctor: "dp_selected_doctor_v1",
  session: "dp_auth_session_v1",
};

export function readKey(name, fallback = null) {
  try {
    const raw = localStorage.getItem(KEYS[name]);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

export function writeKey(name, value) {
  try {
    localStorage.setItem(KEYS[name], JSON.stringify(value));
  } catch (_) {}
}

export function removeKey(name) {
  try {
    localStorage.removeItem(KEYS[name]);
  } catch (_) {}
}

/** Read raw string for backwards compatibility with legacy plain-string doctor ID. */
export function readRaw(name) {
  try {
    return localStorage.getItem(KEYS[name]);
  } catch (_) {
    return null;
  }
}

export function writeRaw(name, value) {
  try {
    localStorage.setItem(KEYS[name], value);
  } catch (_) {}
}

export function createShortId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(16).slice(2, 10);
}

/** Tiny helper to clone objects so callers cannot mutate cached references. */
export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export { KEYS };
