import http from "./http";

const unwrap = (response) => response.data.data;

export const listMeetingRequests = (query) =>
  http.get("/meeting-requests", { params: query }).then(unwrap);

export const createMeetingRequest = (request) =>
  http.post("/meeting-requests", request).then(unwrap);

export const cancelMeetingRequest = (id) =>
  http.patch(`/meeting-requests/${id}/cancel`).then(unwrap);

export const acceptMeetingRequest = (id, meeting) =>
  http.post(`/meeting-requests/${id}/accept`, meeting).then(unwrap);

export const declineMeetingRequest = (id, comment) =>
  http.post(`/meeting-requests/${id}/decline`, { comment }).then(unwrap);
