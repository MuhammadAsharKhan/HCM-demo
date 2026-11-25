import http from "./http";

const unwrap = (response) => response.data.data;

export const getPlatformOverview = () =>
  http.get("/platform/overview").then(unwrap);

export const getPlatformAiSettings = () =>
  http.get("/platform/ai/settings").then(unwrap);

export const updatePlatformAiSettings = (payload) =>
  http.patch("/platform/ai/settings", payload).then(unwrap);

export const saveProviderKey = (provider, key) =>
  http.put(`/platform/ai/keys/${provider}`, { key }).then(unwrap);

export const removeProviderKey = (provider) =>
  http.delete(`/platform/ai/keys/${provider}`).then(unwrap);

export const testAiConnection = (provider) =>
  http.post("/platform/ai/test", provider ? { provider } : {}).then(unwrap);

export const getAiUsage = (params) =>
  http.get("/platform/ai/usage", { params }).then(unwrap);

export const getUnreadCount = () =>
  http.get("/platform/notifications/unread-count").then(unwrap);

export const listNotifications = (params) =>
  http.get("/platform/notifications", { params }).then(unwrap);

export const markNotificationRead = (id) =>
  http.patch(`/platform/notifications/${id}/read`).then(unwrap);

export const markAllNotificationsRead = () =>
  http.post("/platform/notifications/read-all").then(unwrap);

export const resetPlatformTwoFactor = (userId) =>
  http.post("/platform/security/reset-2fa", { userId }).then(unwrap);

export const exportAiUsage = (params) =>
  http.get("/platform/ai/usage/export", { params, responseType: "blob" }).then(
    (response) => response.data
  );
