import Button from "@/components/ui/Button";
import CopyButton from "@/components/ui/CopyButton";
import Modal from "@/components/ui/Modal";
import WhatsAppShareButton from "@/components/share/WhatsAppShareButton";
import { tr } from "@/i18n/translate";

export default function TemporaryPasswordModal({
  open,
  onClose,
  title = "Temporary password",
  accountName,
  password,
  phone,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={
        accountName
          ? `Share this password with ${accountName}. It is shown once.`
          : "Share this password with the person. It is shown once."
      }
      footer={
        <Button variant="secondary" onClick={onClose}> {tr("Done")} </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-2">
          <code className="flex-1 break-all font-mono text-sm">{password}</code>
          <CopyButton value={password} label={tr("Copy temporary password")} announce />
        </div>

        <p className="text-xs text-muted"> {tr("The account must change this password at the first sign in. Closing this dialog removes the password from this screen.")} </p>

        {phone ? (
          <div className="space-y-2 border-t border-line-soft pt-3">
            <p className="text-xs text-muted">
              {tr(
                "Send the sign-in link on WhatsApp. The password is never part of the message."
              )}
            </p>
            <WhatsAppShareButton
              kind="invitation"
              phone={phone}
              values={{ url: `${window.location.origin}/login` }}
            />
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
