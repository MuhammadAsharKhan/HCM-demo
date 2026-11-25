// The demo payroll engine. It is pure: callers pass the employees, attendance,
// leave and rules, and it returns the payslips and run totals for one month.
// Nothing here runs in a real build.
//
// The shape of a payslip matches what the real API returns (see
// server/src/services/payrollCalc.js and server/src/serializers/payslip.js), so
// the same screens and the same PDF layout work in both builds. The rules are
// the demo's own and deliberately simple; they are illustrative, not a claim
// about any country's tax or labour law.
import { roundMoney, sumMoney, decimalsFor } from "./money.js";

export const DEMO_SCENARIOS = [
  "new_joiner",
  "unpaid_leave",
  "overtime",
  "bonus",
  "late_marks",
  "full_month_leave",
  "terminated",
];

const pad = (value) => String(value).padStart(2, "0");

export const monthDays = (month) => {
  const [year, number] = String(month).split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};

export const monthStartIso = (month) => `${month}-01`;
export const monthEndIso = (month) => `${month}-${pad(monthDays(month))}`;

export const addMonths = (month, delta) => {
  const [year, number] = String(month).split("-").map(Number);
  const date = new Date(Date.UTC(year, number - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
};

// Every date in the month that the company treats as a working day.
export const workingDatesIn = (month, { weekendDays = [], holidays = [] } = {}) => {
  const holidaySet = new Set(holidays.map((holiday) => holiday.date));
  const dates = [];
  for (let day = 1; day <= monthDays(month); day += 1) {
    const dateIso = `${month}-${pad(day)}`;
    const weekday = new Date(`${dateIso}T00:00:00Z`).getUTCDay();
    if (weekendDays.includes(weekday)) continue;
    if (holidaySet.has(dateIso)) continue;
    dates.push(dateIso);
  }
  return dates;
};

const isPaidLeaveType = (leaveTypes, code) =>
  leaveTypes.find((type) => type.code === code)?.isPaid !== false;

const approvedLeaveOn = (leaveRequests, employeeId, dateIso) =>
  leaveRequests.find(
    (request) =>
      request.employeeId === employeeId &&
      request.status === "approved" &&
      request.startDate <= dateIso &&
      request.endDate >= dateIso
  ) ?? null;

// Counts what payroll needs from attendance and leave inside the window where
// the person was employed.
export const summariseMonth = ({
  employee,
  workingDates,
  attendance,
  leaveRequests,
  leaveTypes,
  today,
}) => {
  const windowStart = employee.joinDate && employee.joinDate > workingDates[0]
    ? employee.joinDate
    : workingDates[0];
  const lastDate = workingDates[workingDates.length - 1];
  const windowEnd =
    employee.exitDate && employee.exitDate < lastDate ? employee.exitDate : lastDate;

  const eligibleDates = workingDates.filter(
    (date) => date >= windowStart && date <= windowEnd
  );

  const records = new Map(
    attendance
      .filter((record) => record.employeeId === employee.id)
      .map((record) => [record.date, record])
  );

  let absentDays = 0;
  let halfDays = 0;
  let lateDays = 0;
  let unpaidDays = 0;
  let paidLeaveDays = 0;
  let overtimeMinutes = 0;

  for (const date of eligibleDates) {
    const record = records.get(date);
    const leave = approvedLeaveOn(leaveRequests, employee.id, date);

    if (leave) {
      if (isPaidLeaveType(leaveTypes, leave.leaveTypeCode)) paidLeaveDays += 1;
      else unpaidDays += 1;
    } else if (!record) {
      // A working day in the past with no record and no leave is an absence.
      if (date <= today) absentDays += 1;
    } else {
      if (record.status === "half_day") halfDays += 1;
      if (record.status === "late") lateDays += 1;
      overtimeMinutes += Math.max(0, Number(record.overtimeMinutes) || 0);
    }
  }

  return {
    absentDays,
    halfDays,
    lateDays,
    unpaidDays,
    paidLeaveDays,
    overtimeMinutes,
    eligibleDates,
    windowStart,
    windowEnd,
  };
};

const percentFor = (component, employee) => {
  if (component.employeeField && employee[component.employeeField] != null) {
    return Number(employee[component.employeeField]);
  }
  return Number(component.rate ?? 0);
};

const earningAmount = (component, employee, basic) => {
  if (component.calculation === "percentOfBasic" || component.salaryField) {
    if (component.code === "basic") return basic;
    return (basic * percentFor(component, employee)) / 100;
  }
  if (component.calculation === "percentOfGross") {
    return (basic * Number(component.rate ?? 0)) / 100;
  }
  return Number(component.amount ?? 0);
};

const deductionAmount = (component, { employee, basic, earnedGross }) => {
  if (component.calculation === "percentOfGross") {
    return (earnedGross * Number(component.rate ?? 0)) / 100;
  }
  if (component.calculation === "percentOfBasic") {
    return (basic * percentFor(component, employee)) / 100;
  }
  return Number(component.amount ?? 0);
};

const isTaxComponent = (component) =>
  component.isTax === true || String(component.code).startsWith("sample_tax");

export const computePayslip = ({
  employee,
  month,
  company,
  holidays = [],
  attendance = [],
  leaveRequests = [],
  leaveTypes = [],
  components = [],
  settings = {},
  today,
  // Months older than the three the demo keeps detailed attendance for use a
  // small stored summary instead of thousands of stored records.
  summaryOverride = null,
}) => {
  const currency = employee.salaryCurrency || company.currency;
  const round = (value) => roundMoney(value, currency);
  const active = components.filter((component) => component.isActive !== false);

  const workingDates = workingDatesIn(month, {
    weekendDays: company.weekendDays,
    holidays,
  });
  const workingDays = workingDates.length;
  const counted = summariseMonth({
    employee,
    workingDates,
    attendance,
    leaveRequests,
    leaveTypes,
    today: today ?? monthEndIso(month),
  });
  const summary = summaryOverride ? { ...counted, ...summaryOverride } : counted;

  const basic = Number(employee.basicSalary ?? 0);
  const prorationRule = settings.prorationRule ?? "working_days";
  const eligibleDays = summary.eligibleDates.length;
  const prorationFactor =
    prorationRule === "none" || workingDays === 0 ? 1 : eligibleDays / workingDays;

  // Earnings, in display order, each rounded once.
  const earningLines = active
    .filter((component) => component.kind === "earning" && !component.employerContribution)
    .sort((left, right) => (left.displayOrder ?? 100) - (right.displayOrder ?? 100))
    .map((component) => ({
      code: component.code,
      label: component.label,
      section: "earning",
      amount: round(earningAmount(component, employee, basic)),
      taxable: component.taxable !== false,
      ruleVersion: component.ruleVersion ?? settings.ruleVersion ?? 1,
      tableCode: component.taxTableCode || "",
    }))
    .filter((line) => line.amount !== 0);

  const rawGross = sumMoney(
    earningLines.map((line) => line.amount),
    currency
  );
  const perDayRaw = workingDays === 0 ? 0 : rawGross / workingDays;

  // Overtime is paid from the approved attendance records at 1.5x the daily
  // rate divided by the standard eight hours.
  const overtimeMinutes = summary.overtimeMinutes;
  const overtime = overtimeMinutes
    ? round((overtimeMinutes / 60) * (perDayRaw / 8) * 1.5)
    : 0;
  if (overtime) {
    earningLines.push({
      code: "overtime",
      label: "Overtime",
      section: "earning",
      amount: overtime,
      taxable: true,
      ruleVersion: settings.ruleVersion ?? 1,
      tableCode: "",
    });
  }

  const bonus = round(Number(employee.demoBonus ?? 0));
  if (bonus) {
    earningLines.push({
      code: "bonus",
      label: "Bonus",
      section: "earning",
      amount: bonus,
      taxable: true,
      ruleVersion: settings.ruleVersion ?? 1,
      tableCode: "",
    });
  }

  const gross = sumMoney(
    earningLines.map((line) => line.amount),
    currency
  );
  const earnedGross =
    prorationRule === "none" ? gross : round(gross * prorationFactor);
  const prorationDeduction = round(gross - earnedGross);

  // Days are already pro-rated above, so the deductions for days not worked use
  // the day rate of the pay actually earned. That stops a new joiner being
  // docked twice for the same days.
  const perDayPaid = workingDays === 0 ? 0 : earnedGross / workingDays;
  const absentDeduction = round(perDayPaid * summary.absentDays);
  const unpaidDeduction =
    settings.unpaidLeaveRule === "none"
      ? 0
      : round(perDayPaid * summary.unpaidDays);
  const halfDayDeduction = round(perDayPaid * 0.5 * summary.halfDays);
  // A late arrival costs 5% of a day. Small, visible and easy to explain.
  const lateDeduction = round(perDayPaid * 0.05 * summary.lateDays);
  const attendanceDeduction = round(
    absentDeduction + unpaidDeduction + halfDayDeduction + lateDeduction
  );

  let deductionLines = [];
  const pushDeduction = (line) => {
    const amount = round(line.amount);
    if (amount !== 0) deductionLines.push({ ...line, amount });
  };

  pushDeduction({
    code: "absence",
    label: "Absence",
    section: "deduction",
    amount: absentDeduction,
  });
  pushDeduction({
    code: "unpaid_leave",
    label: "Unpaid leave",
    section: "deduction",
    amount: unpaidDeduction,
  });
  pushDeduction({
    code: "half_days",
    label: "Half days",
    section: "deduction",
    amount: halfDayDeduction,
  });
  pushDeduction({
    code: "late_arrival",
    label: "Late arrivals",
    section: "deduction",
    amount: lateDeduction,
  });
  pushDeduction({
    code: "proration",
    label: "Not employed for the full month",
    section: "deduction",
    amount: prorationDeduction,
  });

  for (const component of active
    .filter((item) => item.kind === "deduction" && !item.employerContribution)
    .sort((left, right) => (left.displayOrder ?? 100) - (right.displayOrder ?? 100))) {
    pushDeduction({
      code: component.code,
      label: component.label,
      section: "deduction",
      amount: deductionAmount(component, {
        employee,
        basic,
        earnedGross,
      }),
      taxable: false,
      ruleVersion: component.ruleVersion ?? settings.ruleVersion ?? 1,
      tableCode: component.taxTableCode || "",
    });
  }

  // A month can never deduct more than it paid. If it would, the last lines give
  // way, so the net stays at zero or above and still reconciles exactly.
  let totalDeductions = sumMoney(
    deductionLines.map((line) => line.amount),
    currency
  );
  if (totalDeductions > gross) {
    let excess = round(totalDeductions - gross);
    for (let index = deductionLines.length - 1; index >= 0 && excess > 0; index -= 1) {
      const line = deductionLines[index];
      const reduction = Math.min(line.amount, excess);
      line.amount = round(line.amount - reduction);
      excess = round(excess - reduction);
    }
    deductionLines = deductionLines.filter((line) => line.amount !== 0);
    totalDeductions = sumMoney(
      deductionLines.map((line) => line.amount),
      currency
    );
  }
  const tax = sumMoney(
    deductionLines
      .filter((line) => isTaxComponent(line))
      .map((line) => line.amount),
    currency
  );
  const netPay = round(gross - totalDeductions);

  return {
    month,
    currency,
    decimals: decimalsFor(currency),
    snapshot: {
      employeeCode: employee.code,
      employeeName: employee.name,
      department: employee.department,
      designation: employee.designation,
    },
    basic,
    hra: earningLines.find((line) => line.code === "hra")?.amount ?? 0,
    medical: earningLines.find((line) => line.code === "medical")?.amount ?? 0,
    gross,
    earnedGross,
    workingDays,
    eligibleDays,
    perDay: round(perDayRaw),
    absentDays: summary.absentDays,
    unpaidDays: summary.unpaidDays,
    paidLeaveDays: summary.paidLeaveDays,
    halfDays: summary.halfDays,
    lateDays: summary.lateDays,
    overtimeMinutes,
    overtime,
    bonus,
    absentDeduction,
    unpaidDeduction,
    halfDayDeduction,
    lateDeduction,
    prorationDeduction,
    attendanceDeduction,
    tax,
    // The screens add `deductions` and `tax` for the total, as the real API does.
    deductions: round(totalDeductions - tax),
    netPay,
    totalDeductions,
    employerContributions: 0,
    prorationRule,
    unpaidLeaveRule: settings.unpaidLeaveRule ?? "per_day",
    ruleVersion: settings.ruleVersion ?? 1,
    presetCode: settings.presetCode ?? "custom",
    presetName: settings.presetName ?? "Custom rules",
    lines: [...earningLines, ...deductionLines],
    demoScenario: employee.demoScenario ?? "",
    demoBonus: bonus,
  };
};

export const isEligibleIn = (employee, month) => {
  if (employee.status === "inactive" && !employee.exitDate) return false;
  const start = monthStartIso(month);
  const end = monthEndIso(month);
  if (employee.joinDate && employee.joinDate > end) return false;
  if (employee.exitDate && employee.exitDate < start) return false;
  return true;
};

// Builds every payslip of a month plus the totals the run shows. `employeeId`
// and `payslipId` are injected so the caller decides the identifiers.
export const computePayrollMonth = ({
  month,
  company,
  holidays,
  employees,
  attendance,
  leaveRequests,
  leaveTypes,
  components,
  settings,
  today,
  summaries = [],
  payslipId = (employee) => `payslip-${month}-${employee.id}`,
}) => {
  const currency = company.currency;
  const payslips = employees
    .filter((employee) => isEligibleIn(employee, month))
    .map((employee) => {
      const payslip = computePayslip({
        employee,
        month,
        company,
        holidays,
        attendance,
        leaveRequests,
        leaveTypes,
        components,
        settings,
        today,
        summaryOverride:
          summaries.find(
            (row) => row.employeeId === employee.id && row.month === month
          ) ?? null,
      });
      return {
        id: payslipId(employee),
        runId: `run-${month}`,
        employeeId: employee.id,
        payDate: `${month}-${pad(Number(company.payDay) || 28)}`,
        ...payslip,
      };
    });

  const totals = {
    employees: payslips.length,
    gross: sumMoney(payslips.map((payslip) => payslip.gross), currency),
    deductions: sumMoney(payslips.map((payslip) => payslip.deductions), currency),
    tax: sumMoney(payslips.map((payslip) => payslip.tax), currency),
    net: sumMoney(payslips.map((payslip) => payslip.netPay), currency),
  };

  return { payslips, totals };
};

// Year-to-date figures come from the finalized months before this one, so a
// draft shows a running total without pretending to be final.
export const attachYearToDate = (payslips, currency) => {
  const byEmployee = new Map();
  const sorted = [...payslips].sort((left, right) =>
    String(left.month).localeCompare(String(right.month))
  );
  return sorted.map((payslip) => {
    const previous = byEmployee.get(payslip.employeeId) ?? {
      gross: 0,
      deductions: 0,
      tax: 0,
      net: 0,
    };
    const ytd = {
      gross: sumMoney([previous.gross, payslip.gross], currency),
      deductions: sumMoney(
        [previous.deductions, payslip.deductions + payslip.tax],
        currency
      ),
      tax: sumMoney([previous.tax, payslip.tax], currency),
      net: sumMoney([previous.net, payslip.netPay], currency),
    };
    byEmployee.set(payslip.employeeId, ytd);
    return { ...payslip, ytd };
  });
};
