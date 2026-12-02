// The demo's working payroll actions and downloads, exercised through the same
// mock the browser talks to: roles, persistence, reconcile and the CSV/PDF the
// user actually receives.
import assert from "node:assert/strict";
import { test } from "node:test";

import { demoRoleEmails, readDemoRegion, rememberDemoRegion } from "../src/demo/demoMode.js";
import { demoHasRoute, handleDemoRequest } from "../src/demo/mockApi.js";
import { getDemoDb, resetDemoData, setDemoStorage } from "../src/demo/store.js";
import { parseCsv } from "../src/demo/files/csv.js";
import { IMPORT_COLUMNS } from "../src/demo/files/exports.js";
import { moneyForFile } from "../src/demo/money.js";

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
  };
};

const storage = memoryStorage();
setDemoStorage(storage);

const call = (method, path, data, params) =>
  handleDemoRequest({ method, url: path, data, params });

const asRegion = (region) => rememberDemoRegion(region, storage);

const signIn = (role) =>
  call("post", "/auth/login", {
    email: demoRoleEmails(readDemoRegion(storage))[role],
    password: "not-checked",
  });

const dataOf = async (method, path, body) => {
  const response = await call(method, path, body);
  assert.equal(response.success, true, `${method} ${path} did not succeed`);
  return response.data;
};

const fileOf = async (method, path, body) => {
  const response = await call(method, path, body);
  assert.ok(response?.__demoFile, `${method} ${path} did not return a file`);
  return { ...response, text: await response.blob.text() };
};

const statusOf = async (fn) => {
  try {
    await fn();
    return 200;
  } catch (failure) {
    return failure.status;
  }
};

const csvFile = (csv) => ({ get: () => ({ text: async () => csv }) });

const draftRun = (db) => db.payrollRuns.find((run) => run.status === "draft");

test("Admin approves and finalizes a run, and the state survives a reload", async () => {
  asRegion("gulf");
  resetDemoData("gulf");
  await signIn("admin");

  const { runs } = await dataOf("get", "/payroll/runs");
  assert.equal(runs.length, 8);
  assert.equal(runs.filter((run) => run.status === "finalized").length, 6);
  assert.ok(runs.some((run) => run.status === "approved"));
  const draft = runs.find((run) => run.status === "draft");

  const approved = await dataOf("post", `/payroll/runs/${draft.id}/approve`);
  assert.equal(approved.run.status, "approved");
  assert.ok(approved.run.approvedBy?.name);
  assert.equal(
    getDemoDb("gulf").payrollRuns.find((run) => run.id === draft.id).status,
    "approved"
  );

  const finalized = await dataOf("post", `/payroll/runs/${draft.id}/finalize`);
  assert.equal(finalized.run.status, "finalized");
  assert.equal(finalized.run.totals.employees, draft.totals.employees);
  assert.equal(await statusOf(() => call("post", `/payroll/runs/${draft.id}/finalize`)), 400);
  assert.equal(await statusOf(() => call("post", `/payroll/runs/${draft.id}/approve`)), 400);
});

test("HR runs payroll but cannot finalize it", async () => {
  asRegion("west");
  resetDemoData("west");
  await signIn("hr");

  const db = getDemoDb("west");
  const draft = draftRun(db);
  const recalculated = await dataOf("post", "/payroll/runs", { month: draft.month });
  assert.equal(recalculated.run.status, "draft");
  assert.equal(await statusOf(() => call("post", `/payroll/runs/${draft.id}/finalize`)), 403);

  const approved = await dataOf("post", `/payroll/runs/${draft.id}/approve`);
  assert.equal(approved.run.status, "approved");
  assert.equal(await statusOf(() => call("post", `/payroll/runs/${draft.id}/finalize`)), 403);
});

test("an employee sees only their own finalized payslips", async () => {
  asRegion("west");
  resetDemoData("west");
  await signIn("employee");
  const { employee } = await dataOf("get", "/auth/me").then((data) => ({
    employee: data.user.employeeId,
  }));
  const { payslips } = await dataOf("get", "/payroll/payslips/me");
  const db = getDemoDb("west");
  const finalizedMonths = new Set(
    db.payrollRuns.filter((run) => run.status === "finalized").map((run) => run.month)
  );

  assert.ok(payslips.length >= 6);
  assert.ok(payslips.every((payslip) => payslip.employeeId === employee));
  assert.ok(
    payslips.every((payslip) => finalizedMonths.has(payslip.month)),
    "a draft month is never visible to the employee"
  );

  const own = payslips[0];
  const file = await fileOf("get", `/payroll/payslips/${own.id}/pdf`);
  assert.equal(file.type, "application/pdf");
  assert.match(file.filename, /^demo-west-payslip-EMP-\d+-\d{4}-\d{2}\.pdf$/);
  assert.equal(file.blob.type, "application/pdf");

  const other = db.payslips.find((payslip) => payslip.employeeId !== employee);
  assert.equal(await statusOf(() => call("get", `/payroll/payslips/${other.id}/pdf`)), 403);
  assert.equal(await statusOf(() => call("get", `/payroll/payslips/${other.id}`)), 403);

  for (const [method, path] of [
    ["get", "/payroll/runs"],
    ["get", `/payroll/runs/run-2026-10/register`],
    ["get", `/payroll/runs/run-2026-10/summary`],
    ["get", "/employees/export"],
    ["get", "/employees/import/template"],
    ["get", "/attendance/export"],
    ["get", "/leave/export"],
  ]) {
    assert.equal(await statusOf(() => call(method, path)), 403, `${method} ${path}`);
  }
});

test("the register and summary downloads match the run on screen", async () => {
  asRegion("gulf");
  resetDemoData("gulf");
  await signIn("admin");
  const db = getDemoDb("gulf");
  const run = db.payrollRuns.find((item) => item.status === "approved");

  const register = await fileOf("get", `/payroll/runs/${run.id}/register`);
  assert.equal(register.filename, `demo-gulf-payroll-${run.month}.csv`);
  const bytes = new Uint8Array(await register.blob.arrayBuffer());
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], "the file starts with a BOM");
  const rows = parseCsv(register.text);
  const header = rows[0];
  assert.equal(rows.length - 1, run.totals.employees);
  assert.deepEqual(header.slice(0, 5), [
    "employee_id",
    "employee_code",
    "name",
    "department",
    "gross",
  ]);

  const netIndex = header.indexOf("net");
  const net = rows
    .slice(1)
    .reduce((total, row) => total + Number(row[netIndex]), 0);
  assert.ok(Math.abs(net - run.totals.net) < 0.02, `${net} vs ${run.totals.net}`);
  assert.ok(
    rows.slice(1).every((row) => /^\d+\.\d{2}$/.test(row[netIndex])),
    "amounts keep two decimals and no separators"
  );

  const summary = await fileOf("get", `/payroll/runs/${run.id}/summary`);
  assert.equal(summary.filename, `demo-gulf-payroll-summary-${run.month}.csv`);
  const summaryRows = parseCsv(summary.text);
  assert.equal(summaryRows[summaryRows.length - 1][0], "TOTAL");
  assert.equal(
    moneyForFile(
      Number(summaryRows[summaryRows.length - 1][summaryRows[0].indexOf("net")]),
      "USD"
    ),
    moneyForFile(run.totals.net, "USD")
  );

  const bank = await fileOf("get", `/payroll/runs/${run.id}/bank-file`);
  assert.equal(bank.filename, `demo-gulf-bank-transfer-sample-${run.month}.csv`);
  assert.ok(bank.text.includes("SAMPLE - NOT FOR SUBMISSION"));
  assert.ok(!/WPS|compliance/i.test(bank.text));
});

test("the sample bank file belongs to the Gulf company only", async () => {
  asRegion("west");
  resetDemoData("west");
  await signIn("admin");
  const db = getDemoDb("west");
  const run = db.payrollRuns.find((item) => item.status === "finalized");
  assert.equal(await statusOf(() => call("get", `/payroll/runs/${run.id}/bank-file`)), 400);
});

test("every export answers with a real file", async () => {
  asRegion("gulf");
  resetDemoData("gulf");
  await signIn("hr");

  const employees = await fileOf("get", "/employees/export");
  assert.match(employees.filename, /^demo-gulf-employees-\d{4}-\d{2}\.csv$/);
  const employeeRows = parseCsv(employees.text);
  assert.equal(employeeRows.length - 1, getDemoDb("gulf").employees.length);
  assert.equal(employeeRows[0][0], "code");

  const template = await fileOf("get", "/employees/import/template");
  // The template names the latest pay period's month, which follows the date.
  const templateMonth = getDemoDb("gulf").payrollRuns.at(-1).month;
  assert.equal(template.filename, `demo-gulf-employees-import-template-${templateMonth}.csv`);
  assert.deepEqual(parseCsv(template.text)[0], employeeRows[0]);

  const attendance = await fileOf(
    "get",
    "/attendance/export?from=2026-11-01&to=2026-11-30"
  );
  assert.equal(attendance.filename, "demo-gulf-attendance-2026-11.csv");
  assert.ok(parseCsv(attendance.text).length > 10);

  const leave = await fileOf("get", "/leave/export?from=2026-01-01&to=2026-12-31");
  assert.equal(leave.filename, "demo-gulf-leave-2026-01-01_2026-12-31.csv");
  assert.ok(parseCsv(leave.text).length > 1);

  const novemberLeave = await fileOf(
    "get",
    "/leave/export?from=2026-11-01&to=2026-11-30"
  );
  assert.equal(novemberLeave.filename, "demo-gulf-leave-2026-11.csv");
});

test("the sample import previews, reports bad rows and then imports", async () => {
  asRegion("west");
  resetDemoData("west");
  await signIn("hr");
  const db = getDemoDb("west");
  const department = db.departments[0].name;
  const header = IMPORT_COLUMNS.join(",");
  const row = (values) => IMPORT_COLUMNS.map((column) => values[column] ?? "").join(",");

  const goodRow = row({
    code: "EMP-9001",
    name: "Ada Demo",
    email: "ada@example.demo",
    phone: "+44 7700 900123",
    addressLine1: "1 Demo Street",
    region: "London",
    postalCode: "EC1A 1AA",
    gender: "female",
    dateOfBirth: "1994-05-12",
    department,
    joinDate: "2026-11-01",
    status: "active",
    basicSalary: "4200.00",
    nationalId: "QQ 00 00 C",
  });
  const good = `${header}\n${goodRow}`;
  const preview = await dataOf("post", "/employees/import?dryRun=true", csvFile(good));
  assert.deepEqual(preview, { totalRows: 1, validRows: 1, errors: [] });

  const bad = [
    header,
    row({ code: "EMP-9001", name: "Ada Demo", email: "ada@example.demo", department, joinDate: "2026-11-01", basicSalary: "4200.00" }),
    row({ code: "EMP-9002", name: "No Email", email: "not-an-email", department, joinDate: "2026-11-01", status: "active", basicSalary: "4200.00" }),
    row({ code: "EMP-9003", name: "Bad Row", email: "bad@example.demo", department: "Nowhere", joinDate: "2026-13-01", status: "active", basicSalary: "0" }),
  ].join("\n");
  const broken = await dataOf("post", "/employees/import?dryRun=true", csvFile(bad));
  assert.equal(broken.totalRows, 3);
  assert.equal(broken.validRows, 1);
  const fields = broken.errors.map((error) => error.field);
  assert.ok(fields.includes("email"));
  assert.ok(fields.includes("department"));
  assert.ok(fields.includes("joinDate"));
  assert.ok(fields.includes("basicSalary"));
  assert.ok(broken.errors.every((error) => error.row >= 2 && error.reason));
  assert.equal(await statusOf(() => call("post", "/employees/import", csvFile(bad))), 422);

  const before = getDemoDb("west").employees.length;
  const imported = await dataOf("post", "/employees/import", csvFile(good));
  assert.equal(imported.created.length, 1);
  assert.equal(imported.created[0].code, "EMP-9001");
  assert.ok(imported.created[0].temporaryPassword);
  assert.equal(getDemoDb("west").employees.length, before + 1);

  // Importing the same file again is refused row by row, not silently doubled.
  const repeat = await dataOf("post", "/employees/import?dryRun=true", csvFile(good));
  assert.equal(repeat.validRows, 0);
  assert.match(repeat.errors[0].reason, /already exists/);

  resetDemoData("west");
  assert.equal(getDemoDb("west").employees.length, before);
});

test("the reset restores the original payroll set", async () => {
  asRegion("gulf");
  resetDemoData("gulf");
  await signIn("admin");
  const db = getDemoDb("gulf");
  const draft = draftRun(db);
  await dataOf("post", `/payroll/runs/${draft.id}/finalize`);

  resetDemoData("gulf");
  const restored = getDemoDb("gulf");
  assert.equal(restored.payrollRuns.length, 8);
  assert.equal(restored.payrollRuns.filter((run) => run.status === "draft").length, 1);
  assert.equal(restored.payrollRuns.filter((run) => run.status === "approved").length, 1);
  assert.equal(restored.payrollRuns.filter((run) => run.status === "finalized").length, 6);
});

test("the demo answers every download path the client asks for", () => {
  asRegion("west");
  for (const [method, path] of [
    ["get", "/payroll/runs/x/register"],
    ["get", "/payroll/runs/x/summary"],
    ["get", "/payroll/runs/x/bank-file"],
    ["get", "/payroll/payslips/x/pdf"],
    ["get", "/employees/export"],
    ["get", "/employees/import/template"],
    ["post", "/employees/import"],
    ["get", "/attendance/export"],
    ["get", "/leave/export"],
    ["post", "/payroll/runs/x/approve"],
  ]) {
    assert.ok(demoHasRoute(method, path), `${method} ${path}`);
  }
});
