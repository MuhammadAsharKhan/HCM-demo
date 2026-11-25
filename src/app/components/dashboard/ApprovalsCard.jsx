import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, X } from "lucide-react";
import toast from "react-hot-toast";
import Avatar from "@/components/ui/Avatar";
import Card from "@/components/ui/Card";
import LeaveDecisionModal from "@/components/leave/LeaveDecisionModal";
import { decideLeave } from "@/api/leave.api";
import { getErrorMessage } from "@/lib/errors";
import { formatShortDateRange } from "@/lib/format";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import { tr } from "@/i18n/translate";

export default function ApprovalsCard({
  requests = [],
  total,
  loading = false,
  onDecided,
}) {
  const [dismissed, setDismissed] = useState(() => new Set());
  const [busyId, setBusyId] = useState(null);
  const [rejecting, setRejecting] = useState(null);

  const rows = requests.filter((request) => !dismissed.has(request.id));
  const waiting = Math.max(0, (Number(total) || 0) - dismissed.size);

  const remove = (id) => {
    setDismissed((current) => new Set(current).add(id));
  };

  const refreshLeaveBadge = () =>
    window.dispatchEvent(new Event("leave:changed"));

  const approve = async (request) => {
    if (busyId) return;

    // Remove the row immediately. A failed request puts it back where it was,
    // so the card never claims a decision that the server did not save.
    remove(request.id);
    setBusyId(request.id);

    try {
      await decideLeave(request.id, { decision: "approve" });
      toast.success(`${request.employeeName}'s request approved`);
      refreshLeaveBadge();
      onDecided?.();
    } catch (failure) {
      setDismissed((current) => {
        const restored = new Set(current);
        restored.delete(request.id);
        return restored;
      });
      toast.error(getErrorMessage(failure));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejected = (request) => {
    remove(request.id);
    setRejecting(null);
    toast.success(`${request.employeeName}'s request rejected`);
    refreshLeaveBadge();
    onDecided?.();
  };

  return (
    <>
      <Card className="min-w-0">
        <div className="flex items-start justify-between gap-4 px-5 pt-[18px]">
          <div>
            <h2 className="text-[15.5px] font-[650] tracking-[-0.005em]"> {tr("Needs your approval")} </h2>
            <p className="mt-0.5 text-[13.5px] text-muted">
              {loading
                ? tr("Loading requests")
                : tr(
                    waiting === 1
                      ? "{count} leave request"
                      : "{count} leave requests",
                    { count: waiting }
                  )}
            </p>
          </div>
          <Link
            to="/leave/requests"
            className="inline-flex min-h-11 shrink-0 items-center text-[13.5px] font-semibold text-link no-underline hover:underline"
          > {tr("See all")} </Link>
        </div>

        {loading ? (
          <div className="space-y-3 px-5 py-5" aria-busy="true">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="skeleton h-[34px] w-[34px] rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3.5 w-2/3" />
                  <div className="skeleton h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {!loading && rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted"> {tr("No requests waiting. Nice work.")} </p>
        ) : null}

        {!loading && rows.length > 0 ? (
          <ul className="px-5 pb-1.5 pt-2">
            {rows.slice(0, 4).map((request) => (
              <li
                key={request.id}
                className="flex items-center gap-3 border-t border-line py-[13px] first:border-t-0"
              >
                <Avatar name={request.employeeName} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-text">
                    {request.employeeName}
                  </p>
                  <p className="truncate text-[13px] text-muted">
                    {leaveTypeLabel(request.leaveTypeCode, request.leaveTypeName)},{" "}
                    {formatShortDateRange(request.startDate, request.endDate)}
                  </p>
                </div>
                <span className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    aria-label={tr("Approve {name}'s request", { name: request.employeeName })}
                    disabled={busyId === request.id}
                    onClick={() => approve(request)}
                    className="grid h-10 w-10 place-items-center rounded-[8px] border border-line-strong text-muted transition-colors hover:border-transparent hover:bg-success-soft hover:text-success disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={tr("Reject {name}'s request", { name: request.employeeName })}
                    onClick={() => setRejecting(request)}
                    className="grid h-10 w-10 place-items-center rounded-[8px] border border-line-strong text-muted transition-colors hover:border-transparent hover:bg-danger-soft hover:text-danger"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <LeaveDecisionModal
        open={Boolean(rejecting)}
        request={rejecting}
        decision="reject"
        onClose={() => setRejecting(null)}
        onDecided={() => handleRejected(rejecting)}
      />
    </>
  );
}
