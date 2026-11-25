import { useState } from "react";
import { ShieldCheck, UserRound, Users } from "lucide-react";
import { demoRoleEmails } from "@/demo/demoMode.js";
import { useAuth } from "@/hooks/useAuth";
import { useMountedRef } from "@/hooks/useMountedRef";
import { getErrorMessage } from "@/lib/errors";
import { tr } from "@/i18n/translate";

const ROLES = [
  {
    role: "admin",
    label: "Admin",
    description: "Company settings, people, payroll and audit",
    icon: ShieldCheck,
  },
  {
    role: "hr",
    label: "HR",
    description: "Employees, attendance, leave and payroll runs",
    icon: Users,
  },
  {
    role: "employee",
    label: "Employee",
    description: "Own attendance, leave, payslips and profile",
    icon: UserRound,
  },
];

// One click signs in with the demo account for that role. There is no password
// because there is no server to check it against.
export default function DemoRolePicker({ onSignedIn }) {
  const { login } = useAuth();
  const mountedRef = useMountedRef();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const signIn = async (role) => {
    if (busy) return;
    setBusy(role);
    setError("");
    try {
      const session = await login({
        email: demoRoleEmails()[role],
        password: "demo-only-no-password",
      });
      if (mountedRef.current) onSignedIn(session);
    } catch (failure) {
      if (mountedRef.current) setError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setBusy("");
    }
  };

  return (
    <div className="mt-6 grid w-full min-w-0 gap-2.5">
      {ROLES.map(({ role, label, description, icon: Icon }) => (
        <button
          key={role}
          type="button"
          data-demo-role={role}
          onClick={() => signIn(role)}
          disabled={Boolean(busy)}
          className="flex min-h-[68px] w-full min-w-0 items-center gap-3 overflow-hidden rounded-control border border-line bg-surface px-4 py-3 text-start transition-colors hover:border-line-strong hover:bg-hover disabled:opacity-60"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-primary-soft text-primary">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold leading-tight text-text">
              {busy === role ? tr("Signing in…") : tr(label)}
            </span>
            <span className="mt-0.5 block break-words text-[12.5px] leading-snug text-muted">
              {tr(description)}
            </span>
          </span>
        </button>
      ))}

      {error ? (
        <p role="alert" className="mt-1 rounded-control bg-danger-soft px-3 py-2 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
