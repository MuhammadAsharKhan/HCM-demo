import { useState } from "react";
import Button from "@/components/ui/Button";
import FormError from "@/components/ui/FormError";
import Modal from "@/components/ui/Modal";
import Textarea from "@/components/ui/Textarea";
import LeaveAttachmentButton from "@/components/leave/LeaveAttachmentButton";
import { decideLeave } from "@/api/leave.api";
import { useMountedRef } from "@/hooks/useMountedRef";
import { getErrorMessage } from "@/lib/errors";
import { formatDateRange } from "@/lib/format";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import { tr } from "@/i18n/translate";

const Row = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 border-b border-line py-2 last:border-b-0">
    <span className="text-sm text-muted">{label}</span>
    <span className="text-end text-sm">{value}</span>
  </div>
);

export default function LeaveDecisionModal({ open, request, decision, onClose, onDecided }) {
  const mountedRef = useMountedRef();
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const rejecting = decision === "reject";

  const close = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = async () => {
    if (saving) return;
    if (rejecting && !comment.trim()) {
      setError("A comment is required to reject a leave request");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const result = await decideLeave(request.id, {
        decision,
        comment: comment.trim() || undefined,
      });
      if (!mountedRef.current) return;
      onDecided(result);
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
      title={rejecting ? tr("Reject leave") : tr("Approve leave")}
      description={
        request
          ? `${request.employeeName || "Employee"} · ${leaveTypeLabel(request.leaveTypeCode, request.leaveTypeName)}`
          : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}> {tr("Cancel")} </Button>
          <Button
            variant={rejecting ? "danger" : "primary"}
            onClick={handleSubmit}
            loading={saving}
          >
            {rejecting ? tr("Reject") : tr("Approve")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Row
            label={tr("Dates")}
            value={request ? formatDateRange(request.startDate, request.endDate) : "-"}
          />
          <Row label={tr("Working days")} value={request?.days ?? "-"} />
          <Row
            label={tr("Duration")}
            value={
              request?.duration === "half_day"
                ? tr("Half day")
                : request?.duration === "hours"
                  ? tr("{count} hour(s)", { count: request.hours })
                  : tr("Full day")
            }
          />
          <Row label={tr("Reason")} value={request?.reason || "-"} />
          {request?.hasAttachment ? (
            <Row label={tr("Attachment")} value={<LeaveAttachmentButton request={request} />} />
          ) : null}
        </div>

        <Textarea
          label={tr("Comment")}
          rows={3}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
            setError("");
          }}
          hint={
            rejecting
              ? tr("Required. The employee reads this in the notification.")
              : tr("Optional. The employee reads this in the notification.")
          }
        />

        <FormError>{error}</FormError>
      </div>
    </Modal>
  );
}
