import { USE_REMOTE_API, apiRequest } from "./config.js";
import { createShortId, readKey, removeKey, writeKey } from "./mockAdapter.js";
import { doctorsApi } from "./doctorsApi.js";

function emitAuthChange(session) {
  window.dispatchEvent(new CustomEvent("dp:auth-change", { detail: session }));
}

export const authApi = {
  async getSession() {
    if (USE_REMOTE_API) {
      const stored = readKey("session", null);
      if (!stored?.token) return null;
      try {
        return await apiRequest("/auth/me", { token: stored.token });
      } catch (_) {
        removeKey("session");
        return null;
      }
    }
    return readKey("session", null);
  },

  getSessionSync() {
    return readKey("session", null);
  },

  async signIn({ email, password }) {
    if (USE_REMOTE_API) {
      const session = await apiRequest("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      writeKey("session", session);
      emitAuthChange(session);
      return session;
    }

    const normalizedEmail = String(email || "").trim().toLowerCase();
    const doctors = await doctorsApi.list();
    const matched = doctors.find((d) => d.email?.toLowerCase() === normalizedEmail) || doctors[0];

    await doctorsApi.select(matched.id);

    const session = {
      token: `mock-${createShortId()}${createShortId()}`,
      email: normalizedEmail,
      doctorId: matched.id,
      signedInAt: new Date().toISOString(),
    };
    writeKey("session", session);
    emitAuthChange(session);
    return session;
  },

  async signOut() {
    const current = readKey("session", null);
    if (USE_REMOTE_API && current?.token) {
      try {
        await apiRequest("/auth/logout", { method: "POST", token: current.token });
      } catch (_) {}
    }
    removeKey("session");
    emitAuthChange(null);
  },

  onChange(callback) {
    function handler(event) {
      callback(event.detail ?? null);
    }
    window.addEventListener("dp:auth-change", handler);
    return () => window.removeEventListener("dp:auth-change", handler);
  },
};
