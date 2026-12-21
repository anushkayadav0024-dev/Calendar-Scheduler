import api from "./axios";

export async function listCategoriesApi() {
  const { data } = await api.get("/categories");
  return data.categories;
}

export async function createCategoryApi(payload) {
  const { data } = await api.post("/categories", payload);
  return data.category;
}

export async function updateCategoryApi(id, payload) {
  const { data } = await api.patch(`/categories/${id}`, payload);
  return data.category;
}

export async function deleteCategoryApi(id) {
  const { data } = await api.delete(`/categories/${id}`);
  return data;
}
