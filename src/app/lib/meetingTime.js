import {
  formatCompanyDateTime,
  formatTime,
  formatViewerDateTime,
} from "./format.js";
// A relative import keeps this module loadable by the plain node tests, which
// do not resolve the Vite "@/" alias.
import { tr } from "../i18n/translate.js";

const asDate = (value) => new Date(value);

export const countdownText = (meeting, now = new Date()) => {
  if (!meeting) return "";
  if (meeting.effectiveStatus === "cancelled" || meeting.status === "cancelled") {
    return tr("Cancelled");
  }
  if (meeting.effectiveStatus === "ended" || meeting.status === "ended") {
    return tr("Ended");
  }
  if (meeting.effectiveStatus === "live" || meeting.status === "live") {
    return tr("Live now");
  }

  const diff = asDate(meeting.startsAt).getTime() - asDate(now).getTime();
  if (diff <= 0) return tr("Starting now");

  const minutes = Math.ceil(diff / 60000);
  if (minutes <= 60) return tr("in {minutes} min", { minutes });

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return tr("in {hours}h {minutes}m", { hours, minutes: minutes % 60 });
  }

  const days = Math.ceil(hours / 24);
  return days === 1 ? tr("tomorrow") : tr("in {days} days", { days });
};

export const joinLabel = (meeting, now = new Date(), timeZone) => {
  if (!meeting) return "";
  if (meeting.status === "cancelled") return tr("Cancelled");
  if (meeting.effectiveStatus === "ended" || meeting.status === "ended") {
    return tr("Ended");
  }
  if (meeting.canJoin) return tr("Join meeting");

  const opensAt = asDate(meeting.joinOpensAt);
  if (opensAt.getTime() > asDate(now).getTime()) {
    return tr("Opens at {time}", { time: formatTime(opensAt, timeZone) });
  }
  return tr("Not open");
};

export const audienceSummary = (mode, count) => {
  const noun = tr(count === 1 ? "person" : "people");
  const values = { count, noun };
  if (mode === "all") return tr("Everyone ({count} {noun})", values);
  if (mode === "hr") return tr("All HR ({count} {noun})", values);
  if (mode === "departments") return tr("Departments ({count} {noun})", values);
  return tr("Specific people ({count} {noun})", values);
};

export const meetingTimeLabels = (meeting, companyTimeZone) => ({
  viewer: formatViewerDateTime(meeting?.startsAt),
  company: formatCompanyDateTime(meeting?.startsAt, companyTimeZone),
});

export const validatePreferredSlots = (slots, now = new Date()) => {
  if (!Array.isArray(slots) || slots.length < 1) {
    return tr("Add at least one preferred slot.");
  }
  if (slots.length > 3) return tr("Add at most three preferred slots.");

  for (const slot of slots) {
    if (!slot?.startsAt) return tr("Choose a date and time for every slot.");
    if (!slot.durationMinutes || slot.durationMinutes < 5) {
      return tr("Every slot needs a duration of at least 5 minutes.");
    }
    if (asDate(slot.startsAt).getTime() <= asDate(now).getTime()) {
      return tr("Preferred slots must be in the future.");
    }
  }

  return "";
};

export const minutesInRoom = (totalSeconds) =>
  Math.max(0, Math.round((Number(totalSeconds) || 0) / 60));

// Reads a company-local date and time and returns the UTC instant. Two passes
// settle the offset around a daylight-saving change.
export const zonedDateTimeToIso = (date, time, timeZone) => {
  const [year, month, day] = String(date || "")
    .split("-")
    .map(Number);
  const [hour, minute] = String(time || "")
    .split(":")
    .map(Number);

  if (!year || !month || !day || Number.isNaN(hour) || Number.isNaN(minute)) {
    return "";
  }

  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  let resolved = wanted;

  for (let pass = 0; pass < 2; pass += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(resolved));
    const value = (type) =>
      Number(parts.find((part) => part.type === type)?.value || 0);
    const localAsUtc = Date.UTC(
      value("year"),
      value("month") - 1,
      value("day"),
      value("hour"),
      value("minute")
    );
    resolved += wanted - localAsUtc;
  }

  return new Date(resolved).toISOString();
};
