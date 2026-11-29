import { getActiveLanguage, translateFor } from "../i18n/translate.js";

const NETWORK_MESSAGE =
  "This is the demo version. The full product includes this feature.";
const RATE_LIMIT_MESSAGE = "Too many requests. Try again in a minute.";
const UNEXPECTED_MESSAGE =
  "This is the demo version. The full product includes this feature.";
const SAFE_REQUEST_ID = /^[A-Za-z0-9-]{6,128}$/;

const safeReference = (requestId) =>
  typeof requestId === "string" && SAFE_REQUEST_ID.test(requestId)
    ? requestId.slice(0, 8)
    : "";

const STATUS_KEYS = {
  400: "VALIDATION",
  401: "SESSION_EXPIRED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  429: "RATE_LIMIT",
};

const localizedError = (error, fallback) => {
  const language = getActiveLanguage();

  // A demo build answers some features with this code instead of failing. It
  // reads as a plain sentence in both languages.
  if (error?.response?.data?.code === "DEMO_UNSUPPORTED") {
    // The demo sends the friendly sentence in the active language; fall back to
    // the catalog if an older answer has no message.
    return (
      error.response.data.message ||
      translateFor(language, "errors.DEMO_UNSUPPORTED")
    );
  }

  if (language !== "ar") {
    if (!error?.response) return NETWORK_MESSAGE;
    const { status, data } = error.response;
    if (status >= 500) return UNEXPECTED_MESSAGE;
    if (status === 429) return data?.message || RATE_LIMIT_MESSAGE;
    if (data?.message) return data.message;
    return fallback;
  }

  if (!error?.response) return translateFor(language, "errors.NETWORK");
  const { status, data } = error.response;
  const code = String(data?.code || "");
  if (code) {
    const known = translateFor(language, `errors.${code}`, "");
    if (known) return known;
  }
  if (status >= 500) return translateFor(language, "errors.UNKNOWN");
  const statusKey = STATUS_KEYS[status];
  if (statusKey) return translateFor(language, `errors.${statusKey}`);
  return translateFor(language, "errors.UNKNOWN");
};

export const getErrorMessage = (
  error,
  fallback = "This is the demo version. The full product includes this feature."
) =>
  localizedError(error, fallback);

// Only an unexpected failure needs a support reference. Expected errors stay
// plain sentences with no status code or request id.
export const getErrorReference = (error) => {
  const status = error?.response?.status;
  if (!status || status < 500) return "";
  return safeReference(error.response?.data?.requestId);
};

// One failure, one value: a screen cannot pair a message with another
// request's reference.
export const describeError = (error) => ({
  message: getErrorMessage(error),
  reference: getErrorReference(error),
});

export const getFieldErrors = (error) => {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};

  return list.reduce((fields, fieldError) => {
    if (fieldError?.field && !fields[fieldError.field]) {
      fields[fieldError.field] = fieldError.message;
    }
    return fields;
  }, {});
};