// The demo's own operational data: one "today" for every screen, payroll that
// never counts backwards, the Gulf facilities company, its sites, documents,
// roster and onboarding, and the WhatsApp share links that never call an API.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

import { addIsoDays, demoToday } from "../src/demo/clock.js";
import {
  DEMO_SCHEMA_VERSION,
  DEMO_STORAGE_KEY,
  demoRoleEmails,
  rememberDemoRegion,
} from "../src/demo/demoMode.js";
import { handleDemoRequest } from "../src/demo/mockApi.js";
import { buildShareMessage } from "../src/app/lib/whatsapp.js";
import { getDemoDb, resetDemoData, setDemoStorage } from "../src/demo/store.js";

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
  };
};

const call = (method, path, data) =>
  handleDemoRequest({ method, url: path, data });

const useRegion = (region) => {
  const storage = memoryStorage();
  setDemoStorage(storage);
  rememberDemoRegion(region, storage);
  resetDemoData(region);
  return storage;
};

const signIn = (region, role) =>
  call("post", "/auth/login", {
    email: demoRoleEmails(region)[role],
    password: "demo",
  });

const isWeekend = (dateIso, weekendDays) =>
  weekendDays.includes(new Date(`${dateIso}T00:00:00Z`).getUTCDay());

const daysBetween = (from, to) =>
  Math.round(
    (new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000
  );

test("the demo's today is a seeded working day in both regions", () => {
  for (const region of ["west", "gulf"]) {
    useRegion(region);
    const today = demoToday();
    const db = getDemoDb(region);
    assert.equal(
      isWeekend(today, db.company.weekendDays),
      false,
      `${region}: today is not a weekend`
    );
    assert.equal(
      db.holidays.some((holiday) => holiday.date === today),
      false,
      `${region}: today is not a public holiday`
    );
    assert.ok(
      db.attendance.some((record) => record.date === today),
      `${region}: today has seeded attendance`
    );
  }
});

test("dashboard, board, by-site counts and the employee dashboard agree on today", async () => {
  for (const region of ["west", "gulf"]) {
    useRegion(region);
    await signIn(region, "admin");
    const today = demoToday();
    const dashboard = (await call("get", "/dashboard/admin")).data;
    const board = (await call("get", `/attendance/board?date=${today}`)).data;
    const bySite = (await call("get", "/sites")).data;

    assert.equal(dashboard.today, today, `${region}: dashboard date`);
    assert.equal(board.date, today, `${region}: board date`);
    assert.equal(board.today, today, `${region}: board knows today`);

    const boardPresent =
      board.summary.present +
      board.summary.late +
      board.summary.half_day +
      board.summary.missing_checkout;
    assert.equal(
      boardPresent,
      dashboard.presentToday,
      `${region}: board and dashboard show the same people at work`
    );
    if (bySite.sites.length > 0) {
      assert.equal(
        bySite.totals.atWork,
        dashboard.presentToday,
        `${region}: the by-site card adds up to the dashboard`
      );
    }

    const boardRowTotal = board.rows.length;
    assert.ok(boardRowTotal >= bySite.totals.employees - 1, `${region}: board rows`);

    const db = getDemoDb(region);
    const employeeUser = db.users.find((user) => user.role === "employee");
    const employee = db.employees.find((item) => item.id === employeeUser.employeeId);
    const ownBoard = (
      await call(
        "get",
        `/attendance/board?date=${today}&search=${encodeURIComponent(employee.code)}`
      )
    ).data;
    assert.equal(ownBoard.rows.length, 1, `${region}: the employee's board row`);
    const ownBoardStatus = ownBoard.rows[0].status;

    await signIn(region, "employee");
    const mine = (await call("get", "/dashboard/me")).data;
    assert.equal(mine.today.date, today, `${region}: employee dashboard date`);
    assert.equal(
      mine.today.status,
      ownBoardStatus,
      `${region}: the employee dashboard agrees with their board row`
    );
    const todayView = (await call("get", "/attendance/today")).data;
    assert.equal(todayView.date, today, `${region}: check-in date`);
    assert.equal(todayView.status, ownBoardStatus);

    const myMonth = (
      await call("get", `/attendance/me?month=${today.slice(0, 7)}`)
    ).data;
    const myDay = myMonth.days.find((day) => day.date === today);
    assert.equal(
      myDay.status,
      ownBoardStatus,
      `${region}: the employee's month view agrees too`
    );
  }
});

test("the board shows the day it was asked for, not a rolling week", async () => {
  const region = "gulf";
  useRegion(region);
  await signIn(region, "admin");
  const today = demoToday();
  const previous = addIsoDays(today, -1);
  const response = (await call("get", `/attendance/board?date=${previous}`)).data;
  assert.equal(response.date, previous);
  assert.ok(response.rows.every((row) => row.date === previous));
});

test("payroll says due now, never a negative number of days", async () => {
  const region = "gulf";
  useRegion(region);
  await signIn(region, "admin");
  const db = getDemoDb(region);
  const run = db.payrollRuns[db.payrollRuns.length - 1];

  run.payDate = addIsoDays(demoToday(), -4);
  let summary = (await call("get", "/dashboard/admin")).data.latestPayroll;
  assert.equal(summary.dueInDays, 0, "a passed pay date is due now");
  assert.equal(summary.overdue, true, "a passed pay date is marked overdue");
  assert.ok(summary.dueInDays >= 0, "never negative");

  run.payDate = addIsoDays(demoToday(), 5);
  summary = (await call("get", "/dashboard/admin")).data.latestPayroll;
  assert.equal(summary.dueInDays, 5);
  assert.equal(summary.overdue, false);
});

test("the Gulf demo is a fictional facilities company with 45 people", () => {
  useRegion("gulf");
  const db = getDemoDb("gulf");

  assert.equal(db.company.name, "Demo Facilities Services LLC");
  assert.equal(db.company.currency, "AED");
  assert.equal(db.company.timezone, "Asia/Dubai");
  assert.deepEqual([...db.company.weekendDays].sort(), [0, 6]);
  assert.equal(db.employees.length, 45);

  const count = (designation) =>
    db.employees.filter((employee) => employee.designation === designation).length;
  assert.equal(count("Cleaner"), 30);
  assert.equal(count("Driver"), 4);
  assert.equal(count("Technician"), 3);
  assert.equal(
    count("Operations Manager") +
      count("Site Supervisor") +
      count("Cleaning Supervisor") +
      count("Office Administrator") +
      count("HR Coordinator"),
    8,
    "eight supervisors and office staff"
  );

  assert.equal(db.sites.length, 5);
  assert.deepEqual(
    db.sites.map((site) => site.name).sort(),
    [
      "Abu Dhabi Clinic",
      "Ajman Shopping Mall",
      "Dubai Office Tower 1",
      "Dubai Residential Compound",
      "Sharjah Warehouse",
    ].sort()
  );
  assert.equal(db.shifts.length, 3);
  assert.ok(
    db.employees.every((employee) => employee.siteId && employee.shiftId),
    "every Gulf employee has a site and a shift"
  );

  const cleaners = db.employees.filter(
    (employee) => employee.designation === "Cleaner"
  );
  assert.ok(
    cleaners.every(
      (cleaner) => cleaner.basicSalary >= 900 && cleaner.basicSalary <= 1500
    ),
    "cleaner basic pay is in the AED 900-1,500 band"
  );
  const supervisors = db.employees.filter((employee) =>
    ["Site Supervisor", "Cleaning Supervisor"].includes(employee.designation)
  );
  assert.ok(
    supervisors.every(
      (supervisor) =>
        supervisor.basicSalary >= 3000 && supervisor.basicSalary <= 6000
    ),
    "supervisor pay is in the AED 3,000-6,000 band"
  );

  assert.ok(
    db.employees.every((employee) => employee.email.endsWith("@demo.test")),
    "every address is on @demo.test"
  );
});

test("the employee demo login is a cleaner with a site and a shift", async () => {
  useRegion("gulf");
  await signIn("gulf", "employee");
  const db = getDemoDb("gulf");
  const user = db.users.find((item) => item.role === "employee");
  const employee = db.employees.find((item) => item.id === user.employeeId);
  const site = db.sites.find((item) => item.id === employee.siteId);
  const shift = db.shifts.find((item) => item.id === employee.shiftId);

  assert.equal(employee.designation, "Cleaner");
  assert.ok(employee.siteId && employee.shiftId);
  assert.ok(site && shift);

  const today = (await call("get", "/attendance/today")).data;
  assert.equal(today.date, demoToday());
  assert.ok(today.shift && today.site, "the check-in screen names the shift and site");
});

test("documents cover passports, IDs, visas and labour cards with live expiries", () => {
  useRegion("gulf");
  const db = getDemoDb("gulf");
  const today = demoToday();
  const types = new Set(db.documents.map((document) => document.type));
  ["passport", "emirates_id", "residence_visa", "labour_card"].forEach((type) =>
    assert.ok(types.has(type), `no ${type} documents`)
  );

  const days = (document) => daysBetween(today, document.expiryDate);
  const expired = db.documents.filter((document) => days(document) < 0);
  const within7 = db.documents.filter((document) => {
    const left = days(document);
    return left >= 0 && left <= 7;
  });
  const within30 = db.documents.filter((document) => {
    const left = days(document);
    return left >= 0 && left <= 30;
  });
  const within60 = db.documents.filter((document) => {
    const left = days(document);
    return left >= 0 && left <= 60;
  });

  assert.equal(expired.length, 2, "two documents are already expired");
  assert.equal(within7.length, 3, "three expire within a week");
  assert.equal(within30.length, 5, "five expire within a month");
  assert.equal(within60.length, 8, "eight expire within two months");
  assert.ok(
    db.employees.some((employee) => employee.probationEndDate),
    "new joiners carry a contract and a probation date"
  );

  const reminders = db.notifications.filter((item) => item.type === "expiry");
  assert.ok(reminders.length > 0, "the bell carries the expiry reminders");
  assert.ok(
    reminders.some((item) => item.userId === "user-admin") &&
      reminders.some((item) => item.userId === "user-hr"),
    "Admin and HR both receive them"
  );
  const keys = reminders.map((item) => `${item.userId}|${item.id}`);
  assert.equal(new Set(keys).size, keys.length, "deduplicated per item and threshold");
  [7, 30, 60].forEach((threshold) =>
    assert.ok(
      reminders.some((item) => item.title.includes(`in ${threshold} days`)),
      `a reminder fires at ${threshold} days`
    )
  );
});

test("the expiring list, its summary and the dashboard agree", async () => {
  useRegion("gulf");
  await signIn("gulf", "admin");
  const page = (await call("get", "/expiring?window=30")).data;
  const dashboard = (await call("get", "/dashboard/admin")).data;

  assert.equal(page.summary.expired, 2);
  assert.equal(page.summary.within7, 3);
  assert.equal(page.summary.within30, 5);
  assert.equal(dashboard.expiringSoon.expired, 2);
  assert.equal(dashboard.expiringSoon.within7, 3);
  assert.equal(dashboard.expiringSoon.within30, 5);
  assert.equal(dashboard.expiry.expired, 2, "the dashboard card reads this summary");
  assert.equal(dashboard.expiry.expiringSoon, 5);
  assert.ok(
    page.items.every((item) => item.daysLeft <= 30),
    "the list only holds items inside the window"
  );
  assert.equal(
    page.items[0].daysLeft,
    Math.min(...page.items.map((item) => item.daysLeft))
  );
});

test("four new joiners have partly finished onboarding checklists", async () => {
  useRegion("gulf");
  await signIn("gulf", "admin");
  const db = getDemoDb("gulf");
  assert.equal(db.onboarding.length, 4);

  for (const entry of db.onboarding) {
    const checklist = (await call("get", `/onboarding/employees/${entry.employeeId}`)).data;
    assert.ok(checklist.progress.completed > 0);
    assert.ok(checklist.progress.completed < checklist.progress.total);
    assert.equal(
      checklist.progress.completed,
      checklist.items.filter((item) => item.completed).length
    );
  }

  const withChecklist = new Set(db.onboarding.map((entry) => entry.employeeId));
  const without = db.employees.find(
    (employee) => employee.status === "active" && !withChecklist.has(employee.id)
  );
  const started = (await call("post", `/onboarding/employees/${without.id}/start`)).data;
  assert.equal(started.progress.completed, 0);
  assert.ok(started.progress.total > 0);
  const manual = started.items.find((item) => item.automatic === "none");
  const toggled = (await call("patch", `/onboarding/items/${manual.id}`, {
    completed: true,
  })).data;
  assert.equal(toggled.progress.completed, 1);

  const template = (await call("get", "/onboarding/template")).data;
  assert.ok(template.items.length > 0);
});

test("the roster is a working week by site and shift", async () => {
  useRegion("gulf");
  await signIn("gulf", "admin");
  const db = getDemoDb("gulf");
  const roster = (await call("get", "/roster")).data;

  assert.equal(roster.dates.length, 7);
  assert.ok(
    roster.employees.every((employee) =>
      employee.cells.every((cell) => roster.dates.includes(cell.date))
    ),
    "no roster cell lands outside the published week"
  );
  assert.equal(
    db.roster.filter((row) => row.off).length,
    2,
    "two people have an Off day"
  );
  assert.ok(
    db.roster.some((row) => row.shiftId),
    "a few shifts are overridden"
  );
  const workingDates = roster.dates.filter(
    (date) => !isWeekend(date, db.company.weekendDays)
  );
  assert.equal(workingDates.length, 5);

  const mall = (await call("get", "/roster?siteId=site-mall")).data;
  assert.ok(mall.employees.length > 0);
  assert.ok(mall.employees.every((employee) => employee.siteId === "site-mall"));
  const nights = (await call("get", "/roster?shiftId=shift-night")).data;
  assert.ok(nights.employees.every((employee) => employee.defaultShiftName === "Night"));
  assert.ok(nights.employees.length > 0, "the mall and clinic cover nights");
  const nightSites = new Set(
    nights.employees.map((employee) => employee.siteId)
  );
  assert.ok(nightSites.has("site-mall") && nightSites.has("site-clinic"));
});

test("sites are real records: list, filter, create, edit and a safe delete", async () => {
  useRegion("gulf");
  await signIn("gulf", "admin");
  const db = getDemoDb("gulf");
  const siteId = db.sites[0].id;

  const list = (await call("get", "/sites")).data;
  assert.equal(list.sites.length, 5);
  assert.ok(list.sites.every((site) => site.code && site.isActive));

  const filtered = (await call("get", `/employees?siteId=${siteId}`)).data;
  assert.ok(filtered.employees.length > 0);
  assert.ok(
    filtered.employees.every((employee) => employee.site === db.sites[0].name),
    "the employee carries the site name"
  );
  assert.ok(
    filtered.employees.every(
      (employee) => employee.siteId === siteId
    )
  );

  const dashboard = (await call("get", "/dashboard/admin")).data;
  assert.equal(dashboard.siteToday.length, 5);
  const siteRow = dashboard.siteToday.find((row) => row.siteId === siteId);
  assert.ok(siteRow.present + siteRow.late + siteRow.absent > 0);

  await assert.rejects(
    () => call("delete", `/sites/${siteId}`),
    /still assigned to employees/i,
    "a site with people on it cannot be deleted"
  );

  const created = (await call("post", "/sites", {
    name: "Fujairah Depot",
    code: "SITE-06",
    city: "Fujairah",
  })).data.site;
  assert.ok(created.id);
  assert.equal((await call("get", "/sites")).data.sites.length, 6);

  const edited = (await call("patch", `/sites/${created.id}`, {
    isActive: false,
  })).data.site;
  assert.equal(edited.isActive, false);

  await call("delete", `/sites/${created.id}`);
  assert.equal((await call("get", "/sites")).data.sites.length, 5);
  assert.ok(
    getDemoDb("gulf").audit.some((entry) => entry.action === "site.create"),
    "creating a site writes an audit entry"
  );
});

test("the monthly reports add up, per site and per employee", async () => {
  useRegion("gulf");
  await signIn("gulf", "admin");
  const month = demoToday().slice(0, 7);
  const bySite = (await call("get", `/monthly-reports/sites?month=${month}`)).data;

  assert.equal(bySite.rows.length, 5);
  assert.equal(
    bySite.totals.employees,
    bySite.rows.reduce((sum, row) => sum + row.employees, 0)
  );
  assert.equal(
    bySite.totals.late,
    bySite.rows.reduce((sum, row) => sum + row.late, 0)
  );
  assert.ok(bySite.rows.every((row) => row.employees >= 0));

  const oneSite = (
    await call("get", `/monthly-reports/sites?month=${month}&siteId=site-mall`)
  ).data;
  assert.equal(oneSite.rows.length, 1);
  assert.ok(oneSite.rows[0].employees > 0);

  const byEmployee = (
    await call("get", `/monthly-reports/attendance?month=${month}`)
  ).data;
  assert.equal(byEmployee.totals.employees, byEmployee.rows.length);
  assert.equal(
    byEmployee.totals.present,
    byEmployee.rows.reduce((sum, row) => sum + row.present, 0)
  );

  const payroll = (
    await call("get", `/monthly-reports/payroll?month=${month}`)
  ).data;
  assert.ok(["draft", "approved", "finalized"].includes(payroll.status));
  assert.equal(
    payroll.totals.net,
    Math.round(payroll.rows.reduce((sum, row) => sum + row.net, 0) * 100) / 100
  );
});

test("the Gulf demo never claims WPS, gratuity or tax filing", () => {
  useRegion("gulf");
  const db = getDemoDb("gulf");
  const text = JSON.stringify({
    components: db.payrollComponents,
    announcements: db.announcements,
    onboarding: db.onboarding,
    sites: db.sites,
    shifts: db.shifts,
    documents: db.documents,
    presets: db.payrollPresets,
  });
  ["WPS", "gratuity", "tax filing", "corporate tax", "value added tax"].forEach(
    (phrase) =>
      assert.equal(
        text.toLowerCase().includes(phrase.toLowerCase()),
        false,
        `the Gulf demo mentions ${phrase}`
      )
  );
});

test("a stored database from an older schema is discarded, not mixed in", () => {
  const storage = memoryStorage();
  setDemoStorage(storage);
  storage.setItem(
    `${DEMO_STORAGE_KEY}.gulf`,
    JSON.stringify({ version: 2, region: "gulf", seedId: "old-build" })
  );
  const db = getDemoDb("gulf");
  assert.equal(db.version, DEMO_SCHEMA_VERSION);
  assert.equal(db.employees.length, 45);
});

test("the demo share dialog never opens WhatsApp and keeps the message neutral", () => {
  const note = buildShareMessage("documentExpiry", "en", {
    label: "Residence visa",
    date: "04 December 2026",
  });
  assert.ok(note.includes("Residence visa"));
  ["salary", "payslip", "IBAN", "AED", "passport number"].forEach((privateField) =>
    assert.equal(note.toLowerCase().includes(privateField.toLowerCase()), false)
  );

  const button = readFileSync(
    fileURLToPath(
      new URL("../src/app/components/share/WhatsAppShareButton.jsx", import.meta.url)
    ),
    "utf8"
  );
  assert.equal(button.includes("buildWhatsAppLink"), false);
  assert.ok(button.includes("DemoShareFooter"), "the demo dialog footer is wired in");
  const footer = readFileSync(
    fileURLToPath(
      new URL("../src/demo/components/DemoShareFooter.jsx", import.meta.url)
    ),
    "utf8"
  );
  assert.ok(
    footer.includes("Demo only. In the live system this opens WhatsApp."),
    "the dialog says what the live system does"
  );
  assert.ok(footer.includes("Copy message"));
});
