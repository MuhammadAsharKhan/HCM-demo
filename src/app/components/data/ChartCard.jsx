import { BarChart3 } from "lucide-react";
import Card from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

export default function ChartCard({
  title,
  description,
  actions,
  icon: Icon,
  accent = "bg-primary-soft text-link",
  empty = false,
  emptyMessage = "No data for this range.",
  height = "h-[220px] sm:h-64",
  children,
  className,
}) {
  return (
    <Card className={cn("min-w-0 p-4 sm:p-5", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {Icon ? (
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
                accent
              )}
              aria-hidden="true"
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </span>
          ) : null}

          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-semibold tracking-tight">{title}</h2>
            {description ? (
              <p className="text-sm text-muted">{description}</p>
            ) : null}
          </div>
        </div>

        {actions ? (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        ) : null}
      </div>

      <div
        className={cn("mt-5", height)}
        data-chart={title}
        data-chart-empty={empty ? "true" : "false"}
      >
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center rounded-control border border-dashed border-line bg-surface-sunken px-6 text-center">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-primary-soft text-link"
              aria-hidden="true"
            >
              <BarChart3 className="h-5 w-5" strokeWidth={1.7} />
            </span>
            <p className="mt-3 text-sm font-medium text-text">{tr("No data in this view")}</p>
            <p className="mt-1 max-w-[32ch] text-[13px] leading-5 text-muted">
              {emptyMessage}
            </p>
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  );
}
