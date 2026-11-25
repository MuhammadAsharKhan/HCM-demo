import http from "./http";
import { filenameFromDisposition } from "@/lib/download";

export const downloadPayslipPdf = (id, month) =>
  http.get(`/payroll/payslips/${id}/pdf`, { responseType: "blob" }).then((response) => ({
    blob: response.data,
    filename: filenameFromDisposition(
      response.headers["content-disposition"],
      `payslip-${month || id}.pdf`
    ),
  }));

export const createPayslipDownloadLink = (id) =>
  http.post(`/payroll/payslips/${id}/download-link`).then((response) => response.data.data);
