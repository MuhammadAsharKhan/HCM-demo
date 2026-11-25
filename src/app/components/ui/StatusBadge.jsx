import { Lock, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

/**
 * One central map so every screen shows identical colours and labels.
 * tone: success | warning | danger | info | violet | neutral
 */
const STATUS = {
  present: { label: "Present", tone: "success" },
  late: { label: "Late", tone: "warning" },
  half_day: { label: "Half day", tone: "violet" },
  absent: { label: "Absent", tone: "danger" },
  on_leave: { label: "On leave", tone: "info" },
  off: { label: "Off", tone: "neutral" },
  missing_checkout: { label: "Missing check-out", tone: "neutral" },
  not_employed: { label: "Not employed", tone: "neutral" },
  future: { label: "Upcoming", tone: "neutral" },
  checked_in: { label: "Checked in", tone: "success", live: true },

  pending: { label: "Pending", tone: "warning", pulse: true },
  not_required: { label: "No review", tone: "neutral" },
  accepted: { label: "Accepted", tone: "success" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger", icon: "x" },
  cancelled: { label: "Cancelled", tone: "neutral" },

  scheduled: { label: "Scheduled", tone: "info" },
  live: { label: "Live", tone: "success", live: true },
  ended: { label: "Ended", tone: "neutral" },

  draft: { label: "Draft", tone: "neutral", dashed: true },
  approved: { label: "Approved", tone: "info" },
  finalized: { label: "Finalized", tone: "success", icon: "lock" },

  probation: { label: "Probation", tone: "info" },
  active: { label: "Active", tone: "success" },
  exited: { label: "Exited", tone: "danger" },
  inactive: { label: "Inactive", tone: "danger" },

  enrolled: { label: "Enrolled", tone: "success" },
  not_enrolled: { label: "Not enrolled", tone: "neutral" },

  info: { label: "Info", tone: "info" },
  web: { label: "Web", tone: "neutral" },
  camera: { label: "Camera", tone: "info" },
  correction: { label: "Correction", tone: "neutral" },
};

const TONES = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  violet: "bg-violet-soft text-violet",
  neutral: "bg-hover text-muted",
  // Older call sites
  lime: "bg-success-soft text-success",
  amber: "bg-warning-soft text-warning",
  rose: "bg-danger-soft text-danger",
  blue: "bg-info-soft text-info",
  slate: "bg-hover text-muted",
};

const DOTS = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  violet: "bg-violet",
  neutral: "bg-muted",
  lime: "bg-success",
  amber: "bg-warning",
  rose: "bg-danger",
  blue: "bg-info",
  slate: "bg-muted",
};

const readableLabel = (value) =>
  String(value || "")
    .split("_")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");

const entryFor = (status) =>
  STATUS[status] || { label: readableLabel(status), tone: "neutral" };

export const statusLabel = (kind, status) => tr(entryFor(status).label);

export function StatusPill({
  status,
  tone,
  live = false,
  children,
  className,
  ...props
}) {
  const entry = entryFor(status);
  const resolved = tone && TONES[tone] ? tone : entry.tone;
  const pulsing = live || entry.pulse;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill px-2 py-px text-[12.5px] font-semibold",
        TONES[resolved],
        entry.dashed && "border border-dashed border-current/40",
        className
      )}
      {...props}
    >
      {entry.icon === "lock" ? (
        <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
      ) : entry.icon === "x" ? (
        <X className="h-3 w-3 shrink-0" aria-hidden="true" />
      ) : (
        <span className="relative flex h-[6px] w-[6px] shrink-0">
          {pulsing ? (
            <span
              className={cn(
                "absolute inset-0 rounded-full animate-dot-pulse",
                DOTS[resolved]
              )}
              aria-hidden="true"
            />
          ) : null}
          <span
            className={cn("h-[6px] w-[6px] rounded-full", DOTS[resolved])}
            aria-hidden="true"
          />
        </span>
      )}
      {children || tr(entry.label)}
    </span>
  );
}

export default function StatusBadge(props) {
  return <StatusPill {...props} />;
}
