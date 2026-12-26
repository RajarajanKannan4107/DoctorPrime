const TASKS_KEY = "dp_tasks_v1";

export const initialTasks = [
  { id: "task-asha",  patientId: "asha",  dueDate: "2026-12-20", reason: "Routine follow-up",  owner: "Neha", risk: "high",   status: "unreachable", events: [{ date: "Dec 20", text: "Follow-up date passed. Task assigned to Neha.", open: true }, { date: "Dec 21", text: "Call attempt recorded: patient unreachable.", open: false }] },
  { id: "task-ravi",  patientId: "ravi",  dueDate: "2026-12-21", reason: "Care check-in",       owner: "Neha", risk: "high",   status: "callback",    events: [{ date: "Dec 21", text: "Follow-up date passed. Task assigned to Neha.", open: true }, { date: "Dec 22", text: "Patient asked for a callback.", open: false }] },
  { id: "task-meena", patientId: "meena", dueDate: "2026-12-22", reason: "Routine follow-up",  owner: "Amit", risk: "normal", status: "rescheduled", outcome: "rescheduled", events: [{ date: "Dec 22", text: "Follow-up date passed. Task assigned to Amit.", open: false }, { date: "Dec 23", text: "Visit rescheduled with the clinic team.", open: false }] },
  { id: "task-john",  patientId: "john",  dueDate: "2026-12-23", reason: "Care check-in",       owner: "Amit", risk: "normal", status: "no_reply",    events: [{ date: "Dec 23", text: "Follow-up date passed. Task assigned to Amit.", open: true }, { date: "Dec 24", text: "No reply recorded yet.", open: true }] },
  { id: "task-kavya", patientId: "kavya", dueDate: "2026-12-24", reason: "Routine follow-up",  owner: "Neha", risk: "high",   status: "confirmed",   outcome: "confirmed", events: [{ date: "Dec 24", text: "Follow-up date passed. Task assigned to Neha.", open: false }, { date: "Dec 25", text: "Visit confirmed with the clinic team.", open: false }] },
  { id: "task-dev",   patientId: "dev",   dueDate: "2026-12-26", reason: "Care check-in",       owner: "Amit", risk: "normal", status: "rescheduled", outcome: "rescheduled", events: [{ date: "Dec 26", text: "Follow-up date passed. Task assigned to Amit.", open: false }, { date: "Dec 26", text: "New time agreed with the clinic team.", open: false }] },
];

export function loadTasks() {
  try {
    const stored = localStorage.getItem(TASKS_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  // First load — seed with initial tasks and persist them
  const seed = initialTasks.map((t) => ({ ...t, events: [...t.events] }));
  saveTasks(seed);
  return seed;
}

export function saveTasks(tasks) {
  try { localStorage.setItem(TASKS_KEY, JSON.stringify(tasks)); } catch (_) {}
}

export function addTask(newTask) {
  const current = loadTasks();
  const updated = [newTask, ...current];
  saveTasks(updated);
  return updated;
}
