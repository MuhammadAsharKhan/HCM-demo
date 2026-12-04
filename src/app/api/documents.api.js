import http from "./http";
import { filenameFromDisposition } from "@/lib/download";

const unwrap = (response) => response.data.data;

export const listDocuments = (employeeId) =>
  http.get("/documents", { params: { employeeId } }).then(unwrap);

export const getDocument = (id) =>
  http.get(`/documents/${id}`).then(unwrap);

export const createDocument = (document) =>
  http.post("/documents", document).then(unwrap);

export const updateDocument = (id, updates) =>
  http.patch(`/documents/${id}`, updates).then(unwrap);

export const deleteDocument = (id) =>
  http.delete(`/documents/${id}`).then(unwrap);

export const getExpiring = (query) =>
  http.get("/expiring", { params: query }).then(unwrap);

export const exportExpiring = (query) =>
  http.get("/expiring/export", { params: query, responseType: "blob" }).then((response) => ({
      blob: response.data,
      filename: filenameFromDisposition(
        response.headers["content-disposition"],
        "expiring-documents.csv"
      ),
    }));
