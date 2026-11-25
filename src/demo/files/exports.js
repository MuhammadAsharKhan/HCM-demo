// Every demo download is built here from the mock database, so the browser
// writes the file itself: no server, no template and no network.
import { moneyForFile, roundMoney, sumMoney } from "../money.js";
import { csvBlob, demoFileName, toCsv } from "./csv.js";

// The columns the real employee import expects (server/src/services/employeeService.js).
export const IMPORT_COLUMNS = [
  "code",
  "name",
  "email",
  "phone",
  "address",
  "addressLine1",
  "addressLine2",
  "region",
  "postalCode",
  "gender",
  "dateOfBirth",
  "department",
  "designation",
  "joinDate",
  "status",
  "basicSalary",
  "nationalId",
];

const monthOf = (dateIso) => String(dateIso).slice(0, 7);

// An export without a chosen range covers the demo's own payroll history, so the
// name never depends on the day the demo happens to be opened.
const exportRange = (db, { from, to } = {}) => {
  const months = (db.payrollRuns ?? []).map((run) => run.month).sort();
  const lastMonth = months[months.length - 1] ?? monthOf(new Date());
  const [year, month] = lastMonth.split("-").map(Number);
  const lastDay = String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, "0");
  const start = from || `${months[0] ?? lastMonth}-01`;
  const end = to || `${lastMonth}-${lastDay}`;
  return {
    start,
    end,
    month: start.slice(0, 7) === end.slice(0, 7) ? start.slice(0, 7) : `${start}_${end}`,
  };
};

const deductionColumns = (payslips) => {
  const found = new Map();
  for (const payslip of payslips) {
    for (const line of payslip.lines ?? []) {
      if (line.section !== "deduction") continue;
      if (!found.has(line.code)) found.set(line.code, line.label);
    }
  }
  return [...found.entries()];
};

const deductionAmount = (payslip, code) =>
  (payslip.lines ?? [])
    .filter((line) => line.section === "deduction" && line.code === code)
    .reduce((total, line) => total + line.amount, 0);

const runPayslips = (db, run) =>
  db.payslips
    .filter((payslip) => payslip.month === run.month)
    .sort((left, right) =>
      String(left.snapshot?.employeeCode).localeCompare(
        String(right.snapshot?.employeeCode)
      )
    );

const finish = ({ region, kind, month, columns, rows, ext = "csv" }) => {
  const content = toCsv(columns, rows);
  return {
    filename: demoFileName({ region, kind, month, ext }),
    content,
    blob: csvBlob(content),
    rows,
    columns,
  };
};

// One row per employee: id, name, department, gross, each deduction, net, currency.
export const payrollRegisterCsv = (db, run) => {
  const payslips = runPayslips(db, run);
  const deductions = deductionColumns(payslips);
  const columns = [
    "employee_id",
    "employee_code",
    "name",
    "department",
    "gross",
    ...deductions.map(([code]) => code),
    "deductions_total",
    "net",
    "currency",
  ];
  const rows = payslips.map((payslip) => {
    const currency = payslip.currency || db.company.currency;
    return [
      payslip.employeeId,
      payslip.snapshot?.employeeCode ?? "",
      payslip.snapshot?.employeeName ?? "",
      payslip.snapshot?.department ?? "",
      moneyForFile(payslip.gross, currency),
      ...deductions.map(([code]) => moneyForFile(deductionAmount(payslip, code), currency)),
      moneyForFile(Number(payslip.deductions ?? 0) + Number(payslip.tax ?? 0), currency),
      moneyForFile(payslip.netPay, currency),
      currency,
    ];
  });
  return finish({ region: db.region, kind: "payroll", month: run.month, columns, rows });
};

export const payrollSummaryCsv = (db, run) => {
  const payslips = runPayslips(db, run);
  const currency = db.company.currency;
  const byDepartment = new Map();
  for (const payslip of payslips) {
    const key = payslip.snapshot?.department ?? "Unassigned";
    const current = byDepartment.get(key) ?? {
      employees: 0,
      gross: 0,
      deductions: 0,
      net: 0,
    };
    current.employees += 1;
    current.gross += payslip.gross;
    current.deductions += Number(payslip.deductions ?? 0) + Number(payslip.tax ?? 0);
    current.net += payslip.netPay;
    byDepartment.set(key, current);
  }

  const columns = ["department", "employees", "gross", "deductions", "net", "currency"];
  const rows = [...byDepartment.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([department, totals]) => [
      department,
      totals.employees,
      moneyForFile(roundMoney(totals.gross, currency), currency),
      moneyForFile(roundMoney(totals.deductions, currency), currency),
      moneyForFile(roundMoney(totals.net, currency), currency),
      currency,
    ]);

  rows.push([
    "TOTAL",
    payslips.length,
    moneyForFile(sumMoney(payslips.map((payslip) => payslip.gross), currency), currency),
    moneyForFile(
      sumMoney(
        payslips.map(
          (payslip) => Number(payslip.deductions ?? 0) + Number(payslip.tax ?? 0)
        ),
        currency
      ),
      currency
    ),
    moneyForFile(sumMoney(payslips.map((payslip) => payslip.netPay), currency), currency),
    currency,
  ]);

  return finish({
    region: db.region,
    kind: "payroll-summary",
    month: run.month,
    columns,
    rows,
  });
};

export const employeesCsv = (db) => {
  const rows = [...db.employees]
    .sort((left, right) => String(left.code).localeCompare(String(right.code)))
    .map((employee) => [
      employee.code,
      employee.name,
      employee.email,
      employee.phone ?? "",
      employee.address ?? "",
      employee.addressLine1 ?? "",
      employee.addressLine2 ?? "",
      employee.region ?? "",
      employee.postalCode ?? "",
      employee.gender ?? "",
      employee.dateOfBirth ?? "",
      employee.department ?? "",
      employee.designation ?? "",
      employee.joinDate ?? "",
      employee.status ?? "",
      moneyForFile(employee.basicSalary, db.company.currency),
      employee.nationalId ?? "",
    ]);

  return finish({
    region: db.region,
    kind: "employees",
    month: monthOf(db.payrollRuns?.[db.payrollRuns.length - 1]?.month ?? new Date()),
    columns: IMPORT_COLUMNS,
    rows,
  });
};

// The same header the real import reads, with two example rows so the columns
// are obvious. The demo import ignores the examples if they are deleted.
export const importTemplateCsv = (db) => {
  const month = db.payrollRuns?.[db.payrollRuns.length - 1]?.month ?? "2026-01";
  const department = db.departments[0]?.name ?? "Engineering";
  const designation = db.designations[0]?.name ?? "Software Engineer";
  const rows = [
    [
      "EMP-1001",
      "Sample Joiner",
      "sample.joiner@example.demo",
      "+44 7700 900001",
      "1 Example Street",
      "1 Example Street",
      "Flat 2",
      "London",
      "EC1A 1AA",
      "female",
      "1994-05-12",
      department,
      designation,
      `${month}-01`,
      "active",
      "4200.00",
      "QQ 00 00 00 00 C",
    ],
  ];
  return finish({
    region: db.region,
    kind: "employees-import-template",
    month,
    columns: IMPORT_COLUMNS,
    rows,
  });
};

export const attendanceCsv = (db, range = {}) => {
  const { start, end, month } = exportRange(db, range);
  const employees = new Map(db.employees.map((employee) => [employee.id, employee]));
  const rows = db.attendance
    .filter((record) => record.date >= start && record.date <= end)
    .sort((left, right) =>
      left.date === right.date
        ? String(left.employeeId).localeCompare(String(right.employeeId))
        : left.date.localeCompare(right.date)
    )
    .map((record) => {
      const employee = employees.get(record.employeeId);
      return [
        employee?.code ?? record.employeeId,
        employee?.name ?? "",
        record.date,
        record.status ?? "",
        record.checkIn ? String(record.checkIn).slice(11, 16) : "",
        record.checkOut ? String(record.checkOut).slice(11, 16) : "",
        record.workedMinutes ?? 0,
        record.overtimeMinutes ?? 0,
      ];
    });

  return finish({
    region: db.region,
    kind: "attendance",
    month,
    columns: [
      "employee_code",
      "name",
      "date",
      "status",
      "check_in",
      "check_out",
      "worked_minutes",
      "overtime_minutes",
    ],
    rows,
  });
};

export const leaveCsv = (db, range = {}) => {
  const { start, end, month } = exportRange(db, range);
  const employees = new Map(db.employees.map((employee) => [employee.id, employee]));
  const rows = db.leaveRequests
    .filter((request) => request.endDate >= start && request.startDate <= end)
    .sort((left, right) => left.startDate.localeCompare(right.startDate))
    .map((request) => {
      const employee = employees.get(request.employeeId);
      return [
        employee?.code ?? request.employeeId,
        employee?.name ?? request.employeeName ?? "",
        request.leaveTypeName ?? request.leaveTypeCode ?? "",
        request.startDate,
        request.endDate,
        request.days ?? 0,
        request.status ?? "",
        request.reason ?? "",
      ];
    });

  return finish({
    region: db.region,
    kind: "leave",
    month,
    columns: [
      "employee_code",
      "name",
      "leave_type",
      "start_date",
      "end_date",
      "days",
      "status",
      "reason",
    ],
    rows,
  });
};

// Gulf only, and named so nobody can mistake it for a bank file.
export const bankTransferCsv = (db, run) => {
  const payslips = runPayslips(db, run);
  const currency = db.company.currency;
  const rows = payslips.map((payslip, index) => [
    payslip.snapshot?.employeeCode ?? "",
    payslip.snapshot?.employeeName ?? "",
    `AE00DEMO000000000${String(index + 1).padStart(6, "0")}`,
    moneyForFile(payslip.netPay, currency),
    currency,
    `DEMO-${run.month}-${payslip.snapshot?.employeeCode ?? index + 1}`,
    "SAMPLE - NOT FOR SUBMISSION",
  ]);

  return finish({
    region: db.region,
    kind: "bank-transfer-sample",
    month: run.month,
    columns: [
      "employee_code",
      "employee_name",
      "iban_placeholder",
      "amount",
      "currency",
      "reference",
      "status",
    ],
    rows,
  });
};
