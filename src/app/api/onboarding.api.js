import http from "./http";

const unwrap = (response) => response.data.data;

export const getOnboardingTemplate = () =>
  http.get("/onboarding/template").then(unwrap);

export const saveOnboardingTemplate = (items) =>
  http.put("/onboarding/template", { items }).then(unwrap);

export const getEmployeeOnboarding = (employeeId) =>
  http.get(`/onboarding/employees/${employeeId}`).then(unwrap);

export const startEmployeeOnboarding = (employeeId) =>
  http.post(`/onboarding/employees/${employeeId}/start`).then(unwrap);

export const setOnboardingItem = (itemId, completed) =>
  http.patch(`/onboarding/items/${itemId}`, { completed }).then(unwrap);
