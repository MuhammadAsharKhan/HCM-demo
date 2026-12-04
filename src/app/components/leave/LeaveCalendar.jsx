import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { getLeaveCalendar } from "@/api/leave.api";
import { useResource } from "@/hooks/useResource";
import { addDays, dayOfMonth, deviceMonth, deviceToday, leadingBlanks, monthLabel, weekdayInitials, weekdayNarrow } from "@/lib/time";
import { tr } from "@/i18n/translate";
import { leaveTypeLabel } from "@/lib/leaveTypes";

const shiftMonth = (month, offset) => {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, number - 1 + offset, 1));
  return date.toISOString().slice(0, 7);
};

const monthBounds = (month) => {
  const [year, number] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
};

export default function LeaveCalendar({
  title = "Leave calendar",
  description = "Approved leave across the company. Reasons stay private.",
  showNames = true,
}) {
  const [month, setMonth] = useState(deviceMonth(undefined, deviceToday()));
  const { from, to } = monthBounds(month);
  const { data, loading, error, reload } = useResource(
    () => getLeaveCalendar({ from, to }),
    [from, to]
  );
  const entries = data?.entries || [];
  const byDate = new Map();
  for (const entry of entries) {
    const list = byDate.get(entry.date) || [];
    list.push(entry);
    byDate.set(entry.date, list);
  }

  const [year, number] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const blanks = leadingBlanks(month);
  const cells = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: days }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`),
  ];

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={tr("Previous month")}
            onClick={() => setMonth((current) => shiftMonth(current, -1))}
          >
            <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </Button>
          <span className="min-w-28 text-center text-sm font-medium">{monthLabel(month)}</span>
          <Button
            variant="ghost"
            size="sm"
            aria-label={tr("Next month")}
            onClick={() => setMonth((current) => shiftMonth(current, 1))}
          >
            <ChevronRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {error ? (
        <div className="mt-4 flex items-center justify-between gap-3 text-sm text-danger">
          <span>{tr("Leave calendar did not load.")}</span>
          <Button variant="ghost" size="sm" onClick={reload}> {tr("Retry")} </Button>
        </div>
      ) : (
        <div className="mt-4">
          <div className="grid grid-cols-7 gap-0.5 text-xs sm:gap-1">
            {weekdayInitials().map((label, index) => (
              <div
                key={`${label}-${index}`}
                data-weekday-header
                className="min-w-0 px-0 py-1 text-center text-xs font-medium leading-tight text-muted sm:px-1"
              >
                <span className="min-[420px]:hidden">{weekdayNarrow()[index]}</span>
                <span className="hidden min-[420px]:inline">{label}</span>
              </div>
            ))}
            {cells.map((date, index) =>
              date ? (
                <div
                  key={date}
                  className={
                    date === deviceToday()
                      ? "min-h-14 min-w-0 rounded-lg border border-primary bg-primary-soft/40 p-0.5 sm:min-h-20 sm:p-1.5"
                      : "min-h-14 min-w-0 rounded-lg border border-line p-0.5 sm:min-h-20 sm:p-1.5"
                  }
                >
                  <div className="text-xs tabular-nums text-muted">
                    {dayOfMonth(date)}
                  </div>
                  <div className="mt-1 space-y-1">
                    {(byDate.get(date) || []).slice(0, 3).map((entry, entryIndex) => {
                      const name = entry.employeeName || entry.employeeCode || tr("Employee");
                      // The API sends the stored type name; a seeded type needs
                      // its Arabic label here too, and the title reuses it.
                      const label =
                        leaveTypeLabel(entry.leaveTypeCode, entry.label) || tr("Away");
                      return (
                        <div
                          key={`${entry.employeeId}-${entryIndex}`}
                          className="min-w-0 truncate rounded bg-surface-raised px-1 py-1 text-xs leading-tight sm:px-1.5"
                          title={`${name}: ${label}`}
                        >
                          {showNames ? (
                            <>
                              <bdi>{name}</bdi>{" · "}{label}
                            </>
                          ) : (
                            label
                          )}
                        </div>
                      );
                    })}
                    {(byDate.get(date) || []).length > 3 ? (
                      <p className="px-1 text-xs text-muted">
                        +{(byDate.get(date) || []).length - 3} {tr("more")} </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div
                  key={`blank-${index}`}
                  className="min-h-14 min-w-0 rounded-lg bg-surface-raised/40 sm:min-h-20"
                />
              )
            )}
          </div>
        </div>
      )}
      {loading ? <p className="mt-3 text-xs text-muted">{tr("Loading leave…")}</p> : null}
    </Card>
  );
}
