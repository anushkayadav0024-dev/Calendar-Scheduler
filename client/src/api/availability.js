import api from "./axios";

export async function getAvailabilityApi() {
  const { data } = await api.get("/availability");
  return data.rules;
}

export async function saveAvailabilityApi(rules) {
  const { data } = await api.put("/availability", { rules });
  return data.rules;
}

export async function listOverridesApi() {
  const { data } = await api.get("/availability/overrides");
  return data.overrides;
}

export async function createOverrideApi(payload) {
  const { data } = await api.post("/availability/overrides", payload);
  return data.override;
}

export async function deleteOverrideApi(id) {
  const { data } = await api.delete(`/availability/overrides/${id}`);
  return data;
}

export async function getAvailabilityWindowsApi({ from, to }) {
  const { data } = await api.get("/availability/windows", {
    params: { from, to },
  });
  return data.days; // [{ date, windows: [{ startTime, endTime }] }]
}
