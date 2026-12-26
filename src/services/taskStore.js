// Legacy shim — delegates all persistence to src/services/api/tasksApi.js
import { INITIAL_TASKS, tasksApi } from "./api/tasksApi.js";
import { createShortId, writeKey } from "./api/mockAdapter.js";

export { INITIAL_TASKS as initialTasks };
export const generateTaskId = createShortId;

export function loadTasks() {
  return tasksApi.listSync();
}

export function saveTasks(tasks) {
  writeKey("tasks", tasks);
  window.dispatchEvent(new CustomEvent("dp:tasks-change", { detail: tasks }));
}

export function addTask(newTask) {
  return tasksApi.create(newTask);
}
