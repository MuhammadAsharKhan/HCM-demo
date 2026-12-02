// Currency is a label and a format in this demo, never a conversion. These
// tests hold the default, the formatter, the settings save, the reset and the
// URL option to that promise.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatCompactMoney,
  formatMoney,
  resetCompanyFormatting,
  setCompanyFormatting,
} from "../src/app/lib/format.js";
import { setActiveLanguage } from "../src/app/i18n/translate.js";
import {
  DEMO_DEFAULT_CURRENCY,
  currencyFromSearch,
  demoRoleEmails,
  readDemoCurrency,
  readDemoRegion,
  rememberDemoRegion,
} from "../src/demo/demoMode.js";
import { createDemoSeed } from "../src/demo/seed.js";
import { handleDemoRequest } from "../src/demo/mockApi.js";
import {
  getDemoDb,
  resetDemoData,
  setDemoStorage,
} from "../src/demo/store.js";
import { decimalsFor, moneyDisplay, moneyForFile } from "../src/demo/money.js";
import { payrollRegisterCsv } from "../src/demo/files/exports.js";
import { buildPayslipPdf } from "../src/demo/files/payslipPdf.js";

const REQUIRED = ["USD", "EUR", "GBP", "AED", "SAR", "QAR", "KWD", "BHD", "OMR", "PKR", "INR"];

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

const dataOf = async (method, path, body) => {
  const response = await call(method, path, body);
  assert.equal(response.success, true, `${method} ${path} did not succeed`);
  return response.data;
};

const signIn = (role) =>
  call("post", "/auth/login", {
    email: demoRoleEmails(readDemoRegion(storage))[role],
    password: "not-checked",
  });

const expectedDecimals = (code) => {
  // The real app stores PKR with two decimals even when ICU reports zero.
  if (code === "PKR") return 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code,
  }).resolvedOptions().maximumFractionDigits;
};

test("the shared formatter covers every required currency, normal and compact", () => {
  setActiveLanguage("en");
  setCompanyFormatting({ currency: DEMO_DEFAULT_CURRENCY, locale: "en-US" });

  try {
    for (const code of REQUIRED) {
      setCompanyFormatting({ currency: code });
      const digits = expectedDecimals(code);
      assert.equal(decimalsFor(code), digits, `${code} decimals`);

      const normal = formatMoney(1234.5);
      assert.ok(normal.includes(code), `${code} normal: ${normal}`);
      assert.match(
        normal.replace(/\u00a0/g, " "),
        new RegExp(`1,234\\.\\d{${digits}}`),
        `${code} normal decimals`
      );

      const compact = formatCompactMoney(2_500_000);
      assert.ok(compact.includes(code), `${code} compact: ${compact}`);
      assert.match(
        compact,
        new RegExp(`M[\\s\\u00a0]${code}`),
        `${code} compact scale and code stay separate: ${compact}`
      );
    }

    setActiveLanguage("ar");
    setCompanyFormatting({ currency: "KWD" });
    const arabic = formatMoney(1234.5);
    assert.ok(arabic.includes("KWD"), arabic);
    assert.ok(arabic.startsWith("\u2066") && arabic.endsWith("\u2069"), "isolated run");
    const arabicCompact = formatCompactMoney(2_500_000);
    assert.ok(arabicCompact.includes("KWD"), arabicCompact);
    assert.ok(arabicCompact.includes("مليون"), arabicCompact);
  } finally {
    setActiveLanguage("en");
    resetCompanyFormatting();
  }
});

test("West starts in USD and Gulf starts in AED, each with natural salaries", () => {
  // The West sample company is priced in USD; the Gulf cleaning company uses
  // AED, the currency the Gulf screens are designed around.
  const expected = {
    west: { currency: "USD", min: 3000, max: 20000 },
    gulf: { currency: "AED", min: 900, max: 7000 },
  };
  for (const region of ["west", "gulf"]) {
    const db = createDemoSeed(region, new Date("2026-11-25T09:00:00Z"));
    assert.equal(db.company.currency, expected[region].currency, region);
    assert.ok(
      db.payslips.every(
        (payslip) => payslip.currency === expected[region].currency
      )
    );
    assert.ok(
      db.payrollRuns.every((run) => run.currency === expected[region].currency)
    );
    assert.ok(
      db.employees.every(
        (employee) =>
          employee.basicSalary >= expected[region].min &&
          employee.basicSalary <= expected[region].max
      ),
      `${region} salaries are in a natural ${expected[region].currency} range`
    );
  }
});

test("a settings save persists the currency and relabels everything without converting", async () => {
  setDemoStorage(storage);
  storage.clear();
  rememberDemoRegion("west", storage);
  await signIn("admin");

  const before = getDemoDb("west");
  const netBefore = before.payslips[0].netPay;

  await dataOf("patch", "/settings", { currency: "AED" });
  const after = getDemoDb("west");
  assert.equal(after.company.currency, "AED");
  assert.ok(after.payslips.every((payslip) => payslip.currency === "AED"));
  assert.ok(after.payrollRuns.every((run) => run.currency === "AED"));
  assert.ok(after.employees.every((employee) => employee.salaryCurrency === "AED"));
  assert.equal(after.payslips[0].netPay, netBefore, "the amount is not converted");

  const { settings } = await dataOf("get", "/settings");
  assert.equal(settings.currency, "AED");

  // KWD keeps three decimals in every file and every arithmetic result.
  await dataOf("patch", "/settings", { currency: "KWD" });
  const kwd = getDemoDb("west");
  assert.equal(decimalsFor(kwd.company.currency), 3);
  const run = kwd.payrollRuns[kwd.payrollRuns.length - 1];
  const file = payrollRegisterCsv(kwd, run);
  const netIndex = file.columns.indexOf("net");
  const currencyIndex = file.columns.indexOf("currency");
  assert.ok(
    file.rows.every(
      (row) =>
        /^\d+\.\d{3}$/.test(row[netIndex]) && row[currencyIndex] === "KWD"
    ),
    "every CSV amount has three decimals and the KWD code"
  );
  const employeeIndex = file.columns.indexOf("employee_id");
  const firstPayslip = kwd.payslips.find(
    (payslip) =>
      payslip.employeeId === file.rows[0][employeeIndex] &&
      payslip.month === run.month
  );
  assert.equal(file.rows[0][netIndex], moneyForFile(firstPayslip.netPay, "KWD"));

  const payslip = kwd.payslips[0];
  const pdf = buildPayslipPdf({
    payslip,
    company: kwd.company,
    region: "west",
    language: "en",
  });
  const text = Buffer.from(pdf.bytes).toString("latin1");
  assert.ok(text.includes("KWD"), "the PDF carries the selected currency");
  assert.ok(
    text.includes(moneyDisplay(payslip.netPay, "KWD")),
    "the PDF carries the same amount with three decimals"
  );
});

test("reset returns the demo to USD", async () => {
  setDemoStorage(storage);
  storage.clear();
  rememberDemoRegion("west", storage);
  await signIn("admin");
  await dataOf("patch", "/settings", { currency: "AED" });
  assert.equal(getDemoDb("west").company.currency, "AED");

  resetDemoData("west");
  assert.equal(getDemoDb("west").company.currency, "USD");
});

test("?currency= presets a supported code and ignores anything else", () => {
  assert.equal(currencyFromSearch("?currency=aed"), "AED");
  assert.equal(currencyFromSearch("?region=gulf&currency=KWD"), "KWD");
  assert.equal(currencyFromSearch("?currency=ZZZ"), "");
  assert.equal(currencyFromSearch("?region=west"), "");

  const session = memoryStorage();
  assert.equal(readDemoCurrency(session, "?currency=AED"), "AED");
  // An unknown code is ignored, so the remembered choice survives.
  assert.equal(readDemoCurrency(session, "?currency=ZZZ"), "AED");
});
