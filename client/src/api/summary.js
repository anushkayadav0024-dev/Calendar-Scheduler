import api from "./axios";

export async function getWeekSummaryApi(date) {
  const params = date ? { date } : {};
  const { data } = await api.get("/summary/week", { params });
  return data;
}
