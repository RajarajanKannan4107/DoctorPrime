export { API_BASE_URL, USE_REMOTE_API, ApiError, apiRequest } from "./config.js";
export { authApi } from "./authApi.js";
export { patientsApi, INITIAL_PATIENTS, generatePatientCode, pickAvatarTone } from "./patientsApi.js";
export { tasksApi, INITIAL_TASKS, OUTCOME_LABELS, RESOLVED_OUTCOMES } from "./tasksApi.js";
export {
  doctorsApi,
  DEFAULT_DOCTORS,
  AVATAR_COLOR_OPTIONS,
  getAvatarColors,
  computeInitials,
  computeFirstName,
} from "./doctorsApi.js";
