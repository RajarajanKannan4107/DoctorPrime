import { USE_REMOTE_API, apiRequest } from "./config.js";
import { clone, createShortId, readKey, writeKey } from "./mockAdapter.js";

const AVATAR_TONES = ["tone-rose", "tone-blue", "tone-gold", ""];

export const INITIAL_PATIENTS = [
  { id: "asha",  code: "DP-1042", name: "Asha Verma",   age: 54, gender: "Female", risk: "high",   condition: "Long-term care",    phone: "+91 98765 01042", nextVisit: "28 Dec 2026", tone: "tone-rose", medication: "Demo medicine A", medicationStatus: "Taken",     medicationDate: "Today, 8:02 AM",     archived: false },
  { id: "ravi",  code: "DP-1058", name: "Ravi Patel",   age: 61, gender: "Male",   risk: "high",   condition: "Long-term care",    phone: "+91 98765 01058", nextVisit: "29 Dec 2026", tone: "tone-blue", medication: "Demo medicine B", medicationStatus: "No reply",  medicationDate: "Yesterday, 8:00 PM", archived: false },
  { id: "meena", code: "DP-1071", name: "Meena Rao",    age: 47, gender: "Female", risk: "normal", condition: "Routine follow-up", phone: "+91 98765 01071", nextVisit: "4 Jan 2027",  tone: "",          medication: "Demo medicine C", medicationStatus: "Taken",     medicationDate: "Yesterday, 8:05 AM", archived: false },
  { id: "john",  code: "DP-1086", name: "John D'Souza", age: 58, gender: "Male",   risk: "normal", condition: "Long-term care",    phone: "+91 98765 01086", nextVisit: "6 Jan 2027",  tone: "tone-gold", medication: "Demo medicine D", medicationStatus: "Not taken", medicationDate: "Dec 24, 8:12 PM",    archived: false },
  { id: "kavya", code: "DP-1093", name: "Kavya Shah",   age: 43, gender: "Female", risk: "high",   condition: "Long-term care",    phone: "+91 98765 01093", nextVisit: "8 Jan 2027",  tone: "tone-rose", medication: "Demo medicine E", medicationStatus: "Taken",     medicationDate: "Dec 24, 8:03 AM",    archived: false },
  { id: "dev",   code: "DP-1104", name: "Dev Menon",    age: 66, gender: "Male",   risk: "normal", condition: "Routine follow-up", phone: "+91 98765 01104", nextVisit: "11 Jan 2027", tone: "tone-blue", medication: "Demo medicine F", medicationStatus: "No reply",  medicationDate: "Dec 23, 8:00 PM",    archived: false },
];

function getToken() {
  return readKey("session", null)?.token;
}

function readAllMock() {
  const stored = readKey("patients", null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  const seed = clone(INITIAL_PATIENTS);
  writeKey("patients", seed);
  return seed;
}

function writeAllMock(list) {
  writeKey("patients", list);
  window.dispatchEvent(new CustomEvent("dp:patients-change", { detail: list }));
}

export function generatePatientCode(existing = []) {
  const used = new Set(existing.map((p) => p.code));
  for (let i = 0; i < 20; i += 1) {
    const code = `DP-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!used.has(code)) return code;
  }
  return `DP-${Date.now().toString().slice(-4)}`;
}

export function pickAvatarTone(index = 0) {
  return AVATAR_TONES[Math.abs(index) % AVATAR_TONES.length];
}

export const patientsApi = {
  async list({ includeArchived = false } = {}) {
    if (USE_REMOTE_API) {
      const query = includeArchived ? "?includeArchived=true" : "";
      return apiRequest(`/patients${query}`, { token: getToken() });
    }
    const all = readAllMock();
    return includeArchived ? clone(all) : clone(all.filter((p) => !p.archived));
  },

  listSync({ includeArchived = false } = {}) {
    const all = readAllMock();
    return includeArchived ? clone(all) : clone(all.filter((p) => !p.archived));
  },

  async get(id) {
    if (USE_REMOTE_API) {
      return apiRequest(`/patients/${encodeURIComponent(id)}`, { token: getToken() });
    }
    const found = readAllMock().find((p) => p.id === id);
    return found ? clone(found) : null;
  },

  async create(payload) {
    if (USE_REMOTE_API) {
      return apiRequest("/patients", { method: "POST", body: payload, token: getToken() });
    }
    const all = readAllMock();
    const record = {
      id: payload.id || createShortId(),
      code: payload.code || generatePatientCode(all),
      archived: false,
      tone: payload.tone ?? pickAvatarTone(all.length),
      createdAt: payload.createdAt || new Date().toISOString(),
      ...payload,
    };
    writeAllMock([record, ...all]);
    return clone(record);
  },

  async update(id, patch) {
    if (USE_REMOTE_API) {
      return apiRequest(`/patients/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: patch,
        token: getToken(),
      });
    }
    const all = readAllMock();
    let updated = null;
    const next = all.map((p) => {
      if (p.id !== id) return p;
      updated = { ...p, ...patch, id: p.id, updatedAt: new Date().toISOString() };
      return updated;
    });
    if (updated) writeAllMock(next);
    return updated ? clone(updated) : null;
  },

  async archive(id) {
    return this.update(id, { archived: true, archivedAt: new Date().toISOString() });
  },

  async restore(id) {
    return this.update(id, { archived: false, archivedAt: null });
  },

  async remove(id) {
    if (USE_REMOTE_API) {
      await apiRequest(`/patients/${encodeURIComponent(id)}`, { method: "DELETE", token: getToken() });
      return true;
    }
    const all = readAllMock();
    const next = all.filter((p) => p.id !== id);
    writeAllMock(next);
    return true;
  },

  onChange(callback) {
    function handler(event) {
      callback(event.detail);
    }
    window.addEventListener("dp:patients-change", handler);
    return () => window.removeEventListener("dp:patients-change", handler);
  },
};
