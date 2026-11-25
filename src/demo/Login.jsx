import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import DemoRolePicker from "@/components/demo/DemoRolePicker";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useI18n } from "@/i18n/I18nProvider";
import { DEMO_REGION_COMPANIES, readDemoRegion } from "@/demo/demoMode.js";
import { tr } from "@/i18n/translate";

// The demo sign-in: three role buttons, no e-mail field, no password, because
// there is no server to check one against. It replaces the real page through
// the `@/pages/Login` alias in vite.config.js.
export default function Login() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const region = readDemoRegion();
  const company = DEMO_REGION_COMPANIES[region] ?? DEMO_REGION_COMPANIES.west;

  useDocumentTitle(t("login.title"));

  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
        {tr("Demo")}
      </p>
      <h1 className="mt-1 font-display text-[26px] font-semibold leading-tight text-text">
        {tr("Sign in as")}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {tr("A sample company, filled with fictional people and payroll. Pick a role to explore it.")}
      </p>
      <p
        data-demo-company=""
        className="mt-3 rounded-control bg-surface-sunken px-3 py-2 text-[12.5px] font-medium text-text-2"
      >
        {company}
      </p>

      <DemoRolePicker
        onSignedIn={() => {
          toast.success(t("login.signedIn"));
          navigate("/dashboard", { replace: true });
        }}
      />

      <p className="mt-6 text-center text-xs leading-relaxed text-muted">
        {tr("Nothing you type is sent anywhere or kept after you reset the demo.")}
      </p>
    </div>
  );
}
