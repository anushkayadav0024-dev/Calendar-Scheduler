import api from "./axios";

// Unwrap { eventTypes: [...] } and { eventType: {...} } from the backend responses

export async function listEventTypesApi() {
  const { data } = await api.get("/event-types");
  return data.eventTypes;
}

export async function createEventTypeApi(payload) {
  const { data } = await api.post("/event-types", payload);
  return data.eventType;
}

export async function updateEventTypeApi(id, payload) {
  const { data } = await api.patch(`/event-types/${id}`, payload);
  return data.eventType;
}

export async function deleteEventTypeApi(id) {
  const { data } = await api.delete(`/event-types/${id}`);
  return data;
}
