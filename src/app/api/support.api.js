import http from "./http";

const unwrap = (response) => response.data.data;

export const getSupport = () => http.get("/support").then(unwrap);

export const getPlatformSupport = () =>
  http.get("/platform/support").then(unwrap);

export const updatePlatformSupport = (payload) =>
  http.patch("/platform/support", payload).then(unwrap);
