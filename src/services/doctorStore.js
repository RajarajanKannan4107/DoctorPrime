const SELECTED_DOCTOR_KEY = "dp_selected_doctor_v1";

export const doctors = [
  { id: "dr-neha", name: "Dr. Neha Sharma", firstName: "Neha", initials: "NS", specialty: "General Medicine" },
  { id: "dr-amit", name: "Dr. Amit Kulkarni", firstName: "Amit", initials: "AK", specialty: "Internal Medicine" },
  { id: "dr-priya", name: "Dr. Priya Iyer", firstName: "Priya", initials: "PI", specialty: "Family Care" },
  { id: "dr-rohan", name: "Dr. Rohan Verma", firstName: "Rohan", initials: "RV", specialty: "Cardiology" },
];

export function getDoctorById(id) {
  return doctors.find((d) => d.id === id) || doctors[0];
}

export function loadSelectedDoctor() {
  try {
    const savedId = localStorage.getItem(SELECTED_DOCTOR_KEY);
    if (savedId) return getDoctorById(savedId);
  } catch (_) {}
  return doctors[0];
}

export function saveSelectedDoctor(doctorId) {
  const doctor = getDoctorById(doctorId);
  try {
    localStorage.setItem(SELECTED_DOCTOR_KEY, doctor.id);
  } catch (_) {}
  window.dispatchEvent(new CustomEvent("dp:doctor-change", { detail: doctor }));
  return doctor;
}
