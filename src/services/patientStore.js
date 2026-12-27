const PATIENTS_KEY = "dp_patients_v1";

const avatarTones = ["tone-rose", "tone-purple", "tone-gold", ""];

export function generatePatientId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(16).slice(2, 10);
}

export function generatePatientCode(existing = []) {
  const existingCodes = new Set(existing.map((p) => p.code));
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = `DP-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!existingCodes.has(code)) return code;
  }
  return `DP-${Date.now().toString().slice(-4)}`;
}

export function pickAvatarTone(index = 0) {
  return avatarTones[Math.abs(index) % avatarTones.length];
}

export const initialPatients = [
  {
    id: "asha",
    code: "DP-1042",
    name: "Asha Verma",
    age: 54,
    gender: "Female",
    risk: "high",
    condition: "Long-term care",
    phone: "+91 98765 01042",
    nextVisit: "28 Dec 2026",
    tone: "tone-rose",
    medication: "Demo medicine A",
    medicationStatus: "Taken",
    medicationDate: "Today, 8:02 AM",
  },
  {
    id: "ravi",
    code: "DP-1058",
    name: "Ravi Patel",
    age: 61,
    gender: "Male",
    risk: "high",
    condition: "Long-term care",
    phone: "+91 98765 01058",
    nextVisit: "29 Dec 2026",
    tone: "tone-purple",
    medication: "Demo medicine B",
    medicationStatus: "No reply",
    medicationDate: "Yesterday, 8:00 PM",
  },
  {
    id: "meena",
    code: "DP-1071",
    name: "Meena Rao",
    age: 47,
    gender: "Female",
    risk: "normal",
    condition: "Routine follow-up",
    phone: "+91 98765 01071",
    nextVisit: "4 Jan 2027",
    tone: "",
    medication: "Demo medicine C",
    medicationStatus: "Taken",
    medicationDate: "Yesterday, 8:05 AM",
  },
  {
    id: "john",
    code: "DP-1086",
    name: "John D'Souza",
    age: 58,
    gender: "Male",
    risk: "normal",
    condition: "Long-term care",
    phone: "+91 98765 01086",
    nextVisit: "6 Jan 2027",
    tone: "tone-gold",
    medication: "Demo medicine D",
    medicationStatus: "Not taken",
    medicationDate: "Dec 24, 8:12 PM",
  },
  {
    id: "kavya",
    code: "DP-1093",
    name: "Kavya Shah",
    age: 43,
    gender: "Female",
    risk: "high",
    condition: "Long-term care",
    phone: "+91 98765 01093",
    nextVisit: "8 Jan 2027",
    tone: "tone-rose",
    medication: "Demo medicine E",
    medicationStatus: "Taken",
    medicationDate: "Dec 24, 8:03 AM",
  },
  {
    id: "dev",
    code: "DP-1104",
    name: "Dev Menon",
    age: 66,
    gender: "Male",
    risk: "normal",
    condition: "Routine follow-up",
    phone: "+91 98765 01104",
    nextVisit: "11 Jan 2027",
    tone: "tone-purple",
    medication: "Demo medicine F",
    medicationStatus: "No reply",
    medicationDate: "Dec 23, 8:00 PM",
  },
];

export function loadPatients() {
  try {
    const stored = localStorage.getItem(PATIENTS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  const seed = initialPatients.map((p) => ({ ...p }));
  savePatients(seed);
  return seed;
}

export function savePatients(patients) {
  try {
    localStorage.setItem(PATIENTS_KEY, JSON.stringify(patients));
  } catch (_) {}
}

export function addPatient(newPatient) {
  const current = loadPatients();
  const updated = [newPatient, ...current];
  savePatients(updated);
  return updated;
}
