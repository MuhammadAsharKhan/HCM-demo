import { cn } from "@/lib/cn";
import {
  deviceToday,
  dayOfMonth,
  formatClock,
  formatHours,
  leadingBlanks,
  weekdayInitials,
  weekdayLabels,
} from "@/lib/time";
import StatusPill, { statusLabel } from "@/components/ui/StatusBadge";
import Progress from "@/components/ui/Progress";
import useIsPhone from "@/hooks/useIsPhone";
import { describeFaceMatch } from "@/lib/faceMatch";
import { tr } from "@/i18n/translate";

// One bar colour per status, matching the StatusPill map.
const BAR = {
  present: "bg-success",
  late: "bg-warning",
  half_day: "bg-violet",
  absent: "bg-danger",
  on_leave: "bg-primary",
  missing_checkout: "bg-neutral",
  off: "bg-neutral",
  not_employed: "bg-neutral",
  future: "bg-line",
};

// The dot colours for the phone grid.
const DOT = {
  present: "bg-success",
  late: "bg-warning",
  half_day: "bg-violet",
  absent: "bg-danger",
  on_leave: "bg-primary",
  missing_checkout: "bg-neutral",
  off: "bg-neutral",
  not_employed: "bg-neutral",
  future: "bg-transparent",
};

const LEGEND = ["present", "late", "half_day", "absent", "on_leave", "off"];

export const isCorrectable = (day) =>
  ["present", "late", "half_day", "absent", "missing_checkout"].includes(
    day.status
  ) && day.date <= deviceToday();

export const describeDay = (day, timeZone) => {
  const parts = [statusLabel("attendance", day.status)];
  if (day.record?.checkIn)
    parts.push(tr("in {time}", { time: formatClock(day.record.checkIn, timeZone) }));
  if (day.record?.checkOut)
    parts.push(tr("out {time}", { time: formatClock(day.record.checkOut, timeZone) }));
  if (day.record?.workedMinutes) parts.push(formatHours(day.record.workedMinutes));
  if (day.record?.source === "camera") parts.push("Camera check-in");
  const faceMatch = describeFaceMatch(day.record?.faceMatch);
  if (faceMatch) parts.push(`Face match: ${faceMatch}`);
  return parts.join(", ");
};

export default function AttendanceCalendar({
  month,
  days = [],
  timeZone,
  onDayClick,
}) {
  const isPhone = useIsPhone();
  const blanks = leadingBlanks(month);
  const today = deviceToday();
  const weekdayHeaders = isPhone ? weekdayInitials() : weekdayLabels();

  const counts = days.reduce(
    (totals, day) => {
      if (day.status === "present" || day.status === "late") totals.present += 1;
      if (day.status === "late") totals.late += 1;
      if (day.status === "half_day") totals.halfDay += 1;
      if (day.status === "absent") totals.absent += 1;
      if (day.status === "on_leave") totals.onLeave += 1;
      if (["present", "late", "half_day", "absent"].includes(day.status)) {
        totals.expected += 1;
      }
      return totals;
    },
    { present: 0, late: 0, halfDay: 0, absent: 0, onLeave: 0, expected: 0 }
  );

  const attendanceRate =
    counts.expected > 0 ? Math.round((counts.present / counts.expected) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* summary strip, same segmented style as the stat strip */}
      <div className="grid grid-cols-2 overflow-hidden rounded-card bg-surface sm:grid-cols-5">
        {[
          { label: tr("Present"), value: counts.present },
          { label: tr("Late"), value: counts.late },
          { label: tr("Half days"), value: counts.halfDay },
          { label: tr("Absent"), value: counts.absent },
          { label: tr("On leave"), value: counts.onLeave },
        ].map((item, index) => (
          <div
            key={item.label}
            className={cn(
              "px-3 py-3 sm:px-4",
              index % 2 === 1 && "border-s border-line-soft",
              index > 0 && "sm:border-s sm:border-line-soft"
            )}
          >
            <p className="font-display text-[20px] font-extrabold tabular-nums leading-none text-text">
              {item.value}
            </p>
            <p className="mt-1 text-[13px] text-muted">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-card bg-surface p-2 sm:p-4">
        <div className="mb-2 grid grid-cols-7 gap-1">
          {weekdayHeaders.map((weekday, index) => (
            <div
              key={`${weekday}-${index}`}
              className="min-w-0 truncate py-1 text-center text-[12px] font-semibold leading-tight text-muted"
            >
              {weekday}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
          {Array.from({ length: blanks }).map((_, index) => (
            <div key={`blank-${index}`} aria-hidden="true" />
          ))}

          {days.map((day) => {
            const label = describeDay(day, timeZone);
            const isToday = day.date === today;
            const isOff = day.status === "off" || day.status === "not_employed";
            const isEmpty = day.status === "future" || day.status === "not_employed";

            const classes = cn(
              "relative flex flex-col items-center justify-center rounded-[12px]",
              isPhone ? "h-11" : "h-14 items-start justify-start px-1.5 pt-1.5",
              "transition-[background-color] duration-150",
              isOff ? "bg-calendar-stripes" : "bg-mist",
              isToday && "outline outline-2 outline-primary",
              onDayClick && !isEmpty && "active:bg-primary-soft",
              isEmpty && "bg-transparent"
            );

            const content = isPhone ? (
              <>
                <span
                  className={cn(
                    "font-display text-[13px] font-semibold tabular-nums",
                    isOff ? "text-muted" : "text-text"
                  )}
                >
                  {isEmpty ? "" : dayOfMonth(day.date)}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1 h-1.5 w-1.5 rounded-full",
                    DOT[day.status] || "bg-neutral",
                    isEmpty && "opacity-0"
                  )}
                />
              </>
            ) : (
              <>
                <span
                  className={cn(
                    "text-[13px] font-semibold tabular-nums",
                    isOff ? "text-muted" : "text-text"
                  )}
                >
                  {isEmpty ? "" : dayOfMonth(day.date)}
                </span>
                {day.record?.workedMinutes ? (
                  <span className="text-[12px] leading-tight text-muted">
                    {formatHours(day.record.workedMinutes)}
                  </span>
                ) : null}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-1.5 bottom-1.5 h-1 rounded-pill",
                    BAR[day.status] || "bg-neutral",
                    isEmpty && "opacity-0"
                  )}
                />
              </>
            );

            return onDayClick && !isEmpty ? (
              <button
                key={day.date}
                type="button"
                className={classes}
                title={`${day.date} - ${label}`}
                aria-label={`${day.date}, ${label}`}
                onClick={() => onDayClick(day)}
              >
                {content}
              </button>
            ) : (
              <div key={day.date} className={classes} title={`${day.date} - ${label}`}>
                {content}
              </div>
            );
          })}
        </div>

        {isPhone ? (
          <details className="mt-4 border-t border-line-soft pt-3">
            <summary className="cursor-pointer py-1 font-display text-[13px] font-semibold text-text-2"> {tr("Legend")} </summary>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {LEGEND.map((status) => (
                <StatusPill key={status} kind="attendance" status={status} size="sm" />
              ))}
            </div>
          </details>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line-soft pt-3">
            {LEGEND.map((status) => (
              <StatusPill key={status} kind="attendance" status={status} size="sm" />
            ))}
          </div>
        )}

        <div className="mt-3">
          <Progress
            label={tr("Attendance rate")}
            hint={`${attendanceRate}%`}
            value={attendanceRate}
          />
        </div>
      </div>
    </div>
  );
}
