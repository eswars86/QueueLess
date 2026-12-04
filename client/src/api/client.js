import axios from "axios";

const configuredApiUrl = (
  import.meta.env.VITE_API_URL
  || import.meta.env.VITE_API_BASE_URL
);
const productionApiUrl = "https://queueless-backend-bb76.onrender.com";
const isLocalApiUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(?:\/|$)/i.test(
  configuredApiUrl || ""
);

export const API_BASE_URL = (
  import.meta.env.PROD
    ? (!configuredApiUrl || isLocalApiUrl ? productionApiUrl : configuredApiUrl)
    : configuredApiUrl || "http://localhost:5000"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { Accept: "application/json" },
});

client.interceptors.request.use((config) => {
  const token = window.localStorage.getItem("queueless_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function apiRequest(path, { method = "GET", body, signal, token } = {}) {
  try {
    const response = await client.request({
      url: path,
      method,
      data: body,
      signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    return response.data;
  } catch (error) {
    if (axios.isCancel(error)) throw error;
    if (error.response) {
      const { data, status } = error.response;
      const message = typeof data?.message === "string"
        ? data.message
        : status >= 500
          ? "The server is temporarily unavailable. Please try again."
          : "The request could not be completed.";
      throw new ApiError(message, status, data);
    }
    if (error.code === "ECONNABORTED") {
      throw new ApiError("The server took too long to respond. Please try again.");
    }
    throw new ApiError(
      `Can't reach the QueueLess API at ${API_BASE_URL}. Start the backend and check its MongoDB connection.`
    );
  }
}

export const apiGet = (path, options) => apiRequest(path, options);
export const apiPost = (path, body) => apiRequest(path, { method: "POST", body });
export const apiPatch = (path, body) => apiRequest(path, { method: "PATCH", body });
