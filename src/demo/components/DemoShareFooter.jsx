import { useState } from "react";
import toast from "react-hot-toast";
import { Copy } from "lucide-react";
import Button from "@/components/ui/Button";
import { tr } from "@/i18n/translate";

// The demo's share dialog never opens WhatsApp and never builds a wa.me link.
// It shows the exact prepared message, copies it, and says what the live
// system does instead. The message text is the same neutral notification the
// product sends: no salary, payslip line, leave reason or document number.
export default function DemoShareFooter({ message, onClose }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      toast.success(tr("Message copied"));
    } catch {
      toast.error(tr("Could not copy the message"));
    }
  };

  return (
    <div className="space-y-3">
      <p className="rounded-control bg-primary-soft px-3 py-2 text-[12.5px] font-medium text-text-2">
        {tr("Demo only. In the live system this opens WhatsApp.")}
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          {tr("Cancel")}
        </Button>
        <Button onClick={copy}>
          <Copy className="h-4 w-4" aria-hidden="true" />
          {copied ? tr("Message copied") : tr("Copy message")}
        </Button>
      </div>
    </div>
  );
}
