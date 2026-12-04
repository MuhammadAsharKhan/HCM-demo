import { CalendarClock } from "lucide-react";
import Card from "@/components/ui/Card";
import { useResource } from "@/hooks/useResource";
import { getMyWeek } from "@/api/roster.api";
import { formatDate } from "@/lib/format";
import { deviceToday, weekdayLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

// Read-only: the roster is HR's, so the employee only sees what applies.
export default function MyShiftCard({ className }) {
  const today = deviceToday();
  const { data, loading } = useResource(() => getMyWeek(), []);
  const days = data?.days ?? [];

  return (
    <Card className={className}>
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-primary-soft p-2 text-primary">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight">
            {tr("My shift this week")}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {tr("Your scheduled shift for each day, from the roster or your default.")}
          </p>
        </div>
      </div>

      {loading ? (
        <p className="mt-4 text-sm text-muted">{tr("Loading…")}</p>
      ) : days.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{tr("No weekly schedule yet.")}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line-soft">
          {days.map((day) => (
            <li
              key={day.date}
              className="flex items-center justify-between gap-3 py-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {weekdayLabel(day.date)}
                  {day.date === today ? (
                    <span className="ms-2 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {tr("Today")}
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-muted">{formatDate(day.date)}</p>
              </div>
              <div className="text-end">
                <p className="text-sm font-medium">
                  {day.isWorkingDay
                    ? day.shiftName === "Company default"
                      ? tr("Company default")
                      : day.shiftName || tr("Scheduled")
                    : tr("Off")}
                </p>
                {day.isWorkingDay && day.start ? (
                  <p className="text-xs tabular-nums text-muted">
                    {day.start}–{day.end}
                    {day.crossesMidnight ? ` (+1)` : ""}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
