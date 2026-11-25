import { useEffect, useRef } from "react";
import Button from "./Button";
import Modal from "./Modal";
import { tr } from "@/i18n/translate";

/**
 * Destructive actions use the danger button, and focus lands on Cancel so a
 * stray Enter does not delete anything.
 */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  loading = false,
  error,
  tone = "danger",
  className,
  ...props
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => cancelRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      {...props}
      title={title}
      description={description}
      intent={tone === "danger" ? "danger" : "info"}
      className={className}
      footer={
        <>
          <Button
            ref={cancelRef}
            variant="secondary"
            onClick={onClose}
            disabled={loading}
          >
            {tr(cancelLabel)}
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
          >
            {tr(confirmLabel)}
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        <p className="text-sm text-text-2"> {tr("This action cannot be undone.")} </p>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
