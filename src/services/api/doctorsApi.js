import { USE_REMOTE_API, apiRequest } from "./config.js";
import { clone, readKey, readRaw, writeKey, writeRaw } from "./mockAdapter.js";

export const AVATAR_COLOR_OPTIONS = [
  { id: "purple", label: "Purple", bg: "#ede7ff", fg: "#5e17eb" },
  { id: "blue", label: "Blue", bg: "#e6f0ff", fg: "#2563eb" },
  { id: "rose", label: "Rose", bg: "#fde8f0", fg: "#c0266a" },
  { id: "emerald", label: "Emerald", bg: "#e3f8ee", fg: "#0f766e" },
  { id: "amber", label: "Amber", bg: "#fef3c7", fg: "#b45309" },
  { id: "slate", label: "Slate", bg: "#e9edf5", fg: "#334155" },
];

export function getAvatarColors(colorId) {
  return AVATAR_COLOR_OPTIONS.find((c) => c.id === colorId) || AVATAR_COLOR_OPTIONS[0];
}

export function computeInitials(name = "") {
  const cleaned = name.replace(/^\s*dr\.?\s+/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (!parts.length) return "DR";
  return parts.slice(0, 2).map((p) => p[0]).join("").toUpperCase();
}

export function computeFirstName(name = "") {
  const cleaned = name.replace(/^\s*dr\.?\s+/i, "").trim();
  return cleaned.split(/\s+/)[0] || name.trim() || "Doctor";
}

export const DEFAULT_DOCTORS = [
  {
    id: "dr-neha", name: "Dr. Neha Sharma", firstName: "Neha", initials: "NS",
    specialty: "General Medicine", email: "neha.sharma@doctorprime.clinic",
    phone: "+91 98200 11223", clinic: "Demo Clinic", regNumber: "MCI-48219",
    hours: "Mon–Sat, 9:00 AM – 6:00 PM",
    bio: "Primary care physician focused on chronic care follow-ups and preventive check-ins.",
    avatarColor: "purple", avatarUrl: "",
    prefs: { emailDigest: true, prioritizeHighRisk: true },
  },
  {
    id: "dr-amit", name: "Dr. Amit Kulkarni", firstName: "Amit", initials: "AK",
    specialty: "Internal Medicine", email: "amit.kulkarni@doctorprime.clinic",
    phone: "+91 98200 44556", clinic: "Demo Clinic", regNumber: "MCI-51034",
    hours: "Mon–Fri, 10:00 AM – 7:00 PM",
    bio: "Internal medicine specialist coordinating post-visit recovery and long-term care plans.",
    avatarColor: "blue", avatarUrl: "",
    prefs: { emailDigest: true, prioritizeHighRisk: true },
  },
  {
    id: "dr-priya", name: "Dr. Priya Iyer", firstName: "Priya", initials: "PI",
    specialty: "Family Care", email: "priya.iyer@doctorprime.clinic",
    phone: "+91 98200 77889", clinic: "Demo Clinic", regNumber: "MCI-62941",
    hours: "Mon–Sat, 8:30 AM – 4:30 PM",
    bio: "Family medicine doctor supporting continuity of care across all age groups.",
    avatarColor: "rose", avatarUrl: "",
    prefs: { emailDigest: false, prioritizeHighRisk: true },
  },
  {
    id: "dr-rohan", name: "Dr. Rohan Verma", firstName: "Rohan", initials: "RV",
    specialty: "Cardiology", email: "rohan.verma@doctorprime.clinic",
    phone: "+91 98200 99001", clinic: "Demo Clinic", regNumber: "MCI-73412",
    hours: "Tue–Sat, 9:30 AM – 5:30 PM",
    bio: "Cardiologist managing high-risk follow-up queues and medication adherence check-ins.",
    avatarColor: "emerald", avatarUrl: "",
    prefs: { emailDigest: true, prioritizeHighRisk: true },
  },
];

function getToken() {
  return readKey("session", null)?.token;
}

function readAllMock() {
  const stored = readKey("doctors", null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  const seed = clone(DEFAULT_DOCTORS);
  writeKey("doctors", seed);
  return seed;
}

function emitDoctorChange(doctor) {
  window.dispatchEvent(new CustomEvent("dp:doctor-change", { detail: doctor }));
}

export const doctorsApi = {
  async list() {
    if (USE_REMOTE_API) {
      return apiRequest("/doctors", { token: getToken() });
    }
    return clone(readAllMock());
  },

  listSync() {
    return clone(readAllMock());
  },

  getCurrentSync() {
    const list = readAllMock();
    const savedId = readRaw("selectedDoctor");
    return clone(list.find((d) => d.id === savedId) || list[0]);
  },

  async getCurrent() {
    if (USE_REMOTE_API) {
      return apiRequest("/doctors/me", { token: getToken() });
    }
    return this.getCurrentSync();
  },

  async select(doctorId) {
    if (USE_REMOTE_API) {
      const doctor = await apiRequest(`/doctors/${encodeURIComponent(doctorId)}/select`, {
        method: "POST",
        token: getToken(),
      });
      emitDoctorChange(doctor);
      return doctor;
    }
    const list = readAllMock();
    const doctor = list.find((d) => d.id === doctorId) || list[0];
    writeRaw("selectedDoctor", doctor.id);
    emitDoctorChange(clone(doctor));
    return clone(doctor);
  },

  async update(doctorId, patch) {
    if (USE_REMOTE_API) {
      const doctor = await apiRequest(`/doctors/${encodeURIComponent(doctorId)}`, {
        method: "PATCH",
        body: patch,
        token: getToken(),
      });
      emitDoctorChange(doctor);
      return doctor;
    }
    const list = readAllMock();
    let updated = null;
    const next = list.map((doc) => {
      if (doc.id !== doctorId) return doc;
      const name = typeof patch.name === "string" && patch.name.trim() ? patch.name.trim() : doc.name;
      updated = {
        ...doc,
        ...patch,
        id: doc.id,
        name,
        firstName: computeFirstName(name),
        initials: patch.customInitials ? patch.customInitials.trim().slice(0, 2).toUpperCase() : computeInitials(name),
        prefs: patch.prefs ? { ...doc.prefs, ...patch.prefs } : doc.prefs,
      };
      return updated;
    });
    if (updated) {
      writeKey("doctors", next);
      emitDoctorChange(clone(updated));
    }
    return updated ? clone(updated) : this.getCurrentSync();
  },

  async reset(doctorId) {
    if (USE_REMOTE_API) {
      const doctor = await apiRequest(`/doctors/${encodeURIComponent(doctorId)}/reset`, {
        method: "POST",
        token: getToken(),
      });
      emitDoctorChange(doctor);
      return doctor;
    }
    const fallback = DEFAULT_DOCTORS.find((d) => d.id === doctorId);
    if (!fallback) return this.getCurrentSync();
    const list = readAllMock();
    const next = list.map((d) => (d.id === doctorId ? clone(fallback) : d));
    writeKey("doctors", next);
    emitDoctorChange(clone(fallback));
    return clone(fallback);
  },

  onChange(callback) {
    function handler(event) {
      callback(event.detail);
    }
    window.addEventListener("dp:doctor-change", handler);
    return () => window.removeEventListener("dp:doctor-change", handler);
  },
};
