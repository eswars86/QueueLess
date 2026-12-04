import { apiGet, apiPatch, apiPost } from "./client.js";

export const getCenters = () => apiGet("/api/centers");
export const generateToken = (payload) => apiPost("/api/tokens/generate", payload);
export const getTokenStatus = (tokenId) =>
  apiGet(`/api/tokens/${encodeURIComponent(tokenId)}/status`);
export const updateTokenStatus = (tokenId, payload) =>
  apiPatch(`/api/tokens/${encodeURIComponent(tokenId)}/status`, payload);
export const advanceQueue = (serviceCenterId) =>
  apiPost("/api/admin/next-customer", { serviceCenterId });
export const getAdminQueue = (serviceCenterId) =>
  apiGet(`/api/admin/queue/${encodeURIComponent(serviceCenterId)}`);
export const getAdminHistory = (serviceCenterId) =>
  apiGet(`/api/admin/queue/${encodeURIComponent(serviceCenterId)}/history`);
export const createStaff = (payload) => apiPost("/api/auth/staff", payload);
