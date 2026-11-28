import { useState } from "react";
import { X } from "lucide-react";
import { DEMO_BANNER_KEY, DEMO_MODE } from "@/demo/demoMode.js";
import { tr } from "@/i18n/translate.js";

const readDismissed = () => {
  try {
    return window.sessionStorage.getItem(DEMO_BANNER_KEY) === "1";
  } catch {
    return false;
  }
};

// One slim line at the very top of every demo page. It sits in normal flow, so
// it never covers the page or the sticky header, and it stays dismissed for the
// rest of the browser session.
export default function DemoBanner() {
  const [dismissed, setDismissed] = useState(readDismissed);

  if (!DEMO_MODE || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DEMO_BANNER_KEY, "1");
    } catch {
      // The banner is hidden for this page even when storage is blocked.
    }
  };

  return (
    <div
      role="status"
      data-demo-banner=""
      className="relative z-20 flex min-h-0 items-center justify-center gap-1.5 border-b border-line bg-primary-soft px-2 py-1 text-center text-[10.5px] font-medium leading-tight text-text-2 sm:gap-2 sm:px-4 sm:text-[12px]"
    >
      <span className="min-w-0 truncate">
        {tr(
          "People Workspace demo with sample data. Nothing you enter is saved on a server."
        )}
      </span>
      <button
        type="button"
        onClick={dismiss}
        aria-label={tr("Dismiss")}
        title={tr("Dismiss")}
        className="-my-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-pill text-muted hover:bg-hover hover:text-text"
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  );
}
