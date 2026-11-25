import http from "./http";

const unwrap = (response) => response.data.data;

export const getSetupStatus = () => http.get("/setup/status").then(unwrap);

// Public brand values that do not depend on the setup status endpoint. Used as
// a fallback so the sign-in screen still shows the company mark and colour.
export const getPublicBranding = () =>
  http.get("/company/branding").then(unwrap);

export const completeSetup = (companySetup) =>
  http.post("/setup", companySetup).then(unwrap);
