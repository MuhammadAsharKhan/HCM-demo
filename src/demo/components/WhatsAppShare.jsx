import { MessageCircle } from "lucide-react";
import { whatsAppLinkFor } from "@/demo/opsShare.js";
import { tr } from "@/i18n/translate";

// A WhatsApp button builds a link and opens it; the demo never calls WhatsApp.
// The number is left out on purpose, so WhatsApp asks the sender to pick a chat.
export default function WhatsAppShare({ text, label, className = "" }) {
  if (!text) return null;
  return (
    <a
      href={whatsAppLinkFor(text)}
      target="_blank"
      rel="noreferrer"
      aria-label={tr(label ?? "Share on WhatsApp")}
      title={tr(label ?? "Share on WhatsApp")}
      className={`inline-flex h-9 items-center gap-1.5 rounded-control border border-line-strong bg-surface px-2.5 text-[12.5px] font-semibold text-text-2 no-underline transition-colors hover:bg-hover hover:text-text ${className}`}
    >
      <MessageCircle className="h-4 w-4 text-success" aria-hidden="true" />
      {tr("Share")}
    </a>
  );
}
