import http from "./http";

const unwrap = (response) => response.data.data;

export const getLegalPage = (slug) =>
  http.get(`/legal/${slug}`).then(unwrap);

export const getPlatformLegalPages = () =>
  http.get("/platform/legal").then(unwrap);

export const savePlatformLegalPage = (slug, page) =>
  http.put(`/platform/legal/${slug}`, page).then(unwrap);

export const publishPlatformLegalPage = (slug) =>
  http.post(`/platform/legal/${slug}/publish`).then(unwrap);

export const getCompanyData = () => http.get("/platform/company").then(unwrap);

export const saveHostingRegion = (hostingRegion) =>
  http.patch("/platform/company", { hostingRegion }).then(unwrap);
