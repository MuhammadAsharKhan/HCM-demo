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
| gulf | Cedar & Dune Consulting, Dubai (`*.cedar-dune.demo`) |

Each company has ~40 employees, three months of attendance, leave requests in
every status, six finalised payroll months plus a draft and a ready-to-approve
month, announcements and meetings. Payslip PDFs and CSV exports carry a
`DEMO - SAMPLE DATA` watermark.

## Layout

```
src/app/        copied from MAIN by `npm run sync:ui` — do not edit by hand
src/demo/       this repository's own code (never overwritten by the sync)
  mockApi.js      every endpoint, answered from localStorage
  seed.js         the two companies
  payrollEngine.js
  files/          CSV writers, PDF writer, payslip with the watermark
  components/     banner, demo tools, role picker, sample downloads
  Login.jsx       the three-role sign-in page
  demoMode.js     regions, storage keys, role e-mails
scripts/
  sync-ui.mjs     the copier
  check.mjs       the gates
  alias-loader.mjs  resolves `@/` for `node --test`
SYNC.json       MAIN commit, date, file hash and API export list
```

## Updating the demo from MAIN

1. Commit every change in MAIN — the sync refuses a dirty tree, so a snapshot is
   always reproducible.
2. `npm run sync:ui` here. It copies `client/src` and `client/public`, deletes
   files that no longer exist in MAIN, regenerates the mock-backed API client
   (`src/app/api/http.js`) and rewrites `SYNC.json`.
3. `npm run check` — parity, bundle scan, headless browser matrix and tests.
4. Commit here, then push.

The MAIN path comes from `HCM_DEMO_MAIN` if set, otherwise from
`sync.config.json` (`"mainPath": "../Hackathon-Final-main"`), and defaults to
`../HCM`.

`src/demo/` is never overwritten. If MAIN changes an endpoint, the parity gate
fails until the mock is updated to match.

## Deploying to Vercel

1. Push this repository to GitHub.
2. In Vercel: **Add New → Project**, import the `HCM-demo` repository.
3. Framework preset **Vite** (or "Other"), root directory `./`, build command
   `npm run build`, output directory `dist`.
4. No environment variables. Deploy.
5. `vercel.json` adds the SPA rewrite and a `connect-src 'self'` policy, so the
   deployed page cannot call any host, including this product's API.

## What the gates check

| Gate | What it proves |
| --- | --- |
| parity | `src/demo/mockApi.js` still exports exactly what `SYNC.json` recorded |
| bundle | the build contains no API base URL, API host, secret, real e-mail or real name |
| browser | each role in each region loads every screen it may reach, with every non-local request blocked, and no console errors |
| tests | payroll reconciliation, exports (CSV parsed, PDF text and watermark), reset, region switching, role permissions |

## Known limits

- Meetings open an external video room; the demo's CSP blocks it, so joining a
  meeting degrades to a message rather than a call.
- Camera enrolment, e-mail, AI replies and file storage answer with the demo's
  "not available here" message, because they need a backend.
- After demo code is removed from MAIN, the sample-download buttons and the demo
  banner are no longer imported by the copied screens; the demo then has to
  render them itself (the components are already here).
