// Legacy shim — delegates all persistence to src/services/api/doctorsApi.js
import {
  AVATAR_COLOR_OPTIONS,
  DEFAULT_DOCTORS,
  computeFirstName,
  computeInitials,
  doctorsApi,
  getAvatarColors,
} from "./api/doctorsApi.js";

export {
  AVATAR_COLOR_OPTIONS,
  DEFAULT_DOCTORS as defaultDoctors,
  DEFAULT_DOCTORS as doctors,
  computeFirstName,
  computeInitials,
  getAvatarColors,
};

export function loadDoctors() {
  return doctorsApi.listSync();
}

export function saveDoctors() {}

export function getDoctorById(id) {
  const list = doctorsApi.listSync();
  return list.find((d) => d.id === id) || list[0];
}

export function loadSelectedDoctor() {
  return doctorsApi.getCurrentSync();
}

export function saveSelectedDoctor(doctorId) {
  const list = doctorsApi.listSync();
  const doc = list.find((d) => d.id === doctorId) || list[0];
  doctorsApi.select(doc.id);
  return doc;
}

export function updateDoctorProfile(doctorId, updates) {
  return doctorsApi.update(doctorId, updates);
}

export function resetDoctorProfile(doctorId) {
  return doctorsApi.reset(doctorId);
}
