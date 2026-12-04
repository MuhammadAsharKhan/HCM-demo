// Payroll, money and file tests for the demo build. They run against the same
// seed and the same pure engine the browser uses, so a broken figure or a bad
// CSV fails here before it reaches a prospect.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { createDemoSeed } from "../src/demo/seed.js";
import { computePayslip, monthEndIso, workingDatesIn } from "../src/demo/payrollEngine.js";
import {
  decimalsFor,
  moneyDisplay,
  moneyForFile,
  roundMoney,
  sumMoney,
} from "../src/demo/money.js";
import {
  IMPORT_COLUMNS,
  attendanceCsv,
  bankTransferCsv,
  employeesCsv,
  importTemplateCsv,
  leaveCsv,
  payrollRegisterCsv,
  payrollSummaryCsv,
} from "../src/demo/files/exports.js";
import { csvBlob, csvCell, demoFileName, parseCsv, toCsv } from "../src/demo/files/csv.js";
import { buildPayslipPdf } from "../src/demo/files/payslipPdf.js";
import { parseTtf } from "../src/demo/files/ttf.js";
import { setArabicFont } from "../src/demo/files/pdf.js";

const TODAY = new Date("2026-11-25T09:00:00Z");
const near = (actual, expected, tolerance = 0.011) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} is not within ${tolerance} of ${expected}`
  );

const seedFor = (region) => createDemoSeed(region, TODAY);

const payslipWith = (db, scenario) =>
  db.payslips.find((payslip) => payslip.demoScenario === scenario);

const numberOf = (value) => Number(String(value).replace(/,/g, ""));

test("each currency keeps its own decimals", () => {
  assert.equal(decimalsFor("AED"), 2);
  assert.equal(decimalsFor("SAR"), 2);
  assert.equal(decimalsFor("KWD"), 3);
  assert.equal(decimalsFor("GBP"), 2);
  assert.equal(decimalsFor("USD"), 2);

  // Files carry plain numbers; paper keeps the thousands separator.
  assert.equal(moneyForFile(1234.5, "AED"), "1234.50");
  assert.equal(moneyForFile(1234.5678, "KWD"), "1234.568");
  assert.equal(moneyForFile(0, "GBP"), "0.00");
  assert.equal(moneyDisplay(1234.5, "AED"), "1,234.50");
  assert.equal(moneyDisplay(1234.5678, "KWD"), "1,234.568");
  assert.equal(roundMoney(10.005, "AED"), 10.01);
  assert.equal(roundMoney(10.0049, "GBP"), 10);
  assert.equal(sumMoney([0.1, 0.2], "GBP"), 0.3);
});

test("every seeded payslip reconciles and the totals add up", () => {
  for (const region of ["gulf", "west"]) {
    const db = seedFor(region);
    assert.equal(db.payrollRuns.length, 8, `${region} months`);
    assert.ok(db.payslips.length > 250, `${region} payslips`);

    for (const payslip of db.payslips) {
      const total = roundMoney(
        payslip.gross - payslip.deductions - payslip.tax,
        payslip.currency
      );
      assert.equal(total, payslip.netPay, `${payslip.id} does not reconcile`);
      const lineSum = payslip.lines.reduce(
        (sum, line) => (line.section === "deduction" ? sum + line.amount : sum),
        0
      );
      near(lineSum, payslip.deductions + payslip.tax);
    }

    for (const run of db.payrollRuns) {
      const slips = db.payslips.filter((payslip) => payslip.month === run.month);
      assert.equal(run.totals.employees, slips.length, `${region} ${run.month}`);
      near(
        run.totals.gross,
        slips.reduce((total, payslip) => total + payslip.gross, 0)
      );
      near(run.totals.net, slips.reduce((total, payslip) => total + payslip.netPay, 0));
      near(
        run.totals.deductions,
        slips.reduce((total, payslip) => total + payslip.deductions, 0)
      );
      near(run.totals.tax, slips.reduce((total, payslip) => total + payslip.tax, 0));
    }
  }
});

test("the Gulf run has no income tax and the West run labels its samples", () => {
  const gulf = seedFor("gulf");
  const gulfLabels = gulf.payrollComponents.map((component) => component.label.toLowerCase());
  assert.ok(!gulfLabels.some((label) => label.includes("tax")));
  assert.ok(
    gulf.payslips.every((payslip) => payslip.tax === 0),
    "no Gulf payslip should carry tax"
  );
  assert.ok(
    gulf.payslips.every(
      (payslip) => !payslip.lines.some((line) => /end.of.service/i.test(line.label))
    ),
    "the demo does not pretend to support end-of-service"
  );

  const west = seedFor("west");
  const sampleLines = west.payslips
    .flatMap((payslip) => payslip.lines)
    .filter((line) => line.code.startsWith("sample_"));
  assert.ok(sampleLines.length > 0, "west payslips carry sample deductions");
  assert.ok(sampleLines.every((line) => /illustrative only/i.test(line.label)));
  assert.ok(west.payslips.some((payslip) => payslip.tax > 0));
});

test("the scenarios are each visible in the data", () => {
  for (const region of ["gulf", "west"]) {
    const db = seedFor(region);
    const scenarios = new Set(db.payslips.map((payslip) => payslip.demoScenario));
    for (const scenario of [
      "new_joiner",
      "unpaid_leave",
      "overtime",
      "bonus",
      "late_marks",
      "full_month_leave",
      "terminated",
    ]) {
      assert.ok(scenarios.has(scenario), `${region} is missing ${scenario}`);
    }

    const joined = payslipWith(db, "new_joiner");
    assert.ok(joined.eligibleDays < joined.workingDays, "the new joiner is pro-rated");
    assert.ok(joined.prorationDeduction > 0);
    near(joined.earnedGross, joined.gross - joined.prorationDeduction);

    const unpaid = payslipWith(db, "unpaid_leave");
    assert.ok(unpaid.unpaidDays > 0, "unpaid days reach the payslip");
    near(
      unpaid.unpaidDeduction,
      (unpaid.earnedGross / unpaid.workingDays) * unpaid.unpaidDays,
      0.05 * unpaid.unpaidDays
    );

    const overtime = payslipWith(db, "overtime");
    assert.ok(overtime.overtimeMinutes > 0);
    near(
      overtime.overtime,
      (overtime.overtimeMinutes / 60) * (overtime.perDay / 8) * 1.5,
      0.02
    );

    const bonus = payslipWith(db, "bonus");
    assert.ok(bonus.bonus > 0);
    assert.ok(bonus.lines.some((line) => line.code === "bonus"));

    const late = payslipWith(db, "late_marks");
    assert.ok(late.lateDays >= 3, "many late marks");
    near(
      late.lateDeduction,
      (late.earnedGross / late.workingDays) * 0.05 * late.lateDays,
      0.05 * late.lateDays
    );

    const fullMonth = payslipWith(db, "full_month_leave");
    assert.equal(fullMonth.eligibleDays, fullMonth.workingDays);
    assert.equal(fullMonth.paidLeaveDays, fullMonth.workingDays);
    assert.equal(fullMonth.absentDays, 0);

    const terminated = db.payslips.filter(
      (payslip) => payslip.demoScenario === "terminated"
    );
    const left = terminated.find((payslip) => payslip.prorationDeduction > 0);
    assert.ok(left, "the month someone leaves is pro-rated");
    assert.ok(left.eligibleDays < left.workingDays);
    assert.ok(
      terminated.some((payslip) => payslip.prorationDeduction === 0),
      "the months before the exit are paid in full"
    );
  }
});

test("a rule change recalculates a draft in the browser", () => {
  const db = seedFor("gulf");
  const run = db.payrollRuns.find((item) => item.status === "draft");
  const employee = db.employees.find((item) => item.id === db.payslips[0].employeeId);
  const base = {
    employee,
    month: run.month,
    company: db.company,
    holidays: db.holidays,
    attendance: db.attendance,
    leaveRequests: db.leaveRequests,
    leaveTypes: db.leaveTypes,
    settings: db.payrollSettings,
    today: TODAY,
  };

  const before = computePayslip({ ...base, components: db.payrollComponents });
  const raised = db.payrollComponents.map((component) =>
    component.code === "transport" ? { ...component, rate: "20" } : component
  );
  const after = computePayslip({ ...base, components: raised });
  assert.ok(after.gross > before.gross, "the higher transport rate raises gross");
  near(
    after.lines.find((line) => line.code === "transport").amount,
    after.basic * 0.2,
    0.011
  );
});

test("working dates skip weekends and holidays", () => {
  const db = seedFor("west");
  const dates = workingDatesIn("2026-11", {
    weekendDays: db.company.weekendDays,
    holidays: db.holidays,
  });
  assert.ok(dates.length > 15 && dates.length <= 31);
  assert.ok(dates.every((date) => date <= monthEndIso("2026-11")));
  const weekend = new Set(db.company.weekendDays);
  assert.ok(dates.every((date) => !weekend.has(new Date(`${date}T00:00:00Z`).getUTCDay())));
});

test("CSV cells are quoted and cannot start a spreadsheet formula", () => {
  assert.equal(csvCell("plain"), '"plain"');
  assert.equal(csvCell("a,b"), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell("=2+2"), '"\'=2+2"');
  assert.equal(csvCell("-42"), '"\'-42"');
  assert.equal(csvCell("@SUM(A1)"), '"\'@SUM(A1)"');
  assert.equal(csvCell("+44 7700 900001"), '"\'+44 7700 900001"');

  const text = toCsv(["name", "note"], [["A", "=cmd|' /C calc'!A0"]]);
  assert.ok(!/^"=cmd/m.test(text));
  assert.ok(text.includes("'=cmd"));

  const parsed = parseCsv('a,b\r\n"x,y","he said ""hi"""\r\n');
  assert.deepEqual(parsed, [
    ["a", "b"],
    ["x,y", 'he said "hi"'],
  ]);
});

test("CSV files carry a BOM and the region, month and demo in the name", () => {
  const blob = csvBlob("a,b");
  assert.equal(blob.type, "text/csv;charset=utf-8");

  assert.equal(
    demoFileName({ region: "gulf", kind: "payroll", month: "2026-11", ext: "csv" }),
    "demo-gulf-payroll-2026-11.csv"
  );

  const db = seedFor("gulf");
  const run = db.payrollRuns.find((item) => item.month === "2026-11");
  assert.equal(payrollRegisterCsv(db, run).filename, "demo-gulf-payroll-2026-11.csv");
  assert.equal(
    payrollSummaryCsv(db, run).filename,
    "demo-gulf-payroll-summary-2026-11.csv"
  );
  assert.equal(
    bankTransferCsv(db, run).filename,
    "demo-gulf-bank-transfer-sample-2026-11.csv"
  );
  assert.equal(employeesCsv(db).filename, "demo-gulf-employees-2026-11.csv");
  assert.equal(
    attendanceCsv(db).filename,
    "demo-gulf-attendance-2026-04-01_2026-11-30.csv"
  );
  assert.equal(leaveCsv(db).filename, "demo-gulf-leave-2026-04-01_2026-11-30.csv");
  assert.equal(
    attendanceCsv(db, { from: "2026-11-01", to: "2026-11-30" }).filename,
    "demo-gulf-attendance-2026-11.csv"
  );
});

test("the payroll register matches the payslips row for row", () => {
  const db = seedFor("west");
  const run = db.payrollRuns.find((item) => item.month === "2026-10");
  const file = payrollRegisterCsv(db, run);
  const payslips = db.payslips.filter((payslip) => payslip.month === run.month);

  assert.equal(file.rows.length, payslips.length);
  const header = file.columns;
  const netIndex = header.indexOf("net");
  const grossIndex = header.indexOf("gross");
  const totalIndex = header.indexOf("deductions_total");
  const currencyIndex = header.indexOf("currency");

  file.rows.forEach((row, index) => {
    const payslip = payslips[index];
    assert.equal(row[netIndex], moneyForFile(payslip.netPay, "USD"));
    assert.equal(row[grossIndex], moneyForFile(payslip.gross, "USD"));
    assert.equal(row[currencyIndex], payslip.currency);
    near(numberOf(row[grossIndex]) - numberOf(row[totalIndex]), numberOf(row[netIndex]));
  });

  const reRead = parseCsv(file.content);
  assert.equal(reRead.length, payslips.length + 1);
  assert.deepEqual(reRead[0], header);
});

test("the department summary adds up to the run totals", () => {
  const db = seedFor("gulf");
  const run = db.payrollRuns.find((item) => item.month === "2026-09");
  const file = payrollSummaryCsv(db, run);
  const header = file.columns;
  const rows = file.rows.slice(0, -1);
  const total = file.rows[file.rows.length - 1];

  const sum = (index) =>
    roundMoney(
      rows.reduce((value, row) => value + numberOf(row[index]), 0),
      "USD"
    );

  near(sum(header.indexOf("employees")), run.totals.employees);
  near(sum(header.indexOf("net")), run.totals.net, 0.03);
  near(numberOf(total[header.indexOf("net")]), run.totals.net);
  assert.equal(total[0], "TOTAL");
});

test("the sample bank file is Gulf only and says so on every row", () => {
  const db = seedFor("gulf");
  const run = db.payrollRuns.find((item) => item.month === "2026-11");
  const file = bankTransferCsv(db, run);
  assert.equal(file.rows.length, run.totals.employees);
  const ibanIndex = file.columns.indexOf("iban_placeholder");
  const amountIndex = file.columns.indexOf("amount");
  const statusIndex = file.columns.indexOf("status");

  for (const row of file.rows) {
    assert.match(row[ibanIndex], /^AE00DEMO\d+$/);
    assert.match(row[amountIndex], /^\d+\.\d{2}$/);
    assert.equal(row[statusIndex], "SAMPLE - NOT FOR SUBMISSION");
  }
});

test("employee, attendance and leave files use the real import columns", () => {
  const db = seedFor("west");
  const employees = employeesCsv(db);
  assert.deepEqual(employees.columns, IMPORT_COLUMNS);
  assert.equal(employees.rows.length, db.employees.length);
  assert.deepEqual(importTemplateCsv(db).columns, IMPORT_COLUMNS);

  const attendance = attendanceCsv(db, { from: "2026-11-01", to: "2026-11-30" });
  assert.ok(attendance.rows.length > 0);
  const dateIndex = attendance.columns.indexOf("date");
  assert.ok(attendance.rows.every((row) => row[dateIndex] <= "2026-11-30"));
  assert.ok(attendance.rows.every((row) => row[dateIndex] >= "2026-11-01"));

  const leave = leaveCsv(db, { from: "2026-01-01", to: "2026-12-31" });
  assert.ok(leave.rows.length > 0);
  assert.ok(leave.rows.every((row) => /^\d{4}-\d{2}-\d{2}$/.test(row[3])));
});

test("the payslip PDF opens, carries the watermark and the real amounts", () => {
  const db = seedFor("gulf");
  const payslip = payslipWith(db, "overtime");
  const latin1 = (bytes) => Buffer.from(bytes).toString("latin1");

  const english = buildPayslipPdf({
    payslip,
    company: db.company,
    region: "gulf",
    language: "en",
    subtitle: "USD · demo company",
  });
  const pdf = latin1(english.bytes);
  assert.equal(pdf.slice(0, 8), "%PDF-1.7");
  assert.ok(pdf.includes("DEMO - SAMPLE DATA"));
  assert.ok(pdf.includes("Not a payroll record"));
  assert.ok(pdf.includes(moneyDisplay(payslip.netPay, "USD")));
  assert.ok(pdf.includes(moneyDisplay(payslip.gross, "USD")));
  assert.ok(pdf.includes(payslip.snapshot.employeeName));
  assert.ok(pdf.includes("Employee: EMP-0005"));
  assert.ok(pdf.trimEnd().endsWith("%%EOF"));
  assert.equal(
    english.filename,
    `demo-gulf-payslip-${payslip.snapshot.employeeCode}-${payslip.month}.pdf`
  );
  assert.equal(english.blob.type, "application/pdf");
});

test("the Arabic payslip embeds a font and reads right to left", () => {
  const fontPath = fileURLToPath(
    new URL("../public/fonts/Amiri-Regular.ttf", import.meta.url)
  );
  setArabicFont(parseTtf(readFileSync(fontPath)));

  const db = seedFor("gulf");
  const payslip = payslipWith(db, "overtime");
  const file = buildPayslipPdf({
    payslip,
    company: db.company,
    region: "gulf",
    language: "ar",
  });
  const pdf = Buffer.from(file.bytes).toString("latin1");

  assert.ok(pdf.includes("/FontFile2"), "the font travels inside the file");
  assert.ok(pdf.includes("/Type0"));
  assert.ok(pdf.includes("/ToUnicode"));

  const map = new Map();
  for (const [, gid, codepoint] of pdf.matchAll(/<([0-9a-f]{4})> <([0-9a-f]{4,8})>/g)) {
    map.set(parseInt(gid, 16), String.fromCodePoint(parseInt(codepoint, 16)));
  }
  let shaped = "";
  for (const [, hex] of pdf.matchAll(/<([0-9a-f]{4,8})> Tj/g)) {
    shaped += map.get(parseInt(hex, 16)) ?? "";
  }
  const text = shaped.normalize("NFKC");

  assert.ok(text.includes("صافي الراتب"), "the net pay label survives extraction");
  assert.ok(text.includes("الاستحقاقات"), "the earnings heading survives");
  assert.ok(text.includes("ساعات إضافية"), "the overtime line survives");
  assert.ok(text.includes("بيانات نموذجية"), "the Arabic sample-data mark is present");
  assert.ok(text.includes(payslip.snapshot.employeeName), "the name is not lost");
  assert.ok(!text.includes("ةبترا"), "the text is not reversed");

  assert.ok(file.bytes.length > 100_000, "the embedded font is present");
});
