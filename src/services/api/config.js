/**
 * Central API configuration.
 *
 * When integrating your real backend (Express/FastAPI/Supabase/etc.):
 * 1. Set `VITE_API_BASE_URL` in your `.env` file (e.g. `https://api.doctorprime.app`).
 * 2. Replace or extend the remote branches in `patientsApi.js`, `tasksApi.js`,
 *    `doctorsApi.js`, and `authApi.js`.
 *
 * While `VITE_API_BASE_URL` is unset, every API function falls back cleanly to
 * the local async mock adapter so the UI behaves identically to a real API.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
export const USE_REMOTE_API = Boolean(API_BASE_URL);

export class ApiError extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest(path, { method = "GET", body, token, headers = {} } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (response.status === 204) return null;

  let data = null;
  try {
    data = await response.json();
  } catch (_) {}

  if (!response.ok) {
    throw new ApiError(
      data?.message || data?.error || `Request failed (${response.status})`,
      response.status,
      data
    );
  }
  return data;
}
