// The demo's clock.
//
// A viewer can open the demo on a Saturday, on a public holiday, or weeks after
// the sample data was seeded. The demo's "today" is therefore the newest day
// that actually has sample attendance, and the seed only ever writes working
// days. Every screen that says "today" asks this module, so the dashboard, the
// attendance board, the employee dashboard and the date pickers always agree.
import { getDemoDb } from "./store.js";

const pad = (value) => String(value).padStart(2, "0");

export const isoDate = (date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(
    date.getUTCDate()
  )}`;

export const parseIsoDate = (value) => {
  const [year, month, day] = String(value).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

export const addIsoDays = (value, days) => {
  const date = parseIsoDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
};

const startOfUtcDay = (date) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

export const isWorkingDate = (value, { weekendDays = [], holidays = [] } = {}) => {
  const date = parseIsoDate(value);
  if (weekendDays.includes(date.getUTCDay())) return false;
  return !holidays.some((holiday) => holiday.date === value);
};

// The Monday of the week a date belongs to, in the region's own week start.
export const weekStartOf = (value, weekStartsOn = 1) => {
  const date = parseIsoDate(value);
  const diff = (date.getUTCDay() - weekStartsOn + 7) % 7;
  return addIsoDays(value, -diff);
};

export const weekDatesFrom = (weekStart, count = 5) =>
  Array.from({ length: count }, (_, index) => addIsoDays(weekStart, index));

// The newest seeded working day on or before the real date. Walking back only
// two weeks is enough: the seed keeps three months of attendance.
export const demoToday = () => {
  const data = getDemoDb();
  const withRecords = new Set(
    (data.attendance ?? []).map((record) => record.date)
  );
  let cursor = startOfUtcDay(new Date());
  for (let offset = 0; offset < 14; offset += 1) {
    const value = isoDate(cursor);
    if (
      withRecords.has(value) &&
      isWorkingDate(value, {
        weekendDays: data.company?.weekendDays ?? [],
        holidays: data.holidays ?? [],
      })
    ) {
      return value;
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  // A profile without attendance still gets a working day, never a weekend.
  for (let offset = 0; offset < 14; offset += 1) {
    const value = addIsoDays(isoDate(new Date()), -offset);
    if (
      isWorkingDate(value, {
        weekendDays: data.company?.weekendDays ?? [],
        holidays: data.holidays ?? [],
      })
    ) {
      return value;
    }
  }
  return data.demoDay || isoDate(new Date());
};

export const demoTodayIso = demoToday;

export const demoWeekStart = () => {
  const data = getDemoDb();
  return weekStartOf(demoToday(), data.company?.weekStartsOn ?? 1);
};
