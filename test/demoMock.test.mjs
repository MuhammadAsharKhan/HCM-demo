// The demo has to answer every endpoint the client calls, with data rich enough
// for the screens, and remember what a visitor changes.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import { demoRoleEmails, readDemoRegion } from "../src/demo/demoMode.js";
import { demoToday } from "../src/demo/clock.js";
import {
  demoHasRoute,
  handleDemoRequest,
} from "../src/demo/mockApi.js";
import {
  getDemoDb,
  resetDemoData,
  setDemoStorage,
} from "../src/demo/store.js";
import { getErrorMessage } from "@/lib/errors.js";
import { setActiveLanguage } from "@/i18n/translate.js";
import { UNAVAILABLE, unavailableMessage } from "../src/demo/unavailable.js";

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

const call = (method, path, data) =>
  handleDemoRequest({ method, url: path, data });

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

const statusOf = async (fn) => {
  try {
    await fn();
    return 200;
  } catch (failure) {
    return failure.status;
  }
};

const apiFiles = readdirSync(
  fileURLToPath(new URL("../src/app/api", import.meta.url))
).filter((name) => name.endsWith(".api.js"));

const endpoints = new Set();
for (const file of apiFiles) {
  const source = readFileSync(
    fileURLToPath(new URL(`../src/app/api/${file}`, import.meta.url)),
    "utf8"
  );
  const pattern = /\.(get|post|put|patch|delete)\(\s*[`"']([^`"']+)/g;
  let found = pattern.exec(source);
  while (found) {
    const path = found[2]
      .replace(/\$\{[^}]*\}/g, "x")
      .split("?")[0]
      .replace(/\/+$/, "");
    if (path.startsWith("/")) endpoints.add(`${found[1]} ${path}`);
    found = pattern.exec(source);
  }
}

test("the mock answers every path the api client calls", () => {
  const missing = [...endpoints].filter((entry) => {
    const [method, path] = entry.split(" ");
    return !demoHasRoute(method, path);
  });
  assert.deepEqual(missing, []);
  assert.ok(endpoints.size > 120, `only ${endpoints.size} endpoints found`);
});

test("the sample data is rich and fictional", async () => {
  resetDemoData();
  await signIn("admin");
  const { employees, pagination } = await dataOf("get", "/employees?limit=100");
  assert.equal(employees.length, 40);
  assert.equal(pagination.total, 40);

  const { departments } = await dataOf("get", "/departments");
  assert.equal(departments.length, 5);

  const db = getDemoDb();
  assert.equal(db.company.name, "Aldgate & Finch");
  assert.ok(db.employees.every((employee) => employee.email.endsWith("@aldgate-finch.demo")));

  const months = new Set(db.attendance.map((record) => record.date.slice(0, 7)));
  assert.ok(months.size >= 3, `attendance covers ${months.size} months`);
  assert.ok(db.attendance.length > 1500, "three months of daily records");

  const statuses = new Set(db.leaveRequests.map((request) => request.status));
  ["approved", "pending", "rejected", "cancelled"].forEach((status) =>
    assert.ok(statuses.has(status), `no ${status} leave request`)
  );

  // Eight months: six finalized, one approved and one draft, so the demo can
  // show the whole draft -> approved -> finalized path.
  assert.equal(db.payrollRuns.length, 8);
  assert.equal(db.payrollRuns.filter((run) => run.status === "finalized").length, 6);
  assert.equal(db.payrollRuns.filter((run) => run.status === "approved").length, 1);
  assert.equal(db.payrollRuns.filter((run) => run.status === "draft").length, 1);
  assert.ok(db.payslips.length >= 300, `${db.payslips.length} payslips`);

  for (const run of db.payrollRuns) {
    const slips = db.payslips.filter((payslip) => payslip.month === run.month);
    assert.equal(run.totals.employees, slips.length, `${run.month} headcount`);
    const gross = slips.reduce((total, payslip) => total + payslip.gross, 0);
    const net = slips.reduce((total, payslip) => total + payslip.netPay, 0);
    assert.ok(Math.abs(gross - run.totals.gross) < 0.005, `${run.month} gross total`);
    assert.ok(Math.abs(net - run.totals.net) < 0.005, `${run.month} net total`);
    for (const payslip of slips) {
      const difference = payslip.gross - payslip.deductions - payslip.tax - payslip.netPay;
      assert.ok(Math.abs(difference) < 0.005, `${payslip.id} does not reconcile`);
    }
  }

  const scenarios = new Set(db.payslips.map((payslip) => payslip.demoScenario).filter(Boolean));
  [
    "new_joiner",
    "unpaid_leave",
    "overtime",
    "bonus",
    "late_marks",
    "full_month_leave",
    "terminated",
  ].forEach((scenario) => assert.ok(scenarios.has(scenario), `no ${scenario} payslip`));

  assert.ok(db.announcements.length >= 3);
  assert.ok(db.notifications.length >= 3);
});

test("role permissions match the real app", async () => {
  resetDemoData();
  await signIn("employee");
  assert.equal(await statusOf(() => call("get", "/employees")), 403);
  assert.equal(await statusOf(() => call("get", "/payroll/runs")), 403);
  assert.equal(await statusOf(() => call("get", "/audit")), 403);
  // The demo day is the newest seeded working day, not the wall clock, so it
  // can fall in an earlier month when the seed ends on a weekend or holiday.
  const today = await dataOf("get", "/attendance/today");
  assert.equal(today.date.slice(0, 7), demoToday().slice(0, 7));

  await signIn("hr");
  assert.equal(await statusOf(() => call("get", "/dashboard/admin")), 403);
  assert.equal(await statusOf(() => call("get", "/users")), 403);
  const board = await dataOf("get", "/attendance/board?from=2026-01-01&to=2026-01-07");
  assert.ok(Array.isArray(board.rows));

  await signIn("admin");
  assert.equal(await statusOf(() => call("get", "/dashboard/admin")), 200);
  assert.equal(await statusOf(() => call("get", "/dashboard/me")), 403);
});

test("the employee 360 answers with the shape its screen reads", async () => {
  resetDemoData();
  await signIn("admin");
  const overview = await dataOf("get", "/employees/emp-07/360?month=2026-11");
  assert.equal(overview.profile.code, "EMP-07");
  assert.ok(Array.isArray(overview.attendance.days));
  assert.ok(Array.isArray(overview.leaveBalances));
  assert.ok(Array.isArray(overview.payslips));
  assert.ok(Array.isArray(overview.recentLeaves));
});

test("signing in without a session is refused", async () => {
  resetDemoData();
  assert.equal(await statusOf(() => call("get", "/employees")), 401);
});

test("adding an employee survives a reload", async () => {
  resetDemoData();
  await signIn("hr");
  const created = await dataOf("post", "/employees", {
    name: "Test Person",
    email: "test.person@aldgate-finch.demo",
    departmentId: "dept-people",
    designationId: "des-hr",
  });
  assert.equal(created.employee.name, "Test Person");

  // A reload clears the in-memory copy; the next read comes from storage.
  setDemoStorage(storage);
  await signIn("admin");
  const { pagination } = await dataOf("get", "/employees?limit=100");
  assert.equal(pagination.total, 41);
});

test("approving leave and checking in persist too", async () => {
  resetDemoData();
  await signIn("admin");
  // The Admin decides HR rows only, so the persisted decision uses that row.
  const hrEmployeeId = getDemoDb().users.find((user) => user.role === "hr").employeeId;
  const { requests } = await dataOf("get", "/leave/requests?status=pending");
  const request = requests.find((item) => item.employeeId === hrEmployeeId);
  assert.ok(request, "no pending HR request to decide");
  const decided = await dataOf(
    "patch",
    `/leave/requests/${request.id}/decision`,
    { decision: "approved", comment: "Approved in the demo" }
  );
  assert.equal(decided.request.status, "approved");

  await signIn("employee");
  const db = getDemoDb();
  const employeeId = db.users.find((user) => user.role === "employee").employeeId;
  const today = demoToday();
  db.attendance = db.attendance.filter(
    (record) => !(record.employeeId === employeeId && record.date === today)
  );
  const checkIn = await dataOf("post", "/attendance/check-in");
  assert.equal(checkIn.record.date, today);
  const checkOut = await dataOf("post", "/attendance/check-out");
  assert.ok(checkOut.record.checkOut);
});

test("an admin decides only HR requests, and HR decides everyone else", async () => {
  resetDemoData();
  await signIn("admin");
  const db = getDemoDb();
  const hrEmployeeId = db.users.find((user) => user.role === "hr").employeeId;
  const employeePending = db.leaveRequests.find(
    (request) => request.status === "pending" && request.employeeId !== hrEmployeeId
  );
  const hrPending = db.leaveRequests.find(
    (request) => request.status === "pending" && request.employeeId === hrEmployeeId
  );
  assert.ok(employeePending, "the seed needs an employee request");
  assert.ok(hrPending, "the seed needs a request from the HR employee");

  assert.equal(
    await statusOf(() =>
      call("patch", `/leave/requests/${employeePending.id}/decision`, {
        decision: "approved",
      })
    ),
    403
  );
  const { pendingLeave } = await dataOf("get", "/dashboard/admin");
  assert.ok(pendingLeave.length > 0);
  assert.ok(pendingLeave.every((request) => request.employeeId === hrEmployeeId));

  const decided = await dataOf(
    "patch",
    `/leave/requests/${hrPending.id}/decision`,
    { decision: "approved", comment: "Approved in the demo" }
  );
  assert.equal(decided.request.status, "approved");

  // HR cannot decide its own request and cannot cancel someone else's.
  await signIn("hr");
  const own = getDemoDb().leaveRequests.find(
    (request) => request.status === "pending" && request.employeeId === hrEmployeeId
  );
  if (own) {
    assert.equal(
      await statusOf(() =>
        call("patch", `/leave/requests/${own.id}/decision`, { decision: "approved" })
      ),
      403
    );
  }
  assert.equal(
    await statusOf(() =>
      call("patch", `/leave/requests/${employeePending.id}/cancel`)
    ),
    403
  );
});

test("the employee attendance screen gets its own corrections", async () => {
  resetDemoData();
  await signIn("employee");
  const { corrections } = await dataOf("get", "/attendance/corrections?page=1&limit=5");
  assert.ok(Array.isArray(corrections));
  const employeeId = getDemoDb().users.find((user) => user.role === "employee").employeeId;
  assert.ok(corrections.every((correction) => correction.employeeId === employeeId));
});

test("HR can build a payroll draft, recalculate it and read its rules", async () => {
  resetDemoData();
  await signIn("hr");
  const now = new Date();
  // A past month the seed has no run for: the demo keeps eight months.
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 9, 1))
    .toISOString()
    .slice(0, 7);
  const created = await dataOf("post", "/payroll/runs", { month });
  assert.equal(created.run.month, month);

  // The same route recalculates a draft instead of refusing it, and the run
  // reconciles after the rebuild.
  const again = await dataOf("post", "/payroll/runs", { month });
  assert.equal(again.run.id, created.run.id);
  assert.equal(again.run.status, "draft");
  const slips = getDemoDb().payslips.filter((payslip) => payslip.month === month);
  assert.equal(again.run.totals.employees, slips.length);

  // A rule change changes the next recalculation.
  const rules = await dataOf("get", "/payroll/rules");
  assert.ok(Array.isArray(rules.components));
  const bonus = rules.components.find((component) => component.code === "bonus");
  if (bonus) {
    const before = again.run.totals.gross;
    await dataOf("put", "/payroll/rules", {
      components: rules.components.map((component) =>
        component.code === "bonus" ? { ...component, amount: Number(component.amount) + 250 } : component
      ),
    });
    const after = await dataOf("post", "/payroll/runs", { month });
    assert.ok(after.run.totals.gross >= before, "the rebuilt run reflects the new rule");
  }

  // A future month is refused, as the service does.
  const future = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 1))
    .toISOString()
    .slice(0, 7);
  assert.equal(await statusOf(() => call("post", "/payroll/runs", { month: future })), 400);

  const settings = await dataOf("get", "/settings");
  assert.ok(settings.settings.companyName);
  assert.equal(await statusOf(() => call("get", "/dashboard/admin")), 403);
});

test("an employee's attendance month is answered for Admin and HR", async () => {
  resetDemoData();
  await signIn("admin");
  const month = new Date().toISOString().slice(0, 7);
  const view = await dataOf("get", `/attendance/employee/emp-07?month=${month}`);
  assert.equal(view.month, month);
  const [year, number] = month.split("-").map(Number);
  assert.equal(view.days.length, new Date(Date.UTC(year, number, 0)).getUTCDate());
  await signIn("employee");
  assert.equal(await statusOf(() => call("get", `/attendance/employee/emp-07?month=${month}`)), 403);
});

test("organisation deletes work, or explain why the row is still used", async () => {
  resetDemoData();
  await signIn("admin");
  const db = getDemoDb();
  const usedDepartment = db.departments.find((department) =>
    db.employees.some((employee) => employee.departmentId === department.id)
  );
  assert.equal(
    await statusOf(() => call("delete", `/departments/${usedDepartment.id}`)),
    409
  );
  const created = await dataOf("post", "/departments", { name: "QA temporary" });
  await dataOf("delete", `/departments/${created.department.id}`);
  assert.ok(!getDemoDb().departments.some((item) => item.id === created.department.id));

  const usedType = db.leaveTypes.find((type) =>
    db.leaveRequests.some((request) => request.leaveTypeCode === type.code)
  );
  assert.equal(
    await statusOf(() => call("delete", `/leave-types/${usedType.id}`)),
    409
  );
  const spare = await dataOf("post", "/leave-types", {
    code: "qa",
    name: "QA leave",
    yearlyQuota: 1,
  });
  await dataOf("delete", `/leave-types/${spare.leaveType.id}`);
  assert.ok(!getDemoDb().leaveTypes.some((item) => item.id === spare.leaveType.id));

  const usedDesignation = db.designations.find((designation) =>
    db.employees.some((employee) => employee.designationId === designation.id)
  );
  assert.equal(
    await statusOf(() => call("delete", `/designations/${usedDesignation.id}`)),
    409
  );
  const holiday = db.holidays[0];
  await dataOf("delete", `/holidays/${holiday.id}`);
  assert.ok(!getDemoDb().holidays.some((item) => item.id === holiday.id));
});

test("demo-only features answer with a friendly reason", async () => {
  resetDemoData();
  await signIn("employee");
  await assert.rejects(
    () => call("get", "/leave/requests/leave-1/attachment"),
    (failure) => {
      assert.equal(failure.body.code, "DEMO_UNSUPPORTED");
      assert.equal(failure.body.message, unavailableMessage("leaveAttachment"));
      assert.match(failure.body.message, /^This is the demo version\./);
      return true;
    }
  );
  // The same route answers in Arabic when the page is in Arabic.
  setActiveLanguage("ar");
  await assert.rejects(
    () => call("post", "/auth/forgot-password", { email: "x@y.z" }),
    (failure) => {
      assert.equal(failure.body.code, "DEMO_UNSUPPORTED");
      assert.equal(failure.body.message, unavailableMessage("forgotPassword"));
      assert.match(failure.body.message, /^هذه نسخة تجريبية\./);
      return true;
    }
  );
  setActiveLanguage("en");
  // A payslip id that does not exist is a plain 404, not a "needs a backend".
  assert.equal(await statusOf(() => call("get", "/payroll/payslips/payslip-x/pdf")), 404);

  const message = getErrorMessage({
    response: {
      status: 400,
      data: {
        code: "DEMO_UNSUPPORTED",
        message: unavailableMessage("leaveAttachment"),
      },
    },
  });
  assert.equal(message, unavailableMessage("leaveAttachment"));
  assert.ok(!/status|axios|request failed/i.test(message), message);
});

test("face enrolment follows the company toggle and answers with the demo sentence", async () => {
  resetDemoData();
  await signIn("hr");
  const off = await dataOf("get", "/attendance/face/status");
  assert.equal(off.available, false);

  getDemoDb().company.faceRecognitionEnabled = true;
  const on = await dataOf("get", "/attendance/face/status");
  assert.equal(on.available, true);
  assert.equal(on.enabled, true);

  await assert.rejects(
    () => call("post", "/attendance/face/enroll", { template: [0.1, 0.2] }),
    (failure) => {
      assert.equal(failure.body.code, "DEMO_UNSUPPORTED");
      assert.equal(failure.body.message, unavailableMessage("faceEnrol"));
      return true;
    }
  );
  getDemoDb().company.faceRecognitionEnabled = false;
});

test("every unavailable sentence is short, friendly and bilingual", () => {
  const entries = Object.entries(UNAVAILABLE);
  assert.ok(entries.length >= 40, `only ${entries.length} messages`);
  for (const [feature, entry] of entries) {
    for (const language of ["en", "ar"]) {
      const text = entry[language];
      assert.ok(
        typeof text === "string" && text.trim().length > 20,
        `${feature}.${language} is missing`
      );
      assert.ok(
        text.length <= 180,
        `${feature}.${language} is too long (${text.length} characters)`
      );
      assert.ok(
        !/\b(error|failed|invalid|unsupported|crash)\b/i.test(text),
        `${feature}.${language} reads like an error: ${text}`
      );
    }
    assert.notEqual(entry.en, entry.ar, `${feature} has no Arabic wording`);
  }
});

test("stored data from an older seed is replaced, never trusted", () => {
  const localStorage = memoryStorage();
  setDemoStorage(localStorage);
  readDemoRegion(localStorage, "?region=west");
  const key = "demo:hcm.v1.west";
  localStorage.setItem(
    key,
    JSON.stringify({
      version: 2,
      region: "west",
      company: { name: "Old" },
      users: [{ role: "admin", email: "admin@hcm.demo" }],
      employees: [],
    })
  );

  const fresh = getDemoDb("west");
  assert.match(fresh.company.name, /Aldgate/);
  assert.ok(fresh.users.some((user) => user.email === demoRoleEmails("west").admin));
  assert.ok(fresh.seedId);
});

test("a demo role still signs in when its stored account is missing", async () => {
  const localStorage = memoryStorage();
  setDemoStorage(localStorage);
  readDemoRegion(localStorage, "?region=west");
  const db = getDemoDb("west");
  // Keep a current-looking database but drop the Admin account, the way a
  // partially stale browser could.
  db.users = db.users.filter((user) => user.role !== "admin");

  const session = await handleDemoRequest({
    method: "post",
    url: "/auth/login",
    data: { email: demoRoleEmails("west").admin, password: "demo-only-no-password" },
  });
  assert.equal(session.data.user.role, "admin");
  assert.equal(getDemoDb("west").users.filter((user) => user.role === "admin").length, 1);
});

test("reset restores the sample data and signs out", async () => {
  await signIn("admin");
  await dataOf("post", "/announcements", {
    title: "Temporary",
    body: "This should disappear after a reset.",
  });
  resetDemoData();
  assert.equal(await statusOf(() => call("get", "/announcements")), 401);
  await signIn("admin");
  const { announcements } = await dataOf("get", "/announcements");
  assert.ok(announcements.every((item) => item.title !== "Temporary"));
});

