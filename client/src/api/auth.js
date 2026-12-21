import api from "./axios";

export async function registerApi(payload) {
  const { data } = await api.post("/auth/register", payload);
  return data; // { token, user }
}

export async function loginApi(payload) {
  const { data } = await api.post("/auth/login", payload);
  return data; // { token, user }
}

export async function getMeApi() {
  const { data } = await api.get("/auth/me");
  return data; // { user }
}

export async function updateMeApi(payload) {
  const { data } = await api.patch("/auth/me", payload);
  return data; // { user }
}
