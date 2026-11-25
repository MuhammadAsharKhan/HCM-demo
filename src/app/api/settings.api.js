import http from "./http";

const unwrap = (response) => response.data.data;

export const getSettings = () => http.get("/settings").then(unwrap);

export const updateSettings = (settingsUpdates) =>
  http.patch("/settings", settingsUpdates).then((response) => {
    window.dispatchEvent(new Event("company:changed"));
    return unwrap(response);
  });

export const getDataHosting = () =>
  http.get("/settings/data-hosting").then(unwrap);

export const previewRetention = () =>
  http.get("/retention/preview").then(unwrap);

export const runRetention = () =>
  http.post("/retention/run").then(unwrap);
