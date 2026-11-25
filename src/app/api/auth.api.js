import http, { refreshSession } from "./http";

const unwrap = (response) => response.data.data;

export const login = (credentials) =>
  http.post("/auth/login", credentials).then(unwrap);

export const logout = () => http.post("/auth/logout").then(unwrap);

export const refresh = () => refreshSession();

export const getMe = () => http.get("/auth/me").then(unwrap);

export const getCompany = () => http.get("/auth/company").then(unwrap);

export const changePassword = (passwordChange) =>
  http.post("/auth/change-password", passwordChange).then(unwrap);

export const forgotPassword = (email) =>
  http.post("/auth/forgot-password", { email }).then(unwrap);

export const verifyOtp = (verification) =>
  http.post("/auth/verify-otp", verification).then(unwrap);

export const resetPassword = (passwordReset) =>
  http.post("/auth/reset-password", passwordReset).then(unwrap);

export const getInvitation = (token) =>
  http.get(`/auth/invitation/${encodeURIComponent(token)}`).then(unwrap);

export const acceptInvitation = (invitation) =>
  http.post("/auth/invitation/accept", invitation).then(unwrap);

export const verifyTwoFactor = (verification) =>
  http.post("/auth/2fa/verify", verification).then(unwrap);

export const setupTwoFactor = () =>
  http.post("/auth/2fa/setup").then(unwrap);

export const enableTwoFactor = (code) =>
  http.post("/auth/2fa/enable", { code }).then(unwrap);

export const disableTwoFactor = (code) =>
  http.post("/auth/2fa/disable", { code }).then(unwrap);

export const getSessions = () => http.get("/auth/sessions").then(unwrap);

export const revokeSession = (id) =>
  http.delete(`/auth/sessions/${id}`).then(unwrap);

export const logoutAll = () =>
  http.post("/auth/sessions/logout-all").then(unwrap);

export const acceptPrivacy = () =>
  http.post("/auth/privacy/accept").then(unwrap);
