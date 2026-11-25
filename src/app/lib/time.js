import {
  formatTime as formatCompanyTime,
  formatWeekdayLong,
  formatWeekdayShort,
  monthIso as companyMonthIso,
  monthLabel as formatMonthLabel,
  todayIso as companyTodayIso,
  weekStartsOn,
} from "@/lib/format";

const PLAIN_TIME = /^\d{2}:\d{2}$/;

// A record holds an instant, while a correction request holds a plain HH:mm in
// company time, so the plain value is already the answer.
export const formatClock = (value, timeZone) => {
  if (!value) return "-";
  if (PLAIN_TIME.test(value)) return value;

  if (timeZone) {
    return formatCompanyTime(value, timeZone);
  }
  return formatCompanyTime(value);
};

export const formatHours = (minutes) => {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hours = Math.floor(total / 60);
  const rest = total % 60;

  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
};

export const percentLabel = (ratio) =>
  `${Math.round((Number(ratio) || 0) * 100)}%`;

export const monthLabel = formatMonthLabel;

// Business dates belong to the company calendar. The old names remain as
// aliases for the pages the later UI pass will rename.
export const deviceToday = companyTodayIso;
export const deviceMonth = companyMonthIso;

export const todayInZone = (timeZone) => companyTodayIso(timeZone);

export const addDays = (dateString, days) =>
  new Date(Date.parse(`${dateString}T00:00:00Z`) + days * 86400000)
    .toISOString()
    .slice(0, 10);

export const weekdayLabel = (dateString) => {
  return formatWeekdayLong(dateString);
};

export const dayOfMonth = (dateString) => Number(dateString.slice(8, 10));

const weekdayDate = (weekday) => addDays("2026-03-01", weekday);

export const weekdayLabels = () => {
  const firstDay = weekStartsOn();
  return Array.from({ length: 7 }, (_, index) =>
    formatWeekdayLong(weekdayDate((firstDay + index) % 7))
  );
};

// A single initial is ambiguous in Arabic, where several weekdays start with
// the same letter. The calendar header uses the short name instead.
export const weekdayInitials = () => {
  const firstDay = weekStartsOn();
  return Array.from({ length: 7 }, (_, index) =>
    formatWeekdayShort(weekdayDate((firstDay + index) % 7))
  );
};

// A 7-column phone calendar has about 44 px per column, which is not enough
// for the full short name in Arabic. Dropping the article keeps the name
// readable instead of truncating it.
export const weekdayNarrow = () =>
  weekdayInitials().map((label) =>
    label.startsWith("ال") ? label.slice(2) : label.slice(0, 3)
  );

export const leadingBlanks = (month) => {
  const [year, monthNumber] = month.split("-").map(Number);
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  return (firstWeekday - weekStartsOn() + 7) % 7;
};
