export const DASHBOARD_PATH = "/dashboard";
const PLATFORM_PATH = "/platform";

export const homePathForRole = (role) =>
  role === "superadmin" ? PLATFORM_PATH : DASHBOARD_PATH;
export const CHANGE_PASSWORD_PATH = "/change-password";
export const LOGIN_PATH = "/login";
export const CONSENT_PATH = "/consent";
export const SECURITY_PATH = "/me/security";

export const redirectPath = (location, fallback = DASHBOARD_PATH) => {
  const from = location?.state?.from;

  if (!from?.pathname) return fallback;

  return `${from.pathname}${from.search || ""}${from.hash || ""}`;
};
