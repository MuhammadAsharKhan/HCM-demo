import http from "./http";
import { reportRequestBody } from "@/lib/reportForm";

const unwrap = (response) => response.data.data;

export const createReport = (payload) => {
  // The server's JSON schema is strict and accepts a screenshot only as the
  // multipart file, so the plain body must never carry that key.
  const body = reportRequestBody(payload);

  if (payload.screenshot) {
    const form = new FormData();
    for (const [key, value] of Object.entries(body)) {
      form.append(
        key,
        key === "context" ? JSON.stringify(value) : value
      );
    }
    form.append("screenshot", payload.screenshot);
    return http.post("/reports", form).then(unwrap);
  }

  return http.post("/reports", body).then(unwrap);
};

export const listMyReports = (params) =>
  http.get("/reports/mine", { params }).then(unwrap);

export const getMyReport = (id) =>
  http.get(`/reports/mine/${id}`).then(unwrap);

export const replyToMyReport = (id, text) =>
  http.post(`/reports/mine/${id}/replies`, { text }).then(unwrap);

export const markMyReportSeen = (id) =>
  http.post(`/reports/mine/${id}/seen`).then(unwrap);

export const getMyReportUnreadCount = () =>
  http.get("/reports/mine/unread-count").then(unwrap);
