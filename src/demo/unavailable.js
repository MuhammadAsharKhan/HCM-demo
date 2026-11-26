// The demo's "not available here" messages.
//
// Every feature that needs a real backend answers with one short sentence that
// says what the live product would do there, in the language the page is using.
// The client shows this text as-is (see the DEMO_UNSUPPORTED branch in
// lib/errors.js, applied by scripts/wiring.mjs), so nothing reads like a crash.
import { getActiveLanguage } from "../app/i18n/translate.js";

export const UNAVAILABLE = {
  faceModels: {
    en: "Face enrolment needs the live service. In the full product your camera creates a private template here.",
    ar: "تسجيل الوجه يحتاج إلى الخدمة الكاملة؛ في النسخة الكاملة تنشئ الكاميرا قالبًا خاصًا هنا.",
  },
};

const FALLBACK = {
  en: "In the live product, this feature is available here.",
  ar: "في النسخة الكاملة، تتوفّر هذه الميزة هنا.",
};

export const unavailableMessage = (feature) => {
  const entry = UNAVAILABLE[feature] ?? FALLBACK;
  return getActiveLanguage() === "ar" ? entry.ar : entry.en;
};

// The same shape an axios failure has, so getErrorMessage can localize it
// exactly like an answer from the mock API.
export const demoUnsupportedError = (feature) => {
  const message = unavailableMessage(feature);
  return Object.assign(new Error(message), {
    response: {
      status: 400,
      data: {
        success: false,
        code: "DEMO_UNSUPPORTED",
        feature,
        message,
      },
    },
  });
};
