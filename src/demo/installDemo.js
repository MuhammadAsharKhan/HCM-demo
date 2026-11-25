// Wires the demo adapter onto the shared axios instance. Imported only when the
// build flag is on, so a normal build never loads it.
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
