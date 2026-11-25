import { useState } from "react";
import Button from "@/components/ui/Button";
import FormError from "@/components/ui/FormError";
import Modal from "@/components/ui/Modal";
import Textarea from "@/components/ui/Textarea";
import { reviewAttendance } from "@/api/attendance.api";
import { useMountedRef } from "@/hooks/useMountedRef";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { formatClock } from "@/lib/time";
import { tr } from "@/i18n/translate";

export default function AttendanceReviewModal({
  open,
  row,
  decision,
  onClose,
  onReviewed,
}) {
  const timeZone = useCompanyTimeZone();
  const mountedRef = useMountedRef();
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const rejecting = decision === "reject";

  const close = () => {
    if (!saving) onClose();
  };

  const submit = async () => {
    if (saving) return;
    if (rejecting && !comment.trim()) {
      setError("Add a short reason before rejecting this check-in");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const result = await reviewAttendance(row.recordId, {
        decision,
        comment: comment.trim() || undefined,
      });
      if (!mountedRef.current) return;
      onReviewed(result);
    } catch (failure) {
      if (!mountedRef.current) return;
      setError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={rejecting ? "Reject camera check-in" : "Accept camera check-in"}
      description={
        row
          ? `${row.name} · ${formatDate(row.date)} · ${formatClock(
              row.checkIn,
              timeZone
            )}`
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}> {tr("Cancel")} </Button>
          <Button
            variant={rejecting ? "danger" : "primary"}
            onClick={submit}
            loading={saving}
          >
            {rejecting ? "Reject check-in" : "Accept check-in"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">
          {rejecting
            ? "A rejected check-in is excluded from payroll and attendance rates. The employee is notified."
            : "The check-in stays in payroll and attendance rates. The employee is notified."}
        </p>
        <Textarea
          label={rejecting ? "Reason" : "Comment (optional)"}
          rows={3}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
            setError("");
          }}
          hint={
            rejecting
              ? "Required. The employee sees this in the notification."
              : "The employee sees this in the notification."
          }
        />
        <FormError>{error}</FormError>
      </div>
    </Modal>
  );
}
