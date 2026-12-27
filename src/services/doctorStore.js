const SELECTED_DOCTOR_KEY = "dp_selected_doctor_v1";
const DOCTORS_KEY = "dp_doctors_v1";

export const AVATAR_COLOR_OPTIONS = [
  { id: "purple", label: "Purple", bg: "#ede7ff", fg: "#5e17eb" },
  { id: "rose", label: "Rose", bg: "#fde8f0", fg: "#c0266a" },
  { id: "emerald", label: "Emerald", bg: "#e3f8ee", fg: "#0f766e" },
  { id: "amber", label: "Amber", bg: "#fef3c7", fg: "#b45309" },
  { id: "slate", label: "Slate", bg: "#e9edf5", fg: "#334155" },
];

export function normalizeAvatarColor(colorId) {
  if (colorId === "blue") return "purple";
  return AVATAR_COLOR_OPTIONS.some((color) => color.id === colorId) ? colorId : "purple";
}

export function getAvatarColors(colorId) {
  const normalizedColor = normalizeAvatarColor(colorId);
  return AVATAR_COLOR_OPTIONS.find((color) => color.id === normalizedColor);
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

export const defaultDoctors = [
  {
    id: "dr-neha",
    name: "Dr. Neha Sharma",
    firstName: "Neha",
    initials: "NS",
    specialty: "General Medicine",
    email: "neha.sharma@doctorprime.clinic",
    phone: "+91 98200 11223",
    clinic: "Demo Clinic",
    regNumber: "MCI-48219",
    hours: "Mon–Sat, 9:00 AM – 6:00 PM",
    bio: "Primary care physician focused on chronic care follow-ups and preventive check-ins.",
    avatarColor: "purple",
    avatarUrl: "",
    prefs: { emailDigest: true, prioritizeHighRisk: true },
  },
  {
    id: "dr-amit",
    name: "Dr. Amit Kulkarni",
    firstName: "Amit",
    initials: "AK",
    specialty: "Internal Medicine",
    email: "amit.kulkarni@doctorprime.clinic",
    phone: "+91 98200 44556",
    clinic: "Demo Clinic",
    regNumber: "MCI-51034",
    hours: "Mon–Fri, 10:00 AM – 7:00 PM",
    bio: "Internal medicine specialist coordinating post-visit recovery and long-term care plans.",
    avatarColor: "purple",
    avatarUrl: "",
    prefs: { emailDigest: true, prioritizeHighRisk: true },
  },
  {
    id: "dr-priya",
    name: "Dr. Priya Iyer",
    firstName: "Priya",
    initials: "PI",
    specialty: "Family Care",
    email: "priya.iyer@doctorprime.clinic",
    phone: "+91 98200 77889",
    clinic: "Demo Clinic",
    regNumber: "MCI-62941",
    hours: "Mon–Sat, 8:30 AM – 4:30 PM",
    bio: "Family medicine doctor supporting continuity of care across all age groups.",
    avatarColor: "rose",
    avatarUrl: "",
    prefs: { emailDigest: false, prioritizeHighRisk: true },
  },
  {
    id: "dr-rohan",
    name: "Dr. Rohan Verma",
    firstName: "Rohan",
    initials: "RV",
    specialty: "Cardiology",
    email: "rohan.verma@doctorprime.clinic",
    phone: "+91 98200 99001",
    clinic: "Demo Clinic",
    regNumber: "MCI-73412",
    hours: "Tue–Sat, 9:30 AM – 5:30 PM",
    bio: "Cardiologist managing high-risk follow-up queues and medication adherence check-ins.",
    avatarColor: "emerald",
    avatarUrl: "",
    prefs: { emailDigest: true, prioritizeHighRisk: true },
  },
];

// Keep backwards-compatible export name
export const doctors = defaultDoctors;

export function loadDoctors() {
  try {
    const raw = localStorage.getItem(DOCTORS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  const seed = defaultDoctors.map((d) => ({ ...d, prefs: { ...d.prefs } }));
  saveDoctors(seed);
  return seed;
}

export function saveDoctors(list) {
  try {
    localStorage.setItem(DOCTORS_KEY, JSON.stringify(list));
  } catch (_) {}
}

export function getDoctorById(id) {
  const list = loadDoctors();
  return list.find((d) => d.id === id) || list[0];
}

export function loadSelectedDoctor() {
  try {
    const savedId = localStorage.getItem(SELECTED_DOCTOR_KEY);
    if (savedId) return getDoctorById(savedId);
  } catch (_) {}
  return loadDoctors()[0];
}

export function saveSelectedDoctor(doctorId) {
  const doctor = getDoctorById(doctorId);
  try {
    localStorage.setItem(SELECTED_DOCTOR_KEY, doctor.id);
  } catch (_) {}
  window.dispatchEvent(new CustomEvent("dp:doctor-change", { detail: doctor }));
  return doctor;
}

export function updateDoctorProfile(doctorId, updates) {
  const list = loadDoctors();
  let updatedDoctor = null;
  const nextList = list.map((doc) => {
    if (doc.id !== doctorId) return doc;
    const name = typeof updates.name === "string" && updates.name.trim() ? updates.name.trim() : doc.name;
    updatedDoctor = {
      ...doc,
      ...updates,
      name,
      firstName: computeFirstName(name),
      initials: updates.customInitials ? updates.customInitials.trim().slice(0, 2).toUpperCase() : computeInitials(name),
      prefs: updates.prefs ? { ...doc.prefs, ...updates.prefs } : doc.prefs,
    };
    return updatedDoctor;
  });

  if (updatedDoctor) {
    saveDoctors(nextList);
    window.dispatchEvent(new CustomEvent("dp:doctor-change", { detail: updatedDoctor }));
  }
  return updatedDoctor || getDoctorById(doctorId);
}

export function resetDoctorProfile(doctorId) {
  const fallback = defaultDoctors.find((d) => d.id === doctorId);
  if (!fallback) return getDoctorById(doctorId);
  const list = loadDoctors();
  const nextList = list.map((d) => (d.id === doctorId ? { ...fallback, prefs: { ...fallback.prefs } } : d));
  saveDoctors(nextList);
  window.dispatchEvent(new CustomEvent("dp:doctor-change", { detail: fallback }));
  return fallback;
}
