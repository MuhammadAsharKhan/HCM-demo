import { Link } from "react-router-dom";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { formatWeekdayShort } from "@/lib/format";
import { cn } from "@/lib/cn";
import { CalendarDays } from "lucide-react";
import { tr } from "@/i18n/translate";

const barFill = (today) =>
  today
    ? "rgb(var(--primary))"
    : "color-mix(in srgb, rgb(var(--primary)) 22%, transparent)";

function Skeleton() {
  return (
    <div className="flex h-[190px] items-end gap-4 px-5 pb-[18px] pt-[22px]" aria-busy="true">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="flex h-full flex-1 flex-col justify-end gap-2">
          <div className="skeleton mx-auto h-3 w-8" />
          <div className="skeleton mx-auto w-full max-w-[56px]" style={{ height: "48%" }} />
          <div className="skeleton mx-auto h-3 w-8" />
        </div>
      ))}
    </div>
  );
}

export default function AttendanceWeekCard({
  days = [],
  loading = false,
  error = "",
  onRetry,
}) {
  const summary = days
    .map(
      (day) =>
        `${formatWeekdayShort(day.date)} ${Math.round(day.percent)} percent` +
        (day.expected
          ? `, ${day.present} of ${day.expected} checked in`
          : "")
    )
    .join(", ");

  return (
    <Card className="min-h-[286px] min-w-0 overflow-hidden">
      <div className="flex items-start justify-between gap-4 px-5 pt-[18px]">
        <div>
          <h2 className="text-[15.5px] font-[650] tracking-[-0.005em]"> {tr("Attendance this week")} </h2>
          <p className="mt-0.5 text-[13.5px] text-muted"> {tr("Share of the team checked in")} </p>
        </div>
        <Link
          to="/attendance"
          className="inline-flex min-h-11 shrink-0 items-center text-[13.5px] font-semibold text-link no-underline hover:underline"
        > {tr("View report")} </Link>
      </div>

      {loading ? <Skeleton /> : null}

      {!loading && error ? (
        <div className="px-5 py-12 text-center" role="alert">
          <p className="text-sm text-danger">{error}</p>
          {onRetry ? (
            <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}> {tr("Try again")} </Button>
          ) : null}
        </div>
      ) : null}

      {!loading && !error && days.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={tr("No check-ins yet")}
          description={tr("The latest six working days will appear here once the team starts checking in.")}
          action={
            <Button as={Link} to="/attendance" variant="secondary" size="sm"> {tr("Open attendance")} </Button>
          }
          className="py-10"
        />
      ) : null}

      {!loading && !error && days.length > 0 ? (
        <>
          <p className="sr-only">{summary}</p>
          <div className="flex h-[190px] items-end gap-4 px-5 pb-[18px] pt-[22px]">
            {days.map((day) => {
              const percent = Math.min(100, Math.max(0, Number(day.percent) || 0));
              const empty = percent === 0;
              const label = day.isToday
                ? tr("Today")
                : formatWeekdayShort(day.date);

              return (
                <div
                  key={day.date}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  title={
                    day.expected
                      ? tr("{present} of {expected} checked in", {
                          present: day.present,
                          expected: day.expected,
                        })
                      : tr("No expected working days")
                  }
                >
                  <div className="relative flex w-full max-w-[56px] flex-1 items-end">
                    <div
                      className={cn(
                        "w-full rounded-[8px]",
                        empty && "bg-line-strong"
                      )}
                      style={{
                        height: empty ? "4px" : `${Math.max(percent, 2)}%`,
                        background: empty ? undefined : barFill(day.isToday),
                      }}
                    />
                    <span
                      className={cn(
                        "absolute start-1/2 z-10 -translate-x-1/2 text-[12.5px] font-semibold tabular-nums rtl:translate-x-1/2",
                        empty ? "text-muted" : "text-text"
                      )}
                      style={{
                        bottom: empty
                          ? "8px"
                          : `calc(${Math.max(percent, 2)}% + 4px)`,
                      }}
                    >
                      {Math.round(percent)}%
                    </span>
                  </div>
                  <span
                    className={
                      day.isToday
                        ? "text-[12.5px] font-[650] text-text"
                        : "text-[12.5px] text-muted"
                    }
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : null}
    </Card>
  );
}
