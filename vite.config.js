import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// src/app is a copy of MAIN/client/src, produced by `npm run sync:ui`. src/demo
// is this repository's own code and is never overwritten by the sync. The
// aliases below are the whole difference between the demo and the real client:
// the API client is replaced by the mock-backed one, and the sign-in page is
// replaced by the three-role demo login.
const resolvePath = (path) =>
  fileURLToPath(new URL(path, import.meta.url)).replace(/\\/g, "/");

const app = resolvePath("./src/app");
const demo = resolvePath("./src/demo");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@\/pages\/Login(\.jsx)?$/, replacement: `${demo}/Login.jsx` },
      { find: /^@\/components\/demo\//, replacement: `${demo}/components/` },
      { find: /^@\/api\/demoExports\.api$/, replacement: `${demo}/demoExports.api.js` },
      // The demo stubs face enrolment: no model is imported or fetched, and the
      // screens show the demo's "not available here" sentence instead.
      { find: /^@\/lib\/faceModels$/, replacement: `${demo}/faceModels.js` },
      // The real meeting room injects an external provider script; the demo has
      // no backend and must not call another host, so it answers with the demo
      // sentence instead.
      { find: /^@\/lib\/meetingProvider$/, replacement: `${demo}/meetingProvider.js` },
      { find: /^@\/demo\//, replacement: `${demo}/` },
      { find: /^@\//, replacement: `${app}/` },
    ],
  },
  build: {
    target: "es2020",
    sourcemap: false,
    chunkSizeWarningLimit: 1400,
  },
  server: { port: 5273, strictPort: true },
  preview: { port: 4273, strictPort: true },
});
