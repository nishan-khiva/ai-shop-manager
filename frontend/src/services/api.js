
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000",
  timeout: 60000,
  headers: {
    "Content-Type": "application/json",
  },
});

export const sendAIMessage = async (message, history = [], pendingAction = null) => {
  const response = await api.post("/api/ai/chat", {
    message,
    history,
    pendingAction,
  });

  return response.data;
};

export default api;
