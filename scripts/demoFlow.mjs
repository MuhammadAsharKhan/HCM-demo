// The strict demo flow gate.
//
// Against the production build, with every request outside the demo blocked:
// sign in with each role in each region, open every sidebar screen, perform one
// write, reload and prove it persisted, then sign out. Any external request, any
// failed request and any console error fails the gate.
const SCREENS = {
  admin: [
    "/dashboard",
    "/employees",
    "/attendance",
    "/leave/requests",
    "/payroll",
    "/announcements",
    "/meetings",
    "/admin/organization",
    "/admin/users",
    "/admin/payroll-rules",
    "/admin/audit",
    "/support",
    "/me/security",
  ],
  hr: [
    "/dashboard",
    "/employees",
    "/attendance",
    "/leave/requests",
    "/payroll",
    "/announcements",
    "/meetings",
    "/me/attendance",
    "/me/leave",
    "/me/payslips",
    "/me/profile",
    "/support",
    "/me/security",
  ],
  employee: [
    "/dashboard",
    "/announcements",
    "/meetings",
    "/me/attendance",
    "/me/leave",
    "/me/payslips",
    "/me/profile",
    "/support",
    "/me/security",
  ],
};

const clickText = (page, text, scope = "") =>
  page.evaluate(
    (wanted, rootSelector) => {
      const root = rootSelector ? document.querySelector(rootSelector) : document;
      if (!root) return false;
      const button = [...root.querySelectorAll("button")].find(
        (item) => item.textContent.trim() === wanted
      );
      if (!button) return false;
      button.click();
      return true;
    },
    text,
    scope
  );

const countText = (page, text) =>
  page.evaluate(
    (wanted) =>
      [...document.querySelectorAll("button")].filter(
        (item) => item.textContent.trim() === wanted
      ).length,
    text
  );

const setField = (page, labelText, value) =>
  page.evaluate(
    (wanted, next) => {
      const label = [...document.querySelectorAll("label")].find((item) =>
        item.textContent.trim().toLowerCase().startsWith(wanted.toLowerCase())
      );
      const field = label ? document.getElementById(label.htmlFor) : null;
      if (!field) return false;
      const proto =
        field instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(field, next);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    },
    labelText,
    value
  );

const readField = (page, labelText) =>
  page.evaluate((wanted) => {
    const label = [...document.querySelectorAll("label")].find((item) =>
      item.textContent.trim().toLowerCase().startsWith(wanted.toLowerCase())
    );
    const field = label ? document.getElementById(label.htmlFor) : null;
    return field?.value ?? "";
  }, labelText);

const signOut = (page) =>
  page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find(
      (item) =>
        (item.getAttribute("aria-label") || "").trim().toLowerCase() ===
          "sign out" || item.textContent.trim() === "Sign out"
    );
    if (!button) return false;
    button.click();
    return true;
  });

const writeForRole = async (page, role, token) => {
  if (role === "admin") {
    const title = `Gate announcement ${token}`;
    await page.goto(`${page.__origin}/announcements`, { waitUntil: "networkidle0" });
    if (!(await clickText(page, "New announcement"))) return { ok: false, why: "no New announcement button" };
    await page.waitForSelector('[role="dialog"]', { timeout: 10000 });
    await setField(page, "Title", title);
    await setField(page, "Body", "Created by the demo flow gate.");
    if (!(await clickText(page, "Post announcement", '[role="dialog"]'))) return { ok: false, why: "no Post button" };
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), { timeout: 10000 });
    await page.reload({ waitUntil: "networkidle0" });
    const visible = await page.evaluate((value) => document.body.innerText.includes(value), title);
    return { ok: visible, why: visible ? "announcement persisted" : "announcement missing after reload" };
  }

  if (role === "hr") {
    await page.goto(`${page.__origin}/leave/requests`, { waitUntil: "networkidle0" });
    await page.waitForSelector("table, [role='table']", { timeout: 15000 }).catch(() => {});
    const before = await countText(page, "Approve");
    if (!before) return { ok: false, why: "no decidable leave request" };
    if (!(await clickText(page, "Approve"))) return { ok: false, why: "row Approve did not click" };
    await page.waitForSelector('[role="dialog"]', { timeout: 10000 });
    if (!(await clickText(page, "Approve", '[role="dialog"]'))) return { ok: false, why: "dialog Approve did not click" };
    await page.waitForFunction(() => !document.querySelector('[role="dialog"]'), { timeout: 10000 });
    await page.reload({ waitUntil: "networkidle0" });
    const after = await countText(page, "Approve");
    return {
      ok: after === before - 1,
      why: `pending decisions ${before} -> ${after}`,
    };
  }

  const address = `Gate Street ${token}`;
  await page.goto(`${page.__origin}/me/profile`, { waitUntil: "networkidle0" });
  // The mock answers on a timer, not over the network, so networkidle0 can fire
  // before the form is filled. Wait for the saved value, then edit it.
  await page
    .waitForFunction(
      () => {
        const label = [...document.querySelectorAll("label")].find((item) =>
          item.textContent.trim().toLowerCase().startsWith("address line 1")
        );
        const field = label ? document.getElementById(label.htmlFor) : null;
        return Boolean(field?.value);
      },
      { timeout: 15000 }
    )
    .catch(() => {});
  if (!(await setField(page, "Address line 1", address))) return { ok: false, why: "no address field" };
  if (!(await clickText(page, "Save changes"))) return { ok: false, why: "no Save changes button" };
  // The field already holds what was typed, so wait for the save itself to be
  // acknowledged before reloading; a reload cancels the in-flight mock call.
  await page
    .waitForFunction(() => document.body.innerText.includes("Profile updated"), {
      timeout: 15000,
    })
    .catch(() => {});
  await page.reload({ waitUntil: "networkidle0" });
  const saved = await readField(page, "Address line 1");
  return { ok: saved === address, why: `address after reload: ${JSON.stringify(saved)}` };
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Arabic puts the amount before the code and wraps both in an isolate; English
// puts the code first. Either order is one money value.
const moneyIn = (text, currency, digits) => {
  const amount = `\\d[\\d,]*\\.\\d{${digits}}`;
  return new RegExp(
    `(?:${currency}[\\s\\u00a0]${amount}|${amount}[\\s\\u00a0]${currency})`
  ).test(text);
};

const pdfBlobText = async (page) => {
  const base64 = await page.evaluate(async () => {
    const blobs = (window.__demoBlobs ?? []).filter(
      (blob) => blob.type === "application/pdf"
    );
    if (!blobs.length) return "";
    const bytes = new Uint8Array(await blobs[blobs.length - 1].arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  });
  return base64 ? Buffer.from(base64, "base64").toString("latin1") : "";
};

const csvBlobText = async (page) =>
  page.evaluate(async () => {
    const blobs = (window.__demoBlobs ?? []).filter((blob) =>
      blob.type.includes("csv")
    );
    return blobs.length ? blobs[blobs.length - 1].text() : "";
  });

const csvRows = (text) =>
  text
    .replace(/^\ufeff/, "")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) =>
      line
        .split(",")
        .map((cell) => cell.replace(/^"|"$/g, "").replace(/""/g, '"'))
    );

// Change the company currency through the real Organization screen, using the
// same listbox the real app renders.
const changeCurrency = async (page, origin, code) => {
  await page.goto(`${origin}/admin/organization`, { waitUntil: "networkidle0" });
  await sleep(700);
  const opened = await page.evaluate(() => {
    const label = [...document.querySelectorAll("label")].find((item) =>
      item.textContent.trim().toLowerCase().startsWith("currency")
    );
    const control = label ? document.getElementById(label.htmlFor) : null;
    control?.click();
    return Boolean(control);
  });
  if (!opened) return false;
  await sleep(200);
  await page.type('input[aria-label="Search options"]', code);
  await sleep(200);
  const chosen = await page.evaluate((wanted) => {
    const option = [...document.querySelectorAll('[role="option"]')].find(
      (item) => item.textContent.trim() === wanted
    );
    option?.click();
    return Boolean(option);
  }, code);
  if (!chosen) return false;
  await sleep(200);
  await page.evaluate(() => {
    const save = [...document.querySelectorAll("button")].find(
      (item) => item.textContent.trim() === "Save changes"
    );
    save?.click();
  });
  await page
    .waitForFunction(() => document.body.innerText.includes("Settings saved"), {
      timeout: 15000,
    })
    .catch(() => {});
  await sleep(400);
  return true;
};

const openLatestRun = async (page, origin) => {
  await page.goto(`${origin}/payroll`, { waitUntil: "networkidle0" });
  await sleep(700);
  const href = await page.evaluate(
    () => document.querySelector('a[href^="/payroll/"]')?.getAttribute("href") ?? ""
  );
  if (!href) return "";
  await page.goto(`${origin}${href}`, { waitUntil: "networkidle0" });
  await sleep(800);
  return href;
};

const downloadPayslip = async (page, currency, digits) => {
  await page.evaluate(() => document.querySelector("tbody tr")?.click());
  await sleep(500);
  const drawer = await page.evaluate(() => document.body.innerText);
  const clicked = await page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find(
      (item) => item.textContent.trim() === "PDF"
    );
    button?.click();
    return Boolean(button);
  });
  if (!clicked) return { pdf: "", drawer: false };
  await sleep(1200);
  const text = await pdfBlobText(page);
  await page.evaluate(() => {
    const close = [...document.querySelectorAll("button")].find(
      (item) => item.textContent.trim() === "Close"
    );
    close?.click();
  });
  await sleep(300);
  return { pdf: text, drawer: moneyIn(drawer, currency, digits) };
};

const downloadSummaryCsv = async (page) => {
  const clicked = await page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find(
      (item) => item.textContent.trim() === "Payroll summary CSV"
    );
    button?.click();
    return Boolean(button);
  });
  if (!clicked) return "";
  await sleep(900);
  return csvBlobText(page);
};

const checkPayrollFiles = async (page, origin, currency, digits) => {
  const runHref = await openLatestRun(page, origin);
  const body = await page.evaluate(() => document.body.innerText);
  const payslip = await downloadPayslip(page, currency, digits);
  const csv = await downloadSummaryCsv(page);
  const rows = csvRows(csv);
  const header = rows[0] ?? [];
  const currencyColumn = header.indexOf("currency");
  const amountColumns = ["gross", "deductions", "net"]
    .map((name) => header.indexOf(name))
    .filter((index) => index >= 0);
  const csvOk =
    rows.length > 1 &&
    currencyColumn >= 0 &&
    rows.slice(1).every(
      (row) =>
        row[currencyColumn] === currency &&
        amountColumns.every((index) =>
          new RegExp(`^\\d+\\.\\d{${digits}}$`).test(row[index])
        )
    );
  return {
    runHref,
    run: moneyIn(body, currency, digits),
    drawer: payslip.drawer,
    pdf:
      moneyIn(payslip.pdf, currency, digits) &&
      payslip.pdf.includes("DEMO - SAMPLE DATA"),
    csv: csvOk,
    detail: `${runHref || "no run"}; drawer=${payslip.drawer}; pdf=${payslip.pdf.length}B; csv rows=${rows.length}`,
  };
};

// ?currency=AED must reach the first signed-in screen and then leave the
// address bar, so a later settings save is not overwritten by the link.
export const runCurrencyUrlOption = async ({ origin, browser }) => {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  try {
    await page.goto(`${origin}/login?region=west&currency=AED`, {
      waitUntil: "networkidle0",
    });
    await page.click('[data-demo-role="admin"]');
    await page.waitForFunction(() => location.pathname === "/dashboard", {
      timeout: 20000,
    });
    await page.waitForFunction(() => document.body.innerText.includes("AED"), {
      timeout: 15000,
    });
    await sleep(700);
    const text = await page.evaluate(() => document.body.innerText);
    return {
      ok: moneyIn(text, "AED", 2) && !/\bUSD\b/.test(text),
      address: await page.evaluate(() => location.search),
      detail: text.match(/AED[\s\u00a0][\d,]+\.\d{2}/)?.[0] ?? "no amount",
      errors,
    };
  } finally {
    await context.close();
  }
};

export const runCurrencyFlow = async ({ origin, browser }) => {
  const results = [];
  const blocked = [];
  const errors = [];

  for (const region of ["west", "gulf"]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.evaluateOnNewDocument(() => {
      window.__demoBlobs = [];
      const original = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        window.__demoBlobs.push(blob);
        return original(blob);
      };
    });
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const url = request.url();
      if (
        url.startsWith(origin) ||
        url.startsWith("data:") ||
        url.startsWith("blob:")
      ) {
        request.continue().catch(() => {});
      } else {
        blocked.push(url);
        request.abort().catch(() => {});
      }
    });
    page.on("requestfailed", (request) => {
      errors.push(`${region}: request failed ${request.url()}`);
    });
    page.on("response", (response) => {
      if (response.status() >= 400) {
        errors.push(`${region}: ${response.status()} ${response.url()}`);
      }
    });
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`${region}: ${message.text()}`);
    });
    page.on("pageerror", (error) => errors.push(`${region}: ${error.message}`));

    // The West sample company is priced in USD; the Gulf cleaning company is
    // priced in AED, which is also its default.
    const defaultCurrency = region === "gulf" ? "AED" : "USD";
    const otherCurrencies = defaultCurrency === "AED" ? /\b(USD|GBP)\b/ : /\b(AED|GBP)\b/;
    const scenario = { region, defaults: false, aed: false, kwd: false };
    try {
      await page.goto(`${origin}/login?region=${region}`, {
        waitUntil: "networkidle0",
      });
      await page.click('[data-demo-role="admin"]');
      await page.waitForFunction(() => location.pathname === "/dashboard", {
        timeout: 20000,
      });
      await page.waitForFunction(
        (currency) => document.body.innerText.includes(currency),
        { timeout: 15000 },
        defaultCurrency
      );
      await sleep(500);
      const initial = await page.evaluate(() => document.body.innerText);
      scenario.defaults =
        moneyIn(initial, defaultCurrency, 2) && !otherCurrencies.test(initial);
      scenario.defaultDetail =
        initial.match(
          new RegExp(`${defaultCurrency}[\\s\\u00a0][\\d,]+\\.\\d{2}`)
        )?.[0] ?? "";

      // No currency text is left anywhere that shows money while USD is
      // selected. The settings picker itself is skipped: its option list is
      // meant to name every currency.
      const stale = [];
      for (const route of ["/employees", "/payroll", "/leave/requests", "/announcements"]) {
        await page.goto(`${origin}${route}`, { waitUntil: "networkidle0" });
        await sleep(600);
        const text = await page.evaluate(() => document.body.innerText);
        if (otherCurrencies.test(text)) stale.push(route);
      }
      scenario.noStale = stale.length === 0;
      scenario.staleDetail = stale.join(", ");

      scenario.setAed = await changeCurrency(page, origin, "AED");
      await page.goto(`${origin}/dashboard`, { waitUntil: "networkidle0" });
      await sleep(900);
      const aedText = await page.evaluate(() => document.body.innerText);
      const aedRun = await checkPayrollFiles(page, origin, "AED", 2);
      scenario.aed =
        moneyIn(aedText, "AED", 2) &&
        !/\b(USD|GBP)\b/.test(aedText) &&
        aedRun.run &&
        aedRun.drawer &&
        aedRun.pdf &&
        aedRun.csv;
      scenario.aedDetail = `${aedText.match(/AED[\s\u00a0][\d,]+\.\d{2}/)?.[0] ?? "no dashboard amount"}; ${aedRun.detail}`;

      scenario.setKwd = await changeCurrency(page, origin, "KWD");
      await page.goto(`${origin}/dashboard`, { waitUntil: "networkidle0" });
      await sleep(900);
      const kwdText = await page.evaluate(() => document.body.innerText);
      const kwdRun = await checkPayrollFiles(page, origin, "KWD", 3);
      const latestRun = await openLatestRun(page, origin);
      await page.goto(`${origin}/dashboard`, { waitUntil: "networkidle0" });
      await sleep(700);
      scenario.kwd =
        Boolean(latestRun) &&
        moneyIn(kwdText, "KWD", 3) &&
        kwdRun.run &&
        kwdRun.drawer &&
        kwdRun.pdf &&
        kwdRun.csv;
      scenario.kwdDetail = `${kwdText.match(/KWD[\s\u00a0][\d,]+\.\d{3}/)?.[0] ?? "no dashboard amount"}; ${kwdRun.detail}`;

      // The demo tools menu names the current currency and links to settings.
      await page.click('[aria-label="Demo tools"]');
      await sleep(300);
      scenario.tools = await page.evaluate(() => {
        const menu = document.querySelector('[role="menu"]');
        return Boolean(
          menu &&
            menu.innerText.includes("KWD") &&
            menu.querySelector('a[href="/admin/organization"]')
        );
      });
      await page.keyboard.press("Escape");
      await sleep(200);

      // Arabic, RTL, 375 px and dark: the amount and code stay one run.
      await page.click('[aria-label="العربية"]');
      await page.waitForFunction(() => document.documentElement.dir === "rtl", {
        timeout: 10000,
      });
      await sleep(700);
      scenario.arabic = await page.evaluate(() => {
        const text = document.body.innerText;
        const runs = (document.body.textContent || "").match(/\u2066[^\u2069]*\u2069/g) ?? [];
        return (
          /[\u0600-\u06ff]/.test(text) &&
          runs.some((run) => run.includes("KWD") && /\d/.test(run))
        );
      });

      await page.setViewport({ width: 375, height: 812 });
      await page.reload({ waitUntil: "networkidle0" });
      await sleep(900);
      const phone = await page.evaluate(() => ({
        text: document.body.innerText,
        overflow:
          document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      scenario.phone =
        phone.overflow <= 1 && moneyIn(phone.text, "KWD", 3);
      scenario.phoneDetail = `overflow=${phone.overflow}px`;

      await page.evaluate(() =>
        localStorage.setItem("theme-preference", "dark")
      );
      await page.reload({ waitUntil: "networkidle0" });
      await sleep(900);
      const dark = await page.evaluate(() => ({
        dark: document.documentElement.classList.contains("dark"),
        text: document.body.innerText,
      }));
      scenario.dark = dark.dark && moneyIn(dark.text, "KWD", 3);

      await page.click('[aria-label="English"]');
      await sleep(400);
      scenario.english = await page.evaluate(() =>
        document.documentElement.dir === "ltr"
      );
    } catch (failure) {
      scenario.error = failure.message;
    } finally {
      await context.close();
    }
    results.push(scenario);
  }

  return { results, blocked, errors };
};

export const runDemoFlow = async ({ origin, browser }) => {
  const results = [];
  const blocked = [];
  const errors = [];
  const token = Date.now().toString(36);

  for (const region of ["west", "gulf"]) {
    for (const role of ["admin", "hr", "employee"]) {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      page.__origin = origin;
      await page.setViewport({ width: 1280, height: 900 });
      await page.setRequestInterception(true);
      page.on("request", (request) => {
        const url = request.url();
        if (url.startsWith(origin) || url.startsWith("data:") || url.startsWith("blob:")) {
          request.continue().catch(() => {});
        } else {
          blocked.push(url);
          request.abort().catch(() => {});
        }
      });
      page.on("requestfailed", (request) => {
        errors.push(`${role}/${region}: request failed ${request.url()}`);
      });
      page.on("response", (response) => {
        if (response.status() >= 400) {
          errors.push(`${role}/${region}: ${response.status()} ${response.url()}`);
        }
      });
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`${role}/${region}: ${message.text()}`);
      });
      page.on("pageerror", (error) => errors.push(`${role}/${region}: ${error.message}`));

      const scenario = { region, role, screens: 0, write: "", session: false, logout: false };
      try {
        await page.goto(`${origin}/login?region=${region}`, { waitUntil: "networkidle0" });
        await page.waitForSelector(`[data-demo-role="${role}"]`, { timeout: 20000 });
        await page.click(`[data-demo-role="${role}"]`);
        await page.waitForFunction(() => location.pathname === "/dashboard", { timeout: 20000 });

        const broken = [];
        for (const route of SCREENS[role]) {
          await page.goto(`${origin}${route}?region=${region}`, { waitUntil: "networkidle0" });
          const text = await page.evaluate(() => document.body.innerText);
          if (/you do not have permission|something went wrong|failed to load/i.test(text) || text.trim().length < 40) {
            broken.push(route);
          }
        }
        scenario.screens = SCREENS[role].length - broken.length;
        scenario.broken = broken;

        const write = await writeForRole(page, role, token);
        scenario.write = write.why;
        scenario.writeOk = write.ok;

        // A reload must keep the session and the change.
        await page.reload({ waitUntil: "networkidle0" });
        scenario.session = await page.evaluate(() => location.pathname !== "/login");

        scenario.logout = await signOut(page);
        await page.waitForFunction(() => location.pathname === "/login", { timeout: 15000 }).catch(() => {});
        scenario.loggedOut = await page.evaluate(() => location.pathname === "/login");
        scenario.redirected = await page
          .goto(`${origin}/dashboard`, { waitUntil: "networkidle0" })
          .then(() => page.evaluate(() => location.pathname === "/login"))
          .catch(() => false);
      } catch (failure) {
        scenario.error = failure.message;
      } finally {
        await context.close();
      }
      results.push(scenario);
    }
  }

  // The safety net itself: a fetch and an XHR aimed at another origin must be
  // stopped in the page, with the demo's own answer, before any request exists.
  const guardContext = await browser.createBrowserContext();
  const guardPage = await guardContext.newPage();
  await guardPage.goto(`${origin}/login`, { waitUntil: "networkidle0" });
  const guard = await guardPage.evaluate(async () => {
    const fetchResult = await fetch("https://onrender.example/demo").then(
      () => "ALLOWED",
      (failure) => failure.response?.data?.code || failure.message
    );
    const xhrResult = await new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open("GET", "https://onrender.example/demo");
      xhr.onload = () => resolve("ALLOWED");
      xhr.onerror = () => resolve("blocked");
      xhr.send();
      setTimeout(() => resolve("timeout"), 1000);
    });
    return { fetch: fetchResult, xhr: xhrResult };
  });
  await guardContext.close();

  return { results, blocked, errors, guard };
};
