// Demo-owned reads for the operations screens (sites, documents, roster,
// onboarding, monthly reports). They go through the same mock-backed client as
// the copied screens, so no request ever leaves the page.
import http from "@/api/http";

const unwrap = (response) => response.data.data;

export const getSites = (params) => http.get("/sites", { params }).then(unwrap);

export const getExpiringDocuments = (params) =>
  http.get("/documents/expiring", { params }).then(unwrap);

export const getRoster = (params) =>
  http.get("/roster", { params }).then(unwrap);

export const getOnboarding = () =>
  http.get("/onboarding").then(unwrap);

export const getMonthlyReports = (params) =>
  http.get("/monthly-reports", { params }).then(unwrap);
