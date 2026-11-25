import { buildReportContext } from "./problemContext.js";

export const SCREENSHOT_MAX_BYTES = 400 * 1024;
const SCREENSHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];

const EMPTY_REPORT_DRAFT = {
  type: "bug",
  severity: "annoying",
  title: "",
  description: "",
  stepsToReproduce: "",
  errorMessage: "",
};

export const reportDraftFrom = (initial) => {
  const source = initial && typeof initial === "object" ? initial : {};

  return {
    ...EMPTY_REPORT_DRAFT,
    ...source,
    type: source.type || "bug",
    severity: source.severity || "annoying",
  };
};

export const validateReportDraft = (draft) => {
  const errors = {};
  const title = String(draft.title || "").trim();
  const description = String(draft.description || "").trim();

  if (title.length < 5) errors.title = "Add at least 5 characters.";
  else if (title.length > 120) errors.title = "Keep this under 120 characters.";

  if (description.length < 10) {
    errors.description = "Add at least 10 characters.";
  } else if (description.length > 2000) {
    errors.description = "Keep this under 2000 characters.";
  }

  if (String(draft.stepsToReproduce || "").trim().length > 1000) {
    errors.stepsToReproduce = "Keep the steps under 1000 characters.";
  }

  return errors;
};

export const reportRequestBody = (payload) =>
  Object.fromEntries(
    Object.entries(payload).filter(([key]) => key !== "screenshot")
  );

export const validateScreenshot = (file) => {
  if (!file) return "";
  if (!SCREENSHOT_TYPES.includes(file.type)) {
    return "Choose a PNG, JPEG or WebP image.";
  }
  if (file.size > SCREENSHOT_MAX_BYTES) {
    return "Choose an image of 400 KB or smaller.";
  }
  return "";
};

export const hasReportContent = (draft, file) =>
  Boolean(
    String(draft.title || "").trim() ||
      String(draft.description || "").trim() ||
      String(draft.stepsToReproduce || "").trim() ||
      draft.errorMessage ||
      file
  );

export const buildReportPayload = ({
  draft,
  includeTechnical,
  route,
  captured,
}) => ({
  type: draft.type,
  severity: draft.severity,
  title: String(draft.title || "").trim(),
  description: String(draft.description || "").trim(),
  stepsToReproduce: String(draft.stepsToReproduce || "").trim(),
  context: buildReportContext({
    route,
    includeTechnical,
    captured,
    extraError: draft.errorMessage,
  }),
});
