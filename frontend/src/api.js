import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("hms_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    const isAuthCall = url.includes("/auth/login") || url.includes("/auth/register");

    if (error.response?.status === 401 && !isAuthCall) {
      window.dispatchEvent(new Event("hms:unauthorized"));
    }

    return Promise.reject(error);
  }
);

/** Turn any axios error into a readable message. */
export function errMsg(error, fallback = "Something went wrong. Please try again.") {
  const data = error?.response?.data;

  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors.map((e) => e.message).join(". ");
  }

  if (data?.message) return data.message;

  if (error?.request && !error?.response) {
    return "Cannot reach the server. Please check that the backend is running.";
  }

  // Plain Error thrown by our own code
  if (error instanceof Error && !error.isAxiosError && error.message) {
    return error.message;
  }

  return fallback;
}

export default api;
