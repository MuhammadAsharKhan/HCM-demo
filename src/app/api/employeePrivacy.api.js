import http from "./http";
import { filenameFromDisposition, saveBlob } from "@/lib/download";

export const exportEmployeeData = async (id, format = "json") => {
  const response =
    format === "pdf"
      ? await http.get(`/employee-privacy/${id}/data-export/pdf`, {
          responseType: "blob",
        })
      : await http.get(`/employee-privacy/${id}/data-export`, {
          responseType: "blob",
        });
  const filename = filenameFromDisposition(
    response.headers["content-disposition"],
    format === "pdf" ? "employee-data.pdf" : "employee-data.json"
  );
  saveBlob(response.data, filename);
};

export const eraseEmployee = (id) =>
  http.post(`/employee-privacy/${id}/erase`).then((response) => response.data.data);
