import { useEffect, useState } from "react";
import { Info, X } from "lucide-react";
import {
  DEMO_MODE,
  dismissDemoHint,
  isDemoHintDismissed,
} from "@/demo/demoMode.js";
import { ROLE_LABELS } from "@/config/menus";
import { useAuth } from "@/hooks/useAuth";
import { tr } from "@/i18n/translate";

// A small, one-time note after the role is chosen. Dismissing it writes a flag
// for that role, so it never comes back.
export default function DemoHint() {
  const { user } = useAuth();
  const role = user?.role ?? "";
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!DEMO_MODE || !role) {
      setVisible(false);
      return;
    }
    setVisible(!isDemoHintDismissed(role));
  }, [role]);

  if (!DEMO_MODE || !visible || !role) return null;

  const dismiss = () => {
    dismissDemoHint(role);
    setVisible(false);
  };

  return (
    <div
      data-demo-hint=""
      className="mb-4 flex items-start gap-2 rounded-control border border-line bg-primary-soft/70 px-3 py-2 text-[12.5px] leading-snug text-text-2"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        {tr(
          "You are viewing the demo as {role}. Switch role from the profile menu.",
          { role: tr(ROLE_LABELS[role] || "Member") }
        )}
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label={tr("Dismiss")}
        title={tr("Dismiss")}
        className="-my-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-pill text-muted hover:bg-hover hover:text-text"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
