// Relative so the plain node tests can load this module without the Vite alias.
import { tr } from "../i18n/translate.js";

export const REPORT_TYPE_OPTIONS = [
  { value: "bug", label: "Bug" },
  { value: "error", label: "Error" },
  { value: "suggestion", label: "Suggestion" },
  { value: "other", label: "Other" },
];

export const REPORT_SEVERITY_OPTIONS = [
  { value: "blocking", label: "Blocking" },
  { value: "annoying", label: "Annoying" },
  { value: "minor", label: "Minor" },
];

export const REPORT_STATUS_OPTIONS = [
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "waiting_for_reporter", label: "Waiting for reporter" },
  { value: "resolved", label: "Resolved" },
  { value: "wont_fix", label: "Won't fix" },
];

export const REPORT_PRIORITY_OPTIONS = [
  { value: "urgent", label: "Urgent" },
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
];

export const REPORT_ROLE_OPTIONS = [
  { value: "admin", label: "Admin" },
  { value: "hr", label: "HR" },
  { value: "employee", label: "Employee" },
];

export const REPORT_SUPPORT_LEVEL_OPTIONS = [
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
];

const labels = (options) =>
  Object.fromEntries(options.map((option) => [option.value, option.label]));

export const REPORT_TYPE_LABELS = labels(REPORT_TYPE_OPTIONS);
export const REPORT_SEVERITY_LABELS = labels(REPORT_SEVERITY_OPTIONS);
export const REPORT_STATUS_LABELS = labels(REPORT_STATUS_OPTIONS);
export const REPORT_PRIORITY_LABELS = labels(REPORT_PRIORITY_OPTIONS);
export const REPORT_ROLE_LABELS = labels(REPORT_ROLE_OPTIONS);
export const REPORT_SUPPORT_LEVEL_LABELS = labels(REPORT_SUPPORT_LEVEL_OPTIONS);

export const REPORT_TYPE_TONES = {
  bug: "danger",
  error: "warning",
  suggestion: "violet",
  other: "neutral",
};

export const REPORT_SEVERITY_TONES = {
  blocking: "danger",
  annoying: "warning",
  minor: "neutral",
};

export const REPORT_STATUS_TONES = {
  new: "info",
  in_progress: "violet",
  waiting_for_reporter: "warning",
  resolved: "success",
  wont_fix: "neutral",
};

export const REPORT_PRIORITY_TONES = {
  urgent: "danger",
  high: "warning",
  normal: "info",
  low: "neutral",
};

export const REPORT_SUPPORT_LEVEL_TONES = {
  critical: "danger",
  high: "warning",
  normal: "info",
  low: "neutral",
};

export const formatReportMinutes = (value) => {
  const total = Math.max(0, Math.round(Number(value) || 0));
  if (total < 60) return `${total} min`;
  if (total < 1440) {
    const hours = Math.floor(total / 60);
    const minutes = total % 60;
    return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  return hours ? `${days}d ${hours}h` : `${days}d`;
};

export const reportDueLabel = (report) => {
  if (report.firstRespondedAt) return tr("Replied");
  if (report.firstResponseDueAt == null || report.dueInMinutes == null) {
    return tr("No target");
  }
  if (report.isOverdue) {
    return tr("Overdue by {duration}", {
      duration: formatReportMinutes(Math.abs(report.dueInMinutes)),
    });
  }
  if (report.dueInMinutes <= 0) return tr("Due now");
  return tr("Due in {duration}", {
    duration: formatReportMinutes(report.dueInMinutes),
  });
};
