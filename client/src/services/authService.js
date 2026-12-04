import { apiRequest } from "../api/client.js";

const TOKEN_KEY = "queueless_token";

function saveToken(token) {
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function getSavedToken() {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function clearSavedToken() {
  window.localStorage.removeItem(TOKEN_KEY);
}

export async function register({ name, email, password }) {
  return apiRequest("/api/auth/register", {
    method: "POST",
    body: { name, email, password },
  });
}

export async function login({ email, password }) {
  const response = await apiRequest("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });

  if (!response.token || !response.user?.id || !response.user?.role) {
    throw new Error("The server returned an incomplete login response.");
  }

  saveToken(response.token);
  return response.user;
}

export async function getCurrentUser(token) {
  const response = await apiRequest("/api/auth/protected", { token });
  if (!response.user?.id || !response.user?.role) {
    throw new Error("The server returned an incomplete session response.");
  }
  return response.user;
}
