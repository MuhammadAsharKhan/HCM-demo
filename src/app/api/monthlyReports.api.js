import http from "./http";
import { filenameFromDisposition } from "@/lib/download";

const unwrap = (response) => response.data.data;

const exportFile = (response, fallback) => ({
  blob: response.data,
  filename: filenameFromDisposition(
    response.headers["content-disposition"],
    fallback
  ),
});

const csvOptions = (query) => ({ params: query, responseType: "blob" });

export const getAttendanceReport = (query) =>
  http.get("/monthly-reports/attendance", { params: query }).then(unwrap);

export const getSiteAttendanceReport = (query) =>
  http.get("/monthly-reports/sites", { params: query }).then(unwrap);

export const getPayrollReport = (query) =>
  http.get("/monthly-reports/payroll", { params: query }).then(unwrap);

export const exportAttendanceReport = (query) =>
  http.get("/monthly-reports/attendance/export", csvOptions(query)).then(
    (response) =>
      exportFile(response, `attendance-summary-${query.month}.csv`)
  );

export const exportSiteAttendanceReport = (query) =>
  http.get("/monthly-reports/sites/export", csvOptions(query)).then(
    (response) =>
      exportFile(response, `attendance-by-site-${query.month}.csv`)
  );

export const exportPayrollReport = (query) =>
  http.get("/monthly-reports/payroll/export", csvOptions(query)).then(
    (response) =>
      exportFile(response, `payroll-summary-${query.month}.csv`)
  );
