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
