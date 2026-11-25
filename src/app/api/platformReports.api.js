import http from "./http";

const unwrap = (response) => response.data.data;

export const listPlatformReports = (params) =>
  http.get("/platform/reports", { params }).then(unwrap);

export const getPlatformReportSummary = () =>
  http.get("/platform/reports/summary").then(unwrap);

export const getPlatformReport = (id) =>
  http.get(`/platform/reports/${id}`).then(unwrap);

export const updatePlatformReport = (id, payload) =>
  http.patch(`/platform/reports/${id}`, payload).then(unwrap);

export const replyToPlatformReport = (id, payload) =>
  http.post(`/platform/reports/${id}/replies`, payload).then(unwrap);

export const deletePlatformReport = (id) =>
  http.delete(`/platform/reports/${id}`).then(unwrap);

export const getPlatformReportScreenshot = (id) =>
  http.get(`/platform/reports/${id}/screenshot`, { responseType: "blob" })
    .then((response) => response.data);

export const exportPlatformReports = (params) =>
  http.get("/platform/reports/export", { params, responseType: "blob" })
    .then((response) => response.data);
