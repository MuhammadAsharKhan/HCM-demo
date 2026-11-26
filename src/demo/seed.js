// Sample data for the public demo. Everything here is invented: fictional
// companies, fictional people and made-up money. The seed is built from one
// region profile (see profiles.js), so both demo companies get the same amount
// of realistic data. Nothing is read from a server, and the seed only runs once
// per browser (the store persists it).
import { DEMO_SCHEMA_VERSION, demoRoleEmails } from "./demoMode.js";
import { demoProfile } from "./profiles.js";
import {
  addMonths,
  attachYearToDate,
  computePayrollMonth,
  monthStartIso,
  workingDatesIn,
} from "./payrollEngine.js";

const DEPARTMENTS = [
  {
    id: "dept-engineering",
    name: "Engineering",
    description: "Builds and runs the product.",
  },
  {
    id: "dept-people",
    name: "People",
    description: "Hiring, culture and employee support.",
  },
  {
    id: "dept-finance",
    name: "Finance",
    description: "Payroll, reporting and controls.",
  },
  {
    id: "dept-sales",
    name: "Sales",
    description: "New business and account management.",
  },
  {
    id: "dept-operations",
    name: "Operations",
    description: "Facilities, logistics and vendor management.",
  },
];

const DESIGNATIONS = [
  { id: "des-eng-lead", name: "Engineering Lead", departmentId: "dept-engineering" },
  { id: "des-eng", name: "Software Engineer", departmentId: "dept-engineering" },
  { id: "des-qa", name: "QA Analyst", departmentId: "dept-engineering" },
  { id: "des-hr", name: "HR Generalist", departmentId: "dept-people" },
  { id: "des-recruiter", name: "Recruiter", departmentId: "dept-people" },
  { id: "des-accountant", name: "Accountant", departmentId: "dept-finance" },
  { id: "des-analyst", name: "Financial Analyst", departmentId: "dept-finance" },
  { id: "des-ae", name: "Account Executive", departmentId: "dept-sales" },
  { id: "des-ops", name: "Operations Officer", departmentId: "dept-operations" },
  { id: "des-procurement", name: "Procurement Officer", departmentId: "dept-operations" },
];

const LEAVE_TYPES = [
  {
    id: "lt-annual", code: "annual", name: "Annual", yearlyQuota: 20,
    isPaid: true, accrualMethod: "annual_grant", carryOverLimit: 5,
    carryOverExpiryMonths: 3, allowHalfDay: true, minimumNoticeDays: 2,
  },
  {
    id: "lt-sick", code: "sick", name: "Sick", yearlyQuota: 10,
    isPaid: true, accrualMethod: "annual_grant", carryOverLimit: 0,
    minimumNoticeDays: 0,
  },
  {
    id: "lt-casual", code: "casual", name: "Casual", yearlyQuota: 5,
    isPaid: true, accrualMethod: "annual_grant", carryOverLimit: 0,
    allowHalfDay: true, minimumNoticeDays: 1,
  },
  {
    id: "lt-unpaid", code: "unpaid", name: "Unpaid", yearlyQuota: null,
    isPaid: false, accrualMethod: "none", allowNegativeBalance: true,
  },
  {
    id: "lt-parental", code: "parental", name: "Parental", yearlyQuota: 10,
    isPaid: true, accrualMethod: "annual_grant", minimumNoticeDays: 7,
    attachmentRequired: true, eligibility: { gender: "any", minTenureMonths: 6, probationDays: 90 },
  },
].map((type) => ({
  description: "",
  carryOverLimit: 0,
  carryOverExpiryMonths: 0,
  allowNegativeBalance: false,
  allowHalfDay: false,
  allowHourly: false,
  minimumNoticeDays: 0,
  attachmentRequired: false,
  includePublicHolidays: false,
  proratePartialYear: false,
  eligibility: { gender: "any", minTenureMonths: 0, probationDays: 0 },
  ...type,
}));

const PRESETS = [
  { code: "annual", name: "Annual leave", yearlyQuota: 20, isPaid: true, accrualMethod: "annual_grant" },
  { code: "sick", name: "Sick leave", yearlyQuota: 10, isPaid: true, accrualMethod: "annual_grant" },
  { code: "casual", name: "Casual leave", yearlyQuota: 5, isPaid: true, accrualMethod: "annual_grant" },
  { code: "unpaid", name: "Unpaid leave", yearlyQuota: null, isPaid: false, accrualMethod: "none" },
  { code: "parental", name: "Parental leave", yearlyQuota: 10, isPaid: true, accrualMethod: "annual_grant" },
];

// Entity keys match the real audit trail's camelCase values, so the UI's
// Arabic entity names resolve exactly as they do on the server.
const AUDIT_ACTIONS = [
  ["auth.login", "auth", "signed in"],
  ["employee.create", "employee", "created an employee"],
  ["employee.update", "employee", "updated an employee"],
  ["leave.decision", "leaveRequest", "approved a leave request"],
  ["leave.cancel", "leaveRequest", "cancelled a leave request"],
  ["payroll.finalize", "payrollRun", "finalized a payroll run"],
  ["announcement.create", "announcement", "published an announcement"],
  ["meeting.create", "meeting", "scheduled a meeting"],
  ["attendance.manualReview", "attendance", "reviewed an attendance record"],
  ["settings.update", "settings", "updated company settings"],
];

// One seeded PRNG keeps the data identical on every machine and every reset.
const mulberry32 = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pad = (value) => String(value).padStart(2, "0");
const iso = (date) =>
  `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const isoMonth = (date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
const addDays = (date, days) => {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};
const startOfDay = (date) =>
  new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
const atMinutes = (date, minutes) => {
  const next = new Date(date.getTime());
  next.setUTCHours(0, 0, 0, 0);
  next.setUTCMinutes(minutes);
  return next.toISOString();
};

// A tax table picks the bracket the amount falls into; the amount above the
// bracket's floor is charged at its rate.
const deductionFor = (amount, table) => {
  if (!table || !table.brackets?.length) return 0;
  const bracket =
    table.brackets.find(
      (item) => amount >= item.from && (item.to === null || amount <= item.to)
    ) ?? table.brackets[table.brackets.length - 1];
  const chargeable = Math.max(0, amount - bracket.from);
  return Math.max(
    0,
    Math.round((bracket.fixedAmount ?? 0) + (chargeable * bracket.rate) / 100)
  );
};

const workingDaysIn = (month, profile, holidays) => {
  const [year, number] = month.split("-").map(Number);
  const total = new Date(Date.UTC(year, number, 0)).getUTCDate();
  let count = 0;
  for (let day = 1; day <= total; day += 1) {
    const date = new Date(Date.UTC(year, number - 1, day));
    if (profile.company.weekendDays.includes(date.getUTCDay())) continue;
    if (holidays.some((holiday) => holiday.date === iso(date))) continue;
    count += 1;
  }
  return count;
};

// The payroll cases the demo must show, keyed by employee position. Each one is
// marked on the employee and copied to the payslip, so a test can find it
// without reading the numbers.
const EMPLOYEE_SCENARIOS = {
  3: "new_joiner",
  4: "overtime",
  11: "unpaid_leave",
  17: "terminated",
  19: "bonus",
  26: "late_marks",
  30: "full_month_leave",
};

const buildEmployee = (index, random, profile, scenarioDates = {}) => {
  const department = DEPARTMENTS[index % DEPARTMENTS.length];
  const designations = DESIGNATIONS.filter(
    (item) => item.departmentId === department.id
  );
  const designation = designations[index % designations.length];
  const first = profile.names.firstNames[index % profile.names.firstNames.length];
  const last =
    profile.names.lastNames[(index * 7) % profile.names.lastNames.length];
  const name = `${first} ${last}`;
  const base = profile.salaries[designation.id] ?? 12000;
  const basic = base + Math.round(random() * profile.salaryVariance);
  const joinMonthsAgo = 3 + Math.round(random() * 60);
  const office = profile.office;
  const demoScenario = EMPLOYEE_SCENARIOS[index] ?? "";

  return {
    id: `emp-${pad(index + 1)}`,
    code: `EMP-${pad(index + 1)}`,
    name,
    email: `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z]/g, "")}@${profile.domain}`,
    phone: office.phone(index),
    departmentId: department.id,
    department: department.name,
    designationId: designation.id,
    designation: designation.name,
    joinDate:
      demoScenario === "new_joiner" && scenarioDates.newJoiner
        ? scenarioDates.newJoiner
        : iso(addDays(startOfDay(new Date()), -joinMonthsAgo * 30)),
    exitDate: demoScenario === "terminated" ? scenarioDates.terminated ?? null : null,
    status: demoScenario === "terminated" ? "exited" : "active",
    demoScenario,
    demoBonus:
      demoScenario === "bonus" ? (profile.id === "gulf" ? 1500 : 400) : 0,
    timezone: profile.company.timezone,
    workScheduleId: "schedule-standard",
    holidayCalendarId: profile.holidayCalendar.id,
    basicSalary: basic,
    hraPercent: profile.payroll.employeePercentages.hra,
    medicalPercent: profile.payroll.employeePercentages.medical,
    gender: index % 3 === 0 ? "female" : "male",
    dateOfBirth: iso(addDays(startOfDay(new Date()), -(24 + Math.round(random() * 15)) * 365)),
    nationalId: office.nationalId(index),
    addressLine1: office.addressLine1(index),
    addressLine2: office.addressLine2(index),
    region: office.city,
    postalCode: office.postalCode(index),
    address: office.address(index),
    createdAt: atMinutes(addDays(startOfDay(new Date()), -joinMonthsAgo * 30), 540),
  };
};

const buildSeed = (regionId, now) => {
  const profile = demoProfile(regionId);
  const random = mulberry32(regionId === "gulf" ? 20261124 : 20261125);
  const today = startOfDay(now);
  const year = today.getUTCFullYear();

  // Eight months of payroll: six finalized, last month approved and ready to
  // finalize, this month still a draft.
  const currentMonth = isoMonth(today);
  const payrollMonths = Array.from({ length: 8 }, (_, index) =>
    addMonths(currentMonth, index - 7)
  );
  const scenarioDates = {
    newJoiner: `${payrollMonths[0]}-10`,
    terminated: `${payrollMonths[6]}-15`,
  };

  const employees = Array.from({ length: 40 }, (_, index) =>
    buildEmployee(index, random, profile, scenarioDates)
  );
  const emails = demoRoleEmails(profile.id);

  const userBase = {
    isActive: true,
    mustChangePassword: false,
    twoFactorEnabled: false,
    timeDisplay: "24h",
    language: "en",
    lastLoginAt: addDays(today, -1).toISOString(),
    createdAt: addDays(today, -400).toISOString(),
    updatedAt: addDays(today, -1).toISOString(),
  };

  const users = [
    {
      id: "user-admin",
      name: profile.adminName,
      email: emails.admin,
      role: "admin",
      employeeId: null,
      ...userBase,
    },
    {
      id: "user-hr",
      name: employees[0].name,
      email: emails.hr,
      role: "hr",
      employeeId: employees[0].id,
      ...userBase,
    },
    {
      id: "user-employee",
      name: employees[6].name,
      email: emails.employee,
      role: "employee",
      employeeId: employees[6].id,
      ...userBase,
    },
    {
      id: "user-vendor",
      name: "Vendor Support",
      email: emails.superadmin,
      role: "superadmin",
      employeeId: null,
      ...userBase,
    },
  ];

  const company = {
    name: profile.company.name,
    slug: profile.company.slug,
    nationalIdLabel: profile.company.nationalIdLabel,
    country: profile.company.country,
    currency: profile.company.currency,
    currencyDisplay: profile.company.currencyDisplay,
    locale: profile.company.locale,
    dateFormatPreference: profile.company.dateFormatPreference,
    timeFormat: profile.company.timeFormat,
    timezone: profile.company.timezone,
    weekStartsOn: profile.company.weekStartsOn,
    fiscalYearStartMonth: profile.company.fiscalYearStartMonth,
    payFrequency: "monthly",
    payDay: profile.company.payDay,
    payDayAdjustment: "previous_working_day",
    weekendDays: profile.company.weekendDays,
    officeStart: "09:00",
    graceMinutes: 15,
    halfDayHours: 4,
    weeklyHours: 40,
    officeLat: profile.office.lat,
    officeLng: profile.office.lng,
    faceRecognitionEnabled: false,
    aiEnabled: false,
    privacyVersion: 3,
  };

  const workSchedule = {
    id: "schedule-standard",
    name: profile.schedule.name,
    description: profile.schedule.description,
    kind: "full_time",
    days: Array.from({ length: 7 }, (_, weekday) => {
      const working = !profile.company.weekendDays.includes(weekday);
      return {
        weekday,
        working,
        start: "09:00",
        end: "17:00",
        breakMinutes: working ? 60 : 0,
        expectedMinutes: working ? 420 : 0,
        halfDayMinutes: working ? 240 : 0,
      };
    }),
    graceMinutes: 15,
    overtime: { enabled: true, afterMinutes: 30, multiplier: 1.5 },
    isDefault: true,
    isActive: true,
    createdAt: addDays(today, -600).toISOString(),
    updatedAt: addDays(today, -600).toISOString(),
  };

  const holidayCalendars = [
    {
      id: profile.holidayCalendar.id,
      name: profile.holidayCalendar.name,
      description: "Public holidays observed by the company.",
      isDefault: true,
      isActive: true,
      holidayCount: profile.holidays.length,
      createdAt: addDays(today, -600).toISOString(),
      updatedAt: addDays(today, -600).toISOString(),
    },
  ];

  const holidays = profile.holidays.map((holiday, index) => ({
    id: `hol-${index + 1}`,
    calendarId: profile.holidayCalendar.id,
    date: `${year}-${pad(holiday.month)}-${pad(holiday.day)}`,
    name: holiday.name,
    createdAt: addDays(today, -500).toISOString(),
    updatedAt: addDays(today, -500).toISOString(),
  }));

  // Three months of attendance: every working day, every employee, with a
  // believable mix of on-time, late, half day, absent and missing checkout.
  // The working days come from the profile's weekend, so both regions look
  // right on their own calendars.
  const attendance = [];
  const workingDates = [];
  for (let offset = 89; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset);
    const weekday = date.getUTCDay();
    if (profile.company.weekendDays.includes(weekday)) continue;
    if (holidays.some((holiday) => holiday.date === iso(date))) continue;
    workingDates.push(date);
  }

  employees.forEach((employee) => {
    if (employee.status === "inactive" && !employee.exitDate) return;
    workingDates.forEach((date) => {
      const dateIso = iso(date);
      if (employee.joinDate && dateIso < employee.joinDate) return;
      if (employee.exitDate && dateIso > employee.exitDate) return;
      const roll = random();
      if (roll < 0.04) return; // absent, no record
      const forcedLate =
        employee.demoScenario === "late_marks" && date.getUTCDate() % 2 === 0;
      const forcedOvertime =
        employee.demoScenario === "overtime" && date.getUTCDate() % 3 === 0;
      const late = roll > 0.82 || forcedLate;
      const halfDay = roll > 0.96;
      const missingCheckout = roll > 0.985 && !forcedOvertime;
      const checkInMinutes = 9 * 60 + (late ? 18 + Math.floor(random() * 40) : Math.floor(random() * 12) - 6);
      const checkOutMinutes = 17 * 60 + (halfDay ? -180 : Math.floor(random() * 50) - 10);
      attendance.push({
        id: `att-${employee.id}-${dateIso}`,
        employeeId: employee.id,
        date: dateIso,
        checkIn: atMinutes(date, checkInMinutes),
        checkOut: missingCheckout ? null : atMinutes(date, checkOutMinutes),
        source: "web",
        status: halfDay ? "half_day" : late ? "late" : missingCheckout ? "missing_checkout" : "present",
        workedMinutes: missingCheckout ? 0 : Math.max(0, checkOutMinutes - checkInMinutes - 60),
        overtimeMinutes: forcedOvertime
          ? 120
          : Math.max(0, checkOutMinutes - 17 * 60 - 30),
        location: {
          lat: profile.office.lat,
          lng: profile.office.lng,
          accuracy: 12,
          distanceMeters: 8,
        },
        faceCount: null,
        faceMatch: null,
        reviewStatus: "not_required",
        reviewComment: "",
        reviewedAt: null,
        createdAt: atMinutes(date, checkInMinutes),
        updatedAt: atMinutes(date, checkOutMinutes),
      });
    });
  });

  const leaveRequestsSeed = [
    [6, "annual", 0, 2, "approved"],
    [3, "sick", -6, -5, "approved"],
    [9, "casual", 4, 4, "pending"],
    [12, "annual", 8, 12, "pending"],
    [15, "unpaid", 14, 20, "pending"],
    [2, "annual", -20, -16, "approved"],
    [19, "sick", -11, -11, "approved"],
    [22, "casual", -3, -3, "rejected"],
    [5, "parental", -30, -20, "approved"],
    [27, "annual", 3, 6, "cancelled"],
    [30, "annual", 1, 3, "pending"],
    [33, "sick", 2, 2, "pending"],
    // The Admin only decides requests from HR employees, so the seed gives the
    // HR account one pending request to demonstrate that path.
    [0, "annual", 5, 6, "pending"],
    [11, "casual", -8, -8, "approved"],
    [24, "annual", -14, -9, "approved"],
  ];

  const leaveRequests = leaveRequestsSeed.map(([employeeIndex, code, from, to, status], index) => {
    const employee = employees[employeeIndex];
    const type = LEAVE_TYPES.find((item) => item.code === code);
    const start = iso(addDays(today, from));
    const end = iso(addDays(today, to));
    const days = Math.max(1, to - from + 1);
    const createdAt = atMinutes(addDays(today, Math.min(from - 4, -1)), 600);
    return {
      id: `leave-${pad(index + 1)}`,
      employeeId: employee.id,
      employeeName: employee.name,
      employeeCode: employee.code,
      leaveTypeCode: code,
      leaveTypeName: type.name,
      startDate: start,
      endDate: end,
      days,
      duration: "full_day",
      hours: 0,
      hasAttachment: code === "sick",
      reason: profile.leaveReasons[index] ?? "Personal",
      status,
      decidedBy: status === "pending" ? null : "user-admin",
      decisionComment: status === "rejected" ? "Please give more notice next time." : "",
      decidedAt: status === "pending" ? null : createdAt,
      createdAt,
      updatedAt: createdAt,
    };
  });

  // Scenario leave used by payroll: one person is on unpaid leave in every
  // payroll month, and one is on paid leave for a whole month.
  const unpaidEmployee = employees[11];
  const onLeaveEmployee = employees[30];
  const scenarioLeave = payrollMonths.flatMap((month, index) => {
    const entries = [
      {
        id: `leave-unpaid-${month}`,
        employeeId: unpaidEmployee.id,
        employeeName: unpaidEmployee.name,
        employeeCode: unpaidEmployee.code,
        leaveTypeCode: "unpaid",
        leaveTypeName: "Unpaid",
        startDate: `${month}-12`,
        endDate: `${month}-16`,
        days: 5,
        duration: "full_day",
        hours: 0,
        hasAttachment: false,
        reason: "Personal break",
        status: "approved",
        decidedBy: "user-admin",
        decisionComment: "",
        decidedAt: `${month}-02T08:00:00.000Z`,
        createdAt: `${month}-01T08:00:00.000Z`,
        updatedAt: `${month}-02T08:00:00.000Z`,
      },
    ];

    if (index === 6) {
      entries.push({
        id: `leave-full-${month}`,
        employeeId: onLeaveEmployee.id,
        employeeName: onLeaveEmployee.name,
        employeeCode: onLeaveEmployee.code,
        leaveTypeCode: "annual",
        leaveTypeName: "Annual",
        startDate: `${month}-01`,
        endDate: `${month}-28`,
        days: 28,
        duration: "full_day",
        hours: 0,
        hasAttachment: false,
        reason: "Annual leave",
        status: "approved",
        decidedBy: "user-admin",
        decisionComment: "",
        decidedAt: `${month}-01T08:00:00.000Z`,
        createdAt: `${month}-01T07:00:00.000Z`,
        updatedAt: `${month}-01T08:00:00.000Z`,
      });
    }

    return entries;
  });

  // The rules the payroll screen edits are the same objects the engine reads,
  // so changing a rate and recalculating a draft changes the payslips.
  const payrollComponents = profile.payroll.components.map((component, index) => ({
    code: component.code,
    label: component.label,
    kind: component.kind,
    calculation:
      component.calculation ?? (component.kind === "earning" ? "percentOfBasic" : "fixed"),
    rate: component.rate ?? 0,
    amount: component.amount ?? 0,
    salaryField: Boolean(component.salaryField),
    employeeField: component.employeeField ?? "",
    taxTableCode: component.taxTableCode ?? "",
    taxable: Boolean(component.taxable),
    isTax: Boolean(component.isTax),
    employerContribution: false,
    appliesTo: "all",
    appliesToIds: [],
    displayOrder: component.displayOrder ?? index + 1,
    isActive: true,
    ruleVersion: 1,
    id: `pc-${component.code}`,
  }));

  // Detailed attendance covers about three months. Older payroll months use a
  // compact stored summary so the demo stays inside the browser's storage.
  const seedOf = (text) => {
    let hash = 0;
    for (let position = 0; position < text.length; position += 1) {
      hash = (hash * 31 + text.charCodeAt(position)) | 0;
    }
    return hash;
  };

  const firstRecordDate = workingDates.length
    ? iso(workingDates[0])
    : monthStartIso(currentMonth);
  const attendanceSummaries = [];
  payrollMonths.forEach((month) => {
    if (`${month}-01` >= firstRecordDate) return;
    const workingDays = workingDatesIn(month, {
      weekendDays: profile.company.weekendDays,
      holidays,
    }).length;

    employees.forEach((employee) => {
      if (employee.demoScenario === "full_month_leave") {
        attendanceSummaries.push({
          employeeId: employee.id,
          month,
          absentDays: 0,
          halfDays: 0,
          lateDays: 0,
          unpaidDays: 0,
          paidLeaveDays: workingDays,
          overtimeMinutes: 0,
        });
        return;
      }

      const pick = mulberry32(seedOf(`${employee.id}:${month}:payroll`));
      attendanceSummaries.push({
        employeeId: employee.id,
        month,
        absentDays: pick() < 0.2 ? 1 : 0,
        halfDays: pick() < 0.18 ? 1 : 0,
        lateDays: employee.demoScenario === "late_marks" ? 12 : Math.floor(pick() * 4),
        unpaidDays: employee.demoScenario === "unpaid_leave" ? 5 : 0,
        paidLeaveDays: 0,
        overtimeMinutes:
          employee.demoScenario === "overtime" ? 600 : pick() < 0.3 ? 120 : 0,
      });
    });
  });

  const payrollRuns = [];
  const payslips = [];
  const payrollSettings = {
    prorationRule: "working_days",
    unpaidLeaveRule: "per_day",
    presetName: profile.payroll.presetName,
    ruleVersion: 1,
  };

  payrollMonths.forEach((month, index) => {
    const status = index < 6 ? "finalized" : index === 6 ? "approved" : "draft";
    const { payslips: monthPayslips, totals } = computePayrollMonth({
      month,
      company,
      holidays,
      employees,
      attendance,
      leaveRequests: [...leaveRequests, ...scenarioLeave],
      leaveTypes: LEAVE_TYPES,
      components: payrollComponents,
      settings: payrollSettings,
      today: iso(today),
      summaries: attendanceSummaries,
    });

    payslips.push(...monthPayslips);
    const payDate = `${month}-${pad(company.payDay)}`;
    payrollRuns.push({
      id: `run-${month}`,
      month,
      status,
      currency: company.currency,
      // The sample bank-transfer file belongs to the Gulf story, not to a
      // currency: with USD as the base it must not disappear.
      demoBankTransfer: profile.id === "gulf",
      payDate,
      presetName: profile.payroll.presetName,
      ruleVersion: 1,
      prorationRule: "working_days",
      unpaidLeaveRule: "per_day",
      totals,
      createdBy: { name: employees[0].name },
      approvedBy:
        status === "finalized" || status === "approved"
          ? { name: profile.adminName }
          : null,
      approvedAt:
        status === "finalized" || status === "approved"
          ? `${month}-26T09:00:00.000Z`
          : null,
      finalizedBy: status === "finalized" ? { name: profile.adminName } : null,
      recalculatedBy: null,
      createdAt: `${month}-24T08:00:00.000Z`,
      finalizedAt: status === "finalized" ? `${payDate}T06:00:00.000Z` : null,
      updatedAt: `${payDate}T06:00:00.000Z`,
    });
  });

  const payslipsWithYtd = attachYearToDate(payslips, company.currency);

  const announcements = profile.announcements.map((item, index) => ({
    id: `announcement-${index + 1}`,
    ...item,
    authorId: "user-admin",
    authorName: profile.adminName,
    authorRole: "admin",
    createdAt: atMinutes(addDays(today, -(index * 4 + 1)), 600),
    updatedAt: atMinutes(addDays(today, -(index * 4 + 1)), 600),
  }));

  const notifications = profile.notifications.map(([type, title, message, link], index) => ({
    id: `notification-${index + 1}`,
    userId: "user-admin",
    type,
    title,
    message,
    link,
    readAt: index > 2 ? atMinutes(addDays(today, -1), 600) : null,
    createdAt: atMinutes(addDays(today, -index), 540 + index * 10),
    updatedAt: atMinutes(addDays(today, -index), 540 + index * 10),
  }));

  const auditFeed = Array.from({ length: 24 }, (_, index) => {
    const [action, entity, summary] = AUDIT_ACTIONS[index % AUDIT_ACTIONS.length];
    const actor = users[index % 2 === 0 ? 0 : 1];
    const at = atMinutes(addDays(today, -Math.floor(index / 3)), 8 * 60 + index * 7);
    return {
      id: `audit-${index + 1}`,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      entity,
      entityId: `demo-${index + 1}`,
      before: null,
      after: { summary },
      createdAt: at,
    };
  });

  const meetings = [
    {
      id: "meeting-1",
      title: "Weekly leadership sync",
      description: "Numbers, blockers and the next two weeks.",
      organizerUserId: "user-admin",
      organizerName: profile.adminName,
      organizerRole: "admin",
      startsAt: addDays(now, 1).toISOString(),
      durationMinutes: 45,
      status: "scheduled",
      audience: { mode: "everyone", departmentIds: [], userIds: [] },
      participants: users.slice(0, 3).map((user) => ({
        userId: user.id,
        employeeId: user.employeeId,
        name: user.name,
        role: user.role,
        kind: "user",
        rsvp: "accepted",
        joinedAt: null,
        lastJoinedAt: null,
        leftAt: null,
        totalSeconds: 0,
        isYou: false,
        inRoom: false,
      })),
      createdAt: addDays(now, -2).toISOString(),
      updatedAt: addDays(now, -2).toISOString(),
    },
    {
      id: "meeting-2",
      title: "Q4 hiring review",
      description: "Open roles, offers and the plan for January.",
      organizerUserId: "user-hr",
      organizerName: employees[0].name,
      organizerRole: "hr",
      startsAt: addDays(now, 3).toISOString(),
      durationMinutes: 60,
      status: "scheduled",
      audience: { mode: "everyone", departmentIds: [], userIds: [] },
      participants: users.slice(1, 3).map((user) => ({
        userId: user.id,
        employeeId: user.employeeId,
        name: user.name,
        role: user.role,
        kind: "user",
        rsvp: "tentative",
        joinedAt: null,
        lastJoinedAt: null,
        leftAt: null,
        totalSeconds: 0,
        isYou: false,
        inRoom: false,
      })),
      createdAt: addDays(now, -5).toISOString(),
      updatedAt: addDays(now, -5).toISOString(),
    },
  ];

  const reports = [
    {
      id: "report-1",
      reference: "RPT-1042",
      type: "bug",
      severity: "medium",
      status: "in_progress",
      title: "Payroll totals do not match the register",
      description: "The monthly total on the dashboard is one row higher than the register.",
      createdAt: addDays(today, -6).toISOString(),
      updatedAt: addDays(today, -1).toISOString(),
      replies: [
        {
          id: "reply-1",
          authorName: "Support",
          authorRole: "superadmin",
          text: "Thanks — we reproduced it and are checking the totals query.",
          createdAt: addDays(today, -2).toISOString(),
        },
      ],
    },
    {
      id: "report-2",
      reference: "RPT-1039",
      type: "other",
      severity: "low",
      status: "resolved",
      title: "How do I export the attendance board?",
      description: "I need last month's attendance as a file for the accountant.",
      createdAt: addDays(today, -12).toISOString(),
      updatedAt: addDays(today, -9).toISOString(),
      replies: [
        {
          id: "reply-2",
          authorName: "Support",
          authorRole: "superadmin",
          text: "Open Attendance, pick the range, then use Export.",
          createdAt: addDays(today, -10).toISOString(),
        },
      ],
    },
  ];

  const support = {
    email: profile.support.email,
    phone: profile.support.phone,
    escalationContact: profile.support.escalationContact,
    hoursStart: profile.support.hoursStart,
    hoursEnd: profile.support.hoursEnd,
    workDays: profile.support.workDays,
    firstResponseMinutes: { critical: 60, high: 240, normal: 480, low: 960 },
    payrollWindowStartDay: profile.support.payrollWindowStartDay,
    payrollWindowEndDay: profile.support.payrollWindowEndDay,
    payrollWindowCriticalMinutes: 30,
    payrollHours: {
      start: profile.support.hoursStart,
      end: profile.support.hoursEnd,
      workDays: profile.support.workDays,
    },
  };

  return {
    version: DEMO_SCHEMA_VERSION,
    // Any change to the seed's inputs (company, role addresses, profile data)
    // changes this id, so a database written by an older build is replaced
    // instead of being trusted. Bumping the schema version is no longer the
    // only way to invalidate stored demo data.
    seedId: demoSeedId(profile.id),
    region: profile.id,
    seededAt: new Date().toISOString(),
    company,
    departments: DEPARTMENTS.map((department, index) => ({
      ...department,
      workScheduleId: "schedule-standard",
      holidayCalendarId: profile.holidayCalendar.id,
      isActive: true,
      createdAt: addDays(today, -600 - index).toISOString(),
      updatedAt: addDays(today, -600 - index).toISOString(),
    })),
    designations: DESIGNATIONS.map((designation, index) => ({
      ...designation,
      createdAt: addDays(today, -600 - index).toISOString(),
      updatedAt: addDays(today, -600 - index).toISOString(),
    })),
    employees,
    users,
    leaveTypes: LEAVE_TYPES,
    leavePresets: PRESETS,
    leaveRequests,
    holidays,
    holidayCalendars,
    workSchedules: [workSchedule],
    attendance,
    payrollRuns,
    payslips: payslipsWithYtd,
    attendanceSummaries,
    payrollSettings: {
      id: "payroll-settings",
      singleton: "payroll",
      presetCode: profile.payroll.presetCode,
      presetName: profile.payroll.presetName,
      prorationRule: "working_days",
      unpaidLeaveRule: "per_day",
      ruleVersion: 1,
      confirmedVersion: 1,
      confirmedAt: addDays(today, -30).toISOString(),
      confirmedBy: profile.adminName,
      updatedBy: profile.adminName,
      createdAt: addDays(today, -400).toISOString(),
      updatedAt: addDays(today, -30).toISOString(),
      isConfirmed: true,
    },
    payrollPresets: profile.payroll.presets,
    payrollComponents,
    payrollTaxTables: profile.payroll.taxTables,
    announcements,
    notifications,
    audit: auditFeed,
    meetings,
    meetingRequests: [],
    reports,
    corrections: [],
    support,
    platform: {
      ai: {
        enabled: false,
        provider: "gemini",
        model: "gemini-2.0-flash",
        requestsToday: 0,
        requestsThisMonth: 0,
        failureRate: 0,
        health: "not_configured",
        alert: "No provider key is configured in the demo.",
        providers: [
          { name: "gemini", model: "gemini-2.0-flash", source: "none", maskedKey: "", addedAt: null, status: "not_configured", lastErrorCode: "", lastCheckedAt: null },
          { name: "groq", model: "llama-3.3-70b", source: "none", maskedKey: "", addedAt: null, status: "not_configured", lastErrorCode: "", lastCheckedAt: null },
          { name: "xai", model: "grok-2", source: "none", maskedKey: "", addedAt: null, status: "not_configured", lastErrorCode: "", lastCheckedAt: null },
        ],
        limits: { perHour: 60, perDay: 500, maxModelCalls: 3 },
        modelAllowlist: {
          gemini: ["gemini-2.0-flash"],
          groq: ["llama-3.3-70b"],
          xai: ["grok-2"],
        },
        updatedAt: null,
      },
      legal: [
        { slug: "privacy", title: "Privacy notice", body: "This demo stores nothing on a server. Sample data lives in your browser.", published: true, publishedAt: addDays(today, -20).toISOString(), updatedAt: addDays(today, -20).toISOString(), isDefault: true },
        { slug: "terms", title: "Terms of use", body: "This is a demonstration build with invented data.", published: true, publishedAt: addDays(today, -20).toISOString(), updatedAt: addDays(today, -20).toISOString(), isDefault: true },
        { slug: "security", title: "Security", body: "The demo has no accounts, no passwords and no server.", published: true, publishedAt: addDays(today, -20).toISOString(), updatedAt: addDays(today, -20).toISOString(), isDefault: true },
      ],
      reports: [
        {
          id: "preport-1",
          reference: "PRT-2201",
          companyName: company.name,
          subject: "Payroll register mismatch",
          type: "bug",
          severity: "high",
          priority: "high",
          status: "in_progress",
          supportLevel: "standard",
          description: "Register row count differs from the dashboard total.",
          createdAt: addDays(today, -4).toISOString(),
          updatedAt: addDays(today, -1).toISOString(),
          replies: [],
        },
        {
          id: "preport-2",
          reference: "PRT-2199",
          companyName: company.name,
          subject: "Add a second leave calendar",
          type: "suggestion",
          severity: "low",
          priority: "normal",
          status: "waiting",
          supportLevel: "standard",
          description: "We operate in two countries and need a second holiday calendar.",
          createdAt: addDays(today, -9).toISOString(),
          updatedAt: addDays(today, -7).toISOString(),
          replies: [],
        },
      ],
      aiUsage: {
        perDay: Array.from({ length: 30 }, (_, index) => {
          const date = iso(addDays(today, -(29 - index)));
          return { date, count: 0, input: 0, output: 0 };
        }),
      },
    },
    sessions: [
      {
        id: "session-demo-1",
        createdAt: addDays(today, -1).toISOString(),
        lastUsedAt: new Date().toISOString(),
        expiresAt: addDays(today, 20).toISOString(),
        userAgent: "Demo browser",
        ip: "203.0.113.24",
        current: true,
      },
    ],
  };
};

// A stable id for the seed's definition. It never includes the current date, so
// a reload keeps the stored data; only a change to the inputs re-seeds.
const fingerprint = (text) => {
  let hash = 5381;
  for (let index = 0; index < text.length; index += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(index)) | 0;
  }
  return (hash >>> 0).toString(16);
};

export const demoSeedId = (region = "west") =>
  fingerprint(
    JSON.stringify({
      version: DEMO_SCHEMA_VERSION,
      region,
      emails: demoRoleEmails(region),
      profile: demoProfile(region),
    })
  );

export const createDemoSeed = (region = "west", now = new Date()) =>
  buildSeed(region, now);
