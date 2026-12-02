# People Workspace — demo

A standalone, frontend-only demo of the People Workspace product: the real
screens, filled with fictional companies, with every API call answered in the
browser. No server, no database, no environment variables, no cookies, no
service worker.

```
npm install
npm run dev      # http://127.0.0.1:5273
npm run build
npm run check    # all gates
```

Sign in with one of the three role buttons (Admin, HR, Employee). There is no
password because there is nothing to authenticate against.

## Two sample companies

`?region=gulf` or `?region=west` (the default is **west**). The choice is kept
for the browser session and can be changed from the hidden **Demo tools** menu
in the footer/topbar, which also resets the data and copies a shareable link.

| Region | Company |
| --- | --- |
| west | Aldgate & Finch, London (`*.aldgate-finch.demo`) |
| gulf | Demo Facilities Services LLC, Dubai (`*@demo.test`) |

Each company has its own workforce, three months of attendance, leave requests
in every status, six finalised payroll months plus a draft and a ready-to-approve
month, announcements and meetings. Payslip PDFs and CSV exports carry a
`DEMO - SAMPLE DATA` watermark.

The Gulf company is a fictional cleaning and facilities contractor: 45 people
(30 cleaners, 8 supervisors and office staff, 4 drivers, 3 technicians), AED,
Asia/Dubai, Monday to Friday with Saturday and Sunday off, five sites, morning,
evening and night shifts, a published roster, passports, Emirates IDs, visas and
labour cards with live expiry dates, and three joiners part way through
onboarding. The West company is the original London office and is unchanged.

One clock drives the whole demo (`src/demo/clock.js`): "today" is the newest
seeded **working** day, so the dashboard, the attendance board, the employee
dashboard and payroll always describe the same date and never land on a weekend
or a public holiday.

## Layout

```
src/app/        copied from MAIN by `npm run sync:ui` — do not edit by hand
src/demo/       this repository's own code (never overwritten by the sync)
  mockApi.js      every endpoint, answered from localStorage
  seed.js         the two companies
  payrollEngine.js
  files/          CSV writers, PDF writer, payslip with the watermark
  clock.js        the single demo "today" every screen uses
  opsApi.js       sites, documents, roster, onboarding and report calls
  opsShare.js     the WhatsApp share text and wa.me links (no API)
  pages/          demo-owned screens: sites, expiring soon, roster,
                  onboarding, monthly reports
  components/     banner, demo tools, role picker, sample downloads
  Login.jsx       the three-role sign-in page
  demoMode.js     regions, storage keys, role e-mails
scripts/
  sync-ui.mjs     the copier
  wiring.mjs      the demo's own patches: banner, demo tools, role switch,
                  sample-download buttons and the demo defaults (brand,
                  document title, English on first visit)
  check.mjs       the gates
  alias-loader.mjs  resolves `@/` for `node --test`
SYNC.json       MAIN commit, date, file hash and API export list
```

## Updating the demo from MAIN

1. Commit every change in MAIN — the sync refuses a dirty tree, so a snapshot is
   always reproducible.
2. `npm run check:wiring` — applies every patch in `scripts/wiring.mjs`, in
   order, to MAIN's committed HEAD and names the exact patch and file if one no
   longer matches. `npm run check` runs it too (and skips it when there is no
   MAIN checkout).
3. `npm run sync:ui` here. It copies `client/src` and `client/public`, deletes
   files that no longer exist in MAIN, regenerates the mock-backed API client
   (`src/app/api/http.js`), applies `scripts/wiring.mjs` and rewrites
   `SYNC.json`. MAIN contains no demo code, so the banner, the demo tools and
   the sample downloads are added to the copies by that patch file; if MAIN
   moves the code a patch points at, the sync stops with the patch number
   instead of silently dropping the wiring.
4. `npm run check` — parity, bundle scan, headless browser matrix and tests.
5. Commit here, then push.

The MAIN path comes from `HCM_DEMO_MAIN` if set, otherwise from
`sync.config.json` (`"mainPath": "../Hackathon-Final-main"`), and defaults to
`../HCM`.

`src/demo/` is never overwritten. If MAIN changes an endpoint, the parity gate
fails until the mock is updated to match.

## Deploying to Vercel

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project**, import the `HCM-demo` repository.
3. Framework preset **Vite**, **root directory `./`** (the repository root),
   build command `npm run build`, output directory `dist`. A project created for
   an older demo layout may still point at a `demo/` root; that directory no
   longer exists, so the build fails before it starts.
4. Node.js version **22.x** in Project Settings. `package.json` pins the same
   major: Vite 8 supports 20.19+ and 22.12+, and an open range such as `>=20`
   lets the builder float to a newer major without anyone changing the project.
5. `vercel.json` adds the SPA rewrite and a `connect-src 'self'` policy, so the
   deployed page cannot call any host, including this product's API.
6. No environment variables. Deploy.
7. If a deployment fails, the build log is in Vercel → Deployments → the failed
   row → **Build Logs**; the first error line there is what the fix needs.

## What the gates check

| Gate | What it proves |
| --- | --- |
| parity | `src/demo/mockApi.js` still exports exactly what `SYNC.json` recorded |
| bundle | the build contains no API base URL, API host, secret, real e-mail or real name |
| browser | each role in each region loads every screen it may reach, with every non-local request blocked, and no console errors; the banner, the demo tools and the sample downloads are on the page |
| tests | payroll reconciliation, exports (CSV parsed, PDF text and watermark), reset, region switching, role permissions |

## Known limits

- Meetings open an external video room; the demo's CSP blocks it, so joining a
  meeting degrades to a message rather than a call.
- Camera enrolment, e-mail, AI replies and file storage answer with the demo's
  "this is the demo version" message; the full product has these features.
- The banner, the demo tools and the sample downloads reach the copied screens
  through `scripts/wiring.mjs`, so a MAIN change to those exact spots needs the
  patch updated. The sync fails loudly when that happens.
