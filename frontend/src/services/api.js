import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

export async function fetchQuizzes() {
  const { data } = await api.get("/quizzes");
  return data;
}

export async function fetchQuiz(id) {
  const { data } = await api.get(`/quizzes/${id}`);
  return data;
}

export async function submitQuiz(id, payload) {
  const { data } = await api.post(`/quizzes/${id}/submit`, payload);
  return data;
}

export async function createQuiz(payload, adminKey) {
  const { data } = await api.post("/quizzes", payload, {
    headers: { "x-admin-key": adminKey },
  });
  return data;
}

export async function deleteQuiz(id, adminKey) {
  const { data } = await api.delete(`/quizzes/${id}`, {
    headers: { "x-admin-key": adminKey },
  });
  return data;
}

export default api;
