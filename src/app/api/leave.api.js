import http from "./http";
import { filenameFromDisposition } from "@/lib/download";

const unwrap = (response) => response.data.data;

export const getLeaveBalance = (year) =>
  http.get("/leave/balance", { params: { year } }).then(unwrap);

export const previewLeave = (request) =>
  http.post("/leave/preview", request).then(unwrap);

export const applyLeave = (request) => {
  if (!request.attachment) {
    return http.post("/leave/requests", request).then(unwrap);
  }

  const form = new FormData();
  Object.entries(request).forEach(([key, value]) => {
    if (key === "attachment" || value === undefined || value === null) return;
    form.append(key, String(value));
  });
  form.append("attachment", request.attachment);
  return http.post("/leave/requests", form).then(unwrap);
};

export const listLeaveRequests = (query) =>
  http.get("/leave/requests", { params: query }).then(unwrap);

export const cancelLeave = (id) =>
  http.patch(`/leave/requests/${id}/cancel`).then(unwrap);

export const decideLeave = (id, decision) =>
  http.patch(`/leave/requests/${id}/decision`, decision).then(unwrap);

export const getLeaveCalendar = (query) =>
  http.get("/leave/calendar", { params: query }).then(unwrap);

export const getLeaveRolloverPreview = (year) =>
  http.get("/leave/rollover/preview", { params: { year } }).then(unwrap);

export const runLeaveRollover = (year) =>
  http.post("/leave/rollover/run", { year }).then(unwrap);

export const downloadLeaveAttachment = (id) =>
  http.get(`/leave/requests/${id}/attachment`, { responseType: "blob" }).then((response) => ({
    blob: response.data,
    filename: filenameFromDisposition(
      response.headers["content-disposition"],
      "leave-attachment"
    ),
  }));
