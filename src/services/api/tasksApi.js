import { USE_REMOTE_API, apiRequest } from "./config.js";
import { clone, createShortId, readKey, writeKey } from "./mockAdapter.js";

export const OUTCOME_LABELS = {
  unreachable: "Unreachable",
  callback: "Callback asked",
  no_reply: "No reply",
  pending: "Pending",
  rescheduled: "Rescheduled",
  confirmed: "Confirmed",
  moved: "Moved",
  opted_out: "Opted out",
  other: "Other",
};

export const RESOLVED_OUTCOMES = new Set(["rescheduled", "confirmed", "moved", "opted_out", "other"]);

export const INITIAL_TASKS = [
  { id: "7f3a9c2e", patientId: "asha",  dueDate: "2026-12-20", reason: "Routine follow-up", owner: "Neha", risk: "high",   status: "unreachable", events: [{ date: "Dec 20", text: "Follow-up date passed. Task assigned to Neha.", open: true }, { date: "Dec 21", text: "Call attempt recorded: patient unreachable.", open: false }] },
  { id: "b4e71d05", patientId: "ravi",  dueDate: "2026-12-21", reason: "Care check-in",     owner: "Neha", risk: "high",   status: "callback",    events: [{ date: "Dec 21", text: "Follow-up date passed. Task assigned to Neha.", open: true }, { date: "Dec 22", text: "Patient asked for a callback.", open: false }] },
  { id: "c92d4a81", patientId: "meena", dueDate: "2026-12-22", reason: "Routine follow-up", owner: "Amit", risk: "normal", status: "rescheduled", outcome: "rescheduled", events: [{ date: "Dec 22", text: "Follow-up date passed. Task assigned to Amit.", open: false }, { date: "Dec 23", text: "Visit rescheduled with the clinic team.", open: false }] },
  { id: "3e8b5f6a", patientId: "john",  dueDate: "2026-12-23", reason: "Care check-in",     owner: "Amit", risk: "normal", status: "no_reply",    events: [{ date: "Dec 23", text: "Follow-up date passed. Task assigned to Amit.", open: true }, { date: "Dec 24", text: "No reply recorded yet.", open: true }] },
  { id: "d16a0e49", patientId: "kavya", dueDate: "2026-12-24", reason: "Routine follow-up", owner: "Neha", risk: "high",   status: "confirmed",   outcome: "confirmed", events: [{ date: "Dec 24", text: "Follow-up date passed. Task assigned to Neha.", open: false }, { date: "Dec 25", text: "Visit confirmed with the clinic team.", open: false }] },
  { id: "5a4c8b23", patientId: "dev",   dueDate: "2026-12-26", reason: "Care check-in",     owner: "Amit", risk: "normal", status: "rescheduled", outcome: "rescheduled", events: [{ date: "Dec 26", text: "Follow-up date passed. Task assigned to Amit.", open: false }, { date: "Dec 26", text: "New time agreed with the clinic team.", open: false }] },
];

function getToken() {
  return readKey("session", null)?.token;
}

function todayShort() {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date());
}

function readAllMock() {
  const stored = readKey("tasks", null);
  if (Array.isArray(stored)) return stored;
  const seed = clone(INITIAL_TASKS);
  writeKey("tasks", seed);
  return seed;
}

function writeAllMock(list) {
  writeKey("tasks", list);
  window.dispatchEvent(new CustomEvent("dp:tasks-change", { detail: list }));
}

export const tasksApi = {
  async list() {
    if (USE_REMOTE_API) {
      return apiRequest("/tasks", { token: getToken() });
    }
    return clone(readAllMock());
  },

  listSync() {
    return clone(readAllMock());
  },

  async listByPatient(patientId) {
    if (USE_REMOTE_API) {
      return apiRequest(`/patients/${encodeURIComponent(patientId)}/tasks`, { token: getToken() });
    }
    return clone(readAllMock().filter((t) => t.patientId === patientId));
  },

  async get(id) {
    if (USE_REMOTE_API) {
      return apiRequest(`/tasks/${encodeURIComponent(id)}`, { token: getToken() });
    }
    const found = readAllMock().find((t) => t.id === id);
    return found ? clone(found) : null;
  },

  async create(payload) {
    if (USE_REMOTE_API) {
      return apiRequest("/tasks", { method: "POST", body: payload, token: getToken() });
    }
    const all = readAllMock();
    const record = {
      id: payload.id || createShortId(),
      status: payload.status || "pending",
      events: payload.events || [{ date: todayShort(), text: `Follow-up created. Assigned to ${payload.owner || "Unassigned"}.`, open: true }],
      ...payload,
    };
    writeAllMock([record, ...all]);
    return clone(record);
  },

  async update(id, patch) {
    if (USE_REMOTE_API) {
      return apiRequest(`/tasks/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: patch,
        token: getToken(),
      });
    }
    const all = readAllMock();
    let updated = null;
    const next = all.map((t) => {
      if (t.id !== id) return t;
      const events = patch.events || [
        ...(t.events || []),
        { date: todayShort(), text: "Follow-up details updated.", open: !RESOLVED_OUTCOMES.has(t.status) },
      ];
      updated = { ...t, ...patch, id: t.id, events, updatedAt: new Date().toISOString() };
      return updated;
    });
    if (updated) writeAllMock(next);
    return updated ? clone(updated) : null;
  },

  async recordOutcome(id, { outcome, note = "" }) {
    if (USE_REMOTE_API) {
      return apiRequest(`/tasks/${encodeURIComponent(id)}/outcome`, {
        method: "POST",
        body: { outcome, note },
        token: getToken(),
      });
    }
    const existing = readAllMock().find((t) => t.id === id);
    if (!existing) return null;
    const trimmed = String(note || "").trim();
    const events = [
      ...(existing.events || []),
      {
        date: todayShort(),
        text: `Outcome recorded: ${OUTCOME_LABELS[outcome] || outcome}${trimmed ? ` — ${trimmed}` : ""}.`,
        open: false,
      },
    ];
    return this.update(id, { status: outcome, outcome, note: trimmed, events });
  },

  async reopen(id) {
    if (USE_REMOTE_API) {
      return apiRequest(`/tasks/${encodeURIComponent(id)}/reopen`, {
        method: "POST",
        token: getToken(),
      });
    }
    const existing = readAllMock().find((t) => t.id === id);
    if (!existing) return null;
    const events = [
      ...(existing.events || []),
      { date: todayShort(), text: "Follow-up reopened for further action.", open: true },
    ];
    return this.update(id, { status: "pending", outcome: null, events });
  },

  async remove(id) {
    if (USE_REMOTE_API) {
      await apiRequest(`/tasks/${encodeURIComponent(id)}`, { method: "DELETE", token: getToken() });
      return true;
    }
    const all = readAllMock();
    writeAllMock(all.filter((t) => t.id !== id));
    return true;
  },

  async removeByPatient(patientId) {
    if (USE_REMOTE_API) {
      return true; // backend cascades delete
    }
    const all = readAllMock();
    writeAllMock(all.filter((t) => t.patientId !== patientId));
    return true;
  },

  onChange(callback) {
    function handler(event) {
      callback(event.detail);
    }
    window.addEventListener("dp:tasks-change", handler);
    return () => window.removeEventListener("dp:tasks-change", handler);
  },
};
