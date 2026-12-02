// The two demo profiles must be complete, different companies, and reset
// independently of each other.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEMO_DEFAULT_REGION,
  DEMO_REGION_KEY,
  demoRoleEmails,
  readDemoRegion,
  rememberDemoRegion,
} from "../src/demo/demoMode.js";
import { demoToday } from "../src/demo/clock.js";
import { handleDemoRequest } from "../src/demo/mockApi.js";
import { getDemoDb, resetDemoData, setDemoStorage } from "../src/demo/store.js";
import { roundMoney } from "../src/demo/money.js";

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

const activate = (region) => {
  rememberDemoRegion(region, storage);
  resetDemoData(readDemoRegion(storage));
};

const signIn = (role) =>
  call("post", "/auth/login", {
    email: demoRoleEmails(readDemoRegion(storage))[role],
    password: "not-checked",
  });

const profiles = {
  west: {
    company: "Aldgate & Finch",
    currency: "USD",
    weekend: [6, 0],
    timezone: "Europe/London",
    domain: "aldgate-finch.demo",
    taxLine: "Sample tax (illustrative only)",
    headcount: 40,
    departments: 5,
  },
  gulf: {
    company: "Demo Facilities Services LLC",
    currency: "AED",
    weekend: [6, 0],
    timezone: "Asia/Dubai",
    domain: "demo.test",
    taxLine: null,
    headcount: 45,
    departments: 4,
  },
};

test("the region is remembered and falls back to the West profile", () => {
  rememberDemoRegion("west", storage);
  assert.equal(readDemoRegion(storage), "west");
  storage.setItem(DEMO_REGION_KEY, "gulf");
  assert.equal(readDemoRegion(storage), "gulf");
  storage.setItem(DEMO_REGION_KEY, "mars");
  assert.equal(readDemoRegion(storage), DEMO_DEFAULT_REGION);
  assert.notEqual(demoRoleEmails("west").admin, demoRoleEmails("gulf").admin);
});

for (const [region, expected] of Object.entries(profiles)) {
  test(`the ${region} profile is a complete, different company`, async () => {
    activate(region);
    await signIn("admin");

    const db = getDemoDb(readDemoRegion(storage));
    assert.equal(db.region, region);
    assert.equal(db.company.name, expected.company);
    assert.equal(db.company.currency, expected.currency);
    assert.deepEqual(
      [...db.company.weekendDays].sort(),
      [...expected.weekend].sort()
    );
    assert.equal(db.company.timezone, expected.timezone);

    const { employees, pagination } = (
      await call("get", "/employees?limit=100")
    ).data;
    assert.equal(employees.length, expected.headcount);
    assert.equal(pagination.total, expected.headcount);
    assert.ok(
      db.employees.every((employee) => employee.email.endsWith(`@${expected.domain}`))
    );

    const { departments } = (await call("get", "/departments")).data;
    assert.equal(departments.length, expected.departments);

    const months = new Set(db.attendance.map((record) => record.date.slice(0, 7)));
    assert.ok(months.size >= 3, `attendance covers ${months.size} months`);
    assert.ok(db.attendance.length > 1400, "three months of daily records");
    const weekend = new Set(expected.weekend);
    assert.ok(
      db.attendance.every(
        (record) =>
          !weekend.has(new Date(`${record.date}T00:00:00Z`).getUTCDay())
      ),
      "no attendance lands on the profile's weekend"
    );

    const statuses = new Set(db.leaveRequests.map((request) => request.status));
    ["approved", "pending", "rejected", "cancelled"].forEach((status) =>
      assert.ok(statuses.has(status), `no ${status} leave request`)
    );

    assert.equal(db.payrollRuns.length, 8);
    assert.ok(db.payslips.length >= 300);
    assert.ok(
      db.payslips.every((payslip) => payslip.currency === expected.currency)
    );
    if (expected.taxLine) {
      assert.ok(
        db.payslips[0].lines.some((line) => line.label === expected.taxLine),
        "the payslip uses this region's sample tax line"
      );
    } else {
      assert.ok(
        db.payslips.every(
          (payslip) => !payslip.lines.some((line) => /tax/i.test(line.label))
        ),
        "this region has no income tax line"
      );
    }
    assert.ok(db.announcements.length >= 3);
    assert.ok(db.notifications.length >= 3);

    const { settings } = (await call("get", "/settings")).data;
    assert.equal(settings.companyName, expected.company);
    assert.equal(settings.currency, expected.currency);

    const workWeek = db.workSchedules[0].days
      .filter((day) => !day.working)
      .map((day) => day.weekday);
    assert.deepEqual(workWeek.sort(), [...expected.weekend].sort());
  });
}

test("reset rebuilds only the profile on screen", async () => {
  activate("west");
  await signIn("admin");
  await call("post", "/announcements", {
    title: "West only",
    body: "This must survive a Gulf reset.",
  });

  rememberDemoRegion("gulf", storage);
  resetDemoData();
  await signIn("admin");
  await call("post", "/announcements", {
    title: "Gulf only",
    body: "This must disappear after a Gulf reset.",
  });

  resetDemoData();
  await signIn("admin");
  const gulf = await call("get", "/announcements");
  assert.ok(
    gulf.data.announcements.every((item) => item.title !== "Gulf only"),
    "the Gulf reset restored the Gulf sample data"
  );

  rememberDemoRegion("west", storage);
  await signIn("admin");
  const west = await call("get", "/announcements");
  assert.ok(
    west.data.announcements.some((item) => item.title === "West only"),
    "the West changes were left alone"
  );
});

test("both profiles keep their dashboard and payroll totals consistent", async () => {
  for (const region of Object.keys(profiles)) {
    activate(region);
    await signIn("admin");
    const db = getDemoDb(readDemoRegion(storage));
    const dashboard = (await call("get", "/dashboard/admin")).data;
    // The demo's "today" is the newest seeded working day, never the real
    // weekend or holiday date that has no sample attendance.
    const today = demoToday();
    const present = db.attendance.filter(
      (record) =>
        record.date === today &&
        ["present", "late", "half_day", "missing_checkout"].includes(record.status)
    ).length;

    assert.equal(dashboard.presentToday, present, `${region}: present today`);
    assert.equal(
      dashboard.headcount.count,
      db.employees.filter((employee) => employee.status === "active").length,
      `${region}: headcount`
    );
    assert.equal(
      dashboard.pendingLeaveCount,
      dashboard.pendingApprovals.leave,
      `${region}: pending leave count`
    );

    const run = db.payrollRuns[db.payrollRuns.length - 1];
    const slips = db.payslips.filter((payslip) => payslip.runId === run.id);
    assert.equal(
      run.totals.net,
      roundMoney(
        slips.reduce((sum, payslip) => sum + payslip.netPay, 0),
        db.company.currency
      ),
      `${region}: payroll net total`
    );
    assert.equal(run.totals.employees, slips.length, `${region}: payroll headcount`);
    // The engine never deducts more than a month paid, so a full month of
    // unpaid leave correctly ends at zero. What must never happen is a
    // negative or non-finite amount.
    const unpaid = db.payslips.filter(
      (payslip) =>
        !Number.isFinite(payslip.gross) ||
        !(payslip.gross > 0) ||
        !Number.isFinite(payslip.netPay) ||
        !(payslip.netPay >= 0)
    );
    assert.equal(
      unpaid.length,
      0,
      `${region}: every payslip has a finite, non-negative net pay (${unpaid
        .map((payslip) => `${payslip.runId}/${payslip.employeeName ?? payslip.id}: gross ${payslip.gross}, net ${payslip.netPay}`)
        .join("; ")})`
    );
    assert.ok(!JSON.stringify(db).includes("NaN"), `${region}: no NaN in the seed`);
  }
});
