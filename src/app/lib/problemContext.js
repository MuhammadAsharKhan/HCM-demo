const MAX_ITEMS = 5;
const APP_VERSION = "1.0.0";

const captured = { errors: [], failedRequests: [] };
let installed = false;
let cleanup = null;

const clean = (value, maxLength) =>
  String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);

const maskText = (value, maxLength = 300) =>
  clean(value, 4000)
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [redacted]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/\b(?:\+?\d[\d\s().-]{7,}\d)\b/g, "[number]")
    .replace(/\b[A-Za-z0-9_-]{32,}\b/g, "[redacted]")
    .replace(/\b\d{6,}\b/g, "[number]")
    .slice(0, maxLength);

export const maskClientPath = (value) => {
  const source = String(value ?? "").trim();
  const path = source
    .replace(/^https?:\/\/[^/]+/i, "")
    .split(/[?#]/)[0]
    .replace(/[0-9a-f]{24}/gi, ":id")
    .replace(/\/\d+(?=\/|$)/g, "/:id");

  return (path.startsWith("/") ? path : "/").slice(0, 300);
};

export const recordProblemError = ({ message, source, line } = {}) => {
  captured.errors.push({
    message: maskText(message, 300),
    source: maskClientPath(source),
    line: Math.max(0, Math.round(Number(line) || 0)),
    time: new Date().toISOString(),
  });
  captured.errors = captured.errors.slice(-MAX_ITEMS);
};

export const recordFailedRequest = ({ method, url, status } = {}) => {
  const statusCode = Number(status) || 0;
  if (statusCode < 400 || statusCode === 401) return;

  captured.failedRequests.push({
    method: clean(method || "GET", 8).toUpperCase(),
    path: maskClientPath(url),
    status: statusCode,
    time: new Date().toISOString(),
  });
  captured.failedRequests = captured.failedRequests.slice(-MAX_ITEMS);
};

export const readProblemContext = () => ({
  errors: [...captured.errors],
  failedRequests: [...captured.failedRequests],
});

export const clearProblemContext = () => {
  captured.errors = [];
  captured.failedRequests = [];
};

export const installProblemContext = () => {
  if (installed || typeof window === "undefined") return () => {};
  installed = true;

  const onError = (event) => {
    recordProblemError({
      message: event.message,
      source: event.filename,
      line: event.lineno,
    });
  };

  const onRejection = (event) => {
    const reason = event.reason;
    recordProblemError({
      message: reason?.message || reason,
      source: window.location.pathname,
      line: 0,
    });
  };

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  cleanup = () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    installed = false;
    cleanup = null;
  };

  return cleanup;
};

const themeNow = () =>
  typeof document !== "undefined" &&
  document.documentElement.classList.contains("dark")
    ? "dark"
    : "light";

export const buildReportContext = ({
  route,
  includeTechnical,
  captured: values = readProblemContext(),
  extraError = "",
} = {}) => {
  const path =
    typeof route === "string"
      ? route
      : typeof window !== "undefined"
        ? window.location.pathname
        : "/";
  const base = { route: maskClientPath(path) };
  if (!includeTechnical) return base;

  const errors = [...values.errors];
  if (extraError) {
    errors.unshift({
      message: maskText(extraError, 300),
      source: base.route,
      line: 0,
      time: new Date().toISOString(),
    });
  }

  return {
    ...base,
    appVersion: APP_VERSION,
    theme: themeNow(),
    viewport: {
      w: typeof window !== "undefined" ? window.innerWidth : 0,
      h: typeof window !== "undefined" ? window.innerHeight : 0,
    },
    userAgent:
      typeof navigator !== "undefined" ? clean(navigator.userAgent, 200) : "",
    online:
      typeof navigator !== "undefined" ? navigator.onLine !== false : false,
    timezone:
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone || ""
        : "",
    capturedErrors: errors.slice(0, MAX_ITEMS),
    failedRequests: values.failedRequests.slice(0, MAX_ITEMS),
  };
};

export const errorReportDraft = (error) => ({
  type: "error",
  title: "Something went wrong",
  errorMessage: maskText(error?.message || error || "", 300),
});
