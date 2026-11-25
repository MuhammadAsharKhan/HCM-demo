import { Sparkles } from "lucide-react";
import useIsPhone from "@/hooks/useIsPhone";
import { tr } from "@/i18n/translate";

/** A phone-only floating launcher; the desktop button lives in the top bar. */
export default function AssistantLauncher({ onClick }) {
  const isPhone = useIsPhone();
  if (!isPhone) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={tr("Open the assistant")}
      className="fixed end-4 z-30 flex h-14 w-14 items-center justify-center rounded-full border border-line-strong bg-surface text-primary active:scale-95"
      style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
    >
      <Sparkles className="h-6 w-6" strokeWidth={1.7} aria-hidden="true" />
    </button>
  );
}
