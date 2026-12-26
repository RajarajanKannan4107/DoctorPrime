// Legacy shim — delegates all persistence to src/services/api/patientsApi.js
import {
  INITIAL_PATIENTS,
  generatePatientCode,
  patientsApi,
  pickAvatarTone,
} from "./api/patientsApi.js";
import { createShortId } from "./api/mockAdapter.js";

export { INITIAL_PATIENTS as initialPatients, generatePatientCode, pickAvatarTone };
export const generatePatientId = createShortId;

export function loadPatients() {
  return patientsApi.listSync();
}

export function savePatients(list) {
  // Prefer patientsApi.update / create / remove directly in new code.
  return list;
}

export function addPatient(newPatient) {
  return patientsApi.create(newPatient);
}
