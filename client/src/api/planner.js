import api from "./axios";

export async function getPlannerOverviewApi(date) {
  const params = date ? { date } : {};
  const { data } = await api.get("/planner/overview", { params });
  return data; // { days, unfinishedFromPast, nextEmptyDay }
}

export async function repeatDayApi({ fromDate, toDates }) {
  const { data } = await api.post("/planner/repeat-day", { fromDate, toDates });
  return data; // { copied, skipped, conflicts }
}

export async function resolveUnfinishedApi({ taskIds, action }) {
  const { data } = await api.post("/planner/resolve-unfinished", {
    taskIds,
    action,
  });
  return data; // { updated, skipped, conflicts }
}

export async function suggestSlotsApi({ durationMin, fromDate, days = 7 }) {
  const params = { durationMin, days };
  if (fromDate) params.fromDate = fromDate;
  const { data } = await api.get("/planner/suggest-slots", { params });
  return data.slots; // [{ date, startTime, endTime }]
}
