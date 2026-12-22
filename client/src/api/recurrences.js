import api from "./axios";

export async function listRecurrencesApi() {
  const { data } = await api.get("/recurrences");
  return data.recurrences;
}

export async function createRecurrenceApi(payload) {
  const { data } = await api.post("/recurrences", payload);
  return data; // { recurrence, generatedCount, conflictsCount }
}

export async function updateRecurrenceApi(id, payload) {
  const { data } = await api.patch(`/recurrences/${id}`, payload);
  return data; // { recurrence, generatedCount, conflictsCount }
}

export async function deleteRecurrenceApi(id) {
  const { data } = await api.delete(`/recurrences/${id}`);
  return data;
}
