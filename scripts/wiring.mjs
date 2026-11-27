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
// silent drift is impossible.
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
    replace: `      <PayrollSupportBanner />\n\n      <SampleDownloads\n        downloads={[\n          {\n            label: tr("Payroll summary CSV"),\n            load: () =>\n              payslips.length ? downloadPayrollSummary(run.id, run.month) : null,\n          },\n          ...(run.currency === "AED"\n            ? [\n                {\n                  label: tr("Sample bank transfer file (illustrative format)"),\n                  load: () =>\n                    payslips.length ? downloadBankTransferSample(run.id, run.month) : null,\n                },\n              ]\n            : []),\n        ]}\n      />\n\n      {isDraft && isHr ? (`,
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

  /* ------------------------------------------ sample bank file by region */
  // MAIN shows the sample bank file only for an AED company. The demo starts
  // every company in USD, and this file belongs to the Gulf story, so the mock
  // marks the run instead of the screen hard-coding a currency.
  {
    file: "pages/PayrollRun.jsx",
    find: `          ...(run.currency === "AED"`,
    replace: `          ...(run.demoBankTransfer`,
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
];
