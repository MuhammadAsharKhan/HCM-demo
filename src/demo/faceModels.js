// Demo build only: face enrolment and camera matching need the live service, so
// this module never imports @vladmandic/face-api and never requests a model
// file. vite.config.js aliases `@/lib/faceModels` here and scripts/sync-ui.mjs
// stops public/models from being copied, so both survive the next `sync:ui`.
import { demoUnsupportedError } from "./unavailable.js";

const unavailable = () => {
  throw demoUnsupportedError("faceModels");
};

export const loadDetector = unavailable;
export const loadRecognition = unavailable;
export const detectorOptions = unavailable;
