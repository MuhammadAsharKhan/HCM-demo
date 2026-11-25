import http from "./http";
import { filenameFromDisposition } from "@/lib/download";

const unwrap = (response) => response.data.data;

export const listPayrollRuns = (query) =>
  http.get("/payroll/runs", { params: query }).then(unwrap);

export const getPayrollRun = (id) => http.get(`/payroll/runs/${id}`).then(unwrap);

export const createPayrollRun = (month) =>
  http.post("/payroll/runs", { month }).then(unwrap);

export const approvePayrollRun = (id) =>
  http.post(`/payroll/runs/${id}/approve`).then(unwrap);

export const finalizePayrollRun = (id) =>
  http.post(`/payroll/runs/${id}/finalize`).then(unwrap);

export const listMyPayslips = () =>
  http.get("/payroll/payslips/me").then(unwrap);

export const previewPayrollPayslip = (employeeId, month) =>
  http.get("/payroll/preview", { params: { employeeId, month } }).then(unwrap);

export const downloadPayrollRegister = (id, month) =>
  http.get(`/payroll/runs/${id}/register`, { responseType: "blob" }).then((response) => ({
    blob: response.data,
    filename: filenameFromDisposition(
      response.headers["content-disposition"],
      `payroll-register-${month || id}.csv`
    ),
  }));

export const getPayrollRules = () =>
  http.get("/payroll/rules").then(unwrap);

export const updatePayrollRuleSettings = (body) =>
  http.patch("/payroll/rules/settings", body).then(unwrap);

export const applyPayrollPreset = (presetCode) =>
  http.post("/payroll/rules/preset", { presetCode }).then(unwrap);

export const replacePayrollRules = (body) =>
  http.put("/payroll/rules", body).then(unwrap);

export const importPayrollRules = (body) =>
  http.post("/payroll/rules/import", body).then(unwrap);

export const confirmPayrollRules = () =>
  http.post("/payroll/rules/confirm").then(unwrap);
