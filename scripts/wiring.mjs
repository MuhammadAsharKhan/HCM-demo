// Demo-owned wiring for the synced UI.
//
// MAIN no longer contains any demo code: no banner, no presenter tools, no
// sample-download buttons, no DEMO_MODE checks. `scripts/sync-ui.mjs` copies the
// real UI into src/app and then applies the patches below, so the wiring lives
// here in the demo repository and the copied screens stay exact copies of the
// real ones.
//
// Every patch is an exact find/replace. The sync fails when a patch no longer
// matches, which is what happens when MAIN changes the surrounding code, so a
// silent drift is impossible. `npm run check:wiring` applies this list, in order,
// to MAIN's committed HEAD and names the first patch and file that drifted.
export const patches = [
  /* ------------------------------------------------------------ app shell */
  {
    file: "components/layout/AppShell.jsx",
    find: `import { CompanyTimeProvider } from "@/context/CompanyTimeContext";\n`,
    replace: `import { CompanyTimeProvider } from "@/context/CompanyTimeContext";\nimport DemoBanner from "@/demo/components/DemoBanner.jsx";\nimport DemoHint from "@/demo/components/DemoHint.jsx";\n`,
  },
  {
    file: "components/layout/AppShell.jsx",
    find: `        <div className="min-h-dvh bg-mist">\n          {/* one faint blue glow, top left */}`,
    replace: `        <div className="min-h-dvh bg-mist">\n          <DemoBanner />\n          {/* one faint blue glow, top left */}`,
  },
  {
    file: "components/layout/AppShell.jsx",
    find: `                  {children ?? <Outlet />}`,
    replace: `                  <DemoHint />\n                  {children ?? <Outlet />}`,
  },

  /* ------------------------------------------------------------ auth shell */
  {
    file: "components/layout/AuthLayout.jsx",
    find: `import AuthBrandPanel from "@/components/auth/AuthBrandPanel";\n`,
    replace: `import AuthBrandPanel from "@/components/auth/AuthBrandPanel";\nimport DemoBanner from "@/demo/components/DemoBanner.jsx";\n`,
  },
  {
    file: "components/layout/AuthLayout.jsx",
    find: `    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-mist">\n      <div className="relative flex min-h-0 flex-1 lg:grid lg:grid-cols-[56fr_44fr]">`,
    replace: `    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-mist">\n      <DemoBanner />\n\n      <div className="relative flex min-h-0 flex-1 lg:grid lg:grid-cols-[56fr_44fr]">`,
  },

  /* --------------------------------------------------------------- top bar */
  {
    file: "components/layout/Topbar.jsx",
    find: `import { useAssistantPanel } from "@/components/ai/AssistantProvider";\n`,
    replace: `import { useAssistantPanel } from "@/components/ai/AssistantProvider";\nimport DemoTools from "@/demo/components/DemoTools.jsx";\nimport { readDemoRegion } from "@/demo/demoMode.js";\n`,
  },
  {
    file: "components/layout/Topbar.jsx",
    find: `  const canSearch = user?.role === "admin" || user?.role === "hr";\n  const [query, setQuery] = useState("");`,
    replace: `  const canSearch = user?.role === "admin" || user?.role === "hr";\n  // The West demo keeps the language switcher available but small; the Gulf\n  // one shows it with its labels.\n  const compactLanguage = readDemoRegion() === "west";\n  const [query, setQuery] = useState("");`,
  },
  {
    file: "components/layout/Topbar.jsx",
    find: `          <LanguageSwitcher compact />\n          <NotificationBell />\n        </div>`,
    replace: `          <LanguageSwitcher compact />\n          <NotificationBell />\n          <DemoTools />\n        </div>`,
  },
  {
    file: "components/layout/Topbar.jsx",
    find: `            <LanguageSwitcher compact />\n            <NotificationBell />\n          </div>`,
    replace: `            <LanguageSwitcher compact={compactLanguage} />\n            <NotificationBell />\n            <DemoTools />\n          </div>`,
  },

  /* ----------------------------------------------------------------- footer */
  {
    file: "components/layout/Footer.jsx",
    find: `import { Link } from "react-router-dom";\n`,
    replace: `import { Link } from "react-router-dom";\nimport DemoTools from "@/demo/components/DemoTools.jsx";\n`,
  },
  {
    file: "components/layout/Footer.jsx",
    find: `        > {tr("Security")} </Link>\n      </div>`,
    replace: `        > {tr("Security")} </Link>\n        <DemoTools variant="footer" />\n      </div>`,
  },

  /* ------------------------------------------------------------ user menu */
  {
    file: "components/layout/UserMenu.jsx",
    find: `import { FileText, Flag, KeyRound, LogOut, UserRound } from "lucide-react";\n`,
    replace: `import {\n  ArrowLeftRight,\n  FileText,\n  Flag,\n  KeyRound,\n  LogOut,\n  UserRound,\n} from "lucide-react";\n`,
  },
  {
    file: "components/layout/UserMenu.jsx",
    find: `import { ROLE_LABELS } from "@/config/menus";\n`,
    replace: `import { ROLE_LABELS } from "@/config/menus";\nimport { DEMO_MODE } from "@/demo/demoMode.js";\n`,
  },
  {
    file: "components/layout/UserMenu.jsx",
    find: `  return (\n    <div\n      ref={containerRef}`,
    replace: `  // Back to the role picker without a manual sign-out. The demo session is\n  // cleared so a reload cannot restore the role that was just left.\n  const switchRole = async () => {\n    if (signingOut) return;\n    setSigningOut(true);\n    setOpen(false);\n    try {\n      const { clearDemoSession } = await import("@/demo/store.js");\n      clearDemoSession();\n    } catch {\n      // The sign-out below still ends the session for this page.\n    }\n    await logout().catch(() => {});\n    navigate("/login", { replace: true });\n  };\n\n  return (\n    <div\n      ref={containerRef}`,
  },
  {
    file: "components/layout/UserMenu.jsx",
    find: `          <Link\n            to={CHANGE_PASSWORD_PATH}`,
    replace: `          {DEMO_MODE ? (\n            <button\n              type="button"\n              role="menuitem"\n              onClick={switchRole}\n              disabled={signingOut}\n              className="flex h-10 w-full items-center gap-2.5 rounded-small px-2.5 text-start text-[13.5px] text-text-2 hover:bg-hover hover:text-text disabled:opacity-60"\n            >\n              <ArrowLeftRight\n                className="h-[18px] w-[18px] text-muted"\n                strokeWidth={1.7}\n                aria-hidden="true"\n              />\n              {tr("Switch role")}\n            </button>\n          ) : null}\n\n          <Link\n            to={CHANGE_PASSWORD_PATH}`,
  },

  /* ------------------------------------------------------------- more sheet */
  {
    file: "components/layout/MoreSheet.jsx",
    find: `import { FileText, Flag, KeyRound, LogOut } from "lucide-react";\n`,
    replace: `import { ArrowLeftRight, FileText, Flag, KeyRound, LogOut } from "lucide-react";\n`,
  },
  {
    file: "components/layout/MoreSheet.jsx",
    find: `import { ROLE_LABELS, overflowItemsFor } from "@/config/menus";\n`,
    replace: `import { ROLE_LABELS, overflowItemsFor } from "@/config/menus";\nimport { DEMO_MODE } from "@/demo/demoMode.js";\n`,
  },
  {
    file: "components/layout/MoreSheet.jsx",
    find: `  return (\n    <Sheet open={open} onClose={onClose} title={tr("More")}>`,
    replace: `  // A demo prospect can pick another role without signing out by hand.\n  const switchRole = async () => {\n    onClose();\n    try {\n      const { clearDemoSession } = await import("@/demo/store.js");\n      clearDemoSession();\n    } catch {\n      // The sign-out below still ends the session for this page.\n    }\n    await logout().catch(() => {});\n    navigate("/login", { replace: true });\n  };\n\n  return (\n    <Sheet open={open} onClose={onClose} title={tr("More")}>`,
  },
  {
    file: "components/layout/MoreSheet.jsx",
    find: `            </span> {tr("Change password")} </NavLink>\n        </li>\n`,
    replace: `            </span> {tr("Change password")} </NavLink>\n        </li>\n\n        {DEMO_MODE ? (\n          <li>\n            <button\n              type="button"\n              onClick={switchRole}\n              className="flex h-14 w-full items-center gap-3 text-start text-[15px] text-text"\n            >\n              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-link">\n                <ArrowLeftRight className="h-[18px] w-[18px]" aria-hidden="true" />\n              </span> {tr("Switch role")} </button>\n          </li>\n        ) : null}\n`,
  },

  /* --------------------------------------------------------- platform shell */
  {
    file: "components/platform/PlatformShell.jsx",
    find: `import NotificationBell from "@/components/layout/NotificationBell";\n`,
    replace: `import NotificationBell from "@/components/layout/NotificationBell";\nimport DemoBanner from "@/demo/components/DemoBanner.jsx";\n`,
  },
  {
    file: "components/platform/PlatformShell.jsx",
    find: `    <div className="min-h-dvh bg-mist">\n      <IdleTimeout />`,
    replace: `    <div className="min-h-dvh bg-mist">\n      <DemoBanner />\n      <IdleTimeout />`,
  },

  /* ------------------------------------------------------------- legal page */
  {
    file: "pages/LegalPage.jsx",
    find: `import remarkGfm from "remark-gfm";\n`,
    replace: `import remarkGfm from "remark-gfm";\nimport DemoBanner from "@/demo/components/DemoBanner.jsx";\n`,
  },
  {
    file: "pages/LegalPage.jsx",
    find: `    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-16">\n      {user?.role === "superadmin" && !page.published ? (`,
    replace: `    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-16">\n      <DemoBanner />\n      {user?.role === "superadmin" && !page.published ? (`,
  },

  /* ----------------------------------------------------------- meeting room */
  {
    file: "pages/MeetingRoom.jsx",
    find: `import BarsLoader from "@/components/brand/BarsLoader";\n`,
    replace: `import BarsLoader from "@/components/brand/BarsLoader";\nimport DemoBanner from "@/demo/components/DemoBanner.jsx";\n`,
  },
  {
    file: "pages/MeetingRoom.jsx",
    find: `      <>\n      <main className="mx-auto flex min-h-dvh max-w-lg items-center px-4">`,
    replace: `      <>\n      <DemoBanner />\n      <main className="mx-auto flex min-h-dvh max-w-lg items-center px-4">`,
  },
  {
    file: "pages/MeetingRoom.jsx",
    find: `      <>\n      <main className="flex min-h-dvh items-center justify-center bg-mist px-4">`,
    replace: `      <>\n      <DemoBanner />\n      <main className="flex min-h-dvh items-center justify-center bg-mist px-4">`,
  },

  /* ------------------------------------------------------------ attendance */
  {
    file: "pages/AttendanceBoard.jsx",
    find: `const PAGE_SIZES = [10, 25, 50, 100];\n`,
    replace: `const PAGE_SIZES = [10, 25, 50, 100];\n\nconst lastDayOf = (iso) => {\n  const [year, month] = iso.split("-").map(Number);\n  return \`\${iso.slice(0, 7)}-\${new Date(year, month, 0).getDate()}\`;\n};\n`,
  },
  {
    file: "pages/AttendanceBoard.jsx",
    find: `import AttendanceReviewModal from "@/components/attendance/AttendanceReviewModal";\n`,
    replace: `import AttendanceReviewModal from "@/components/attendance/AttendanceReviewModal";\nimport SampleDownloads from "@/demo/components/SampleDownloads.jsx";\n`,
  },
  {
    file: "pages/AttendanceBoard.jsx",
    find: `import { getBoard, listCorrections } from "@/api/attendance.api";\n`,
    replace: `import { getBoard, listCorrections } from "@/api/attendance.api";\nimport { downloadAttendanceCsv } from "@/demo/demoExports.api.js";\n`,
  },
  {
    file: "pages/AttendanceBoard.jsx",
    find: `        description={tr("The daily board and the correction requests waiting for a decision.")}\n      />\n\n      <Tabs`,
    replace: `        description={tr("The daily board and the correction requests waiting for a decision.")}\n      />\n\n      <SampleDownloads\n        downloads={[\n          {\n            label: tr("Attendance CSV (this month)"),\n            load: () => downloadAttendanceCsv(\`\${date.slice(0, 7)}-01\`, lastDayOf(date)),\n          },\n        ]}\n      />\n\n      <Tabs`,
  },

  /* ----------------------------------------------------------------- leave */
  {
    file: "pages/LeaveRequests.jsx",
    find: `import DataTable from "@/components/data/DataTable";\n`,
    replace: `import DataTable from "@/components/data/DataTable";\nimport SampleDownloads from "@/demo/components/SampleDownloads.jsx";\n`,
  },
  {
    file: "pages/LeaveRequests.jsx",
    find: `import { listLeaveRequests } from "@/api/leave.api";\n`,
    replace: `import { listLeaveRequests } from "@/api/leave.api";\nimport { downloadLeaveCsv } from "@/demo/demoExports.api.js";\n`,
  },
  {
    file: "pages/LeaveRequests.jsx",
    find: `        description={tr("Every request, with the decision and the comment that came with it.")}\n      />\n\n      <Tabs`,
    replace: `        description={tr("Every request, with the decision and the comment that came with it.")}\n      />\n\n      <SampleDownloads\n        downloads={[\n          {\n            label: tr("Leave CSV"),\n            load: () => downloadLeaveCsv(from || undefined, to || undefined),\n          },\n        ]}\n      />\n\n      <Tabs`,
  },

  /* --------------------------------------------------------------- payroll */
  {
    file: "pages/PayrollRun.jsx",
    find: `import DataTable from "@/components/data/DataTable";\n`,
    replace: `import DataTable from "@/components/data/DataTable";\nimport SampleDownloads from "@/demo/components/SampleDownloads.jsx";\n`,
  },
  {
    file: "pages/PayrollRun.jsx",
    find: `} from "@/api/payroll.api";\n`,
    replace: `} from "@/api/payroll.api";\nimport {\n  downloadBankTransferSample,\n  downloadPayrollSummary,\n} from "@/demo/demoExports.api.js";\n`,
  },
  {
    file: "pages/PayrollRun.jsx",
    find: `      <PayrollSupportBanner />\n\n      {isDraft && isHr ? (`,
    replace: `      <PayrollSupportBanner />\n\n      <SampleDownloads\n        downloads={[\n          {\n            label: tr("Payroll summary CSV"),\n            load: () =>\n              payslips.length ? downloadPayrollSummary(run.id, run.month) : null,\n          },\n          ...(run.demoBankTransfer\n            ? [\n                {\n                  label: tr("Sample bank transfer file (illustrative format)"),\n                  load: () =>\n                    payslips.length ? downloadBankTransferSample(run.id, run.month) : null,\n                },\n              ]\n            : []),\n        ]}\n      />\n\n      {isDraft && isHr ? (`,
  },

  /* --------------------------------------------------------------- brand */
  {
    file: "hooks/useBrand.js",
    find: `import { useSetup } from "@/context/SetupContext";\n`,
    replace: `import { useSetup } from "@/context/SetupContext";\nimport {\n  DEMO_MODE,\n  DEMO_REGION_COMPANIES,\n  readDemoRegion,\n} from "@/demo/demoMode.js";\n`,
  },
  {
    file: "hooks/useBrand.js",
    find: `  const { companyName: setupCompanyName } = useSetup();\n  const name =`,
    replace: `  const { companyName: setupCompanyName } = useSetup();\n  // Before demo sign-in there is no session company yet, so the chosen region\n  // profile supplies the name used by the sign-in page and the tab.\n  const demoName = DEMO_MODE\n    ? DEMO_REGION_COMPANIES[readDemoRegion()] ?? ""\n    : "";\n  const name =`,
  },
  {
    file: "hooks/useBrand.js",
    find: `    String(company?.name || setupCompanyName || "").trim() || BRAND_FALLBACK;`,
    replace: `    String(company?.name || setupCompanyName || demoName || "").trim() ||\n    BRAND_FALLBACK;`,
  },

  /* --------------------------------------------------------- document title */
  {
    file: "hooks/useDocumentTitle.js",
    find: `import useBrand from "@/hooks/useBrand";\n`,
    replace: `import useBrand from "@/hooks/useBrand";\nimport { DEMO_MODE } from "@/demo/demoMode.js";\nimport { PRODUCT_NAME } from "@/config/product";\n`,
  },
  {
    file: "hooks/useDocumentTitle.js",
    find: `  useEffect(() => {\n    document.title = title ?`,
    replace: `  useEffect(() => {\n    if (DEMO_MODE) {\n      // The demo tab names the company first, then the product. The\n      // page part is the translated page title, never a raw route.\n      const page = title ? tr(title) : "";\n      document.title = page ? \`\${page} · \${name} · \${PRODUCT_NAME}\` : \`\${name} · \${PRODUCT_NAME}\`;\n      return;\n    }\n    document.title = title ?`,
  },

  /* ---------------------------------------------------------- i18n defaults */
  {
    file: "i18n/translate.js",
    find: `import { getMessage, interpolate, normalizeLanguage } from "./core.js";\n`,
    replace: `import { DEMO_MODE } from "@/demo/demoMode.js";\nimport { getMessage, interpolate, normalizeLanguage } from "./core.js";\n`,
  },
  {
    file: "i18n/translate.js",
    find: `  if (stored) return normalizeLanguage(stored);\n  return normalizeLanguage(window.navigator?.language);`,
    replace: `  if (stored) return normalizeLanguage(stored);\n  // The demo opens in English whatever the browser prefers.\n  if (DEMO_MODE) return "en";\n  return normalizeLanguage(window.navigator?.language);`,
  },
  {
    file: "i18n/I18nProvider.jsx",
    find: `import { setActiveLanguage, translateFor } from "./translate";\n`,
    replace: `import { setActiveLanguage, translateFor } from "./translate";\nimport { DEMO_MODE } from "@/demo/demoMode.js";\n`,
  },
  {
    file: "i18n/I18nProvider.jsx",
    find: `    // Fall through to the browser language.\n  }\n  return detectLanguage({`,
    replace: `    // Fall through to the browser language.\n  }\n  // The demo always opens in English whatever the browser prefers; a language\n  // the visitor picked earlier is still remembered.\n  if (DEMO_MODE) return isLanguage(stored) ? stored : DEFAULT_LANGUAGE;\n  return detectLanguage({`,
  },

  /* -------------------------------------------------------- face models off */
  // The demo aliases `@/lib/faceModels` to a stub that throws the localized
  // "not available here" answer, so these two branches must show that answer
  // instead of a connection message.
  {
    file: "hooks/useFaceEnrol.js",
    find: `      if (model.status === "rejected") {\n        fail(\n          "model",\n          "The face models did not load. Check the connection and try again."\n        );\n        return;\n      }`,
    replace: `      if (model.status === "rejected") {\n        // The demo stubs face enrolment; this is the friendly demo sentence.\n        fail("unsupported", getErrorMessage(model.reason));\n        return;\n      }`,
  },
  {
    file: "hooks/useCameraCheckIn.js",
    find: `      if (model.status === "rejected") {\n        fail(\n          "model",\n          "The face model did not load. Check the connection and try again, or use the normal Check in button."\n        );\n        return;\n      }`,
    replace: `      if (model.status === "rejected") {\n        // The demo stubs face matching, so the modal shows the demo sentence.\n        fail("unsupported", getErrorMessage(model.reason));\n        return;\n      }`,
  },

  /* --------------------------------------- compact money in the right script */
  // Arabic scale words were defined but the English letter was printed. Use the
  // active language's word so "2.5 مليون KWD" reads correctly.
  {
    file: "lib/format.js",
    find: '  const text = `${scaled}${scale.en}${currency ? ` ${currency}` : ""}`;',
    replace: '  const scaleLabel = getActiveLanguage() === "ar" ? scale.ar : scale.en;\n  const text = `${scaled}${scaleLabel}${currency ? ` ${currency}` : ""}`;',
  },

  /* ------------------------------------------- two decimals for a rupee */
  // Some ICU builds report zero decimals for PKR. The real data stores two, so
  // the demo's formatter states that instead of dropping the cents.
  {
    file: "lib/format.js",
    find: `      currencyDisplay: options.display || formatting.currencyDisplay || "code",\n      ...options,`,
    replace: `      currencyDisplay: options.display || formatting.currencyDisplay || "code",\n      // Some ICU builds report zero decimals for PKR; the stored data uses two.\n      ...(options.minimumFractionDigits === undefined &&\n      String(currency).toUpperCase() === "PKR"\n        ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }\n        : {}),\n      ...options,`,
  },

  /* --------------------------------------------------- no external meeting */
  // The demo never joins a real provider; the domain is dead code behind the
  // demo's rejected meeting provider, but no real host belongs in the bundle.
  {
    file: "pages/MeetingRoom.jsx",
    find: `        const api = new Provider("8x8.vc", {`,
    replace: `        // The demo provider rejects before this line; no real domain is used.\n        const api = new Provider("demo.invalid", {`,
  },

  /* --------------------------------------------- demo unavailable sentence */
  // The mock sends the friendly, already-localized sentence for a feature that
  // needs a backend, so the client must show it instead of the generic key.
  {
    file: "lib/errors.js",
    find: `  if (error?.response?.data?.code === "DEMO_UNSUPPORTED") {\n    return translateFor(language, "errors.DEMO_UNSUPPORTED");\n  }`,
    replace: `  if (error?.response?.data?.code === "DEMO_UNSUPPORTED") {\n    // The demo sends the friendly sentence in the active language; fall back to\n    // the catalog if an older answer has no message.\n    return (\n      error.response.data.message ||\n      translateFor(language, "errors.DEMO_UNSUPPORTED")\n    );\n  }`,
  },

  /* ------------------------------------------------ demo error sentences */
  // The demo has no server, so a network or unexpected failure reads as a demo
  // limit instead of "cannot reach the server".
  {
    file: "lib/errors.js",
    find: `const NETWORK_MESSAGE = "Cannot reach the server. Check your connection and try again.";\nconst RATE_LIMIT_MESSAGE = "Too many requests. Try again in a minute.";\nconst UNEXPECTED_MESSAGE =\n  "Something went wrong on our side. Please try again. If it keeps happening, report a problem.";`,
    replace: `const NETWORK_MESSAGE =\n  "This is the demo version. The full product includes this feature.";\nconst RATE_LIMIT_MESSAGE = "Too many requests. Try again in a minute.";\nconst UNEXPECTED_MESSAGE =\n  "This is the demo version. The full product includes this feature.";`,
  },
  {
    file: "lib/errors.js",
    find: `export const getErrorMessage = (error, fallback = "Something went wrong. Try again.") =>`,
    replace: `export const getErrorMessage = (\n  error,\n  fallback = "This is the demo version. The full product includes this feature."\n) =>`,
  },

  /* ---------------------------------------------- demo assistant wording */
  // The assistant is a full-product feature; "try again later" would promise a
  // retry that can never work here.
  {
    file: "lib/aiCopy.js",
    find: `export const ASSISTANT_UNAVAILABLE =\n  "The assistant is not available right now. Please try again later.";\nexport const ASSISTANT_UNAVAILABLE_HINT =\n  "You can keep using every other part of your workspace.";`,
    replace: `export const ASSISTANT_UNAVAILABLE =\n  "The assistant is part of the full product. This demo shows the rest of your workspace.";\nexport const ASSISTANT_UNAVAILABLE_HINT =\n  "Everything else in the demo works as usual.";`,
  },
  {
    file: "lib/aiCopy.js",
    find: `export const SMART_LEAVE_UNAVAILABLE =\n  "The assistant is not available right now.";`,
    replace: `export const SMART_LEAVE_UNAVAILABLE =\n  "The assistant is part of the full product, so leave suggestions are not in this demo.";`,
  },

  /* ------------------------------------------------ hard-coded error lines */
  // Two screens print their own failure line; no demo screen should tell the
  // visitor to check a connection that the demo never uses.
  {
    file: "components/SetupGate.jsx",
    find: `          message="Cannot reach the server. Try again."`,
    replace: `          message="This is the demo version. The full product includes this feature."`,
  },
  {
    file: "components/ui/Showcase.jsx",
    find: `          message="Check your connection and try again."`,
    replace: `          message="This is the demo version. The full product includes this feature."`,
  },

  /* --------------------------------------- payroll never counts backwards */
  // The demo's payroll summary marks a passed pay date overdue with
  // dueInDays = 0. Main's dashboard only knew "Due today", so the tag would
  // have read "Due today" for a date that has already passed.
  {
    file: "components/dashboard/AdminDashboard.jsx",
    find: `  return {\n    label:\n      Number(payroll.dueInDays) === 0\n        ? tr("Due today")\n        : tr("Due in {days} days", {\n            days: Number(payroll.dueInDays) || 0,\n          }),\n    tone: "neutral",\n  };`,
    replace: `  return {\n    label: payroll.overdue\n      ? tr("Overdue")\n      : Number(payroll.dueInDays) === 0\n        ? tr("Due today")\n        : tr("Due in {days} days", {\n            days: Number(payroll.dueInDays) || 0,\n          }),\n    tone: payroll.overdue ? "danger" : "neutral",\n  };`,
  },

  /* ------------------------------------------- the board starts today */
  // The demo's "today" is the newest seeded working day, never a weekend or a
  // public holiday with no sample attendance. See src/demo/clock.js.
  {
    file: "pages/AttendanceBoard.jsx",
    find: `import { formatRatio, todayIso } from "@/lib/format";\n`,
    replace: `import { formatRatio, todayIso } from "@/lib/format";\nimport { demoTodayIso } from "@/demo/clock.js";\n`,
  },
  {
    file: "pages/AttendanceBoard.jsx",
    count: 2,
    find: `todayIso()`,
    replace: `demoTodayIso()`,
  },

  /* ------------------------------------------------ demo locale sentences */
  // Locale files are copied, not generated, so every demo replacement needs a
  // patch here or the next sync:ui restores the backend wording.
  {
    file: "i18n/locales/en.json",
    find: `    "somethingWentWrong": "Something went wrong. Try again.",\n    "networkError": "Cannot reach the server. Check your connection and try again.",\n    "tooManyRequests": "Too many requests. Try again in a minute.",\n    "genericError": "Something went wrong on our side. Please try again. If it keeps happening, report a problem."`,
    replace: `    "somethingWentWrong": "This is the demo version. The full product includes this feature.",\n    "networkError": "This is the demo version. The full product includes this feature.",\n    "tooManyRequests": "Too many requests. Try again in a minute.",\n    "genericError": "This is the demo version. The full product includes this feature."`,
  },
  {
    file: "i18n/locales/ar.json",
    find: `    "somethingWentWrong": "حدث خطأ ما. حاول مرة أخرى.",\n    "networkError": "تعذّر الوصول إلى الخادم. تحقّق من اتصالك وحاول مرة أخرى.",\n    "tooManyRequests": "طلبات كثيرة جدًا. حاول مرة أخرى بعد دقيقة.",\n    "genericError": "حدث خطأ من جانبنا. حاول مرة أخرى، وإذا استمرت المشكلة فأبلغ عن مشكلة."`,
    replace: `    "somethingWentWrong": "هذه نسخة تجريبية. النسخة الكاملة تتضمن هذه الميزة.",\n    "networkError": "هذه نسخة تجريبية. النسخة الكاملة تتضمن هذه الميزة.",\n    "tooManyRequests": "طلبات كثيرة جدًا. حاول مرة أخرى بعد دقيقة.",\n    "genericError": "هذه نسخة تجريبية. النسخة الكاملة تتضمن هذه الميزة."`,
  },
  {
    file: "i18n/locales/en.json",
    find: `    "NETWORK": "Cannot reach the server. Check your connection and try again.",\n    "RATE_LIMIT": "Too many requests. Try again in a minute.",\n    "UNKNOWN": "Something went wrong on our side. Please try again.",`,
    replace: `    "NETWORK": "This is the demo version. The full product includes this feature.",\n    "RATE_LIMIT": "Too many requests. Try again in a minute.",\n    "UNKNOWN": "This is the demo version. The full product includes this feature.",`,
  },
  {
    file: "i18n/locales/ar.json",
    find: `    "NETWORK": "تعذّر الوصول إلى الخادم. تحقّق من اتصالك وحاول مرة أخرى.",\n    "RATE_LIMIT": "طلبات كثيرة جدًا. حاول مرة أخرى بعد دقيقة.",\n    "UNKNOWN": "حدث خطأ من جانبنا. حاول مرة أخرى.",`,
    replace: `    "NETWORK": "هذه نسخة تجريبية. النسخة الكاملة تتضمن هذه الميزة.",\n    "RATE_LIMIT": "طلبات كثيرة جدًا. حاول مرة أخرى بعد دقيقة.",\n    "UNKNOWN": "هذه نسخة تجريبية. النسخة الكاملة تتضمن هذه الميزة.",`,
  },
  {
    file: "i18n/locales/en.json",
    find: `    "DEMO_UNSUPPORTED": "Not available in the demo — this feature needs a real backend.",`,
    replace: `    "DEMO_UNSUPPORTED": "This is the demo version. The full product includes this feature.",`,
  },
  {
    file: "i18n/locales/ar.json",
    find: `  "People Workspace demo with sample data. Nothing you enter is saved on a server.": "نسخة ⁦People Workspace⁩ التجريبية ببيانات نموذجية. لا يُحفظ أي شيء تُدخله على خادم.",`,
    replace: `  "People Workspace demo with sample data. Nothing you enter is saved on a server.": "نسخة ⁦People Workspace⁩ التجريبية ببيانات نموذجية. لا يغادر أي شيء تُدخله هذا المتصفح.",`,
  },
  {
    file: "i18n/locales/en.json",
    find: `  "Check new passwords against an offline list of common passwords": "Check new passwords against an offline list of common passwords",`,
    replace: `  "Check new passwords against an offline list of common passwords": "Check new passwords against a built-in list of common passwords",`,
  },
  {
    file: "i18n/locales/ar.json",
    find: `  "Check new passwords against an offline list of common passwords": "فحص كلمات المرور الجديدة مقابل قائمة دون اتصال بكلمات المرور الشائعة",`,
    replace: `  "Check new passwords against an offline list of common passwords": "فحص كلمات المرور الجديدة مقابل قائمة مدمجة بكلمات المرور الشائعة",`,
  },
  {
    file: "lib/aiCopy.js",
    find: `export const SUMMARY_FALLBACK_NOTE =\n  "These lines were built from the same numbers on the server.";`,
    replace: `export const SUMMARY_FALLBACK_NOTE =\n  "These lines were built from the same numbers as the rest of the dashboard.";`,
  },
  /* ------------------------------------------------ demo share dialog */
  // The demo must not open WhatsApp or build a wa.me link. The same dialog
  // shows the prepared message, a Copy button and the demo note; the phone
  // number is not read at all. The privacy rule still holds: the message text
  // never carries a salary, payslip line, leave reason or document number.
  {
    file: "components/share/WhatsAppShareButton.jsx",
    find: `import { buildShareMessage, buildWhatsAppLink, canShare } from "@/lib/whatsapp";\n`,
    replace: `import { buildShareMessage, canShare } from "@/lib/whatsapp";\nimport DemoShareFooter from "@/demo/components/DemoShareFooter.jsx";\n`,
  },
  {
    file: "components/share/WhatsAppShareButton.jsx",
    find: `  const message = buildShareMessage(kind, draftLanguage, values);\n  const link = buildWhatsAppLink(phone, message);\n  if (!link) return null;`,
    replace: `  const message = buildShareMessage(kind, draftLanguage, values);\n  // The demo never opens WhatsApp and never builds a wa.me link.\n  if (!message) return null;`,
  },
  {
    file: "components/share/WhatsAppShareButton.jsx",
    find: `          footer={\n            <div className="flex justify-end gap-2">\n              <Button variant="secondary" onClick={() => setOpen(false)}>\n                {tr("Cancel")}\n              </Button>\n              <Button\n                as="a"\n                href={link}\n                target="_blank"\n                rel="noopener noreferrer"\n              >\n                {tr("Open WhatsApp")}\n              </Button>\n            </div>\n          }`,
    replace: `          footer={<DemoShareFooter message={message} onClose={() => setOpen(false)} />}`,
  },
  {
    file: "components/share/WhatsAppShareButton.jsx",
    find: `          description={tr(\n            "The message is only a notification. Salary, payslip lines, leave reasons, document numbers and passwords are never included."\n          )}`,
    replace: `          description={tr(\n            "The message is only a notification. Salary, payslip lines, leave reasons, document numbers and passwords are never included."\n          )}`,
  },

  /* ------------------------------------------- demo tools sentences */
  {
    file: "i18n/locales/en.json",
    find: `  "Demo tools": "Demo tools",\n`,
    replace: `  "Demo tools": "Demo tools",\n  "Sample data for a fictional company": "Sample data for a fictional company",\n  "Demo only. In the live system this opens WhatsApp.": "Demo only. In the live system this opens WhatsApp.",\n  "Copy message": "Copy message",\n  "Message copied": "Message copied",\n  "Could not copy the message": "Could not copy the message",\n`,
  },
  {
    file: "i18n/locales/ar.json",
    find: `  "Demo tools": "أدوات العرض التجريبي",\n`,
    replace: `  "Demo tools": "أدوات العرض التجريبي",\n  "Sample data for a fictional company": "بيانات تجريبية لشركة خيالية",\n  "Demo only. In the live system this opens WhatsApp.": "للعرض التجريبي فقط. في النظام الفعلي تُفتح واتساب.",\n  "Copy message": "نسخ الرسالة",\n  "Message copied": "تم نسخ الرسالة",\n  "Could not copy the message": "تعذّر نسخ الرسالة",\n`,
  },

];
