// Wires the demo adapter onto the shared axios instance. This repository is the
// demo, so main.jsx imports it on every build; the real client build never
// contains this module.
import http from "@/api/http";
import { demoAdapter } from "./mockApi.js";
import { getDemoDb } from "./store.js";

export const installDemoApi = () => {
  // Seed the browser storage before the first request so every screen has data.
  getDemoDb();
  http.defaults.adapter = demoAdapter;
  // A visible marker for the QA harness and for the curious.
  window.__HCM_DEMO__ = true;
  return http;
};
