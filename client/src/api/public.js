import api from "./axios";

export async function getPublicProfileApi(username) {
  const { data } = await api.get(`/public/${encodeURIComponent(username)}`);
  return data; // { host, eventTypes }
}

export async function getPublicEventTypeApi(username, slug) {
  const { data } = await api.get(
    `/public/${encodeURIComponent(username)}/${encodeURIComponent(slug)}`
  );
  return data; // { host, eventType }
}
