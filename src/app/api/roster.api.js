import http from "./http";

const unwrap = (response) => response.data.data;

export const listShifts = (query = {}) =>
  http.get("/shifts", { params: query }).then(unwrap);

export const getShiftSuggestions = () =>
  http.get("/shifts/suggestions").then(unwrap);

export const acceptShiftSuggestions = (names) =>
  http.post("/shifts/suggestions", { names }).then(unwrap);

export const createShift = (shift) => http.post("/shifts", shift).then(unwrap);

export const updateShift = (id, updates) =>
  http.patch(`/shifts/${id}`, updates).then(unwrap);

export const getRoster = (query = {}) =>
  http.get("/roster", { params: query }).then(unwrap);

export const saveRoster = (weekStart, cells) =>
  http.put("/roster", { weekStart, cells }).then(unwrap);

export const copyPreviousWeek = (query = {}) =>
  http.post("/roster/copy-last-week", query).then(unwrap);

export const getMyWeek = (query = {}) =>
  http.get("/roster/me", { params: query }).then(unwrap);
