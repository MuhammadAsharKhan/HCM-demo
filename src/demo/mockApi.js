// The demo API. One module answers every request the client makes, with data
// from localStorage, so the product runs with no server at all.
//
// Endpoint paths, request bodies and response shapes mirror what the real
// Express API returns (see server/src/controllers and server/src/serializers).
// Features that only the full product has — email, file storage, PDF rendering,
// camera enrolment, AI providers — answer with DEMO_UNSUPPORTED instead of
// failing, so the screens show a friendly demo sentence.
import {
  DEMO_UNSUPPORTED_CODE,
  activeEmployees,
  addDays,
  atMinutes,
  badRequest,
  clone,
  conflict,
  db,
  departmentName,
  employeeById,
  employeeByUserId,
  forbidden,
  leaveTypeByCode,
  notAvailable,
  notFound,
  nowIso,
  ok,
  pad,
  paginate,
  requireRole,
  requireUser,
  save,
  serializeEmployeeForRole,
  session,
  signInRole,
  startOfDayUtc,
  todayIso,
  unauthorized,
} from "./mockShared.js";
import {
  clearDemoCurrency,
  demoRoleEmails,
  isDemoCurrency,
  readDemoRegion,
} from "./demoMode.js";
import { unavailableMessage } from "./unavailable.js";
import { createDemoSeed } from "./seed.js";
import {
  addIsoDays,
  demoToday,
  demoWeekStart,
  parseIsoDate,
  weekDatesFrom,
} from "./clock.js";
import { attachYearToDate, computePayrollMonth } from "./payrollEngine.js";
import { decimalsFor, roundMoney, sumMoney } from "./money.js";
import { parseCsv } from "./files/csv.js";
import {
  IMPORT_COLUMNS,
  attendanceCsv,
  bankTransferCsv,
  employeesCsv,
  importTemplateCsv,
  leaveCsv,
  payrollRegisterCsv,
  payrollSummaryCsv,
} from "./files/exports.js";
import { loadArabicFont, arabicFontLoaded } from "./files/pdf.js";
import { buildPayslipPdf } from "./files/payslipPdf.js";
import { getActiveLanguage } from "../app/i18n/translate.js";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const isoDate = (date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

const monthLabel = (month) => {
  const [year, number] = String(month).split("-");
  return `${MONTHS[Number(number) - 1] ?? number} ${year}`;
};

const daysInMonth = (month) => {
  const [year, number] = String(month).split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};

const isHoliday = (dateIso) =>
  db().holidays.some((holiday) => holiday.date === dateIso);

const isWeekend = (date) => db().company.weekendDays.includes(date.getUTCDay());

const isWorkingDay = (dateIso) => {
  const [year, month, day] = dateIso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return !isWeekend(date) && !isHoliday(dateIso);
};

const attendanceRecord = (employeeId, dateIso) =>
  db().attendance.find(
    (record) => record.employeeId === employeeId && record.date === dateIso
  ) ?? null;

const approvedLeaveOn = (employeeId, dateIso) =>
  db().leaveRequests.find(
    (request) =>
      request.employeeId === employeeId &&
      request.status === "approved" &&
      request.startDate <= dateIso &&
      request.endDate >= dateIso
  ) ?? null;

const dayView = (employeeId, dateIso) => {
  const record = attendanceRecord(employeeId, dateIso);
  const leave = approvedLeaveOn(employeeId, dateIso);
  const working = isWorkingDay(dateIso);
  const future = dateIso > demoToday();
  const status = record
    ? record.status
    : leave
      ? "on_leave"
      : future
        ? "future"
        : working
          ? "absent"
          : "off";
  const schedule = db().workSchedules[0];
  return {
    date: dateIso,
    status,
    record: record ? clone(record) : null,
    isWorkingDay: working,
    scheduleId: working ? schedule?.id ?? null : null,
    scheduleName: working ? schedule?.name ?? null : null,
    expectedStart: working ? db().company.officeStart : null,
    expectedEnd: working ? "17:00" : null,
    expectedMinutes: working ? 420 : 0,
    crossesMidnight: false,
    leaveTypeCode: leave?.leaveTypeCode ?? null,
    leavePaid: leave ? leaveTypeByCode(leave.leaveTypeCode)?.isPaid ?? null : null,
  };
};

const attendanceMonth = (employeeId, month) => {
  const total = daysInMonth(month);
  const days = Array.from({ length: total }, (_, index) =>
    dayView(employeeId, `${month}-${pad(index + 1)}`)
  );
  const count = (status) => days.filter((day) => day.status === status).length;
  const worked = days.reduce(
    (sum, day) => sum + (day.record?.workedMinutes ?? 0),
    0
  );
  const overtime = days.reduce(
    (sum, day) => sum + (day.record?.overtimeMinutes ?? 0),
    0
  );
  const expectedDays = days.filter((day) => day.isWorkingDay).length;
  // Mirrors the server contract: present is that status only, and the rate is
  // a 0..1 ratio so the shared percent helper is not multiplied twice.
  const attended =
    count("present") + count("late") + count("missing_checkout") + count("half_day") * 0.5;
  const rateBase =
    count("present") + count("late") + count("half_day") + count("absent") + count("missing_checkout");
  return {
    month,
    days,
    summary: {
      present: count("present"),
      late: count("late"),
      halfDay: count("half_day"),
      absent: count("absent"),
      missingCheckout: count("missing_checkout"),
      onLeave: count("on_leave"),
      off: count("off"),
      expectedDays,
      workedMinutes: worked,
      overtimeMinutes: overtime,
      lateCount: count("late"),
      attendanceRate: rateBase ? Math.round((attended / rateBase) * 10000) / 10000 : 0,
    },
  };
};

const leaveBalanceFor = (employee) => {
  const year = Number(demoToday().slice(0, 4));
  const requests = db().leaveRequests.filter(
    (request) =>
      request.employeeId === employee.id &&
      request.startDate.startsWith(String(year))
  );
  return db().leaveTypes.map((type) => {
    const own = requests.filter((request) => request.leaveTypeCode === type.code);
    const used = own
      .filter((request) => request.status === "approved")
      .reduce((sum, request) => sum + request.days, 0);
    const pending = own
      .filter((request) => request.status === "pending")
      .reduce((sum, request) => sum + request.days, 0);
    const quota = type.yearlyQuota ?? 0;
    return {
      code: type.code,
      name: type.name,
      isPaid: type.isPaid,
      quota: type.yearlyQuota,
      granted: quota,
      carriedOver: 0,
      entitlement: quota,
      carryOverExpiresOn: null,
      used,
      pending,
      remaining: type.yearlyQuota === null ? null : quota - used - pending,
      accrualMethod: type.accrualMethod,
      allowNegativeBalance: type.allowNegativeBalance,
      carryOverLimit: type.carryOverLimit,
      carryOverExpiryMonths: type.carryOverExpiryMonths,
      allowHalfDay: type.allowHalfDay,
      allowHourly: type.allowHourly,
      minimumNoticeDays: type.minimumNoticeDays,
      attachmentRequired: type.attachmentRequired,
      includePublicHolidays: type.includePublicHolidays,
      proratePartialYear: type.proratePartialYear,
    };
  });
};

// ---------------------------------------------------------------- auth view

const userView = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  employeeId: user.employeeId ?? null,
  isActive: user.isActive,
  mustChangePassword: Boolean(user.mustChangePassword),
  twoFactorEnabled: Boolean(user.twoFactorEnabled),
  timeDisplay: user.timeDisplay ?? "24h",
  language: user.language ?? "en",
  lastLoginAt: user.lastLoginAt ?? null,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

const companyView = () => clone(db().company);

const sessionPayload = (user) => {
  const employee = employeeByUserId(user.id);
  return {
    accessToken: "demo-access-token",
    user: userView(user),
    employee: employee
      ? serializeEmployeeForRole("employee", employee, employee.id)
      : null,
    company: companyView(),
    mustChangePassword: false,
    privacy: {
      accepted: true,
      acceptedVersion: db().company.privacyVersion,
      termsAcceptedVersion: db().company.privacyVersion,
      currentVersion: db().company.privacyVersion,
    },
    twoFactor: { enabled: false, required: false, setupRequired: false, policy: "optional" },
    idleTimeoutMinutes: 0,
  };
};

const selfEmployee = () => {
  const user = requireUser();
  const employee = employeeByUserId(user.id);
  if (!employee) throw notFound("This account has no employee record.");
  return { user, employee };
};

// Mirrors the approval rules: HR decides everyone but itself, and an Admin
// decides only requests that belong to an HR employee.
const hrEmployeeIds = () =>
  new Set(
    db()
      .users.filter((user) => user.role === "hr" && user.employeeId)
      .map((user) => user.employeeId)
  );

const canDecideFor = (user, employeeId) => {
  if (user.role === "hr") return employeeId !== user.employeeId;
  if (user.role === "admin") return hrEmployeeIds().has(employeeId);
  return false;
};

// ------------------------------------------------------------------- routes

const routes = [];
const route = (method, path, roles, handler) =>
  routes.push({ method, path, roles, handler, regex: patternToRegex(path) });

function patternToRegex(path) {
  const keys = [];
  const source = path
    .split("/")
    .map((part) => {
      if (!part.startsWith(":")) return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      keys.push(part.slice(1));
      return "([^/]+)";
    })
    .join("/");
  const regex = new RegExp(`^${source}$`);
  regex.keys = keys;
  return regex;
}

const match = (method, path) => {
  for (const item of routes) {
    if (item.method !== method) continue;
    const found = item.regex.exec(path);
    if (!found) continue;
    const params = {};
    item.regex.keys.forEach((key, index) => {
      params[key] = decodeURIComponent(found[index + 1]);
    });
    return { item, params };
  }
  return null;
};

// ---- auth

// The role buttons sign in with the demo address for their role. If the stored
// database came from an older build and no longer carries that account, the
// account is rebuilt from the current seed instead of failing the sign-in. The
// password is never checked: there is no server and no real credential.
const demoRoleForEmail = (email) => {
  const match = Object.entries(demoRoleEmails()).find(
    ([, address]) => address.toLowerCase() === email
  );
  return match?.[0] ?? "";
};

const repairDemoUser = (email) => {
  const role = demoRoleForEmail(email);
  if (!role) return null;
  const fresh = createDemoSeed(readDemoRegion()).users.find(
    (item) => item.role === role
  );
  if (!fresh) return null;
  db().users = [...db().users.filter((item) => item.role !== role), fresh];
  save();
  return fresh;
};

route("post", "/auth/login", null, (ctx) => {
  const email = String(ctx.body?.email ?? "").toLowerCase();
  const user =
    db().users.find((item) => item.email.toLowerCase() === email) ??
    repairDemoUser(email);
  if (!user) {
    const error = new Error("Email or password is incorrect.");
    error.status = 401;
    error.body = { success: false, message: "Email or password is incorrect." };
    throw error;
  }
  signInRole(user.role);
  return ok(sessionPayload(user));
});

route("post", "/auth/refresh", null, () => {
  const stored = session();
  const user = stored?.role ? db().users.find((item) => item.role === stored.role) : null;
  if (!user) throw unauthorized();
  return ok(sessionPayload(user));
});

route("post", "/auth/logout", null, () => ({ success: true, data: {} }));
route("get", "/auth/me", null, () => ok(sessionPayload(requireUser())));
route("get", "/auth/company", null, () => ok({ company: companyView() }));
route("get", "/auth/sessions", null, () => ok({ sessions: clone(db().sessions) }));
route("delete", "/auth/sessions/:id", null, (ctx) => {
  const index = db().sessions.findIndex((item) => item.id === ctx.params.id);
  if (index >= 0) db().sessions.splice(index, 1);
  save();
  return ok({ sessions: clone(db().sessions) });
});
route("post", "/auth/sessions/logout-all", null, () => {
  db().sessions = db().sessions.filter((item) => item.current);
  save();
  return ok({ sessions: clone(db().sessions) });
});
route("post", "/auth/change-password", null, () => notAvailable("changePassword"));
route("post", "/auth/forgot-password", null, () => notAvailable("forgotPassword"));
route("post", "/auth/reset-password", null, () => notAvailable("resetPassword"));
route("post", "/auth/2fa/setup", null, () => notAvailable("twoFactorSetup"));
route("post", "/auth/2fa/enable", null, () => notAvailable("twoFactorEnable"));
route("post", "/auth/2fa/disable", null, () => notAvailable("twoFactorDisable"));
route("post", "/auth/2fa/verify", null, () => notAvailable("twoFactorVerify"));
route("post", "/auth/verify-otp", null, () => notAvailable("verifyOtp"));
route("post", "/auth/privacy/accept", null, () => ok(sessionPayload(requireUser())));
route("get", "/auth/invitation/:token", null, () => notAvailable("invitationView"));
route("post", "/auth/invitation/accept", null, () => notAvailable("invitationAccept"));

// ---- setup / branding / legal / support

route("get", "/setup/status", null, () =>
  ok({
    setupComplete: true,
    companyName: db().company.name,
    defaults: {
      country: db().company.country,
      currency: db().company.currency,
      locale: db().company.locale,
    },
  })
);
route("post", "/setup", null, () => notAvailable("companySetup"));
route("get", "/company/branding", null, () =>
  ok({ companyName: db().company.name, name: db().company.name })
);
route("get", "/legal/:slug", null, (ctx) => {
  const page =
    db().platform.legal.find((item) => item.slug === ctx.params.slug) ?? null;
  return ok({ page });
});
route("get", "/support", null, () => ok(supportView()));
route("get", "/settings", ["admin", "hr"], () => ok({ settings: settingsView() }));
route("patch", "/settings", ["admin"], (ctx) => {
  const body = ctx.body ?? {};
  if (body.currency !== undefined) {
    const code = String(body.currency ?? "").toUpperCase();
    if (!isDemoCurrency(code)) {
      throw badRequest("That currency is not supported");
    }
    body.currency = code;
  }
  const previousCurrency = db().company.currency;
  const map = {
    companyName: "name",
    nationalIdLabel: "nationalIdLabel",
    country: "country",
    currency: "currency",
    currencyDisplay: "currencyDisplay",
    locale: "locale",
    dateFormatPreference: "dateFormatPreference",
    timeFormat: "timeFormat",
    timezone: "timezone",
    weekStartsOn: "weekStartsOn",
    fiscalYearStartMonth: "fiscalYearStartMonth",
    payFrequency: "payFrequency",
    payDay: "payDay",
    payDayAdjustment: "payDayAdjustment",
    officeStart: "officeStart",
    graceMinutes: "graceMinutes",
    halfDayHours: "halfDayHours",
    weekendDays: "weekendDays",
    weeklyHours: "weeklyHours",
    faceRecognitionEnabled: "faceRecognitionEnabled",
    aiEnabled: "aiEnabled",
  };
  for (const [field, companyField] of Object.entries(map)) {
    if (body[field] !== undefined) db().company[companyField] = body[field];
  }
  if (!db().settings) db().settings = {};
  Object.assign(db().settings, body);

  // The real app only changes the label and the formatting; it never converts
  // a stored amount. The demo mirrors that and also relabels its illustrative
  // history, so every screen and file agrees with the chosen currency. The URL
  // preset is dropped here: an explicit save is the choice that lasts.
  if (db().company.currency !== previousCurrency) {
    const currency = db().company.currency;
    for (const employee of db().employees) employee.salaryCurrency = currency;
    for (const payslip of db().payslips) {
      payslip.currency = currency;
      payslip.decimals = decimalsFor(currency);
    }
    for (const run of db().payrollRuns) run.currency = currency;
  }
  clearDemoCurrency();
  save();
  return ok({ settings: settingsView() });
});
route("get", "/settings/data-hosting", ["admin"], () => ok(dataHostingView()));

const settingsView = () => ({
  id: "settings-company",
  companyName: db().company.name,
  nationalIdLabel: db().company.nationalIdLabel,
  slug: db().company.slug ?? "demo-company",
  status: "active",
  country: db().company.country,
  currency: db().company.currency,
  currencyDisplay: db().company.currencyDisplay,
  locale: db().company.locale,
  dateFormatPreference: db().company.dateFormatPreference,
  timeFormat: db().company.timeFormat,
  timezone: db().company.timezone,
  weekStartsOn: db().company.weekStartsOn,
  fiscalYearStartMonth: db().company.fiscalYearStartMonth,
  payFrequency: db().company.payFrequency,
  payDay: db().company.payDay,
  payDayAdjustment: db().company.payDayAdjustment,
  officeStart: db().company.officeStart,
  graceMinutes: db().company.graceMinutes,
  halfDayHours: db().company.halfDayHours,
  weekendDays: db().company.weekendDays,
  weeklyHours: db().company.weeklyHours,
  officeLat: db().company.officeLat ?? 0,
  officeLng: db().company.officeLng ?? 0,
  radiusMeters: 250,
  setupComplete: true,
  currencyLocked: false,
  privacyVersion: db().company.privacyVersion,
  faceRecognitionEnabled: db().company.faceRecognitionEnabled,
  aiEnabled: db().company.aiEnabled,
  aiConsentAt: null,
  hostingRegion: "browser",
  retention: {
    attendanceMonths: 24,
    leaveAttachmentMonths: 12,
    faceMonths: 0,
    auditMonths: 24,
    reportMonths: 24,
  },
  passwordMinLength: 12,
  passwordBreachCheck: true,
  passwordExpiryDays: 0,
  idleTimeoutMinutes: 30,
  twoFactorPolicy: "optional",
  createdAt: db().departments[0]?.createdAt ?? nowIso(),
  updatedAt: nowIso(),
});

const dataHostingView = () => ({
  region: "browser",
  provider: "localStorage",
  database: "demo",
  retention: settingsView().retention,
  updatedAt: nowIso(),
});

const supportView = () => ({
  support: clone(db().support),
  status: {
    today: todayIso(),
    timezone: db().company.timezone,
    inPayrollWindow: false,
    isOpen: true,
    hours: { start: db().support.hoursStart, end: db().support.hoursEnd },
    activeUntil: atMinutes(parseIsoDate(demoToday()), 18 * 60),
    nextOpenAt: atMinutes(addIsoDays(demoToday(), 1), 9 * 60),
  },
});

// ---- dashboard

const rangeDates = (from, to) => {
  const today = demoToday();
  const start = from ? new Date(`${from}T00:00:00Z`) : addDays(parseIsoDate(today), -29);
  const end = to ? new Date(`${to}T00:00:00Z`) : parseIsoDate(today);
  const dates = [];
  for (let date = start; date <= end; date = addDays(date, 1)) {
    dates.push(isoDate(date));
  }
  return dates;
};

const headcountToday = () => activeEmployees().length;

const attendanceForDate = (dateIso) => {
  const records = db().attendance.filter((record) => record.date === dateIso);
  const present = records.filter((record) =>
    ["present", "late", "half_day", "missing_checkout"].includes(record.status)
  ).length;
  const late = records.filter((record) => record.status === "late").length;
  return { records, present, late };
};

const monthlyPayrollSummary = () => {
  const run = db().payrollRuns[db().payrollRuns.length - 1];
  if (!run) return null;
  const nextPayday = new Date(`${run.payDate}T00:00:00Z`);
  const daysToPayday = Math.round(
    (nextPayday - new Date(`${demoToday()}T00:00:00Z`)) / 86400000
  );
  // A pay date that has passed never shows as "due in -4 days": the answer
  // says it is due now and marks it overdue, so the dashboard can say so.
  const dueInDays = Math.max(0, daysToPayday);
  return {
    month: run.month,
    status: run.status,
    net: run.totals.net,
    tax: run.totals.tax,
    processed: run.totals.employees,
    activeEmployees: headcountToday(),
    dueInDays,
    overdue: daysToPayday < 0,
    payDate: run.payDate,
  };
};

const setupChecklist = () => {
  const items = [
    { key: "company", label: "Company details", description: "Name, currency and timezone", to: "/admin/organization", done: true },
    { key: "departments", label: "Departments", description: "At least one department", to: "/admin/organization", done: db().departments.length > 0 },
    { key: "schedule", label: "Work schedule", description: "Working days and hours", to: "/admin/organization", done: db().workSchedules.length > 0 },
    { key: "leave", label: "Leave types", description: "At least one leave type", to: "/admin/organization", done: db().leaveTypes.length > 0 },
    { key: "employees", label: "Employees", description: "Add the first employee", to: "/employees", done: db().employees.length > 0 },
    { key: "payroll", label: "Payroll rules", description: "Confirm the payroll preset", to: "/admin/payroll-rules", done: db().payrollSettings.isConfirmed },
  ];
  return {
    completed: items.filter((item) => item.done).length,
    total: items.length,
    items,
  };
};

const peopleDashboard = (withAnalytics) => {
  const today = demoToday();
  const working = isWorkingDay(today);
  const { present, late } = attendanceForDate(today);
  const onLeave = db().leaveRequests.filter(
    (request) =>
      request.status === "approved" &&
      request.startDate <= today &&
      request.endDate >= today
  ).length;
  const expected = headcountToday();
  const viewer = requireUser();
  const decidable = db().leaveRequests.filter(
    (request) => request.status === "pending" && canDecideFor(viewer, request.employeeId)
  );
  const week = rangeDates(addIsoDays(today, -6), today).map(
    (date) => {
      const day = attendanceForDate(date);
      const dayExpected = isWorkingDay(date) ? expected : 0;
      return {
        date,
        percent: dayExpected ? Math.round((day.present / dayExpected) * 100) : 0,
        present: day.present,
        expected: dayExpected,
        isToday: date === today,
      };
    }
  );

  const expiry = expirySummary();
  // ExpiryCard reads `expiry`, while the Expiring screens read `expiringSoon`.
  // Both are built from the same summary so the card can never disagree.
  const base = {
    filters: { from: null, to: null, department: null },
    today,
    todayIsWorking: working,
    todayOffLabel: working ? "" : "Weekend",
    hasHr: db().users.some((user) => user.role === "hr"),
    setupChecklist: setupChecklist(),
    presentToday: present,
    presentPercent: working && expected ? Math.round((present / expected) * 100) : 0,
    onLeaveToday: onLeave,
    lateToday: late,
    pendingApprovals: {
      leave: decidable.length,
      corrections: db().corrections.filter(
        (item) => item.status === "pending" && canDecideFor(viewer, item.employeeId)
      ).length,
    },
    pendingLeaveCount: decidable.length,
    pendingLeave: decidable.slice(0, 5).map((request) => ({
      id: request.id,
      employeeId: request.employeeId,
      employeeName: request.employeeName,
      leaveTypeName: request.leaveTypeName,
      startDate: request.startDate,
      endDate: request.endDate,
      days: request.days,
    })),
    recentEmployees: [...db().employees]
      .sort((a, b) => String(b.joinDate).localeCompare(String(a.joinDate)))
      .slice(0, 5)
      .map((employee) => ({
        id: employee.id,
        name: employee.name,
        email: employee.email,
        department: employee.department,
        status: employee.status,
        joinDate: employee.joinDate,
      })),
    joinedThisMonth: db().employees.filter((employee) =>
      String(employee.joinDate).startsWith(today.slice(0, 7))
    ).length,
    attendanceWeek: week,
    // The dashboard's "By site today" card reads exactly this shape.
    siteToday: (db().sites ?? []).map((site) => {
      const views = activeEmployees()
        .filter((employee) => employee.siteId === site.id)
        .map((employee) => dayView(employee.id, today));
      const count = (status) =>
        views.filter((item) => item.status === status).length;
      return {
        siteId: site.id,
        siteName: site.name,
        employees: views.length,
        present:
          count("present") + count("half_day") + count("missing_checkout"),
        late: count("late"),
        absent: count("absent"),
        onLeave: count("on_leave"),
      };
    }),
    sitesCount: (db().sites ?? []).length,
    expiringSoon: expiry,
    expiry: {
      total: expiry.total,
      expired: expiry.expired,
      within7: expiry.within7,
      within30: expiry.within30,
      expiringSoon: expiry.within30,
    },
    latestPayroll: monthlyPayrollSummary(),
    monthlyPayroll: monthlyPayrollSummary(),
  };

  if (!withAnalytics) {
    return {
      ...base,
      headcount: headcountToday(),
      attendanceTrend: week.map((day) => ({
        date: day.date,
        rate: day.percent,
        present: day.present,
        expected: day.expected,
      })),
      absenteeismByDepartment: db().departments.map((department) => {
        const count = activeEmployees().filter(
          (employee) => employee.departmentId === department.id
        ).length;
        return {
          departmentId: department.id,
          department: department.name,
          absentDays: 0,
          expectedDays: count * 22,
          absenteeism: 0,
          attendanceRate: 96,
        };
      }),
      leaveByType: db().leaveTypes.map((type) => ({
        code: type.code,
        name: type.name,
        days: db()
          .leaveRequests.filter(
            (request) =>
              request.status === "approved" && request.leaveTypeCode === type.code
          )
          .reduce((sum, request) => sum + request.days, 0),
      })),
      topLateComers: [],
      leaveUtilization: [],
    };
  }

  const latest = monthlyPayrollSummary();
  const payrollCostByMonth = db().payrollRuns.map((run) => ({
    month: run.month,
    employees: run.totals.employees,
    gross: run.totals.gross,
    net: run.totals.net,
  }));
  const byDepartment = db().departments.map((department) => {
    const people = db().employees.filter(
      (employee) => employee.departmentId === department.id
    );
    const gross = people.reduce(
      (sum, employee) =>
        sum +
        employee.basicSalary +
        Math.round((employee.basicSalary * employee.hraPercent) / 100) +
        Math.round((employee.basicSalary * employee.medicalPercent) / 100),
      0
    );
    return {
      departmentId: department.id,
      department: department.name,
      employees: people.length,
      gross,
      net: gross - Math.round(gross * 0.05),
    };
  });

  return {
    ...base,
    headcount: { date: today, count: headcountToday() },
    attritionYtd: {
      from: `${today.slice(0, 4)}-01-01`,
      to: today,
      exits: db().employees.filter((employee) => employee.status !== "active").length,
      startHeadcount: headcountToday(),
      endHeadcount: headcountToday(),
      rate: 0,
    },
    payrollCost: { byMonth: payrollCostByMonth, byDepartment },
    averageSalary: {
      byDepartment: byDepartment.map((row) => ({
        departmentId: row.departmentId,
        department: row.department,
        headcount: row.employees,
        averageGross: row.employees ? Math.round(row.gross / row.employees) : 0,
      })),
      byDesignation: db().designations.map((designation) => {
        const people = db().employees.filter(
          (employee) => employee.designationId === designation.id
        );
        const gross = people.reduce(
          (sum, employee) =>
            sum +
            employee.basicSalary +
            Math.round((employee.basicSalary * employee.hraPercent) / 100),
          0
        );
        return {
          designationId: designation.id,
          designation: designation.name,
          headcount: people.length,
          averageGross: people.length ? Math.round(gross / people.length) : 0,
        };
      }),
    },
    headcountByDepartment: db().departments.map((department) => ({
      departmentId: department.id,
      department: department.name,
      count: activeEmployees().filter(
        (employee) => employee.departmentId === department.id
      ).length,
    })),
    gender: ["female", "male"].map((gender) => ({
      gender,
      count: activeEmployees().filter((employee) => employee.gender === gender).length,
    })),
    tenure: {
      underOneYear: db().employees.filter(
        (employee) => employee.joinDate > addIsoDays(today, -365)
      ).length,
      oneToThreeYears: db().employees.filter(
        (employee) =>
          employee.joinDate <= addIsoDays(today, -365) &&
          employee.joinDate > addIsoDays(today, -365 * 3)
      ).length,
      overThreeYears: db().employees.filter(
        (employee) => employee.joinDate <= addIsoDays(today, -365 * 3)
      ).length,
    },
    auditFeed: db().audit.slice(0, 8).map((entry) => ({
      _id: entry.id,
      actorName: entry.actorName,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      createdAt: entry.createdAt,
    })),
    latestPayroll: latest,
    monthlyPayroll: latest,
  };
};

route("get", "/dashboard/admin", ["admin"], () => ok(peopleDashboard(true)));
route("get", "/dashboard/hr", ["admin", "hr"], () => ok(peopleDashboard(false)));
route("get", "/dashboard/me", ["hr", "employee"], () => {
  const { employee } = selfEmployee();
  const today = demoToday();
  const todayView = dayView(employee.id, today);
  const weekDates = rangeDates(demoWeekStart(), today);
  const sumHours = (dates) =>
    dates.reduce(
      (sum, date) => sum + (attendanceRecord(employee.id, date)?.workedMinutes ?? 0),
      0
    ) / 60;
  const balances = leaveBalanceFor(employee);
  const payslips = db()
    .payslips.filter((payslip) => payslip.employeeId === employee.id)
    .sort((a, b) => String(b.month).localeCompare(String(a.month)));
  const unread = db().notifications.filter(
    (notification) => !notification.readAt
  ).length;

  return ok({
    today: {
      date: today,
      status: todayView.status,
      record: todayView.record,
      canCheckIn: !todayView.record,
      canCheckOut: Boolean(todayView.record && !todayView.record.checkOut),
    },
    hoursToday: Math.round((todayView.record?.workedMinutes ?? 0) / 60),
    hoursThisWeek: Math.round(sumHours(weekDates)),
    weeklyHours: db().company.weeklyHours,
    lateCount: attendanceMonth(employee.id, today.slice(0, 7)).summary.late,
    leaveBalance: balances.find((item) => item.code === "annual")?.remaining ?? 0,
    leaveBalances: balances,
    lastPayslip: payslips[0] ?? null,
    unreadAnnouncements: unread,
    announcements: db()
      .announcements.slice(0, 3)
      .map((announcement) => ({ ...announcement, _id: announcement.id })),
  });
});

// ---- employees

const employeeFilters = (params) => {
  let list = [...db().employees];
  if (params.departmentId) {
    list = list.filter((employee) => employee.departmentId === params.departmentId);
  }
  if (params.siteId) {
    list = list.filter((employee) => employee.siteId === params.siteId);
  }
  if (params.status) {
    list = list.filter((employee) => employee.status === params.status);
  }
  if (params.search) {
    const needle = String(params.search).toLowerCase();
    list = list.filter(
      (employee) =>
        employee.name.toLowerCase().includes(needle) ||
        employee.code.toLowerCase().includes(needle) ||
        employee.email.toLowerCase().includes(needle)
    );
  }
  return list;
};

route("get", "/employees", ["admin", "hr"], (ctx) => {
  const user = requireUser();
  const list = employeeFilters(ctx.query);
  const { slice, pagination } = paginate(list, ctx.query);
  return ok({
    employees: slice.map((employee) =>
      serializeEmployeeForRole(user.role, employee, employee.id, {
        includeSalary: user.role === "admin" && ctx.query.includeSalary === "true",
        maskNationalId: true,
      })
    ),
    pagination,
  });
});

route("post", "/employees", ["admin", "hr"], (ctx) => {
  const body = ctx.body ?? {};
  if (!body.name || !body.email) {
    throw badRequest("Name and email are required.", [
      ...(body.name ? [] : [{ field: "name", message: "Name is required" }]),
      ...(body.email ? [] : [{ field: "email", message: "Email is required" }]),
    ]);
  }
  const department = db().departments.find(
    (item) => item.id === body.departmentId
  ) ?? db().departments[0];
  const designation = db().designations.find(
    (item) => item.id === body.designationId
  ) ?? db().designations.find((item) => item.departmentId === department.id);
  const nextNumber = db().employees.length + 1;
  const employee = {
    id: `emp-${pad(nextNumber + 100)}`,
    code: body.code || `EMP-${pad(nextNumber)}`,
    name: body.name,
    email: body.email,
    phone: body.phone ?? "",
    departmentId: department.id,
    department: department.name,
    designationId: designation?.id ?? "",
    designation: designation?.name ?? "",
    siteId: body.siteId || null,
    siteName:
      db().sites?.find((site) => site.id === body.siteId)?.name ?? "",
    joinDate: body.joinDate ?? todayIso(),
    exitDate: null,
    status: "active",
    timezone: db().company.timezone,
    workScheduleId: db().workSchedules[0]?.id ?? null,
    holidayCalendarId: db().holidayCalendars[0]?.id ?? null,
    basicSalary: Number(body.basicSalary ?? 12000),
    hraPercent: Number(body.hraPercent ?? 25),
    medicalPercent: Number(body.medicalPercent ?? 4),
    gender: body.gender ?? "female",
    dateOfBirth: body.dateOfBirth ?? null,
    nationalId: body.nationalId ?? "",
    address: body.address ?? "",
    addressLine1: body.addressLine1 ?? "",
    addressLine2: body.addressLine2 ?? "",
    region: body.region ?? "",
    postalCode: body.postalCode ?? "",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().employees.push(employee);
  db().audit.unshift({
    id: `audit-new-${Date.now()}`,
    actorId: requireUser().id,
    actorName: requireUser().name,
    actorRole: requireUser().role,
    action: "employee.create",
    entity: "Employee",
    entityId: employee.id,
    before: null,
    after: { summary: "created an employee" },
    createdAt: nowIso(),
  });
  save();
  return ok({ employee: serializeEmployeeForRole(requireUser().role, employee, employee.id) });
});

route("post", "/employees/export-link", ["admin", "hr"], () => notAvailable("employeeExportLink"));

route("get", "/employees/export", ["admin", "hr"], () => csvFile(employeesCsv(db())));
route("get", "/employees/import/template", ["admin", "hr"], () =>
  csvFile(importTemplateCsv(db()))
);
route("post", "/employees/import", ["admin", "hr"], async (ctx) => {
  const file = ctx.body?.file ?? ctx.body?.get?.("file");
  if (!file) throw badRequest("Choose a CSV file");
  const text =
    typeof file.text === "function" ? await file.text() : String(ctx.body?.csv ?? "");
  if (text.includes("\u0000")) throw badRequest("The file is not UTF-8 CSV text");

  const rows = parseCsv(text);
  if (rows.length < 2) throw badRequest("The file has no employee rows");
  const header = rows[0].map((cell) => String(cell).trim());
  const missing = IMPORT_COLUMNS.filter((column) => !header.includes(column));
  if (missing.length > 0) {
    throw badRequest(`The file is missing the column ${missing[0]}`);
  }

  const indexOf = (column) => header.indexOf(column);
  const valueOf = (row, column) => String(row[indexOf(column)] ?? "").trim();
  const departments = new Set(db().departments.map((item) => item.name.toLowerCase()));
  const designations = new Set(db().designations.map((item) => item.name.toLowerCase()));
  const existingCodes = new Set(db().employees.map((employee) => employee.code));
  const existingEmails = new Set(db().employees.map((employee) => employee.email));
  const seenCodes = new Set();
  const seenEmails = new Set();
  const errors = [];
  const valid = [];
  const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

  rows.slice(1).forEach((row, index) => {
    const rowNumber = index + 2;
    const addError = (field, reason) => errors.push({ row: rowNumber, field, reason });
    const code = valueOf(row, "code");
    const name = valueOf(row, "name");
    const email = valueOf(row, "email").toLowerCase();
    const department = valueOf(row, "department");
    const designation = valueOf(row, "designation");
    const joinDate = valueOf(row, "joinDate");
    const status = valueOf(row, "status").toLowerCase() || "active";
    const gender = valueOf(row, "gender").toLowerCase();
    const salaryText = valueOf(row, "basicSalary");
    const dateOfBirth = valueOf(row, "dateOfBirth");

    if (!code) addError("code", "Code is required");
    else if (seenCodes.has(code)) addError("code", `Code ${code} appears more than once in this file`);
    else if (existingCodes.has(code)) addError("code", `Code ${code} already exists`);

    if (!name) addError("name", "Name is required");
    else if (name.length < 2) addError("name", "Name must be at least 2 characters");

    if (!email) addError("email", "Email is required");
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) addError("email", "Email is not valid");
    else if (seenEmails.has(email)) addError("email", `Email ${email} appears more than once in this file`);
    else if (existingEmails.has(email)) addError("email", `Email ${email} already exists`);

    if (!department) addError("department", "Department is required");
    else if (!departments.has(department.toLowerCase())) {
      addError("department", `Unknown department ${department}`);
    }

    if (designation && !designations.has(designation.toLowerCase())) {
      addError("designation", `Unknown designation ${designation}`);
    }

    if (!joinDate) addError("joinDate", "Join date is required");
    else if (!isDate(joinDate)) addError("joinDate", "Join date must be a valid YYYY-MM-DD date");

    if (dateOfBirth && !isDate(dateOfBirth)) {
      addError("dateOfBirth", "Date of birth must be a valid YYYY-MM-DD date");
    }

    if (gender && !["male", "female", "other"].includes(gender)) {
      addError("gender", "Gender must be male, female or other");
    }

    if (!["probation", "active", "exited"].includes(status)) {
      addError("status", "Status must be probation, active or exited");
    }

    const basicSalary = Number(salaryText);
    if (!salaryText) addError("basicSalary", "Basic salary is required");
    else if (Number.isNaN(basicSalary)) addError("basicSalary", "Basic salary must be a number");
    else if (basicSalary <= 0) addError("basicSalary", "Basic salary must be greater than 0");

    if (code) seenCodes.add(code);
    if (email) seenEmails.add(email);

    if (errors.some((entry) => entry.row === rowNumber)) return;

    valid.push({
      code,
      name,
      email,
      phone: valueOf(row, "phone"),
      address: valueOf(row, "address"),
      addressLine1: valueOf(row, "addressLine1"),
      addressLine2: valueOf(row, "addressLine2"),
      region: valueOf(row, "region"),
      postalCode: valueOf(row, "postalCode"),
      gender: gender || null,
      dateOfBirth: dateOfBirth || null,
      department,
      designation,
      joinDate,
      status,
      basicSalary,
      nationalId: valueOf(row, "nationalId"),
    });
  });

  // Same shape as the real controller: the dry run answers with the report
  // itself, a refused import answers 422 with the report in `data`.
  const report = { totalRows: rows.length - 1, validRows: valid.length, errors };
  if (ctx.query?.dryRun === "true") return ok(report);
  if (errors.length > 0) {
    const failure = new Error("Import rejected because some rows have errors");
    failure.status = 422;
    failure.body = {
      success: false,
      message: "Import rejected because some rows have errors",
      data: report,
    };
    throw failure;
  }

  const created = valid.map((values) => {
    const id = `emp-import-${db().employees.length + 1}`;
    const employee = {
      id,
      code: values.code,
      name: values.name,
      email: values.email,
      phone: values.phone,
      address: values.address,
      addressLine1: values.addressLine1,
      addressLine2: values.addressLine2,
      region: values.region,
      postalCode: values.postalCode,
      gender: values.gender,
      dateOfBirth: values.dateOfBirth,
      department: values.department,
      designation: values.designation,
      joinDate: values.joinDate,
      status: values.status,
      basicSalary: values.basicSalary,
      nationalId: values.nationalId,
      salaryCurrency: db().company.currency,
      avatarColor: "#94a3b8",
      demoScenario: "imported",
    };
    db().employees.push(employee);
    return {
      code: employee.code,
      name: employee.name,
      email: employee.email,
      temporaryPassword: `Demo-${Math.random().toString(36).slice(2, 10)}`,
    };
  });
  save();
  return ok({ ...report, created });
});

route("get", "/attendance/export", ["admin", "hr"], (ctx) =>
  csvFile(attendanceCsv(db(), { from: ctx.query.from, to: ctx.query.to }))
);
route("get", "/leave/export", ["admin", "hr"], (ctx) =>
  csvFile(leaveCsv(db(), { from: ctx.query.from, to: ctx.query.to }))
);

route("get", "/employees/:id", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  const employee = employeeById(ctx.params.id);
  if (!employee) throw notFound("Employee not found");
  return ok({
    employee: serializeEmployeeForRole(user.role, employee, user.employeeId, {
      includeSalary: ctx.query.salary === "true",
      maskNationalId: user.role !== "admin",
    }),
  });
});

route("get", "/employees/:id/360", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  const employee = employeeById(ctx.params.id);
  if (!employee) throw notFound("Employee not found");
  const month = ctx.query.month || todayIso().slice(0, 7);
  const payslips =
    user.role === "employee" && user.employeeId !== employee.id
      ? []
      : db()
          .payslips.filter((payslip) => payslip.employeeId === employee.id)
          .sort((a, b) => String(b.month).localeCompare(String(a.month)));
  return ok({
    profile: serializeEmployeeForRole(user.role, employee, user.employeeId, {
      includeSalary: user.role !== "employee",
      maskNationalId: user.role !== "admin",
    }),
    employee: serializeEmployeeForRole(user.role, employee, user.employeeId, {
      includeSalary: user.role !== "employee",
      maskNationalId: user.role !== "admin",
    }),
    salary:
      user.role === "employee"
        ? null
        : {
            basicSalary: employee.basicSalary,
            hraPercent: employee.hraPercent,
            medicalPercent: employee.medicalPercent,
            updatedAt: employee.updatedAt,
          },
    attendance: attendanceMonth(employee.id, month),
    leaveBalances: leaveBalanceFor(employee),
    recentLeaves: db()
      .leaveRequests.filter((request) => request.employeeId === employee.id)
      .sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)))
      .slice(0, 10),
    payslips,
  });
});

route("patch", "/employees/:id", ["admin", "hr"], (ctx) => {
  const employee = employeeById(ctx.params.id);
  if (!employee) throw notFound("Employee not found");
  const body = ctx.body ?? {};
  const department = body.departmentId
    ? db().departments.find((item) => item.id === body.departmentId)
    : null;
  const designation = body.designationId
    ? db().designations.find((item) => item.id === body.designationId)
    : null;
  const fields = [
    "name", "email", "phone", "joinDate", "status", "gender", "dateOfBirth",
    "nationalId", "address", "addressLine1", "addressLine2", "region", "postalCode",
    "siteId",
  ];
  fields.forEach((field) => {
    if (body[field] !== undefined) employee[field] = body[field];
  });
  if (body.siteId !== undefined) {
    employee.siteName =
      db().sites?.find((site) => site.id === body.siteId)?.name ?? "";
  }
  if (department) {
    employee.departmentId = department.id;
    employee.department = department.name;
  }
  if (designation) {
    employee.designationId = designation.id;
    employee.designation = designation.name;
  }
  employee.updatedAt = nowIso();
  save();
  return ok({
    employee: serializeEmployeeForRole(requireUser().role, employee, employee.id),
  });
});

route("patch", "/employees/:id/code", ["admin", "hr"], (ctx) => {
  const employee = employeeById(ctx.params.id);
  if (!employee) throw notFound("Employee not found");
  const code = String(ctx.body?.code ?? "").trim().toUpperCase();
  if (code.length < 2) throw badRequest("The employee code is required.");
  if (
    db().employees.some(
      (item) => item.id !== employee.id && item.code.toUpperCase() === code
    )
  ) {
    throw conflict("That employee code is already in use");
  }
  const before = employee.code;
  employee.code = code;
  employee.updatedAt = nowIso();
  db().audit.unshift({
    id: `audit-code-${Date.now()}`,
    actorId: requireUser().id,
    actorName: requireUser().name,
    actorRole: requireUser().role,
    action: "employee.code",
    entity: "employee",
    entityId: employee.id,
    before: { code: before },
    after: { code },
    createdAt: nowIso(),
  });
  save();
  return ok({
    employee: serializeEmployeeForRole(requireUser().role, employee, employee.id),
  });
});

route("patch", "/employees/:id/salary", ["admin", "hr"], (ctx) => {
  const user = requireUser();
  const employee = employeeById(ctx.params.id);
  if (!employee) throw notFound("Employee not found");
  // Mirrors the server rule: HR cannot change its own salary.
  if (user.role === "hr" && user.employeeId === employee.id) {
    throw forbidden("You cannot change your own salary.");
  }
  const body = ctx.body ?? {};
  ["basicSalary", "hraPercent", "medicalPercent"].forEach((field) => {
    if (body[field] !== undefined) employee[field] = Number(body[field]);
  });
  employee.updatedAt = nowIso();
  save();
  return ok({
    employee: serializeEmployeeForRole("hr", employee, employee.id),
  });
});

// ---- organisation

route("get", "/departments", ["admin", "hr", "employee"], () =>
  ok({ departments: clone(db().departments) })
);
route("post", "/departments", ["admin"], (ctx) => {
  const name = String(ctx.body?.name ?? "").trim();
  if (!name) throw badRequest("Name is required.");
  const department = {
    id: `dept-${Date.now()}`,
    name,
    description: ctx.body?.description ?? "",
    workScheduleId: ctx.body?.workScheduleId ?? db().workSchedules[0]?.id ?? null,
    holidayCalendarId: ctx.body?.holidayCalendarId ?? db().holidayCalendars[0]?.id ?? null,
    isActive: true,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().departments.push(department);
  save();
  return ok({ department });
});
route("patch", "/departments/:id", ["admin"], (ctx) => {
  const department = db().departments.find((item) => item.id === ctx.params.id);
  if (!department) throw notFound("Department not found");
  Object.assign(department, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ department });
});
route("delete", "/departments/:id", ["admin"], (ctx) => {
  const department = db().departments.find((item) => item.id === ctx.params.id);
  if (!department) throw notFound("Department not found");
  // The server refuses a department that is still referenced.
  if (
    db().employees.some((employee) => employee.departmentId === department.id) ||
    db().designations.some((item) => item.departmentId === department.id)
  ) {
    throw conflict("Department is still used by employees or designations");
  }
  db().departments = db().departments.filter((item) => item.id !== department.id);
  save();
  return ok({ deleted: true });
});
route("get", "/designations", ["admin", "hr", "employee"], () =>
  ok({ designations: clone(db().designations) })
);
route("post", "/designations", ["admin"], (ctx) => {
  const name = String(ctx.body?.name ?? "").trim();
  if (!name) throw badRequest("Name is required.");
  const designation = {
    id: `des-${Date.now()}`,
    name,
    departmentId: ctx.body?.departmentId ?? null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().designations.push(designation);
  save();
  return ok({ designation });
});
route("patch", "/designations/:id", ["admin"], (ctx) => {
  const designation = db().designations.find((item) => item.id === ctx.params.id);
  if (!designation) throw notFound("Designation not found");
  Object.assign(designation, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ designation });
});
route("delete", "/designations/:id", ["admin"], (ctx) => {
  const designation = db().designations.find((item) => item.id === ctx.params.id);
  if (!designation) throw notFound("Designation not found");
  if (db().employees.some((employee) => employee.designationId === designation.id)) {
    throw conflict("Designation is still used by employees");
  }
  db().designations = db().designations.filter((item) => item.id !== designation.id);
  save();
  return ok({ deleted: true });
});
route("get", "/leave-types", ["admin", "hr", "employee"], () =>
  ok({ leaveTypes: clone(db().leaveTypes), presets: clone(db().leavePresets) })
);
route("post", "/leave-types", ["admin"], (ctx) => {
  const body = ctx.body ?? {};
  const leaveType = {
    id: `lt-${Date.now()}`,
    code: String(body.code ?? `type-${db().leaveTypes.length + 1}`).toLowerCase(),
    name: body.name ?? "New leave type",
    yearlyQuota: body.yearlyQuota ?? 0,
    isPaid: body.isPaid !== false,
    accrualMethod: body.accrualMethod ?? "annual_grant",
    carryOverLimit: 0,
    carryOverExpiryMonths: 0,
    allowNegativeBalance: false,
    allowHalfDay: Boolean(body.allowHalfDay),
    allowHourly: false,
    minimumNoticeDays: Number(body.minimumNoticeDays ?? 0),
    attachmentRequired: false,
    includePublicHolidays: false,
    proratePartialYear: false,
    eligibility: { gender: "any", minTenureMonths: 0, probationDays: 0 },
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().leaveTypes.push(leaveType);
  save();
  return ok({ leaveType });
});
route("patch", "/leave-types/:id", ["admin"], (ctx) => {
  const leaveType = db().leaveTypes.find((item) => item.id === ctx.params.id);
  if (!leaveType) throw notFound("Leave type not found");
  Object.assign(leaveType, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ leaveType });
});
route("delete", "/leave-types/:id", ["admin"], (ctx) => {
  const leaveType = db().leaveTypes.find((item) => item.id === ctx.params.id);
  if (!leaveType) throw notFound("Leave type not found");
  const used = db().leaveRequests.filter(
    (request) => request.leaveTypeCode === leaveType.code
  ).length;
  if (used > 0) {
    throw conflict(
      `Leave type ${leaveType.name} cannot be deleted because ${used} leave request(s) use it`
    );
  }
  db().leaveTypes = db().leaveTypes.filter((item) => item.id !== leaveType.id);
  save();
  return ok({ deleted: true });
});
route("get", "/work-schedules", ["admin", "hr", "employee"], () =>
  ok({ schedules: clone(db().workSchedules) })
);
route("post", "/work-schedules", ["admin"], (ctx) => {
  const schedule = {
    ...clone(db().workSchedules[0]),
    ...(ctx.body ?? {}),
    id: `schedule-${Date.now()}`,
    isDefault: false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().workSchedules.push(schedule);
  save();
  return ok({ schedule });
});
route("patch", "/work-schedules/:id", ["admin"], (ctx) => {
  const schedule = db().workSchedules.find((item) => item.id === ctx.params.id);
  if (!schedule) throw notFound("Schedule not found");
  Object.assign(schedule, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ schedule });
});
route("delete", "/work-schedules/:id", ["admin"], (ctx) => {
  db().workSchedules = db().workSchedules.filter((item) => item.id !== ctx.params.id);
  save();
  return ok({});
});
route("get", "/holidays", ["admin", "hr", "employee"], () =>
  ok({ holidays: clone(db().holidays) })
);
route("post", "/holidays", ["admin"], (ctx) => {
  const holiday = {
    id: `hol-${Date.now()}`,
    calendarId: ctx.body?.calendarId ?? db().holidayCalendars[0]?.id ?? null,
    date: ctx.body?.date,
    name: ctx.body?.name ?? "Public holiday",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().holidays.push(holiday);
  save();
  return ok({ holiday });
});
route("patch", "/holidays/:id", ["admin"], (ctx) => {
  const holiday = db().holidays.find((item) => item.id === ctx.params.id);
  if (!holiday) throw notFound("Holiday not found");
  Object.assign(holiday, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ holiday });
});
route("delete", "/holidays/:id", ["admin"], (ctx) => {
  const holiday = db().holidays.find((item) => item.id === ctx.params.id);
  if (!holiday) throw notFound("Holiday not found");
  db().holidays = db().holidays.filter((item) => item.id !== holiday.id);
  save();
  return ok({ deleted: true });
});
route("get", "/holidays/calendars", ["admin", "hr", "employee"], () =>
  ok({ calendars: clone(db().holidayCalendars), legacyCount: 0 })
);
route("post", "/holidays/calendars", ["admin"], (ctx) => {
  const calendar = {
    id: `cal-${Date.now()}`,
    name: ctx.body?.name ?? "New calendar",
    description: ctx.body?.description ?? "",
    isDefault: false,
    isActive: true,
    holidayCount: 0,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().holidayCalendars.push(calendar);
  save();
  return ok({ calendar });
});
route("patch", "/holidays/calendars/:id", ["admin"], (ctx) => {
  const calendar = db().holidayCalendars.find((item) => item.id === ctx.params.id);
  if (!calendar) throw notFound("Calendar not found");
  Object.assign(calendar, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ calendar });
});
route("delete", "/holidays/calendars/:id", ["admin"], (ctx) => {
  db().holidayCalendars = db().holidayCalendars.filter(
    (item) => item.id !== ctx.params.id
  );
  save();
  return ok({});
});
route("get", "/holidays/calendars/:id/template", ["admin"], () => notAvailable("holidayTemplate"));
route("post", "/holidays/calendars/:id/import", ["admin"], () => notAvailable("holidayImport"));

// ---- attendance

const minutesOf = (time) => {
  const [hour, minute] = String(time).split(":").map(Number);
  return hour * 60 + minute;
};

const shiftOf = (employee) =>
  db().shifts?.find((shift) => shift.id === employee.shiftId) ?? null;

route("get", "/attendance/today", ["hr", "employee"], () => {
  const { employee } = selfEmployee();
  const today = demoToday();
  const view = dayView(employee.id, today);
  return ok({
    date: today,
    record: view.record,
    status: view.status,
    shift: shiftOf(employee),
    site: db().sites?.find((site) => site.id === employee.siteId) ?? null,
    canCheckIn: !view.record,
    canCheckOut: Boolean(view.record && !view.record.checkOut),
  });
});

// A check-in follows the shift, not the clock in the visitor's time zone: a
// night-shift cleaner checks in just after 22:00 on the demo's working day.
route("post", "/attendance/check-in", ["hr", "employee"], () => {
  const { employee } = selfEmployee();
  const today = demoToday();
  if (attendanceRecord(employee.id, today)) {
    throw badRequest("You already checked in today.");
  }
  const shift = shiftOf(employee);
  const startMinutes = shift ? minutesOf(shift.start) : 9 * 60;
  const offset = 3 + Math.floor(Math.random() * 10);
  const checkIn = atMinutes(parseIsoDate(today), startMinutes + offset);
  const record = {
    id: `att-${employee.id}-${today}`,
    employeeId: employee.id,
    date: today,
    shiftId: employee.shiftId ?? null,
    siteId: employee.siteId ?? null,
    checkIn,
    checkOut: null,
    source: "web",
    status:
      offset > db().company.graceMinutes ? "late" : "present",
    workedMinutes: 0,
    overtimeMinutes: 0,
    location: null,
    faceCount: null,
    faceMatch: null,
    reviewStatus: "not_required",
    reviewComment: "",
    reviewedAt: null,
    createdAt: checkIn,
    updatedAt: checkIn,
  };
  db().attendance.push(record);
  save();
  return ok({ record });
});

route("post", "/attendance/check-out", ["hr", "employee"], () => {
  const { employee } = selfEmployee();
  const today = demoToday();
  const record = attendanceRecord(employee.id, today);
  if (!record) throw badRequest("Check in first.");
  if (record.checkOut) throw badRequest("You already checked out today.");
  const shift = shiftOf(employee);
  const startMinutes = shift ? minutesOf(shift.start) : 9 * 60;
  const endMinutes = startMinutes + 480;
  // Both branches stay on the demo's own day, so the month view never shows a
  // check-out that happened on a different date than the check-in.
  record.checkOut = atMinutes(
    parseIsoDate(today),
    shift ? endMinutes + 2 : 17 * 60
  );
  record.workedMinutes = shift
    ? 420
    : Math.max(
        0,
        Math.round((new Date(record.checkOut) - new Date(record.checkIn)) / 60000) - 60
      );
  record.overtimeMinutes = 0;
  record.updatedAt = record.checkOut;
  save();
  return ok({ record });
});

route("get", "/attendance/me", ["hr", "employee"], (ctx) => {
  const { employee } = selfEmployee();
  return ok(
    attendanceMonth(employee.id, ctx.query.month || demoToday().slice(0, 7))
  );
});

route("get", "/attendance/employee/:employeeId", ["admin", "hr"], (ctx) => {
  const employee = employeeById(ctx.params.employeeId);
  if (!employee) throw notFound("Employee not found");
  return ok(
    attendanceMonth(employee.id, ctx.query.month || demoToday().slice(0, 7))
  );
});

const boardRows = (params) => {
  const dates = rangeDates(params.from, params.to);
  const employees = activeEmployees().filter(
    (employee) =>
      (params.departmentId ? employee.departmentId === params.departmentId : true) &&
      (params.siteId ? employee.siteId === params.siteId : true)
  );
  const rows = [];
  dates.forEach((date) => {
    employees.forEach((employee) => {
      const view = dayView(employee.id, date);
      rows.push({
        employeeId: employee.id,
        code: employee.code,
        name: employee.name,
        department: employee.department,
        designation: employee.designation,
        siteId: employee.siteId ?? null,
        siteName: employee.siteName ?? "",
        shiftId: employee.shiftId ?? null,
        shiftName: employee.shiftName ?? "",
        date,
        status: view.status,
        checkIn: view.record?.checkIn ?? null,
        checkOut: view.record?.checkOut ?? null,
        workedMinutes: view.record?.workedMinutes ?? 0,
        source: view.record?.source ?? "",
        recordId: view.record?.id ?? null,
        reviewStatus: view.record?.reviewStatus ?? "not_required",
        reviewComment: view.record?.reviewComment ?? "",
        reviewedAt: view.record?.reviewedAt ?? null,
        distanceMeters: view.record?.location?.distanceMeters ?? null,
        faceMatch: view.record?.faceMatch ?? null,
      });
    });
  });
  return rows;
};

route("get", "/attendance/board", ["admin", "hr"], (ctx) => {
  // A single date from the board's date picker is the whole range: the board
  // must show the day the visitor picked, not a rolling week.
  const pickedDate = ctx.query.date || "";
  const params = {
    from: ctx.query.from || (pickedDate || addIsoDays(demoToday(), -7)),
    to: ctx.query.to || (pickedDate || demoToday()),
    departmentId: ctx.query.departmentId || "",
    siteId: ctx.query.siteId || "",
  };
  let rows = boardRows(params);
  if (ctx.query.status) {
    rows = rows.filter((row) => row.status === ctx.query.status);
  }
  if (ctx.query.search) {
    const needle = String(ctx.query.search).toLowerCase();
    rows = rows.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        row.code.toLowerCase().includes(needle)
    );
  }
  const summary = {
    total: rows.length,
    present: rows.filter((row) => row.status === "present").length,
    late: rows.filter((row) => row.status === "late").length,
    half_day: rows.filter((row) => row.status === "half_day").length,
    absent: rows.filter((row) => row.status === "absent").length,
    on_leave: rows.filter((row) => row.status === "on_leave").length,
    missing_checkout: rows.filter((row) => row.status === "missing_checkout").length,
    off: rows.filter((row) => row.status === "off").length,
    not_employed: 0,
    future: rows.filter((row) => row.status === "future").length,
    attendanceRate: 0,
  };
  const attended =
    summary.present + summary.late + summary.missing_checkout + summary.half_day * 0.5;
  const expected =
    summary.present + summary.late + summary.half_day + summary.absent + summary.missing_checkout;
  summary.attendanceRate = expected ? Math.round((attended / expected) * 10000) / 10000 : 0;
  const { slice, pagination } = paginate(rows, { ...ctx.query, limit: ctx.query.limit || 50 });
  return ok({
    date: params.to,
    today: demoToday(),
    summaryScope: "range",
    rows: slice,
    summary,
    pagination,
  });
});

route("patch", "/attendance/:id/review", ["admin", "hr"], (ctx) => {
  const record = db().attendance.find((item) => item.id === ctx.params.id);
  if (!record) throw notFound("Record not found");
  record.reviewStatus = ctx.body?.reviewStatus ?? "approved";
  record.reviewComment = ctx.body?.reviewComment ?? "";
  record.reviewedAt = nowIso();
  record.updatedAt = nowIso();
  save();
  return ok({ record });
});

route("get", "/attendance/corrections", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  // An employee sees only their own requests, exactly as the service scopes it.
  const list =
    user.role === "employee"
      ? db().corrections.filter((item) => item.employeeId === user.employeeId)
      : db().corrections;
  const { slice, pagination } = paginate(list, ctx.query);
  return ok({ corrections: clone(slice), pagination });
});
route("post", "/attendance/corrections", ["hr", "employee"], (ctx) => {
  const { employee } = selfEmployee();
  const correction = {
    id: `correction-${Date.now()}`,
    employeeId: employee.id,
    employeeName: employee.name,
    employeeCode: employee.code,
    date: ctx.body?.date ?? todayIso(),
    requestedCheckIn: ctx.body?.requestedCheckIn ?? null,
    requestedCheckOut: ctx.body?.requestedCheckOut ?? null,
    reason: ctx.body?.reason ?? "",
    status: "pending",
    decidedBy: null,
    decisionComment: "",
    decidedAt: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().corrections.unshift(correction);
  save();
  return ok({ correction });
});
route("patch", "/attendance/corrections/:id", ["admin", "hr"], (ctx) => {
  const correction = db().corrections.find((item) => item.id === ctx.params.id);
  if (!correction) throw notFound("Correction not found");
  if (!canDecideFor(requireUser(), correction.employeeId)) {
    throw forbidden("You cannot decide this request.");
  }
  correction.status = ctx.body?.status ?? "approved";
  correction.decisionComment = ctx.body?.decisionComment ?? "";
  correction.decidedBy = requireUser().id;
  correction.decidedAt = nowIso();
  correction.updatedAt = nowIso();
  save();
  return ok({ correction });
});

// Face recognition is a live-service feature, but the demo still follows the
// company toggle: when an Admin turns it on, the screens offer enrolment and
// the first attempt answers with the demo's friendly sentence instead of
// loading a model.
const faceStatus = () => {
  const enabled = db().company.faceRecognitionEnabled === true;
  return {
    enabled,
    available: enabled,
    required: false,
    enrolled: false,
    consent: false,
    reason: enabled ? DEMO_UNSUPPORTED_CODE : "DISABLED",
  };
};
route("get", "/attendance/face/status", ["hr", "employee"], () => ok(faceStatus()));
route("get", "/attendance/face/:employeeId/status", ["admin", "hr"], () => ok(faceStatus()));
route("post", "/attendance/face/enroll", ["hr", "employee"], () => notAvailable("faceEnrol"));
route("delete", "/attendance/face/enroll", ["hr", "employee"], () => notAvailable("faceRemove"));
route("delete", "/attendance/face/:employeeId/enroll", ["admin", "hr"], () => notAvailable("faceRemove"));

// ---- leave

route("get", "/leave/balance", ["hr", "employee"], () => {
  const { employee } = selfEmployee();
  return ok({
    year: Number(demoToday().slice(0, 4)),
    balances: leaveBalanceFor(employee),
  });
});

route("get", "/leave/requests", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  let list = [...db().leaveRequests];
  if (user.role === "employee") {
    list = list.filter((request) => request.employeeId === user.employeeId);
  } else if (ctx.query.employeeId) {
    list = list.filter((request) => request.employeeId === ctx.query.employeeId);
  }
  if (ctx.query.status) {
    list = list.filter((request) => request.status === ctx.query.status);
  }
  if (ctx.query.type) {
    list = list.filter((request) => request.leaveTypeCode === ctx.query.type);
  }
  if (ctx.query.from) {
    list = list.filter((request) => request.endDate >= ctx.query.from);
  }
  if (ctx.query.to) {
    list = list.filter((request) => request.startDate <= ctx.query.to);
  }
  list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const { slice, pagination } = paginate(list, ctx.query);
  return ok({ requests: clone(slice), pagination });
});

route("post", "/leave/preview", ["hr", "employee"], (ctx) => {
  const { employee } = selfEmployee();
  const type = leaveTypeByCode(ctx.body?.leaveTypeCode);
  if (!type) throw badRequest("Choose a leave type.");
  const start = ctx.body?.startDate;
  const end = ctx.body?.endDate || start;
  if (!start) throw badRequest("Choose a start date.");
  let days = 0;
  for (
    let date = new Date(`${start}T00:00:00Z`);
    date <= new Date(`${end}T00:00:00Z`);
    date = addDays(date, 1)
  ) {
    days += isWorkingDay(isoDate(date)) ? 1 : 0;
  }
  const balance = leaveBalanceFor(employee).find((item) => item.code === type.code);
  const remaining = balance?.remaining ?? type.yearlyQuota;
  return ok({
    days,
    workingDays: days,
    leaveType: type,
    balance,
    remainingAfter: remaining === null ? null : remaining - days,
    sufficientBalance:
      type.allowNegativeBalance || remaining === null || remaining - days >= 0,
    requiresAttachment: type.attachmentRequired,
  });
});

route("post", "/leave/requests", ["hr", "employee"], (ctx) => {
  const { employee } = selfEmployee();
  const type = leaveTypeByCode(ctx.body?.leaveTypeCode);
  if (!type) throw badRequest("Choose a leave type.");
  if (!ctx.body?.startDate) throw badRequest("Choose a start date.");
  const start = ctx.body.startDate;
  const end = ctx.body.endDate || start;
  let days = 0;
  for (
    let date = new Date(`${start}T00:00:00Z`);
    date <= new Date(`${end}T00:00:00Z`);
    date = addDays(date, 1)
  ) {
    days += isWorkingDay(isoDate(date)) ? 1 : 0;
  }
  const request = {
    id: `leave-${Date.now()}`,
    employeeId: employee.id,
    employeeName: employee.name,
    employeeCode: employee.code,
    leaveTypeCode: type.code,
    leaveTypeName: type.name,
    startDate: start,
    endDate: end,
    days: days || 1,
    duration: ctx.body?.duration ?? "full_day",
    hours: Number(ctx.body?.hours ?? 0),
    hasAttachment: Boolean(ctx.body?.attachmentName),
    reason: ctx.body?.reason ?? "",
    status: "pending",
    decidedBy: null,
    decisionComment: "",
    decidedAt: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().leaveRequests.unshift(request);
  save();
  return ok({ request });
});

route("patch", "/leave/requests/:id/decision", ["admin", "hr"], (ctx) => {
  const request = db().leaveRequests.find((item) => item.id === ctx.params.id);
  if (!request) throw notFound("Leave request not found");
  if (!canDecideFor(requireUser(), request.employeeId)) {
    throw forbidden("You cannot decide this request.");
  }
  if (request.status !== "pending") throw badRequest("This request is already decided.");
  const decision = String(ctx.body?.decision ?? ctx.body?.status ?? "approved");
  request.status = decision === "rejected" ? "rejected" : "approved";
  request.decidedBy = requireUser().id;
  request.decisionComment = ctx.body?.comment ?? "";
  request.decidedAt = nowIso();
  request.updatedAt = nowIso();
  save();
  return ok({ request });
});

route("patch", "/leave/requests/:id/cancel", ["hr", "employee"], (ctx) => {
  const user = requireUser();
  const request = db().leaveRequests.find((item) => item.id === ctx.params.id);
  if (!request) throw notFound("Leave request not found");
  if (request.employeeId !== user.employeeId) {
    throw forbidden("You can only cancel your own leave request");
  }
  if (request.status !== "pending" && request.status !== "approved") {
    throw badRequest("This request cannot be cancelled.");
  }
  request.status = "cancelled";
  request.updatedAt = nowIso();
  save();
  return ok({ request });
});

route("get", "/leave/requests/:id/attachment", ["admin", "hr", "employee"], () => notAvailable("leaveAttachment"));
route("get", "/leave/calendar", ["admin", "hr", "employee"], (ctx) => {
  const from = ctx.query.from || `${todayIso().slice(0, 7)}-01`;
  const to = ctx.query.to || todayIso();
  const entries = db()
    .leaveRequests.filter(
      (request) =>
        request.status === "approved" &&
        request.startDate <= to &&
        request.endDate >= from
    )
    .map((request) => ({
      id: request.id,
      employeeId: request.employeeId,
      employeeName: request.employeeName,
      leaveTypeCode: request.leaveTypeCode,
      leaveTypeName: request.leaveTypeName,
      startDate: request.startDate,
      endDate: request.endDate,
      days: request.days,
      status: request.status,
    }));
  return ok({ from, to, entries });
});
route("get", "/leave/rollover/preview", ["admin"], () =>
  ok({ employees: [], totalDays: 0 })
);
route("post", "/leave/rollover/run", ["admin"], () => notAvailable("leaveRollover"));

// ---- payroll

const runById = (id) => db().payrollRuns.find((run) => run.id === id);

const demoFile = ({ blob, filename, type }) => ({
  __demoFile: true,
  blob,
  filename,
  type,
});

const csvFile = (file) =>
  demoFile({ blob: file.blob, filename: file.filename, type: "text/csv;charset=utf-8" });

const runFile = (ctx, build) => {
  const run = runById(ctx.params.id);
  if (!run) throw notFound("Payroll run not found");
  return csvFile(build(db(), run));
};

let arabicFontPromise = null;
const ensureArabicFont = async () => {
  if (arabicFontLoaded()) return;
  if (!arabicFontPromise) {
    const base = import.meta.env?.BASE_URL ?? "/";
    arabicFontPromise = fetch(`${base}fonts/Amiri-Regular.ttf`)
      .then((response) => {
        if (!response.ok) throw new Error("The Arabic font could not be loaded");
        return response.arrayBuffer();
      })
      .then((buffer) => loadArabicFont(buffer));
  }
  await arabicFontPromise;
};

const payslipsForMonth = (month) =>
  db().payslips.filter((payslip) => payslip.month === month);

const totalsFrom = (payslips) => {
  const currency = db().company.currency;
  return {
    employees: payslips.length,
    gross: sumMoney(payslips.map((payslip) => payslip.gross), currency),
    deductions: sumMoney(payslips.map((payslip) => payslip.deductions), currency),
    tax: sumMoney(payslips.map((payslip) => payslip.tax), currency),
    net: sumMoney(payslips.map((payslip) => payslip.netPay), currency),
  };
};

// Rebuilds one month from the current rules, attendance, leave and salaries, so
// editing a rule and pressing recalculate changes the payslips on screen.
const recalculateMonth = (month) => {
  const company = db().company;
  const { payslips, totals } = computePayrollMonth({
    month,
    company,
    holidays: db().holidays,
    employees: db().employees,
    attendance: db().attendance,
    leaveRequests: db().leaveRequests,
    leaveTypes: db().leaveTypes,
    components: db().payrollComponents ?? [],
    settings: db().payrollSettings ?? {},
    today: todayIso(),
    summaries: db().attendanceSummaries ?? [],
  });

  const others = db().payslips.filter((payslip) => payslip.month !== month);
  db().payslips = attachYearToDate([...others, ...payslips], company.currency);
  return { totals, payslips };
};

route("get", "/payroll/runs", ["admin", "hr"], (ctx) => {
  const { slice, pagination } = paginate(
    [...db().payrollRuns].sort((a, b) => String(b.month).localeCompare(String(a.month))),
    ctx.query
  );
  return ok({ runs: clone(slice), pagination });
});

route("get", "/payroll/runs/:id", ["admin", "hr"], (ctx) => {
  const run = runById(ctx.params.id);
  if (!run) throw notFound("Payroll run not found");
  return ok({
    run: clone(run),
    payslips: clone(
      db().payslips.filter((payslip) => payslip.runId === run.id)
    ),
  });
});

route("get", "/payroll/runs/:id/register", ["admin", "hr"], (ctx) =>
  runFile(ctx, payrollRegisterCsv)
);
route("get", "/payroll/runs/:id/summary", ["admin", "hr"], (ctx) =>
  runFile(ctx, payrollSummaryCsv)
);
route("get", "/payroll/runs/:id/bank-file", ["admin", "hr"], (ctx) => {
  if (db().region !== "gulf") {
    throw badRequest("The sample bank transfer file is available for the Gulf company only");
  }
  return runFile(ctx, bankTransferCsv);
});
route("get", "/payroll/runs/:id/register.pdf", ["admin", "hr"], () => notAvailable("payrollRegisterPdf"));
route("post", "/payroll/runs", ["admin", "hr"], (ctx) => {
  const month = ctx.body?.month ?? todayIso().slice(0, 7);
  if (month > todayIso().slice(0, 7)) {
    throw badRequest("A future month cannot be processed");
  }
  const existing = runById(`run-${month}`);
  if (existing?.status === "finalized") {
    throw conflict("This month is already finalized");
  }
  if (existing?.status === "approved") {
    throw conflict("This run is approved. Finalize it, or reset the demo data to edit it.");
  }

  const { totals } = recalculateMonth(month);

  if (existing) {
    existing.totals = totals;
    existing.recalculatedBy = { name: requireUser().name };
    existing.updatedAt = nowIso();
    save();
    return ok({ run: clone(existing) });
  }

  const run = {
    id: `run-${month}`,
    month,
    status: "draft",
    currency: db().company.currency,
    demoBankTransfer: db().region === "gulf",
    payDate: `${month}-28`,
    presetName: db().payrollSettings.presetName,
    ruleVersion: db().payrollSettings.ruleVersion,
    prorationRule: "working_days",
    unpaidLeaveRule: "per_day",
    totals,
    createdBy: { name: requireUser().name },
    finalizedBy: null,
    approvedBy: null,
    recalculatedBy: null,
    createdAt: nowIso(),
    approvedAt: null,
    finalizedAt: null,
  };
  db().payrollRuns.push(run);
  save();
  return ok({ run: clone(run) });
});
route("post", "/payroll/runs/:id/approve", ["admin", "hr"], (ctx) => {
  const run = runById(ctx.params.id);
  if (!run) throw notFound("Payroll run not found");
  if (run.status === "finalized") throw badRequest("This run is already finalized.");
  if (run.status === "approved") throw badRequest("This run is already approved.");

  const { totals } = recalculateMonth(run.month);
  run.totals = totals;
  run.status = "approved";
  run.approvedBy = { name: requireUser().name };
  run.approvedAt = nowIso();
  save();
  return ok({ run: clone(run) });
});
route("post", "/payroll/runs/:id/finalize", ["admin"], (ctx) => {
  const run = runById(ctx.params.id);
  if (!run) throw notFound("Payroll run not found");
  if (run.status === "finalized") throw badRequest("This run is already finalized.");
  run.totals = totalsFrom(payslipsForMonth(run.month));
  run.status = "finalized";
  run.finalizedBy = { name: requireUser().name };
  run.finalizedAt = nowIso();
  save();
  return ok({ run: clone(run) });
});
const canSeePayslip = (payslip) => {
  const user = requireUser();
  return user.role !== "employee" || payslip.employeeId === user.employeeId;
};

route("get", "/payroll/payslips/me", ["hr", "employee"], () => {
  const { employee } = selfEmployee();
  const payslips = db()
    .payslips.filter((payslip) => {
      if (payslip.employeeId !== employee.id) return false;
      const run = db().payrollRuns.find((item) => item.month === payslip.month);
      return run?.status === "finalized";
    })
    .sort((a, b) => String(b.month).localeCompare(String(a.month)));
  return ok({ payslips: clone(payslips) });
});
route("get", "/payroll/payslips/:id", ["admin", "hr", "employee"], (ctx) => {
  const payslip = db().payslips.find((item) => item.id === ctx.params.id);
  if (!payslip) throw notFound("Payslip not found");
  if (!canSeePayslip(payslip)) throw forbidden("This payslip belongs to another employee");
  return ok({ payslip: clone(payslip) });
});
route("get", "/payroll/payslips/:id/pdf", ["admin", "hr", "employee"], async (ctx) => {
  const payslip = db().payslips.find((item) => item.id === ctx.params.id);
  if (!payslip) throw notFound("Payslip not found");
  if (!canSeePayslip(payslip)) throw forbidden("This payslip belongs to another employee");

  const language = getActiveLanguage();
  if (language === "ar") await ensureArabicFont();

  const file = buildPayslipPdf({
    payslip,
    company: db().company,
    region: db().region,
    language,
    subtitle: `${db().company.currency} · demo company`,
  });
  return demoFile({ blob: file.blob, filename: file.filename, type: "application/pdf" });
});
route("post", "/payroll/payslips/:id/download-link", ["admin", "hr", "employee"], () =>
  notAvailable("payslipDownloadLink")
);
route("get", "/payroll/preview", ["admin", "hr"], () => notAvailable("payrollPreview"));
route("get", "/payroll/rules", ["admin", "hr"], () =>
  ok({
    settings: clone(db().payrollSettings),
    components: clone(db().payrollComponents),
    taxTables: clone(db().payrollTaxTables),
    presets: clone(db().payrollPresets ?? []),
    versions: [1],
  })
);
route("patch", "/payroll/rules/settings", ["admin"], (ctx) => {
  Object.assign(db().payrollSettings, ctx.body ?? {}, { updatedAt: nowIso() });
  db().payrollSettings.ruleVersion += 1;
  db().payrollSettings.isConfirmed = false;
  save();
  return ok({ settings: clone(db().payrollSettings) });
});
route("put", "/payroll/rules", ["admin"], (ctx) => {
  if (Array.isArray(ctx.body?.components)) {
    db().payrollComponents = ctx.body.components.map((component, index) => ({
      ...component,
      id: component.id ?? `pc-${index + 1}`,
      ruleVersion: db().payrollSettings.ruleVersion + 1,
    }));
  }
  db().payrollSettings.ruleVersion += 1;
  db().payrollSettings.isConfirmed = false;
  db().payrollSettings.updatedAt = nowIso();
  save();
  return ok({
    settings: clone(db().payrollSettings),
    components: clone(db().payrollComponents),
    taxTables: clone(db().payrollTaxTables),
  });
});
route("post", "/payroll/rules/confirm", ["admin"], () => {
  db().payrollSettings.isConfirmed = true;
  db().payrollSettings.confirmedVersion = db().payrollSettings.ruleVersion;
  db().payrollSettings.confirmedAt = nowIso();
  db().payrollSettings.confirmedBy = requireUser().name;
  save();
  return ok({ settings: clone(db().payrollSettings) });
});
route("post", "/payroll/rules/import", ["admin"], () => notAvailable("payrollRulesImport"));
route("post", "/payroll/rules/preset", ["admin"], (ctx) => {
  if (ctx.body?.presetCode) {
    db().payrollSettings.presetCode = ctx.body.presetCode;
    db().payrollSettings.presetName =
      ctx.body.presetName ?? ctx.body.presetCode;
  }
  save();
  return ok({
    settings: clone(db().payrollSettings),
    components: clone(db().payrollComponents),
    taxTables: clone(db().payrollTaxTables),
  });
});

// ---- announcements / notifications / audit

route("get", "/announcements", ["admin", "hr", "employee"], (ctx) => {
  const { slice, pagination } = paginate(db().announcements, {
    ...ctx.query,
    limit: ctx.query.limit || 20,
  });
  return ok({ announcements: clone(slice), pagination });
});
route("post", "/announcements", ["admin", "hr"], (ctx) => {
  const user = requireUser();
  const announcement = {
    id: `announcement-${Date.now()}`,
    title: String(ctx.body?.title ?? "").trim(),
    body: String(ctx.body?.body ?? "").trim(),
    authorId: user.id,
    authorName: user.name,
    authorRole: user.role,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  if (!announcement.title || !announcement.body) {
    throw badRequest("A title and a message are required.", [
      ...(announcement.title ? [] : [{ field: "title", message: "Title is required" }]),
      ...(announcement.body ? [] : [{ field: "body", message: "Message is required" }]),
    ]);
  }
  db().announcements.unshift(announcement);
  save();
  return ok({ announcement });
});
route("delete", "/announcements/:id", ["admin", "hr"], (ctx) => {
  db().announcements = db().announcements.filter(
    (item) => item.id !== ctx.params.id
  );
  save();
  return ok({});
});

route("get", "/notifications", null, (ctx) => {
  const { slice, pagination } = paginate(db().notifications, {
    ...ctx.query,
    limit: ctx.query.limit || 20,
  });
  return ok({
    notifications: clone(slice),
    unreadCount: db().notifications.filter((item) => !item.readAt).length,
    pagination,
  });
});
route("get", "/notifications/unread-count", null, () =>
  ok({ count: db().notifications.filter((item) => !item.readAt).length })
);
route("patch", "/notifications/:id/read", null, (ctx) => {
  const notification = db().notifications.find((item) => item.id === ctx.params.id);
  if (!notification) throw notFound("Notification not found");
  notification.readAt = notification.readAt || nowIso();
  save();
  return ok({ notification });
});
route("post", "/notifications/read-all", null, () => {
  db()
    .notifications.filter((item) => !item.readAt)
    .forEach((item) => {
      item.readAt = nowIso();
    });
  save();
  return ok({});
});

route("get", "/audit", ["admin"], (ctx) => {
  const { slice, pagination } = paginate(db().audit, ctx.query);
  return ok({ logs: clone(slice), pagination });
});

// ---- users (admin)

route("get", "/users", ["admin"], (ctx) => {
  const { slice, pagination } = paginate(db().users, {
    ...ctx.query,
    limit: ctx.query.limit || 20,
  });
  return ok({ users: slice.map(userView), pagination });
});
route("post", "/users/hr", ["admin"], (ctx) => {
  const body = ctx.body ?? {};
  if (!body.email || !body.name) throw badRequest("Name and email are required.");
  const user = {
    id: `user-${Date.now()}`,
    name: body.name,
    email: body.email,
    role: "hr",
    employeeId: body.employeeId ?? null,
    isActive: true,
    mustChangePassword: false,
    twoFactorEnabled: false,
    timeDisplay: "24h",
    language: "en",
    lastLoginAt: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().users.push(user);
  save();
  return ok({ user: userView(user) });
});
route("patch", "/users/:id/active", ["admin"], (ctx) => {
  const user = db().users.find((item) => item.id === ctx.params.id);
  if (!user) throw notFound("User not found");
  user.isActive = Boolean(ctx.body?.isActive);
  user.updatedAt = nowIso();
  save();
  return ok({ user: userView(user) });
});
route("post", "/users/:id/reset-2fa", ["admin"], (ctx) => {
  const user = db().users.find((item) => item.id === ctx.params.id);
  if (!user) throw notFound("User not found");
  user.twoFactorEnabled = false;
  save();
  return ok({ user: userView(user) });
});
route("post", "/users/:id/reset-password", ["admin"], () => notAvailable("userPasswordReset"));

// ---- profile

route("patch", "/me/profile", ["hr", "employee"], (ctx) => {
  const { employee } = selfEmployee();
  ["phone", "address", "addressLine1", "addressLine2", "region", "postalCode"].forEach(
    (field) => {
      if (ctx.body?.[field] !== undefined) employee[field] = ctx.body[field];
    }
  );
  if (ctx.body?.dateOfBirth !== undefined) employee.dateOfBirth = ctx.body.dateOfBirth;
  employee.updatedAt = nowIso();
  save();
  return ok({ employee: serializeEmployeeForRole("employee", employee, employee.id) });
});
route("get", "/me/data-export", null, () => notAvailable("myDataExport"));

// ---- employee privacy

route("get", "/employee-privacy/:id/data-export", ["admin"], () => notAvailable("employeeDataExport"));
route("get", "/employee-privacy/:id/data-export/pdf", ["admin"], () => notAvailable("employeeDataExportPdf"));
route("post", "/employee-privacy/:id/erase", ["admin"], (ctx) => {
  const employee = employeeById(ctx.params.id);
  if (!employee) throw notFound("Employee not found");
  employee.name = "Erased employee";
  employee.email = "";
  employee.phone = "";
  employee.nationalId = "";
  employee.erasedAt = nowIso();
  save();
  return ok({ employee: { id: employee.id, erasedAt: employee.erasedAt } });
});

// ---- retention

route("get", "/retention/preview", ["admin"], () =>
  ok({
    attendanceRecords: 0,
    leaveAttachments: 0,
    faceTemplates: 0,
    auditLogs: 0,
    reports: 0,
  })
);
route("post", "/retention/run", ["admin"], () => notAvailable("retentionRun"));

// ---- meetings

const meetingView = (meeting, user) => {
  const participants = meeting.participants.map((participant) => ({
    ...participant,
    isYou: participant.userId === user.id,
  }));
  const viewerParticipant = participants.find((participant) => participant.isYou);
  const startsAt = new Date(meeting.startsAt);
  const endsAt = new Date(startsAt.getTime() + meeting.durationMinutes * 60000);
  return {
    ...clone(meeting),
    endsAt: endsAt.toISOString(),
    startsAtLocal: {
      date: isoDate(startsAt),
      time: startsAt.toISOString().slice(11, 16),
    },
    effectiveStatus: meeting.status,
    startedAt: meeting.startedAt ?? null,
    endedAt: meeting.endedAt ?? null,
    cancelledAt: meeting.cancelledAt ?? null,
    cancelReason: meeting.cancelReason ?? "",
    participants,
    participantCount: participants.length,
    viewerRsvp: viewerParticipant?.rsvp ?? null,
    viewerKind: viewerParticipant?.kind ?? "invitee",
    isParticipant: Boolean(viewerParticipant),
    canManage: meeting.organizerUserId === user.id || user.role === "admin",
    canJoin: false,
    joinUnavailableReason: DEMO_UNSUPPORTED_CODE,
  };
};

route("get", "/meetings", null, (ctx) => {
  const user = requireUser();
  const list = db().meetings.filter(
    (meeting) =>
      user.role === "admin" ||
      meeting.audience?.mode === "everyone" ||
      meeting.participants.some((participant) => participant.userId === user.id)
  );
  return ok({ meetings: list.map((meeting) => meetingView(meeting, user)) });
});
route("get", "/meetings/summary", null, () => {
  const now = Date.now();
  const upcoming = db().meetings.filter(
    (meeting) => meeting.status === "scheduled" && new Date(meeting.startsAt).getTime() > now
  );
  return ok({
    nextMeeting: upcoming[0] ? meetingView(upcoming[0], requireUser()) : null,
    liveCount: 0,
    upcomingCount: upcoming.length,
    pendingRequests: db().meetingRequests.filter((item) => item.status === "pending").length,
  });
});
route("get", "/meetings/invitees", ["admin", "hr"], () => {
  const users = db()
    .users.filter((user) => user.role !== "superadmin")
    .map((user) => ({
      id: user.id,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      employeeId: user.employeeId ?? null,
      department: employeeById(user.employeeId)?.department ?? "",
    }));
  return ok({ users, departments: clone(db().departments) });
});
route("post", "/meetings/audience-preview", ["admin", "hr"], (ctx) => {
  const departments = ctx.body?.departmentIds ?? [];
  const employees = activeEmployees().filter((employee) =>
    departments.length ? departments.includes(employee.departmentId) : true
  );
  return ok({
    count: employees.length,
    employees: employees.map((employee) => ({
      id: employee.id,
      name: employee.name,
      department: employee.department,
    })),
  });
});
route("post", "/meetings", ["admin", "hr"], (ctx) => {
  const user = requireUser();
  const body = ctx.body ?? {};
  if (!body.title) throw badRequest("A title is required.");
  const meeting = {
    id: `meeting-${Date.now()}`,
    title: body.title,
    description: body.description ?? "",
    organizerUserId: user.id,
    organizerName: user.name,
    organizerRole: user.role,
    startsAt: body.startsAt ?? addDays(new Date(), 1).toISOString(),
    durationMinutes: Number(body.durationMinutes ?? 30),
    status: "scheduled",
    audience: body.audience ?? { mode: "everyone", departmentIds: [], userIds: [] },
    participants: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().meetings.push(meeting);
  save();
  return ok({ meeting: meetingView(meeting, user) });
});
route("get", "/meetings/:id", null, (ctx) => {
  const user = requireUser();
  const meeting = db().meetings.find((item) => item.id === ctx.params.id);
  if (!meeting) throw notFound("Meeting not found");
  return ok({ meeting: meetingView(meeting, user) });
});
route("patch", "/meetings/:id", ["admin", "hr"], (ctx) => {
  const user = requireUser();
  const meeting = db().meetings.find((item) => item.id === ctx.params.id);
  if (!meeting) throw notFound("Meeting not found");
  Object.assign(meeting, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ meeting: meetingView(meeting, user) });
});
route("post", "/meetings/:id/cancel", ["admin", "hr"], (ctx) => {
  const user = requireUser();
  const meeting = db().meetings.find((item) => item.id === ctx.params.id);
  if (!meeting) throw notFound("Meeting not found");
  meeting.status = "cancelled";
  meeting.cancelledAt = nowIso();
  meeting.cancelReason = ctx.body?.reason ?? "";
  meeting.updatedAt = nowIso();
  save();
  return ok({ meeting: meetingView(meeting, user) });
});
route("post", "/meetings/:id/end", ["admin", "hr"], (ctx) => {
  const user = requireUser();
  const meeting = db().meetings.find((item) => item.id === ctx.params.id);
  if (!meeting) throw notFound("Meeting not found");
  meeting.status = "ended";
  meeting.endedAt = nowIso();
  save();
  return ok({ meeting: meetingView(meeting, user) });
});
route("post", "/meetings/:id/rsvp", null, (ctx) => {
  const user = requireUser();
  const meeting = db().meetings.find((item) => item.id === ctx.params.id);
  if (!meeting) throw notFound("Meeting not found");
  const participant = meeting.participants.find((item) => item.userId === user.id);
  if (participant) participant.rsvp = ctx.body?.rsvp ?? "accepted";
  else
    meeting.participants.push({
      userId: user.id,
      employeeId: user.employeeId ?? null,
      name: user.name,
      role: user.role,
      kind: "user",
      rsvp: ctx.body?.rsvp ?? "accepted",
      joinedAt: null,
      lastJoinedAt: null,
      leftAt: null,
      totalSeconds: 0,
      isYou: true,
      inRoom: false,
    });
  save();
  return ok({ meeting: meetingView(meeting, user) });
});
route("post", "/meetings/:id/join", null, () => notAvailable("meetingJoin"));
route("post", "/meetings/:id/leave", null, () => notAvailable("meetingLeave"));
route("get", "/meetings/:id/calendar.ics", null, () => notAvailable("meetingCalendar"));
route("get", "/meeting-requests", null, (ctx) => {
  const { slice, pagination } = paginate(db().meetingRequests, ctx.query);
  return ok({ requests: clone(slice), pagination });
});
route("post", "/meeting-requests", null, (ctx) => {
  const user = requireUser();
  const request = {
    id: `meeting-request-${Date.now()}`,
    requesterUserId: user.id,
    requesterName: user.name,
    title: ctx.body?.title ?? "Meeting request",
    description: ctx.body?.description ?? "",
    preferredAt: ctx.body?.preferredAt ?? null,
    durationMinutes: Number(ctx.body?.durationMinutes ?? 30),
    status: "pending",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().meetingRequests.push(request);
  save();
  return ok({ request });
});
route("post", "/meeting-requests/:id/accept", ["admin", "hr"], (ctx) => {
  const request = db().meetingRequests.find((item) => item.id === ctx.params.id);
  if (!request) throw notFound("Request not found");
  request.status = "accepted";
  request.updatedAt = nowIso();
  save();
  return ok({ request });
});
route("post", "/meeting-requests/:id/decline", ["admin", "hr"], (ctx) => {
  const request = db().meetingRequests.find((item) => item.id === ctx.params.id);
  if (!request) throw notFound("Request not found");
  request.status = "declined";
  request.updatedAt = nowIso();
  save();
  return ok({ request });
});
route("patch", "/meeting-requests/:id/cancel", null, (ctx) => {
  const request = db().meetingRequests.find((item) => item.id === ctx.params.id);
  if (!request) throw notFound("Request not found");
  request.status = "cancelled";
  request.updatedAt = nowIso();
  save();
  return ok({ request });
});

// ---- internal reports (employees to their own admins)

const companyReportView = (report) => ({
  ...clone(report),
  unseen:
    report.status !== "resolved" &&
    !(report.replies ?? []).some((reply) => reply.authorRole !== "employee"),
});

route("get", "/reports/mine", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  const list =
    user.role === "admin"
      ? db().reports
      : db().reports.filter((report) => report.authorId === user.id);
  const { slice, pagination } = paginate(list, ctx.query);
  return ok({
    reports: slice.map(companyReportView),
    unseenCount: list.filter((report) => companyReportView(report).unseen).length,
    pagination,
  });
});
route("get", "/reports/mine/unread-count", ["admin", "hr", "employee"], () => {
  const user = requireUser();
  const list =
    user.role === "admin"
      ? db().reports
      : db().reports.filter((report) => report.authorId === user.id);
  return ok({ count: list.filter((report) => companyReportView(report).unseen).length });
});
route("get", "/reports/mine/:id", ["admin", "hr", "employee"], (ctx) => {
  const report = db().reports.find((item) => item.id === ctx.params.id);
  if (!report) throw notFound("Report not found");
  return ok({ report: companyReportView(report) });
});
route("post", "/reports", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  const report = {
    id: `report-${Date.now()}`,
    reference: `RPT-${1100 + db().reports.length}`,
    authorId: user.id,
    authorName: user.name,
    type: ctx.body?.type ?? "question",
    severity: ctx.body?.severity ?? "normal",
    status: "new",
    title: ctx.body?.subject ?? ctx.body?.title ?? "Report",
    description: ctx.body?.message ?? ctx.body?.description ?? "",
    createdAt: nowIso(),
    updatedAt: nowIso(),
    replies: [],
  };
  db().reports.unshift(report);
  save();
  return ok({ report: companyReportView(report) });
});
route("post", "/reports/mine/:id/replies", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  const report = db().reports.find((item) => item.id === ctx.params.id);
  if (!report) throw notFound("Report not found");
  report.replies = report.replies ?? [];
  report.replies.push({
    id: `reply-${Date.now()}`,
    authorName: user.name,
    authorRole: user.role,
    text: ctx.body?.message ?? "",
    createdAt: nowIso(),
  });
  report.updatedAt = nowIso();
  save();
  return ok({ report: companyReportView(report) });
});
route("post", "/reports/mine/:id/seen", ["admin", "hr", "employee"], (ctx) => {
  const report = db().reports.find((item) => item.id === ctx.params.id);
  if (!report) throw notFound("Report not found");
  report.seenAt = nowIso();
  return ok({ report: companyReportView(report) });
});

// ---- AI (needs a provider key, so the demo says so)

route("get", "/ai/conversations", null, () =>
  ok({ conversations: [], nextCursor: null })
);
route("get", "/ai/status", null, () =>
  ok({
    enabled: false,
    available: false,
    reason: "This is the demo version. The full product includes the assistant.",
    code: DEMO_UNSUPPORTED_CODE,
  })
);
route("post", "/ai/chat", null, () => notAvailable("aiChat"));
route("post", "/ai/smart-leave", null, () => notAvailable("aiSmartLeave"));
route("post", "/ai/dashboard-summary", null, () => notAvailable("aiDashboardSummary"));
route("get", "/ai/conversations/:uid", null, () => notAvailable("aiConversation"));
route("delete", "/ai/conversations/:uid", null, () => notAvailable("aiConversationDelete"));

// ---- vendor console (superadmin)

const platformOverview = () => {
  const dbx = db();
  const pending = dbx.reports.filter((report) => report.status !== "resolved");
  return {
    company: { name: dbx.company.name, setupComplete: true },
    employees: {
      total: dbx.employees.length,
      active: activeEmployees().length,
      inactive: dbx.employees.length - activeEmployees().length,
      joinedThisMonth: dbx.employees.filter((employee) =>
        String(employee.joinDate).startsWith(todayIso().slice(0, 7))
      ).length,
    },
    users: {
      admin: {
        total: dbx.users.filter((user) => user.role === "admin").length,
        active: dbx.users.filter((user) => user.role === "admin" && user.isActive).length,
      },
      hr: {
        total: dbx.users.filter((user) => user.role === "hr").length,
        active: dbx.users.filter((user) => user.role === "hr" && user.isActive).length,
      },
      employee: {
        total: dbx.users.filter((user) => user.role === "employee").length,
        active: dbx.users.filter((user) => user.role === "employee" && user.isActive).length,
      },
    },
    departments: dbx.departments.length,
    designations: dbx.designations.length,
    attendance: {
      recordsToday: dbx.attendance.filter((record) => record.date === todayIso()).length,
      recordsThisMonth: dbx.attendance.filter((record) =>
        record.date.startsWith(todayIso().slice(0, 7))
      ).length,
    },
    leave: {
      pendingRequests: dbx.leaveRequests.filter((request) => request.status === "pending")
        .length,
    },
    payroll: {
      lastRunMonth: dbx.payrollRuns[dbx.payrollRuns.length - 1]?.month ?? "",
      lastRunStatus: dbx.payrollRuns[dbx.payrollRuns.length - 1]?.status ?? "",
    },
    ai: {
      requestsToday: 0,
      requestsThisMonth: 0,
      failureRate: 0,
      provider: dbx.platform.ai.provider,
      model: dbx.platform.ai.model,
      enabled: false,
      health: "not_configured",
      alert: "No provider key is configured in the demo.",
    },
    reports: {
      newCount: pending.filter((report) => report.status === "new").length,
      inProgress: pending.filter((report) => report.status === "in_progress").length,
      waiting: dbx.platform.reports.filter((report) => report.status === "waiting").length,
      openCount: pending.length,
      urgentOpen: pending.filter((report) => report.severity === "high").length,
      resolvedThisWeek: dbx.reports.filter((report) => report.status === "resolved").length,
      unread: 0,
      overdueCount: 0,
      criticalOpen: 0,
      payrollWindowCriticalOpen: 0,
      dueSoonCount: 0,
      averageFirstReplyMinutes: 24,
      averageResolutionMinutes: 240,
      repliedThisMonth: 0,
      repliedOnTimeThisMonth: 0,
      onTimeReplyPercent: 100,
    },
    database: {
      status: "demo",
      latencyMs: 0,
      appVersion: "demo",
      serverTime: nowIso(),
      uptimeSeconds: 0,
    },
    system: {
      ready: true,
      appVersion: "demo",
      nodeVersion: "browser",
      uptimeSeconds: 0,
      clientIp: "203.0.113.24",
      lastBackup: { reported: false, reason: "The demo has no server data." },
      checks: [
        { key: "database", label: "Database", ready: true, detail: "localStorage" },
        { key: "mail", label: "Email", ready: false, detail: "Not used in the demo" },
      ],
    },
  };
};

route("get", "/platform/overview", ["superadmin"], () => ok(platformOverview()));
route("get", "/platform/company", ["superadmin"], () =>
  ok({ company: { ...companyView(), setupComplete: true }, settings: settingsView() })
);
route("patch", "/platform/company", ["superadmin"], (ctx) => {
  if (ctx.body?.name) db().company.name = ctx.body.name;
  save();
  return ok({ company: { ...companyView(), setupComplete: true } });
});
route("get", "/platform/ai/settings", ["superadmin"], () => {
  const ai = db().platform.ai;
  return ok({
    enabled: ai.enabled,
    disabledReason: "No provider key is configured in the demo.",
    defaultProvider: ai.provider,
    models: {
      gemini: ai.model,
      groq: db().platform.ai.providers.find((item) => item.name === "groq")?.model ?? "",
      xai: db().platform.ai.providers.find((item) => item.name === "xai")?.model ?? "",
    },
    modelAllowlist: ai.modelAllowlist,
    limits: ai.limits,
    encryptionAvailable: false,
    providers: ai.providers,
    updatedAt: ai.updatedAt,
  });
});
route("patch", "/platform/ai/settings", ["superadmin"], (ctx) => {
  const body = ctx.body ?? {};
  if (body.defaultProvider) db().platform.ai.provider = body.defaultProvider;
  if (body.limits) db().platform.ai.limits = { ...db().platform.ai.limits, ...body.limits };
  db().platform.ai.updatedAt = nowIso();
  save();
  return ok({ settings: clone(db().platform.ai) });
});
route("put", "/platform/ai/keys/:provider", ["superadmin"], () => notAvailable("platformAiKeySave"));
route("delete", "/platform/ai/keys/:provider", ["superadmin"], () => notAvailable("platformAiKeyDelete"));
route("post", "/platform/ai/test", ["superadmin"], () => notAvailable("platformAiTest"));
route("get", "/platform/ai/usage", ["superadmin"], (ctx) => {
  const usage = db().platform.aiUsage;
  const days = Number(ctx.query.days ?? 30);
  return ok({
    perDay: usage.perDay.slice(-days),
    totals: { requests: 0, input: 0, output: 0, failures: 0 },
    byModel: [],
  });
});
route("get", "/platform/ai/usage/export", ["superadmin"], () => notAvailable("platformAiUsageExport"));
route("get", "/platform/reports/summary", ["superadmin"], () =>
  ok(platformOverview().reports)
);
route("get", "/platform/reports", ["superadmin"], (ctx) => {
  const { slice, pagination } = paginate(db().platform.reports, ctx.query);
  return ok({ reports: clone(slice), pagination });
});
route("get", "/platform/reports/:id", ["superadmin"], (ctx) => {
  const report = db().platform.reports.find((item) => item.id === ctx.params.id);
  if (!report) throw notFound("Report not found");
  return ok({ report });
});
route("patch", "/platform/reports/:id", ["superadmin"], (ctx) => {
  const report = db().platform.reports.find((item) => item.id === ctx.params.id);
  if (!report) throw notFound("Report not found");
  Object.assign(report, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ report });
});
route("post", "/platform/reports/:id/replies", ["superadmin"], (ctx) => {
  const report = db().platform.reports.find((item) => item.id === ctx.params.id);
  if (!report) throw notFound("Report not found");
  report.replies = report.replies ?? [];
  report.replies.push({
    id: `preply-${Date.now()}`,
    authorName: requireUser().name,
    authorRole: "superadmin",
    text: ctx.body?.message ?? "",
    createdAt: nowIso(),
  });
  save();
  return ok({ report });
});
route("delete", "/platform/reports/:id", ["superadmin"], (ctx) => {
  db().platform.reports = db().platform.reports.filter(
    (item) => item.id !== ctx.params.id
  );
  save();
  return ok({});
});
route("get", "/platform/reports/:id/screenshot", ["superadmin"], () => notAvailable("platformReportScreenshot"));
route("get", "/platform/reports/export", ["superadmin"], () => notAvailable("platformReportExport"));
route("get", "/platform/support", ["superadmin"], () => ok(supportView()));
route("patch", "/platform/support", ["superadmin"], (ctx) => {
  Object.assign(db().support, ctx.body ?? {});
  save();
  return ok(supportView());
});
route("get", "/platform/legal", ["superadmin"], () =>
  ok({ pages: clone(db().platform.legal) })
);
route("put", "/platform/legal/:slug", ["superadmin"], (ctx) => {
  const page = db().platform.legal.find((item) => item.slug === ctx.params.slug);
  if (!page) throw notFound("Page not found");
  Object.assign(page, ctx.body ?? {}, { updatedAt: nowIso() });
  save();
  return ok({ page });
});
route("post", "/platform/legal/:slug/publish", ["superadmin"], (ctx) => {
  const page = db().platform.legal.find((item) => item.slug === ctx.params.slug);
  if (!page) throw notFound("Page not found");
  page.published = !page.published;
  page.publishedAt = page.published ? nowIso() : null;
  save();
  return ok({ page });
});
route("get", "/platform/notifications", ["superadmin"], (ctx) => {
  const { slice, pagination } = paginate(db().notifications, ctx.query);
  return ok({
    notifications: clone(slice),
    unreadCount: db().notifications.filter((item) => !item.readAt).length,
    pagination,
  });
});
route("get", "/platform/notifications/unread-count", ["superadmin"], () =>
  ok({ count: db().notifications.filter((item) => !item.readAt).length })
);
route("patch", "/platform/notifications/:id/read", ["superadmin"], (ctx) => {
  const notification = db().notifications.find((item) => item.id === ctx.params.id);
  if (!notification) throw notFound("Notification not found");
  notification.readAt = notification.readAt || nowIso();
  save();
  return ok({ notification });
});
route("post", "/platform/notifications/read-all", ["superadmin"], () => {
  db().notifications.forEach((item) => {
    item.readAt = item.readAt || nowIso();
  });
  save();
  return ok({});
});
route("post", "/platform/security/reset-2fa", ["superadmin"], () => notAvailable("platformResetTwoFactor"));

// ---- sites, documents, expiry, shifts, roster, onboarding, reports
//
// Endpoint paths, queries, bodies and response shapes mirror
// server/src/routes and server/src/serializers; the data is the demo's own
// seed, so every screen works offline from the browser store.

const invalid = (message, errors = []) => {
  const failure = badRequest(message);
  failure.status = 422;
  failure.body = { success: false, message, errors };
  return failure;
};

// The real API answers a create with 201; the adapter reads this marker.
const created = (data, message) => ({
  __demoStatus: 201,
  success: true,
  data: clone(data),
  ...(message ? { message } : {}),
});

const fieldError = (field, message) => invalid(message, [{ field, message }]);

const siteById = (id) => db().sites?.find((site) => site.id === id) ?? null;

const serializeSite = (site) => ({
  id: site.id,
  name: site.name,
  code: site.code ?? "",
  city: site.city ?? "",
  address: site.address ?? "",
  isActive: site.isActive !== false,
  createdAt: site.createdAt,
  updatedAt: site.updatedAt,
});

const siteNameFree = (name, excludeId = null) =>
  !(db().sites ?? []).some(
    (site) =>
      site.id !== excludeId &&
      site.name.trim().toLowerCase() === String(name).trim().toLowerCase()
  );

const checkedSiteName = (value) => {
  const name = String(value ?? "").trim();
  if (name.length < 2) throw fieldError("name", "Name must be at least 2 characters");
  if (name.length > 100) throw fieldError("name", "Name is too long");
  return name;
};

route("get", "/sites", ["admin", "hr"], (ctx) => {
  const today = demoToday();
  const views = activeEmployees().map((employee) => ({
    siteId: employee.siteId ?? null,
    status: dayView(employee.id, today).status,
  }));
  const count = (status) => views.filter((view) => view.status === status).length;
  return ok({
    sites: (db().sites ?? [])
      .filter((site) => ctx.query.active !== "true" || site.isActive !== false)
      .map(serializeSite)
      .sort((left, right) => left.name.localeCompare(right.name)),
    // The same counts the dashboard's "By site today" card shows.
    totals: {
      employees: views.length,
      atWork:
        count("present") +
        count("late") +
        count("half_day") +
        count("missing_checkout"),
      onLeave: count("on_leave"),
      off: count("off"),
      absent: count("absent"),
    },
  });
});

route("post", "/sites", ["admin", "hr"], (ctx) => {
  const body = ctx.body ?? {};
  const name = checkedSiteName(body.name);
  if (!siteNameFree(name)) throw conflict("A site with this name already exists");

  const site = {
    id: `site-${Date.now()}`,
    name,
    code: String(body.code ?? "").trim().toUpperCase(),
    city: String(body.city ?? "").trim(),
    area: String(body.city ?? "").trim(),
    address: String(body.address ?? "").trim(),
    isActive: body.isActive !== false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().sites = [...(db().sites ?? []), site];
  db().audit.unshift({
    id: `audit-site-${Date.now()}`,
    actorId: requireUser().id,
    actorName: requireUser().name,
    actorRole: requireUser().role,
    action: "site.create",
    entity: "site",
    entityId: site.id,
    before: null,
    after: { summary: "created a site" },
    createdAt: nowIso(),
  });
  save();
  return created({ site: serializeSite(site) }, "Site created");
});

route("patch", "/sites/:id", ["admin", "hr"], (ctx) => {
  const site = siteById(ctx.params.id);
  if (!site) throw notFound("Site not found");

  const body = ctx.body ?? {};
  const changed = ["name", "code", "city", "address", "isActive"].some(
    (field) => body[field] !== undefined
  );
  if (!changed) throw fieldError("name", "At least one field is required");

  if (body.name !== undefined) {
    const name = checkedSiteName(body.name);
    if (!siteNameFree(name, site.id)) {
      throw conflict("A site with this name already exists");
    }
    site.name = name;
  }
  if (body.code !== undefined) {
    site.code = String(body.code ?? "").trim().toUpperCase();
  }
  if (body.city !== undefined) {
    site.city = String(body.city ?? "").trim();
    site.area = site.city;
  }
  if (body.address !== undefined) {
    site.address = String(body.address ?? "").trim();
  }
  if (body.isActive !== undefined) site.isActive = Boolean(body.isActive);
  site.updatedAt = nowIso();
  save();
  return ok({ site: serializeSite(site) }, "Site updated");
});

route("delete", "/sites/:id", ["admin", "hr"], (ctx) => {
  const site = siteById(ctx.params.id);
  if (!site) throw notFound("Site not found");
  if (db().employees.some((employee) => employee.siteId === site.id)) {
    throw conflict("Site is still assigned to employees");
  }
  db().sites = (db().sites ?? []).filter((item) => item.id !== site.id);
  save();
  return ok({ deleted: true }, "Site deleted");
});

/* ------------------------------------------------------------- documents */

const DOCUMENT_TYPES = [
  "passport",
  "emirates_id",
  "residence_visa",
  "labour_card",
  "other",
];
const DOCUMENT_TYPE_LABELS = {
  passport: "Passport",
  emirates_id: "Emirates ID",
  residence_visa: "Residence visa",
  labour_card: "Labour card",
  other: "Other document",
};
const WARNING_DAYS = 60;

const daysUntil = (dateIso) => {
  if (!dateIso) return 0;
  return Math.round(
    (new Date(`${dateIso}T00:00:00Z`) - new Date(`${demoToday()}T00:00:00Z`)) /
      86400000
  );
};

const documentLabelOf = (document) =>
  document.type === "other"
    ? String(document.label ?? "").trim() || DOCUMENT_TYPE_LABELS.other
    : DOCUMENT_TYPE_LABELS[document.type] ?? DOCUMENT_TYPE_LABELS.other;

const maskReferenceOf = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const visible = text.length > 4 ? text.slice(-4) : "";
  return `••••${visible ? ` ${visible}` : ""}`;
};

const expiryState = (daysLeft) =>
  daysLeft < 0 ? "expired" : daysLeft <= WARNING_DAYS ? "expiring" : "valid";

const findDocument = (id) =>
  (db().documents ?? []).find((document) => document.id === id) ?? null;

const serializeDocument = (
  document,
  { revealReference = false, includeReference = true } = {}
) => {
  const daysLeft = daysUntil(document.expiryDate);
  return {
    id: document.id,
    employeeId: document.employeeId,
    type: document.type,
    label: documentLabelOf(document),
    expiryDate: document.expiryDate,
    issueDate: document.issueDate ?? null,
    ...(includeReference
      ? {
          referenceNumber: revealReference
            ? document.referenceNumber ?? ""
            : maskReferenceOf(document.referenceNumber),
        }
      : {}),
    notes: document.notes ?? "",
    status: expiryState(daysLeft),
    daysLeft,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
};

const checkedDocument = (payload) => {
  if (!DOCUMENT_TYPES.includes(payload.type)) {
    throw fieldError("type", "Choose a document type");
  }
  if (payload.type === "other" && !String(payload.label ?? "").trim()) {
    throw fieldError("label", "Label is required for an other document");
  }
  if (
    payload.issueDate &&
    payload.expiryDate &&
    payload.issueDate > payload.expiryDate
  ) {
    throw fieldError("issueDate", "The issue date cannot be after the expiry date");
  }
};

route("get", "/documents", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  const isEmployee = user.role === "employee";
  const own = isEmployee ? employeeByUserId(user.id) : null;
  if (isEmployee && !own) {
    throw forbidden("This account has no employee record");
  }
  if (isEmployee && ctx.query.employeeId && ctx.query.employeeId !== own.id) {
    throw notFound("Employee not found");
  }

  const employeeId = isEmployee ? own.id : ctx.query.employeeId;
  if (!employeeId) throw fieldError("employeeId", "Choose an employee");

  return ok({
    documents: (db().documents ?? [])
      .filter((document) => document.employeeId === employeeId)
      .sort((left, right) => left.expiryDate.localeCompare(right.expiryDate))
      .map((document) =>
        serializeDocument(document, {
          revealReference: false,
          includeReference: !isEmployee,
        })
      ),
  });
});

route("get", "/documents/:id", ["admin", "hr", "employee"], (ctx) => {
  const document = findDocument(ctx.params.id);
  if (!document) throw notFound("Document not found");
  const user = requireUser();
  if (user.role === "employee" && document.employeeId !== employeeByUserId(user.id)?.id) {
    throw notFound("Document not found");
  }
  return ok({ document: serializeDocument(document, { revealReference: true }) });
});

route("post", "/documents", ["admin", "hr"], (ctx) => {
  const body = ctx.body ?? {};
  if (!employeeById(body.employeeId)) throw notFound("Employee not found");
  checkedDocument(body);

  const document = {
    id: `doc-${Date.now()}`,
    employeeId: body.employeeId,
    type: body.type,
    label: String(body.label ?? "").trim(),
    expiryDate: body.expiryDate,
    issueDate: body.issueDate ?? null,
    referenceNumber: String(body.referenceNumber ?? "").trim(),
    notes: String(body.notes ?? "").trim(),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  db().documents = [...(db().documents ?? []), document];
  save();
  return created(
    { document: serializeDocument(document, { revealReference: true }) },
    "Document added"
  );
});

route("patch", "/documents/:id", ["admin", "hr"], (ctx) => {
  const document = findDocument(ctx.params.id);
  if (!document) throw notFound("Document not found");

  const body = ctx.body ?? {};
  const fields = [
    "type",
    "label",
    "expiryDate",
    "issueDate",
    "referenceNumber",
    "notes",
  ].filter((field) => body[field] !== undefined);
  if (fields.length === 0) {
    throw fieldError("type", "At least one field is required");
  }

  const next = {
    type: body.type ?? document.type,
    label: body.label ?? document.label,
    expiryDate: body.expiryDate ?? document.expiryDate,
    issueDate: body.issueDate === undefined ? document.issueDate : body.issueDate,
  };
  checkedDocument(next);

  for (const field of fields) {
    document[field] =
      field === "referenceNumber"
        ? String(body[field] ?? "").trim()
        : field === "notes" || field === "label"
          ? String(body[field] ?? "").trim()
          : body[field];
  }
  document.updatedAt = nowIso();
  save();
  return ok(
    { document: serializeDocument(document, { revealReference: true }) },
    "Document updated"
  );
});

route("delete", "/documents/:id", ["admin", "hr"], (ctx) => {
  const document = findDocument(ctx.params.id);
  if (!document) throw notFound("Document not found");
  db().documents = (db().documents ?? []).filter((item) => item.id !== document.id);
  save();
  return ok({}, "Document deleted");
});

/* ----------------------------------------------------------------- expiry */

const expiryItems = () => {
  const rows = [];
  const push = (item) => {
    const employee = employeeById(item.employeeId);
    if (!employee) return;
    if (employee.status === "exited") return;
    const daysLeft = daysUntil(item.expiryDate);
    rows.push({
      id: item.id,
      kind: item.kind,
      employeeId: employee.id,
      employeeName: employee.name,
      employeeCode: employee.code,
      employeePhone: employee.phone ?? "",
      departmentId: employee.departmentId ?? null,
      department: employee.department ?? null,
      siteId: employee.siteId ?? null,
      site: employee.siteName ?? null,
      type: item.type,
      label: item.label,
      referenceNumber: item.referenceNumber ?? "",
      expiryDate: item.expiryDate,
      daysLeft,
      status: expiryState(daysLeft),
    });
  };

  for (const document of db().documents ?? []) {
    push({
      id: document.id,
      kind: "document",
      employeeId: document.employeeId,
      type: document.type,
      label: documentLabelOf(document),
      referenceNumber: maskReferenceOf(document.referenceNumber),
      expiryDate: document.expiryDate,
    });
  }

  for (const employee of db().employees ?? []) {
    if (!employee.contractEndDate && !employee.probationEndDate) continue;
    if (employee.contractEndDate) {
      push({
        id: employee.id,
        kind: "contract",
        employeeId: employee.id,
        type: "contract",
        label: "Contract",
        expiryDate: employee.contractEndDate,
      });
    }
    if (employee.probationEndDate) {
      push({
        id: employee.id,
        kind: "probation",
        employeeId: employee.id,
        type: "probation",
        label: "Probation period",
        expiryDate: employee.probationEndDate,
      });
    }
  }

  return rows.sort(
    (first, second) =>
      first.expiryDate.localeCompare(second.expiryDate) ||
      first.employeeName.localeCompare(second.employeeName) ||
      first.label.localeCompare(second.label)
  );
};

// The dashboard card counts the same rows the Expiring soon screen lists.
const expirySummary = () => {
  const items = expiryItems();
  return {
    total: items.length,
    expired: items.filter((item) => item.status === "expired").length,
    within7: items.filter((item) => item.daysLeft >= 0 && item.daysLeft <= 7).length,
    within30: items.filter((item) => item.daysLeft >= 0 && item.daysLeft <= 30).length,
  };
};

const filterExpiryItems = (items, { type, siteId, departmentId, window = "60" } = {}) =>
  items.filter((item) => {
    if (type && type !== "all" && item.type !== type) return false;
    if (siteId && item.siteId !== siteId) return false;
    if (departmentId && item.departmentId !== departmentId) return false;
    if (window === "expired") return item.status === "expired";
    if (window && window !== "all") {
      return item.daysLeft <= Number(window);
    }
    return true;
  });

const EXPIRY_CSV_COLUMNS = [
  ["employee", "Employee"],
  ["employeeCode", "Employee code"],
  ["type", "Type"],
  ["label", "Item"],
  ["expiryDate", "Expires on"],
  ["daysLeft", "Days left"],
  ["status", "Status"],
  ["department", "Department"],
  ["site", "Site"],
];

const csvCellOf = (value) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /["\n,]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const csvText = (columns, rows) =>
  [columns.map(([, label]) => label), ...rows.map((row) => columns.map(([key]) => row[key]))]
    .map((line) => line.map(csvCellOf).join(","))
    .join("\n")
    .concat("\n");

route("get", "/expiring", ["admin", "hr"], (ctx) =>
  ok({
    today: demoToday(),
    items: filterExpiryItems(expiryItems(), ctx.query),
    summary: expirySummary(),
  })
);

route("get", "/expiring/export", ["admin", "hr"], (ctx) =>
  csvFile({
    blob: new Blob([csvText(EXPIRY_CSV_COLUMNS, filterExpiryItems(expiryItems(), ctx.query))], {
      type: "text/csv;charset=utf-8",
    }),
    filename: `expiring-documents-${demoToday()}.csv`,
  })
);

/* ----------------------------------------------------------------- shifts */

const serializeShift = (shift) => ({
  id: shift.id,
  name: shift.name,
  start: shift.start,
  end: shift.end,
  description: shift.description ?? "",
  graceMinutes: shift.graceMinutes ?? null,
  isActive: shift.isActive !== false,
  crossesMidnight: shift.crossesMidnight ?? String(shift.end) <= String(shift.start),
});

const shiftById = (id) => db().shifts?.find((shift) => shift.id === id) ?? null;
const shiftList = () => (db().shifts ?? []).map(serializeShift);
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

route("get", "/shifts", ["admin", "hr"], (ctx) =>
  ok({
    shifts: shiftList().filter(
      (shift) => ctx.query.active !== "true" || shift.isActive
    ),
  })
);

route("get", "/shifts/suggestions", ["admin", "hr"], () => {
  const suggested = [
    { name: "Morning", start: "06:00", end: "14:00" },
    { name: "Evening", start: "14:00", end: "22:00" },
    { name: "Night", start: "22:00", end: "06:00" },
  ];
  return ok({
    suggestions: suggested.map((item) => ({
      ...item,
      exists: (db().shifts ?? []).some((shift) => shift.name === item.name),
    })),
  });
});

route("post", "/shifts/suggestions", ["admin", "hr"], (ctx) => {
  const names = Array.isArray(ctx.body?.names) ? ctx.body.names : [];
  if (names.length === 0) throw fieldError("names", "Choose at least one suggestion");

  const suggested = {
    Morning: { start: "06:00", end: "14:00" },
    Evening: { start: "14:00", end: "22:00" },
    Night: { start: "22:00", end: "06:00" },
  };
  for (const name of names) {
    const times = suggested[name];
    if (!times) throw fieldError("names", "Choose at least one suggestion");
    if ((db().shifts ?? []).some((shift) => shift.name === name)) continue;
    db().shifts = [
      ...(db().shifts ?? []),
      {
        id: `shift-${name.toLowerCase()}`,
        name,
        start: times.start,
        end: times.end,
        description: "",
        graceMinutes: null,
        isActive: true,
        crossesMidnight: times.end <= times.start,
      },
    ];
  }
  save();
  return ok({ shifts: shiftList() });
});

route("post", "/shifts", ["admin", "hr"], (ctx) => {
  const body = ctx.body ?? {};
  const name = String(body.name ?? "").trim();
  if (name.length < 2) throw fieldError("name", "Name must be at least 2 characters");
  if (!timePattern.test(String(body.start ?? "")) || !timePattern.test(String(body.end ?? ""))) {
    throw fieldError("start", "Choose a start and an end time");
  }
  const shift = {
    id: `shift-${Date.now()}`,
    name,
    start: body.start,
    end: body.end,
    description: String(body.description ?? "").trim(),
    graceMinutes:
      body.graceMinutes === undefined || body.graceMinutes === null
        ? null
        : Number(body.graceMinutes),
    isActive: body.isActive !== false,
    crossesMidnight: String(body.end) <= String(body.start),
  };
  db().shifts = [...(db().shifts ?? []), shift];
  save();
  return created({ shift: serializeShift(shift) }, "Shift created");
});

route("patch", "/shifts/:id", ["admin", "hr"], (ctx) => {
  const shift = shiftById(ctx.params.id);
  if (!shift) throw notFound("Shift not found");
  const body = ctx.body ?? {};
  const fields = ["name", "start", "end", "description", "graceMinutes", "isActive"].filter(
    (field) => body[field] !== undefined
  );
  if (fields.length === 0) throw fieldError("name", "At least one field is required");

  for (const field of fields) {
    if (field === "name") {
      const name = String(body.name).trim();
      if (name.length < 2) throw fieldError("name", "Name must be at least 2 characters");
      shift.name = name;
    } else if (field === "start" || field === "end") {
      if (!timePattern.test(String(body[field]))) {
        throw fieldError(field, "Choose a valid time");
      }
      shift[field] = body[field];
    } else if (field === "graceMinutes") {
      shift.graceMinutes = body.graceMinutes === null ? null : Number(body.graceMinutes);
    } else if (field === "isActive") {
      shift.isActive = Boolean(body.isActive);
    } else {
      shift.description = String(body.description ?? "").trim();
    }
  }
  shift.crossesMidnight = String(shift.end) <= String(shift.start);
  save();
  return ok({ shift: serializeShift(shift) }, "Shift updated");
});

/* ----------------------------------------------------------------- roster */

const WEEK_DAYS = 7;
const weekStartFor = (dateIso) => {
  const weekday = parseIsoDate(dateIso).getUTCDay();
  return addIsoDays(dateIso, -((weekday + 6) % 7));
};
const weekDatesOf = (weekStart) =>
  Array.from({ length: WEEK_DAYS }, (_, index) => addIsoDays(weekStart, index));
const rosterKey = (employeeId, date) => `${employeeId}:${date}`;

const rosterMapFor = (employeeIds, from, to) => {
  const ids = new Set(employeeIds);
  const map = new Map();
  for (const row of db().roster ?? []) {
    if (!ids.has(row.employeeId)) continue;
    if (row.date < from || row.date > to) continue;
    map.set(rosterKey(row.employeeId, row.date), {
      shiftId: row.shiftId ?? null,
      off: Boolean(row.off),
    });
  }
  return map;
};

const rosterEmployees = (query = {}) =>
  (db().employees ?? [])
    .filter((employee) => employee.status !== "exited")
    .filter((employee) => !query.siteId || employee.siteId === query.siteId)
    .filter(
      (employee) => !query.departmentId || employee.departmentId === query.departmentId
    )
    .filter((employee) => !query.shiftId || employee.shiftId === query.shiftId)
    .sort((left, right) => left.name.localeCompare(right.name));

route("get", "/roster", ["admin", "hr"], (ctx) => {
  const weekStart = ctx.query.weekStart
    ? weekStartFor(ctx.query.weekStart)
    : demoWeekStart();
  const dates = weekDatesOf(weekStart);
  const employees = rosterEmployees(ctx.query);
  const shifts = shiftList();
  const shiftNames = new Map(shifts.map((shift) => [shift.id, shift.name]));
  const roster = rosterMapFor(
    employees.map((employee) => employee.id),
    dates[0],
    dates[WEEK_DAYS - 1]
  );

  return ok({
    weekStart,
    dates,
    shifts: shifts.filter((shift) => shift.isActive),
    employees: employees.map((employee) => ({
      id: employee.id,
      name: employee.name,
      code: employee.code ?? "",
      departmentId: employee.departmentId ?? null,
      siteId: employee.siteId ?? null,
      defaultShiftId: employee.shiftId ?? null,
      defaultShiftName: employee.shiftName ?? null,
      cells: dates.map((date) => {
        const entry = roster.get(rosterKey(employee.id, date)) ?? null;
        return {
          date,
          shiftId: entry?.shiftId ?? null,
          shiftName: entry?.shiftId ? shiftNames.get(entry.shiftId) ?? null : null,
          off: Boolean(entry?.off),
        };
      }),
    })),
  });
});

const applyRosterCells = (cells) => {
  let saved = 0;
  let cleared = 0;
  for (const cell of cells) {
    db().roster = (db().roster ?? []).filter(
      (row) => !(row.employeeId === cell.employeeId && row.date === cell.date)
    );
    if (cell.off) {
      db().roster.push({
        id: `roster-${cell.employeeId}-${cell.date}`,
        employeeId: cell.employeeId,
        date: cell.date,
        shiftId: null,
        off: true,
      });
      saved += 1;
    } else if (cell.shiftId) {
      db().roster.push({
        id: `roster-${cell.employeeId}-${cell.date}`,
        employeeId: cell.employeeId,
        date: cell.date,
        shiftId: cell.shiftId,
        off: false,
      });
      saved += 1;
    } else {
      cleared += 1;
    }
  }
  return { saved, cleared };
};

route("put", "/roster", ["admin", "hr"], (ctx) => {
  const body = ctx.body ?? {};
  const weekStart = body.weekStart ? weekStartFor(body.weekStart) : null;
  if (!weekStart) throw fieldError("weekStart", "Choose a week");
  const allowed = new Set(weekDatesOf(weekStart));
  const cells = Array.isArray(body.cells) ? body.cells : [];
  if (cells.length > 1400) throw fieldError("cells", "Too many cells in one request");

  for (const cell of cells) {
    if (!allowed.has(cell.date)) {
      throw fieldError("cells", "A roster cell must be inside the selected week");
    }
    if (!employeeById(cell.employeeId)) throw notFound("Employee not found");
    if (cell.shiftId && !shiftById(cell.shiftId)) throw notFound("Shift not found");
  }

  const { saved, cleared } = applyRosterCells(cells);
  save();
  return ok({ weekStart, saved, cleared }, "Roster saved");
});

route("post", "/roster/copy-last-week", ["admin", "hr"], (ctx) => {
  const body = ctx.body ?? {};
  const weekStart = body.weekStart ? weekStartFor(body.weekStart) : weekStartFor(demoToday());
  const previousStart = addIsoDays(weekStart, -WEEK_DAYS);
  const dates = weekDatesOf(weekStart);
  const previousDates = weekDatesOf(previousStart);
  const employees = rosterEmployees(body);
  const source = rosterMapFor(
    employees.map((employee) => employee.id),
    previousDates[0],
    previousDates[previousDates.length - 1]
  );

  const cells = [];
  for (const [key, entry] of source) {
    const [employeeId, date] = key.split(":");
    const offset = previousDates.indexOf(date);
    if (offset < 0) continue;
    cells.push({
      employeeId,
      date: dates[offset],
      shiftId: entry.shiftId,
      off: entry.off,
    });
  }
  applyRosterCells(cells);
  save();
  return ok({ weekStart, from: previousStart, copied: cells.length }, "Last week copied");
});

route("get", "/roster/me", ["admin", "hr", "employee"], (ctx) => {
  const employee = employeeByUserId(requireUser().id);
  if (!employee) throw forbidden("This account has no employee record");

  const start = ctx.query.weekStart ? weekStartFor(ctx.query.weekStart) : weekStartFor(demoToday());
  const dates = weekDatesOf(start);
  const roster = rosterMapFor([employee.id], dates[0], dates[dates.length - 1]);
  const defaultShift = employee.shiftId ? shiftById(employee.shiftId) : null;

  return ok({
    weekStart: start,
    dates,
    days: dates.map((date) => {
      const entry = roster.get(rosterKey(employee.id, date));
      const shift = entry?.shiftId ? shiftById(entry.shiftId) : defaultShift;
      const working = isWorkingDay(date);
      const off = Boolean(entry?.off) || !working;
      const leave = approvedLeaveOn(employee.id, date);
      return {
        date,
        isWorkingDay: working,
        off,
        shiftId: off ? null : shift?.id ?? null,
        shiftName: off ? null : shift?.name ?? null,
        start: off ? null : shift?.start ?? null,
        end: off ? null : shift?.end ?? null,
        crossesMidnight: Boolean(off ? false : shift && shift.end <= shift.start),
        source: entry?.off ? "roster" : leave ? "leave" : working ? "default" : "weekend",
      };
    }),
  });
});

/* ------------------------------------------------------------- onboarding */

const DEFAULT_ONBOARDING_TEMPLATE = [
  { title: "Documents received", automatic: "none" },
  { title: "Contract signed", automatic: "none" },
  { title: "Login created", automatic: "none" },
  { title: "Privacy accepted", automatic: "privacy_accepted" },
  { title: "First attendance recorded", automatic: "first_attendance" },
  { title: "Policies shared", automatic: "none" },
];

const templateRow = (item, index) => ({
  id: item.id ?? null,
  title: String(item.title ?? ""),
  automatic: item.automatic ?? "none",
  order: Number.isInteger(item.order) ? item.order : index,
  isActive: item.isActive !== false,
});

const templatePayload = () => {
  const stored = db().onboardingTemplate;
  if (!stored || stored.length === 0) {
    return { items: DEFAULT_ONBOARDING_TEMPLATE.map(templateRow), isDefault: true };
  }
  return {
    items: [...stored]
      .sort((left, right) => left.order - right.order)
      .map(templateRow),
    isDefault: false,
  };
};

// After an employee checklist starts, its items no longer follow a template
// edit: the demo keeps the title and how it completes on the item itself.
route("get", "/onboarding/template", ["admin"], () => ok(templatePayload()));

route("put", "/onboarding/template", ["admin"], (ctx) => {
  const items = Array.isArray(ctx.body?.items) ? ctx.body.items : null;
  if (!items) throw fieldError("items", "Choose the checklist items");
  if (items.length > 15) throw fieldError("items", "The checklist can hold at most 15 items");

  const seen = new Set();
  items.forEach((item, index) => {
    const title = String(item.title ?? "").trim();
    if (!title) throw fieldError("items", "Title is required");
    if (title.length > 80) throw fieldError("items", "Title is at most 80 characters");
    if (item.id && seen.has(item.id)) {
      throw fieldError("items", "The same onboarding item appears twice");
    }
    if (item.id) seen.add(item.id);
    if (!["none", "privacy_accepted", "first_attendance"].includes(item.automatic ?? "none")) {
      throw fieldError("items", "Choose how this item completes");
    }
    items[index] = { ...item, title };
  });

  const previous = templatePayload().items;
  const retired = previous.filter((item) => item.id && !seen.has(item.id));
  db().onboardingTemplate = [
    ...items.map((item, index) => ({
      id: item.id ?? `onb-template-${Date.now()}-${index}`,
      title: item.title,
      automatic: item.automatic ?? "none",
      order: index,
      isActive: item.isActive !== false,
    })),
    ...retired.map((item) => ({ ...item, isActive: false })),
  ];
  save();
  return ok(templatePayload(), "Onboarding checklist saved");
});

const checklistFor = (entry) => {
  const items = (entry?.items ?? []).map((item) => ({
    id: item.id,
    title: item.title,
    automatic: item.automatic ?? "none",
    order: item.order ?? 0,
    completed: Boolean(item.completed),
    completedAt: item.completedAt ?? null,
    completedByName: item.completedByName ?? null,
    completionSource: item.completionSource ?? null,
  }));
  return {
    employeeId: entry?.employeeId ?? null,
    items,
    progress: {
      completed: items.filter((item) => item.completed).length,
      total: items.length,
    },
  };
};

const checklistEntry = (employeeId) =>
  (db().onboarding ?? []).find((entry) => entry.employeeId === employeeId) ?? null;

route("get", "/onboarding/employees/:id", ["admin", "hr", "employee"], (ctx) => {
  const user = requireUser();
  if (user.role === "employee" && employeeByUserId(user.id)?.id !== ctx.params.id) {
    throw notFound("Employee not found");
  }
  if (!employeeById(ctx.params.id)) throw notFound("Employee not found");
  return ok(checklistFor(checklistEntry(ctx.params.id)));
});

route("post", "/onboarding/employees/:id/start", ["admin", "hr"], (ctx) => {
  if (!employeeById(ctx.params.id)) throw notFound("Employee not found");
  const existing = checklistEntry(ctx.params.id);
  if (existing) return ok(checklistFor(existing));

  const template = db().onboardingTemplate ?? [];
  const active = template.length
    ? template.filter((item) => item.isActive !== false).sort((a, b) => a.order - b.order)
    : DEFAULT_ONBOARDING_TEMPLATE.map(templateRow);
  if (active.length === 0) {
    throw invalid("Add at least one active onboarding item first");
  }

  const employee = employeeById(ctx.params.id);
  const entry = {
    id: `onboarding-${employee.id}`,
    employeeId: employee.id,
    startDate: employee.joinDate,
    items: active.map((item, index) => ({
      id: `onb-${employee.id}-${index + 1}`,
      title: item.title,
      automatic: item.automatic ?? "none",
      order: index,
      completed: false,
      completedAt: null,
      completedByName: null,
      completionSource: null,
    })),
  };
  db().onboarding = [...(db().onboarding ?? []), entry];
  save();
  return created(checklistFor(entry), "Onboarding checklist started");
});

route("patch", "/onboarding/items/:id", ["admin", "hr"], (ctx) => {
  const completed = Boolean(ctx.body?.completed);
  let found = null;
  for (const entry of db().onboarding ?? []) {
    const item = (entry.items ?? []).find((row) => row.id === ctx.params.id);
    if (!item) continue;
    if ((item.automatic ?? "none") !== "none") {
      throw invalid("This item completes automatically");
    }
    item.completed = completed;
    item.completedAt = completed ? nowIso() : null;
    item.completedByName = completed ? requireUser().name : null;
    item.completionSource = completed ? "manual" : null;
    found = entry;
    break;
  }
  if (!found) throw notFound("Onboarding item not found");
  save();
  return ok(checklistFor(found), completed ? "Item completed" : "Item reopened");
});

/* --------------------------------------------------------- monthly reports */

const ATTENDANCE_FIELDS = [
  "present",
  "late",
  "halfDay",
  "absent",
  "missingCheckout",
  "onLeave",
  "off",
  "workedMinutes",
];

const emptyCounts = () =>
  Object.fromEntries(ATTENDANCE_FIELDS.map((field) => [field, 0]));

const sumFields = (rows, fields) => {
  const totals = Object.fromEntries(fields.map((field) => [field, 0]));
  for (const row of rows) {
    for (const field of fields) totals[field] += Number(row[field] ?? 0);
  }
  return totals;
};

const assertReportAccess = () => {
  const user = requireUser();
  if (user.role !== "admin" && user.role !== "hr") {
    throw forbidden("Only an admin or HR can read monthly reports");
  }
};

const monthBounds = (month) => {
  if (!/^\d{4}-\d{2}$/.test(String(month ?? ""))) {
    throw fieldError("month", "Choose a month");
  }
  return { from: `${month}-01`, to: `${month}-${pad(daysInMonth(month))}` };
};

const reportEmployees = (query, month) => {
  let employees = activeEmployees();
  if (query.siteId) {
    employees = employees.filter((employee) => employee.siteId === query.siteId);
  }
  if (query.departmentId) {
    employees = employees.filter(
      (employee) => employee.departmentId === query.departmentId
    );
  }
  if (query.shiftId) {
    // A shift is assigned per day through the roster, so the filter keeps the
    // employees rostered on it at least once in the month.
    const rostered = new Set(
      (db().roster ?? [])
        .filter((row) => row.date.startsWith(month) && row.shiftId === query.shiftId)
        .map((row) => row.employeeId)
    );
    employees = employees.filter(
      (employee) => rostered.has(employee.id) || employee.shiftId === query.shiftId
    );
  }
  return employees;
};

const attendanceReport = (query) => {
  assertReportAccess();
  const month = query.month;
  const { from, to } = monthBounds(month);
  const rows = reportEmployees(query, month).map((employee) => {
    const summary = attendanceMonth(employee.id, month).summary;
    return {
      employeeId: employee.id,
      code: employee.code ?? "",
      name: employee.name,
      department: departmentName(employee.departmentId) || employee.department || "",
      siteId: employee.siteId ?? null,
      siteName: employee.siteName ?? "",
      ...Object.fromEntries(
        ATTENDANCE_FIELDS.map((field) => [field, Number(summary[field] ?? 0)])
      ),
    };
  });

  return {
    month,
    from,
    to,
    timezone: db().company.timezone ?? "",
    generatedAt: nowIso(),
    rows,
    totals: { employees: rows.length, ...sumFields(rows, ATTENDANCE_FIELDS) },
  };
};

const siteAttendanceReport = (query) => {
  const report = attendanceReport(query);
  const groups = new Map();

  for (const row of report.rows) {
    const key = row.siteId ?? "";
    if (!groups.has(key)) {
      groups.set(key, {
        siteId: row.siteId,
        siteName: row.siteName || "No site",
        employees: 0,
        ...emptyCounts(),
      });
    }
    const group = groups.get(key);
    group.employees += 1;
    for (const field of ATTENDANCE_FIELDS) group[field] += row[field];
  }

  const rows = [...groups.values()].sort(
    (first, second) =>
      second.employees - first.employees ||
      first.siteName.localeCompare(second.siteName)
  );

  return { ...report, rows, totals: { ...report.totals, sites: rows.length } };
};

const payrollReport = (query) => {
  assertReportAccess();
  const month = query.month;
  monthBounds(month);

  const run = (db().payrollRuns ?? []).find((item) => item.month === month);
  const base = {
    month,
    currency: db().company.currency ?? "",
    timezone: db().company.timezone ?? "",
    generatedAt: nowIso(),
  };

  if (!run) {
    return {
      ...base,
      status: "missing",
      rows: [],
      totals: { employees: 0, gross: 0, deductions: 0, tax: 0, net: 0 },
    };
  }

  const rows = (db().payslips ?? [])
    .filter((payslip) => payslip.month === month)
    .map((payslip) => ({
      employeeId: payslip.employeeId,
      code: payslip.snapshot?.employeeCode ?? "",
      name: payslip.snapshot?.employeeName ?? "",
      department: payslip.snapshot?.department ?? "",
      gross: Number(payslip.gross ?? 0),
      deductions: Number(payslip.deductions ?? 0),
      tax: Number(payslip.tax ?? 0),
      net: Number(payslip.netPay ?? 0),
    }))
    .sort((left, right) => left.code.localeCompare(right.code));

  return {
    ...base,
    status: run.status,
    currency: run.currency || base.currency,
    rows,
    totals: {
      employees: rows.length,
      ...sumFields(rows, ["gross", "deductions", "tax", "net"]),
    },
  };
};

const COUNT_HEADERS = [
  "Present",
  "Late",
  "Half days",
  "Absent",
  "Missing checkout",
  "On leave",
  "Days off",
  "Total hours",
];

const hoursOf = (minutes) => (Number(minutes ?? 0) / 60).toFixed(2);

const countCells = (row) => [
  row.present,
  row.late,
  row.halfDay,
  row.absent,
  row.missingCheckout,
  row.onLeave,
  row.off,
  hoursOf(row.workedMinutes),
];

route("get", "/monthly-reports/attendance", ["admin", "hr"], (ctx) =>
  ok(attendanceReport(ctx.query))
);

route("get", "/monthly-reports/sites", ["admin", "hr"], (ctx) =>
  ok(siteAttendanceReport(ctx.query))
);

route("get", "/monthly-reports/payroll", ["admin", "hr"], (ctx) =>
  ok(payrollReport(ctx.query))
);

route("get", "/monthly-reports/attendance/export", ["admin", "hr"], (ctx) => {
  const report = attendanceReport(ctx.query);
  return csvFile({
    blob: new Blob(
      [
        csvText(
          [
            ["code", "Employee code"],
            ["name", "Employee"],
            ["department", "Department"],
            ["siteName", "Site"],
            ...COUNT_HEADERS.map((header, index) => [
              ["present", "late", "halfDay", "absent", "missingCheckout", "onLeave", "off", "workedMinutes"][index],
              header,
            ]),
          ],
          report.rows.map((row) => ({
            code: row.code,
            name: row.name,
            department: row.department,
            siteName: row.siteName,
            present: row.present,
            late: row.late,
            halfDay: row.halfDay,
            absent: row.absent,
            missingCheckout: row.missingCheckout,
            onLeave: row.onLeave,
            off: row.off,
            workedMinutes: hoursOf(row.workedMinutes),
          }))
        ),
      ],
      { type: "text/csv;charset=utf-8" }
    ),
    filename: `attendance-summary-${report.month}.csv`,
  });
});

route("get", "/monthly-reports/sites/export", ["admin", "hr"], (ctx) => {
  const report = siteAttendanceReport(ctx.query);
  return csvFile({
    blob: new Blob(
      [
        csvText(
          [["siteName", "Site"], ["employees", "Employees"]],
          report.rows.map((row) => ({ siteName: row.siteName, employees: row.employees }))
        ),
      ],
      { type: "text/csv;charset=utf-8" }
    ),
    filename: `attendance-by-site-${report.month}.csv`,
  });
});

route("get", "/monthly-reports/payroll/export", ["admin", "hr"], (ctx) => {
  const report = payrollReport(ctx.query);
  return csvFile({
    blob: new Blob(
      [
        csvText(
          [
            ["code", "Employee code"],
            ["name", "Employee"],
            ["department", "Department"],
            ["gross", "Gross"],
            ["deductions", "Deductions"],
            ["tax", "Tax"],
            ["net", "Net pay"],
            ["currency", "Currency"],
            ["status", "Month status"],
            ["employeeId", "Employee id"],
          ],
          report.rows.map((row) => ({
            ...row,
            currency: report.currency,
            status: report.status,
          }))
        ),
      ],
      { type: "text/csv;charset=utf-8" }
    ),
    filename: `payroll-summary-${report.month}.csv`,
  });
});

// ---------------------------------------------------------------- dispatch

const PUBLIC_ROUTES = new Set([
  "post /auth/login",
  "post /auth/refresh",
  "post /auth/logout",
  "post /auth/forgot-password",
  "post /auth/reset-password",
  "post /auth/2fa/verify",
  "post /auth/verify-otp",
  "get /auth/invitation/:token",
  "post /auth/invitation/accept",
  "get /setup/status",
  "post /setup",
  "get /company/branding",
  "get /legal/:slug",
]);

const parseBody = (data) => {
  if (!data) return {};
  if (typeof data === "string") {
    try {
      return JSON.parse(data);
    } catch {
      return {};
    }
  }
  return data;
};

const normalisePath = (url) => {
  const withoutOrigin = String(url ?? "").replace(/^https?:\/\/[^/]+/, "");
  const withoutBase = withoutOrigin.replace(/^\/api/, "");
  const path = withoutBase.split("?")[0].replace(/\/+$/, "");
  return path.startsWith("/") ? path : `/${path}`;
};

const parseQuery = (url, params) => {
  const query = { ...(params ?? {}) };
  const search = String(url ?? "").split("?")[1];
  if (search) {
    new URLSearchParams(search).forEach((value, key) => {
      if (query[key] === undefined) query[key] = value;
    });
  }
  Object.keys(query).forEach((key) => {
    if (query[key] === undefined || query[key] === null) delete query[key];
  });
  return query;
};

// Returns the answer for one request, or throws a DemoHttpError.
export const handleDemoRequest = async ({ method, url, data, params }) => {
  const verb = String(method ?? "get").toLowerCase();
  const path = normalisePath(url);
  const found = match(verb, path);

  if (!found) {
    // A missing route is a feature the full product has, not a technical fault.
    notAvailable("");
  }

  const { item, params: routeParams } = found;
  const isPublic = PUBLIC_ROUTES.has(`${item.method} ${item.path}`);

  if (!isPublic) {
    if (item.roles) {
      requireRole(item.roles);
    } else {
      requireUser();
    }
  }

  return item.handler({
    params: routeParams,
    query: parseQuery(url, params),
    body: parseBody(data),
  });
};

// Axios adapter: the client code never knows the difference.
const delay = () => new Promise((resolve) => setTimeout(resolve, 20));

export const demoAdapter = async (config) => {
  await delay();
  try {
    const data = await handleDemoRequest({
      method: config.method,
      url: config.url,
      data: config.data,
      params: config.params,
    });
    if (data?.__demoStatus) {
      const { __demoStatus, ...body } = data;
      return {
        data: body,
        status: __demoStatus,
        statusText: String(__demoStatus),
        headers: { "content-type": "application/json" },
        config,
        request: {},
      };
    }

    if (data?.__demoFile) {
      return {
        data: data.blob,
        status: 200,
        statusText: "OK",
        headers: {
          "content-type": data.type ?? "application/octet-stream",
          "content-disposition": `attachment; filename="${data.filename}"`,
        },
        config,
        request: {},
      };
    }

    return {
      data,
      status: 200,
      statusText: "OK",
      headers: { "content-type": "application/json" },
      config,
      request: {},
    };
  } catch (failure) {
    const status = failure?.status ?? 400;
    const body = failure?.body ?? {
      success: false,
      message: failure?.message ?? unavailableMessage(""),
    };
    const error = new Error(body.message);
    error.config = config;
    error.isAxiosError = true;
    error.response = {
      data: body,
      status,
      statusText: String(status),
      headers: { "content-type": "application/json" },
      config,
      request: {},
    };
    error.status = status;
    throw error;
  }
};

// Used by the sign-in screen and by tests.

export const demoRouteCount = () => routes.length;

export const demoHasRoute = (method, path) =>
  Boolean(match(String(method).toLowerCase(), normalisePath(path)));

export const demoNotSupportedCode = DEMO_UNSUPPORTED_CODE;
export { forbidden, unauthorized };
