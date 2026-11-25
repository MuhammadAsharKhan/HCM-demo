import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Circle, X } from "lucide-react";
import Card from "@/components/ui/Card";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const dismissalKey = (userId) =>
  userId ? `dashboard.setup.dismissed.${userId}` : "";

const readDismissed = (key) => {
  if (!key) return false;
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
};

export default function SetupChecklist({ checklist, loading = false }) {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(() =>
    readDismissed(dismissalKey(user?.id))
  );

  if (loading || dismissed || !checklist?.items?.length) return null;

  const completed = Number(checklist.completed) || 0;
  const total = Number(checklist.total) || checklist.items.length;
  if (completed >= total) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(dismissalKey(user?.id), "1");
    } catch {
      // A blocked storage write must not stop the dismissal for this session.
    }
  };

  return (
    <Card className="relative overflow-hidden p-5" aria-labelledby="setup-checklist-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted"> {tr("Getting started")} </p>
          <h2
            id="setup-checklist-title"
            className="mt-1 font-display text-[18px] font-[650] tracking-[-0.02em]"
          > {tr("Finish setting up your workspace")} </h2>
          <p className="mt-1 text-[13.5px] text-muted">
            {completed} {tr("of")} {total} {tr("steps done. Every step can be changed later.")} </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={tr("Dismiss setup checklist")}
          className="-me-1 -mt-1 grid h-10 w-10 place-items-center rounded-control text-muted hover:bg-hover hover:text-text"
        >
          <X className="h-[18px] w-[18px]" strokeWidth={1.7} aria-hidden="true" />
        </button>
      </div>

      <div
        className="mt-4 h-1.5 overflow-hidden rounded-pill bg-hover"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={completed}
        aria-label={tr("Setup progress")}
      >
        <div
          className="h-full rounded-pill bg-primary"
          style={{ width: `${total > 0 ? (completed / total) * 100 : 0}%` }}
        />
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {checklist.items.map((item) => {
          const Icon = item.done ? Check : Circle;
          const content = (
            <>
              <span
                className={cn(
                  "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full",
                  item.done
                    ? "bg-success-soft text-success"
                    : "border border-line-strong text-muted"
                )}
                aria-hidden="true"
              >
                <Icon className="h-3 w-3" strokeWidth={2} />
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    "block text-[13.5px] font-semibold",
                    item.done ? "text-muted" : "text-text"
                  )}
                >
                  {tr(item.label)}
                </span>
                <span className="mt-0.5 block text-[12.5px] leading-5 text-muted">
                  {tr(item.description)}
                </span>
              </span>
            </>
          );

          return (
            <li key={item.key}>
              {item.done ? (
                <span className="flex gap-2.5 rounded-control px-2 py-2">
                  {content}
                </span>
              ) : (
                <Link
                  to={item.to}
                  className="flex gap-2.5 rounded-control px-2 py-2 text-text no-underline hover:bg-hover"
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
