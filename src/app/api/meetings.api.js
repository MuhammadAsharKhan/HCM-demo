import http from "./http";

const unwrap = (response) => response.data.data;

export const listMeetings = (query) =>
  http.get("/meetings", { params: query }).then(unwrap);

export const getMeeting = (id) =>
  http.get(`/meetings/${id}`).then(unwrap);

export const createMeeting = (meeting) =>
  http.post("/meetings", meeting).then(unwrap);

export const updateMeeting = (id, meeting) =>
  http.patch(`/meetings/${id}`, meeting).then(unwrap);

export const cancelMeeting = (id, reason) =>
  http.post(`/meetings/${id}/cancel`, { reason }).then(unwrap);

export const endMeeting = (id) =>
  http.post(`/meetings/${id}/end`).then(unwrap);

export const rsvpMeeting = (id, response) =>
  http.post(`/meetings/${id}/rsvp`, { response }).then(unwrap);

export const joinMeeting = (id) =>
  http.post(`/meetings/${id}/join`).then(unwrap);

export const leaveMeeting = (id) =>
  http.post(`/meetings/${id}/leave`).then(unwrap);

export const getMeetingSummary = () =>
  http.get("/meetings/summary").then(unwrap);

export const previewMeetingAudience = (audience) =>
  http.post("/meetings/audience-preview", audience).then(unwrap);

export const listMeetingInvitees = (query) =>
  http.get("/meetings/invitees", { params: query }).then(unwrap);

export const downloadMeetingCalendar = (id) =>
  http.get(`/meetings/${id}/calendar.ics`, { responseType: "blob" });
