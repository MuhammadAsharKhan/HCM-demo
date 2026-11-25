import http from "@/api/http";
import { filenameFromDisposition } from "@/lib/download";

const download = (path, params, fallback) =>
  http.get(path, { params, responseType: "blob" }).then((response) => ({
    blob: response.data,
    filename: filenameFromDisposition(response.headers["content-disposition"], fallback),
  }));

// Demo-only routes: these downloads are built by the in-browser mock.
export const downloadPayrollSummary = (id, month) =>
  download(`/payroll/runs/${id}/summary`, undefined, `demo-payroll-summary-${month}.csv`);

export const downloadBankTransferSample = (id, month) =>
  download(
    `/payroll/runs/${id}/bank-file`,
    undefined,
    `demo-bank-transfer-sample-${month}.csv`
  );

export const downloadAttendanceCsv = (from, to) =>
  download("/attendance/export", { from, to }, "demo-attendance.csv");

export const downloadLeaveCsv = (from, to) =>
  download("/leave/export", { from, to }, "demo-leave.csv");
