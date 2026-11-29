// Demo build only: face enrolment and camera matching are full-product
// features, so this module never imports @vladmandic/face-api and never
// requests a model file. vite.config.js aliases `@/lib/faceModels` here and scripts/sync-ui.mjs
// stops public/models from being copied, so both survive the next `sync:ui`.
import { demoUnsupportedError } from "./unavailable.js";

// The loaders return a rejected promise, exactly like a failed model fetch, so
// the hooks' allSettled branch shows the friendly sentence instead of raising an
// unhandled rejection.
const unavailable = () => Promise.reject(demoUnsupportedError("faceModels"));

export const loadDetector = unavailable;
export const loadRecognition = unavailable;
export const detectorOptions = () => {
  throw demoUnsupportedError("faceModels");
};
