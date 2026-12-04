import { useState } from "react";
import { MessageCircle } from "lucide-react";
import Button from "@/components/ui/Button";
import Sheet from "@/components/ui/Sheet";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { tr } from "@/i18n/translate";
import { buildShareMessage, canShare } from "@/lib/whatsapp";
import DemoShareFooter from "@/demo/components/DemoShareFooter.jsx";

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "ar", label: "Arabic" },
];

/**
 * Opens a dialog with a localized message and a wa.me link. The message contains
 * only the neutral notification text: never a salary, payslip line, leave
 * reason, document number or password. Hidden when the person has no usable
 * phone number or the viewer's role cannot send this notification.
 */
export default function WhatsAppShareButton({ kind, phone, values = {} }) {
  const { user } = useAuth();
  const { language } = useI18n();
  const [open, setOpen] = useState(false);
  const [draftLanguage, setDraftLanguage] = useState(
    language === "ar" ? "ar" : "en"
  );

  if (!canShare(kind, user?.role)) return null;

  const message = buildShareMessage(kind, draftLanguage, values);
  // The demo never opens WhatsApp and never builds a wa.me link.
  if (!message) return null;

  const start = () => {
    setDraftLanguage(language === "ar" ? "ar" : "en");
    setOpen(true);
  };

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        onClick={(event) => {
          // Inside a clickable table row this must not also open the row.
          event.stopPropagation();
          start();
        }}
        aria-label={tr("Share on WhatsApp")}
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        {tr("Share on WhatsApp")}
      </Button>

      {open ? (
        <Sheet
          open
          onClose={() => setOpen(false)}
          title={tr("Share a notification")}
          description={tr(
            "The message is only a notification. Salary, payslip lines, leave reasons, document numbers and passwords are never included."
          )}
          footer={<DemoShareFooter message={message} onClose={() => setOpen(false)} />}
        >
          <div className="space-y-4 py-2">
            <div>
              <p className="mb-2 text-[12.5px] font-medium text-text">
                {tr("Message language")}
              </p>
              <div className="flex gap-2" role="group" aria-label={tr("Message language")}>
                {LANGUAGES.map((option) => (
                  <Button
                    key={option.value}
                    size="sm"
                    variant={
                      draftLanguage === option.value ? "primary" : "secondary"
                    }
                    aria-pressed={draftLanguage === option.value}
                    onClick={() => setDraftLanguage(option.value)}
                  >
                    {tr(option.label)}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[12.5px] font-medium text-text">
                {tr("Message preview")}
              </p>
              <p
                dir={draftLanguage === "ar" ? "rtl" : "ltr"}
                className="rounded-control border border-line bg-surface px-3 py-2 text-sm text-text-2"
              >
                {message}
              </p>
            </div>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
