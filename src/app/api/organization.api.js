import http from "./http";
import { filenameFromDisposition } from "@/lib/download";

const unwrap = (response) => response.data.data;

const remove = (path) => http.delete(path).then(unwrap);

export const listDepartments = (query) =>
  http.get("/departments", { params: query }).then(unwrap);

export const createDepartment = (department) =>
  http.post("/departments", department).then(unwrap);

export const updateDepartment = (id, updates) =>
  http.patch(`/departments/${id}`, updates).then(unwrap);

export const deleteDepartment = (id) => remove(`/departments/${id}`);

export const listSites = (query) =>
  http.get("/sites", { params: query }).then(unwrap);

export const createSite = (site) => http.post("/sites", site).then(unwrap);

export const updateSite = (id, updates) =>
  http.patch(`/sites/${id}`, updates).then(unwrap);

export const deleteSite = (id) => remove(`/sites/${id}`);

export const listDesignations = (query) =>
  http.get("/designations", { params: query }).then(unwrap);

export const createDesignation = (designation) =>
  http.post("/designations", designation).then(unwrap);

export const updateDesignation = (id, updates) =>
  http.patch(`/designations/${id}`, updates).then(unwrap);

export const deleteDesignation = (id) => remove(`/designations/${id}`);

export const listLeaveTypes = () =>
  http.get("/leave-types").then(unwrap);

export const createLeaveType = (leaveType) =>
  http.post("/leave-types", leaveType).then(unwrap);

export const updateLeaveType = (id, updates) =>
  http.patch(`/leave-types/${id}`, updates).then(unwrap);

export const deleteLeaveType = (id) => remove(`/leave-types/${id}`);

export const listHolidays = (query) =>
  http.get("/holidays", { params: query }).then(unwrap);

export const createHoliday = (holiday) =>
  http.post("/holidays", holiday).then(unwrap);

export const updateHoliday = (id, updates) =>
  http.patch(`/holidays/${id}`, updates).then(unwrap);

export const deleteHoliday = (id) => remove(`/holidays/${id}`);

export const listWorkSchedules = (query) =>
  http.get("/work-schedules", { params: query }).then(unwrap);

export const createWorkSchedule = (schedule) =>
  http.post("/work-schedules", schedule).then(unwrap);

export const updateWorkSchedule = (id, updates) =>
  http.patch(`/work-schedules/${id}`, updates).then(unwrap);

export const deleteWorkSchedule = (id) =>
  http.delete(`/work-schedules/${id}`).then(unwrap);

export const listHolidayCalendars = () =>
  http.get("/holidays/calendars").then(unwrap);

export const createHolidayCalendar = (calendar) =>
  http.post("/holidays/calendars", calendar).then(unwrap);

export const updateHolidayCalendar = (id, updates) =>
  http.patch(`/holidays/calendars/${id}`, updates).then(unwrap);

export const deleteHolidayCalendar = (id) =>
  http.delete(`/holidays/calendars/${id}`).then(unwrap);

export const importHolidays = (id, file) => {
  const form = new FormData();
  form.append("file", file);

  return http.post(`/holidays/calendars/${id}/import`, form).then(unwrap);
};

export const downloadHolidayTemplate = (id) =>
  http.get(`/holidays/calendars/${id}/template`, { responseType: "blob" }).then((response) => ({
    blob: response.data,
    filename: filenameFromDisposition(
      response.headers["content-disposition"],
      "holiday-calendar-template.csv"
    ),
  }));
