import { AlertCircle, Flag } from "lucide-react";
import Button from "./Button";
import { useReportProblem } from "@/context/ReportProblemContext";
import { errorReportDraft } from "@/lib/problemContext";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

export default function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Try again",
  reportError,
  className,
  ...props
}) {
  const reports = useReportProblem();
  const canReport = Boolean(reports?.canReport);
  const messageText = typeof message === "string" ? message : message?.message || "";
  const reference = typeof message === "object" ? message?.reference || "" : "";

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-card bg-surface px-6 py-12 text-center",
        className
      )}
      {...props}
    >
      <svg width="160" height="104" viewBox="0 0 160 104" aria-hidden="true" className="mb-4">
        <rect x="8" y="10" width="96" height="16" rx="4" className="fill-danger-soft" />
        <rect x="8" y="40" width="128" height="16" rx="4" className="fill-danger" opacity="0.28" />
        <rect x="8" y="70" width="72" height="16" rx="4" className="fill-danger" opacity="0.16" />
      </svg>

      <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-control bg-danger-soft text-danger">
        <AlertCircle className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>

      <p className="font-display text-[17px] font-bold text-text">{tr(title)}</p>
      {messageText ? (
        <p className="mt-1.5 max-w-sm text-sm text-muted">{messageText}</p>
      ) : null}
      {reference ? (
        <p className="mt-2 text-xs text-muted">{tr("Reference:")} {reference}</p>
      ) : null}
      {onRetry || canReport ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {onRetry ? (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              {tr(retryLabel)}
            </Button>
          ) : null}
          {canReport ? (
            <Button
              variant={onRetry ? "ghost" : "primary"}
              size="sm"
              onClick={() =>
                reports.openReport(
                  errorReportDraft(reportError || messageText || title)
                )
              }
            >
              <Flag className="h-4 w-4" aria-hidden="true" /> {tr("Report this problem")} </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
