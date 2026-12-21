import api from "./axios";

export async function listTasksApi({ from, to }) {
  const { data } = await api.get("/tasks", { params: { from, to } });
  return data.tasks;
}

export async function createTaskApi(payload) {
  const { data } = await api.post("/tasks", payload);
  return data; // { task, conflicts }
}

export async function updateTaskApi(id, payload) {
  const { data } = await api.patch(`/tasks/${id}`, payload);
  return data; // { task, conflicts }
}

export async function deleteTaskApi(id) {
  const { data } = await api.delete(`/tasks/${id}`);
  return data;
}

export async function moveTaskApi(id, payload) {
  const { data } = await api.post(`/tasks/${id}/move`, payload);
  return data; // { task, conflicts }
}

export async function moveUnfinishedApi({ fromDate, toDate }) {
  const { data } = await api.post("/tasks/move-unfinished", {
    fromDate,
    toDate,
  });
  return data; // { movedTasks, conflicts }
}

export async function copyDayApi({ fromDate, toDate }) {
  const { data } = await api.post("/tasks/copy-day", { fromDate, toDate });
  return data; // { tasks }
}

export async function checkConflictApi({
  date,
  startTime,
  endTime,
  excludeTaskId,
}) {
  const params = { date, startTime, endTime };
  if (excludeTaskId) params.excludeTaskId = excludeTaskId;
  const { data } = await api.get("/tasks/check-conflict", { params });
  return data.conflicts;
}
