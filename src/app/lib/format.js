import { getActiveLanguage } from "../i18n/translate.js";
import { intlLocaleFor } from "../i18n/core.js";

const BUSINESS_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_VALUE = /^(\d{4})-(\d{2})$/;

const DEFAULT_FORMATTING = {
  timeZone: "",
  locale: "",
  currency: "",
  currencyDisplay: "code",
  dateFormatPreference: "locale",
  timeFormat: "locale",
  weekStartsOn: 1,
  timeDisplay: "company",
  employeeTimeZone: "",
};

let formatting = { ...DEFAULT_FORMATTING };

// AuthContext feeds this once per session. Until then the browser defaults are
// the only sensible fallback (the sign-in screen has no company session yet).
export const setCompanyFormatting = (company = {}) => {
  const next = { ...formatting };
  const fields = [
    "locale",
    "currency",
    "currencyDisplay",
    "dateFormatPreference",
    "timeFormat",
    "weekStartsOn",
    "timeDisplay",
    "employeeTimeZone",
  ];

  for (const field of fields) {
    if (company[field] !== undefined && company[field] !== null) {
      next[field] = company[field];
    }
  }
  if (company.timezone !== undefined) next.timeZone = company.timezone || "";
  formatting = next;
};

export const setCompanyTimeZone = (timeZone) => {
  formatting = { ...formatting, timeZone: timeZone || "" };
};

export const resetCompanyFormatting = () => {
  formatting = { ...DEFAULT_FORMATTING };
};

const displayTimeZone = () => {
  if (formatting.timeDisplay !== "device") return formatting.timeZone;
  if (formatting.employeeTimeZone) return formatting.employeeTimeZone;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || formatting.timeZone;
  } catch {
    return formatting.timeZone;
  }
};

const timeZoneLabel = (timeZone = displayTimeZone(), instant = new Date()) => {
  if (!timeZone) return "";
  try {
    return new Intl.DateTimeFormat(localeOption(), {
      timeZone,
      timeZoneName: "short",
      hour: "2-digit",
    })
      .formatToParts(instant)
      .find((part) => part.type === "timeZoneName")?.value || timeZone;
  } catch {
    return timeZone;
  }
};

const localeOption = () => {
  if (getActiveLanguage() === "ar") return intlLocaleFor("ar");
  return formatting.locale ? formatting.locale : undefined;
};
const zoneOption = (timeZone = formatting.timeZone) =>
  timeZone ? { timeZone } : {};

const dateOptions = () => {
  if (formatting.dateFormatPreference === "DMY") {
    return { day: "2-digit", month: "2-digit", year: "numeric" };
  }
  if (formatting.dateFormatPreference === "MDY") {
    return { month: "2-digit", day: "2-digit", year: "numeric" };
  }
  if (formatting.dateFormatPreference === "YMD") {
    return { year: "numeric", month: "2-digit", day: "2-digit" };
  }
  return { year: "numeric", month: "short", day: "numeric" };
};

const timeOptions = () => {
  if (formatting.timeFormat === "12h") return { hour12: true };
  if (formatting.timeFormat === "24h") return { hour12: false };
  return {};
};

const dateTimeOptions = () => ({
  ...dateOptions(),
  hour: "numeric",
  minute: "2-digit",
  ...timeOptions(),
});

const businessDate = (value) => {
  const match = typeof value === "string" ? value.match(BUSINESS_DATE) : null;
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
};

const businessDateAsUtc = (parts) =>
  new Date(Date.UTC(parts.y, parts.m - 1, parts.d, 12));

const todayParts = (timeZone = formatting.timeZone) => {
  const value = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...zoneOption(timeZone),
  }).format(new Date());
  const [y, m, d] = value.split("-").map(Number);
  return { y, m, d };
};

export const todayIso = (timeZone = formatting.timeZone) => {
  const { y, m, d } = todayParts(timeZone);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

export const monthIso = (timeZone = formatting.timeZone) =>
  todayIso(timeZone).slice(0, 7);

export const formatDate = (value) => {
  if (!value) return "-";
  const parts = businessDate(value);
  if (parts) {
    return new Intl.DateTimeFormat(localeOption(), {
      timeZone: "UTC",
      ...dateOptions(),
    }).format(businessDateAsUtc(parts));
  }
  return new Intl.DateTimeFormat(localeOption(), {
    ...dateOptions(),
    ...zoneOption(),
  }).format(new Date(value));
};

export const formatTime = (value, timeZone = formatting.timeZone) => {
  if (!value) return "-";
  return new Intl.DateTimeFormat(localeOption(), {
    hour: "numeric",
    minute: "2-digit",
    ...timeOptions(),
    ...zoneOption(timeZone),
  }).format(new Date(value));
};

export const formatDateTime = (value, timeZone = formatting.timeZone) => {
  if (!value) return "-";
  return new Intl.DateTimeFormat(localeOption(), {
    ...dateTimeOptions(),
    ...zoneOption(timeZone),
  }).format(new Date(value));
};

// Kept for callers that have an explicit zone (a report or a PDF preview).
export const formatDateTimeIn = (value, timeZone) =>
  formatDateTime(value, timeZone);

export const formatViewerDateTime = (value) =>
  `${formatDateTime(value, displayTimeZone())} (${timeZoneLabel(displayTimeZone(), new Date(value))})`;

export const formatCompanyDateTime = (value, timeZone) =>
  `${formatDateTime(value, timeZone)} (${timeZoneLabel(timeZone, new Date(value))})`;

export const formatDateRange = (from, to) => {
  if (!from) return "-";
  if (!to || to === from) return formatDate(from);
  const joiner = getActiveLanguage() === "ar" ? "إلى" : "to";
  return `${formatDate(from)} ${joiner} ${formatDate(to)}`;
};

// Assistant history uses a short relative label in company time.
export const formatRelative = (value, timeZone = formatting.timeZone) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  const today = todayIso(timeZone);
  const dateValue = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...zoneOption(timeZone),
  }).format(date);

  if (dateValue === today) {
    const todayLabel = getActiveLanguage() === "ar" ? "اليوم" : "Today";
    return `${todayLabel} ${formatTime(date, timeZone)}`;
  }

  const [y, m, d] = today.split("-").map(Number);
  const yesterday = new Date(Date.UTC(y, m - 1, d - 1, 12))
    .toISOString()
    .slice(0, 10);
  if (dateValue === yesterday) return getActiveLanguage() === "ar" ? "أمس" : "Yesterday";

  return formatDate(date);
};

export const greetingFor = (timeZone = formatting.timeZone) => {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hour12: false,
      ...zoneOption(timeZone),
    })
      .formatToParts(new Date())
      .find((part) => part.type === "hour")?.value ?? "0"
  );

  if (getActiveLanguage() === "ar") {
    if (hour < 12) return "صباح الخير";
    if (hour < 17) return "طاب يومك";
    return "مساء الخير";
  }
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

// The week containing a company date, not the device date. The company's
// weekStartsOn setting decides whether that is Sunday or Monday.
export const weekStart = (value = todayIso()) => {
  const parts = businessDate(value);
  if (!parts) return value;
  const weekday = new Date(Date.UTC(parts.y, parts.m - 1, parts.d)).getUTCDay();
  const firstDay = Number(formatting.weekStartsOn ?? 1);
  const offset = (weekday - firstDay + 7) % 7;
  return new Date(Date.UTC(parts.y, parts.m - 1, parts.d - offset, 12))
    .toISOString()
    .slice(0, 10);
};

export const monthLabel = (month) => {
  const match = typeof month === "string" ? month.match(MONTH_VALUE) : null;
  if (!match) return month || "-";
  return new Intl.DateTimeFormat(localeOption(), {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(match[1]), Number(match[2]) - 1, 1));
};

const AUDIT_ACTIONS = {
  create: "created",
  update: "updated",
  delete: "deleted",
  finalize: "finalized",
  decision: "decision recorded",
  register: "registered",
  activate: "activated",
  deactivate: "deactivated",
  cancel: "cancelled",
  approve: "approved",
  reject: "rejected",
  login: "signed in",
  logout: "signed out",
  resetPassword: "password reset",
  changePassword: "password changed",
  assign: "assigned",
  markRead: "marked read",
  createHr: "HR account created",
  bulkCreate: "imported",
  review: "reviewed",
  manualReview: "reviewed",
  correctionDecision: "correction decided",
  salaryUpdate: "salary updated",
  dataExport: "data exported",
  erase: "erased",
  import: "imported",
  attachment: "attachment changed",
  rollover: "rollover run",
  accept: "accepted",
  decline: "declined",
  end: "ended",
  reply: "replied",
  reporterReply: "the reporter replied",
  resetTwoFactor: "two-factor reset",
  run: "run",
  enroll: "enrolled",
  remove: "removed",
  publish: "published",
};

const AUDIT_ACTION_PHRASES = {
  "user.createHr": "HR account created",
};

const AUDIT_ACTIONS_AR = {
  create: "إنشاء",
  update: "تحديث",
  delete: "حذف",
  finalize: "اعتماد",
  decision: "تسجيل قرار",
  register: "تسجيل",
  activate: "تفعيل",
  deactivate: "تعطيل",
  cancel: "إلغاء",
  approve: "اعتماد",
  reject: "رفض",
  login: "تسجيل الدخول",
  logout: "تسجيل الخروج",
  resetPassword: "إعادة تعيين كلمة المرور",
  changePassword: "تغيير كلمة المرور",
  assign: "إسناد",
  markRead: "تعليم كمقروء",
  createHr: "إنشاء حساب موارد بشرية",
  bulkCreate: "استيراد",
  review: "مراجعة",
  manualReview: "مراجعة",
  correctionDecision: "تسجيل قرار التصحيح",
  salaryUpdate: "تحديث الراتب",
  dataExport: "تصدير البيانات",
  erase: "محو البيانات",
  import: "استيراد",
  attachment: "تغيير المرفق",
  rollover: "ترحيل الإجازات",
  accept: "قبول",
  decline: "رفض",
  end: "إنهاء",
  reply: "رد",
  reporterReply: "رد مقدم البلاغ",
  resetTwoFactor: "إعادة تعيين التحقق بخطوتين",
  run: "تشغيل",
  enroll: "تسجيل",
  remove: "إزالة",
  publish: "نشر",
};

const AUDIT_ENTITIES_AR = {
  payroll: "الرواتب",
  payrollRun: "دورة الرواتب",
  user: "المستخدم",
  employee: "الموظف",
  leave: "الإجازة",
  leaveRequest: "طلب الإجازة",
  problemReport: "بلاغ مشكلة",
  announcement: "الإعلان",
  settings: "الإعدادات",
  attendance: "الحضور",
  department: "القسم",
  designation: "المسمى الوظيفي",
  holiday: "العطلة",
  meeting: "الاجتماع",
  report: "البلاغ",
  auth: "المصادقة",
  company: "المؤسسة",
  platform: "المنصة",
  leaveType: "نوع الإجازة",
  workSchedule: "جدول العمل",
  holidayCalendar: "تقويم العطلات",
  meetingRequest: "طلب اجتماع",
  retention: "الاحتفاظ بالبيانات",
  face: "بصمة الوجه",
};

const words = (value) =>
  String(value || "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();

const sentenceCase = (value) => {
  const text = words(value);
  return text ? text[0].toUpperCase() + text.slice(1).toLowerCase() : "";
};

// Audit rows are grouped by entity in the API. The UI turns that stable key
// into a sentence instead of exposing implementation names such as
// payroll.finalize to an admin.
// The API groups audit rows by a stable camelCase entity key. Never show that
// key directly: an admin sees a product noun in the active language.
export const formatAuditEntity = (value) => {
  const key = String(value || "").trim();
  if (!key) return "-";
  if (getActiveLanguage() === "ar" && AUDIT_ENTITIES_AR[key]) {
    return AUDIT_ENTITIES_AR[key];
  }
  return sentenceCase(key) || "-";
};

export const formatAuditAction = (value) => {
  const key = String(value || "").trim();
  if (!key) return "-";
  if (AUDIT_ACTION_PHRASES[key]) return AUDIT_ACTION_PHRASES[key];

  const [entity, action] = key.split(".");

  if (getActiveLanguage() === "ar") {
    const arabicEntity = AUDIT_ENTITIES_AR[entity];
    const arabicAction = AUDIT_ACTIONS_AR[action];
    if (arabicEntity && arabicAction) return `تم ${arabicAction} ${arabicEntity}`;
  }

  const title = sentenceCase(entity);
  if (!action) return title || "-";

  const phrase = AUDIT_ACTIONS[action] || words(action).toLowerCase();
  return title ? `${title} ${phrase}` : sentenceCase(phrase);
};

export const formatNumber = (value, options = {}) => {
  if (value === null || value === undefined || value === "") return "-";
  return new Intl.NumberFormat(localeOption(), options).format(
    Number(value) || 0
  );
};

// Arabic is RTL, so an amount and its Latin currency code are two directional
// runs. Unicode isolates keep the ISO code attached to the amount instead of
// letting bidi reorder the code into the middle of the digits. The isolate is a
// text character, so it travels with the value in every context.
const LRI = "\u2066";
const PDI = "\u2069";
export const isolateBidi = (value) => `${LRI}${value}${PDI}`;

// A money string must not have a break opportunity inside it: the amount and
// its code are one token. Intl separates them with a plain space, so every
// space becomes a no-break space and a narrow cell can only move the whole
// value, never split it.
const noBreakSpaces = (text) => String(text).replace(/ /g, "\u00a0");

export const formatMoney = (value, options = {}) => {
  if (value === null || value === undefined || value === "") return "-";

  const currency = options.currency || formatting.currency;
  if (!currency) return formatNumber(value);

  // Some ICU builds report zero decimals for PKR; the stored data and the real
  // server use two, so the demo keeps that answer explicit.
  const digits =
    options.minimumFractionDigits === undefined &&
    String(currency).toUpperCase() === "PKR"
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : {};

  try {
    const formatted = new Intl.NumberFormat(localeOption(), {
      style: "currency",
      currency,
      currencyDisplay: options.display || formatting.currencyDisplay || "code",
      ...digits,
      ...options,
    }).format(Number(value) || 0);
    return isolateBidi(noBreakSpaces(formatted));
  } catch {
    return isolateBidi(noBreakSpaces(`${currency} ${formatNumber(value)}`));
  }
};

// Dashboard headlines are deliberately shorter than an invoice amount. The
// full company currency value is still used everywhere money is reconciled.
// Intl compact currency in Arabic puts the currency between the number and the
// Arabic scale word, which bidi then splits. Build the amount explicitly so the
// number, scale word and currency stay in one readable run.
export const formatCompactMoney = (value) => {
  if (value === null || value === undefined || value === "") return "-";
  const currency = formatting.currency;
  const amount = Number(value) || 0;
  const absolute = Math.abs(amount);
  const scales = [
    { limit: 1_000_000_000, divisor: 1_000_000_000, en: "B", ar: "مليار" },
    { limit: 1_000_000, divisor: 1_000_000, en: "M", ar: "مليون" },
    { limit: 1_000, divisor: 1_000, en: "K", ar: "ألف" },
  ];
  const scale = scales.find((item) => absolute >= item.limit);
  if (!scale) return formatMoney(amount);

  const scaled = new Intl.NumberFormat(localeOption(), {
    maximumFractionDigits: 1,
  }).format(amount / scale.divisor);
  const scaleLabel = getActiveLanguage() === "ar" ? scale.ar : scale.en;
  const text = `${scaled}${scaleLabel}${currency ? ` ${currency}` : ""}`;
  return isolateBidi(noBreakSpaces(text));
};

export const formatLongDate = (value = new Date(), timeZone = formatting.timeZone) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(localeOption(), {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    ...zoneOption(timeZone),
  }).format(date);
};

const shortMonthFormatter = () =>
  new Intl.DateTimeFormat(localeOption(), {
    month: "short",
    timeZone: "UTC",
  });

const weekdayFormatter = () =>
  new Intl.DateTimeFormat(localeOption(), {
    weekday: "short",
    timeZone: "UTC",
  });

const dateLabelOf = (parts) => ({
  day: parts.d,
  month: shortMonthFormatter().format(businessDateAsUtc(parts)),
});

export const formatWeekdayShort = (value) => {
  const parts = businessDate(value);
  if (!parts) return "-";
  return weekdayFormatter().format(businessDateAsUtc(parts));
};

export const formatWeekdayLong = (value) => {
  const parts = businessDate(value);
  if (!parts) return "-";
  return new Intl.DateTimeFormat(localeOption(), {
    weekday: "long",
    timeZone: "UTC",
  }).format(businessDateAsUtc(parts));
};

export const weekStartsOn = () => Number(formatting.weekStartsOn ?? 1);

// "5 to 6 Nov" is the compact shape the dashboard uses for approval rows.
export const formatShortDateRange = (from, to) => {
  const first = businessDate(from);
  if (!first) return "-";
  const start = dateLabelOf(first);
  if (!to || to === from) return `${start.day} ${start.month}`;

  const second = businessDate(to);
  if (!second) return `${start.day} ${start.month}`;
  const end = dateLabelOf(second);

  const joiner = getActiveLanguage() === "ar" ? "إلى" : "to";
  if (first.y === second.y && first.m === second.m) {
    return `${start.day} ${joiner} ${end.day} ${start.month}`;
  }

  return `${start.day} ${start.month} ${joiner} ${end.day} ${end.month}`;
};

// Ratios arrive as fractions (0.157) and are printed as percentages.
const formatPercent = (value, { ratio = true, ...options } = {}) => {
  const amount = Number(value);
  if (value === null || value === undefined || Number.isNaN(amount)) return "-";
  return new Intl.NumberFormat(localeOption(), {
    style: "percent",
    maximumFractionDigits: 1,
    ...options,
  }).format(ratio ? amount : amount / 100);
};

export const formatRatio = (value) => formatPercent(value);
