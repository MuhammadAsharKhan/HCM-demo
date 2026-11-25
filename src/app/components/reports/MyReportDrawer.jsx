import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import ErrorState from "@/components/ui/ErrorState";
import StatusPill from "@/components/ui/StatusBadge";
import Textarea from "@/components/ui/Textarea";
import { getMyReport, markMyReportSeen, replyToMyReport } from "@/api/reports.api";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import {
  REPORT_SEVERITY_LABELS,
  REPORT_SEVERITY_TONES,
  REPORT_STATUS_TONES,
  REPORT_TYPE_LABELS,
  REPORT_TYPE_TONES,
} from "@/lib/reports";
import ReportThread from "./ReportThread";
import { tr } from "@/i18n/translate";

const CLOSED = ["resolved", "wont_fix"];

export default function MyReportDrawer({
  reportId,
  onClose,
  onChanged,
  onSeen,
}) {
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [sending, setSending] = useState(false);
  const seenRef = useRef("");
  const { data, loading, error, reload, setData } = useResource(
    () => (reportId ? getMyReport(reportId) : Promise.resolve(null)),
    [reportId]
  );
  const report = data?.report;

  useEffect(() => {
    setReply("");
    setReplyError("");
  }, [report?.id]);

  // A closed drawer forgets which report it marked, so reopening the same
  // report after a new reply still clears the unread state.
  useEffect(() => {
    seenRef.current = "";
  }, [reportId]);

  useEffect(() => {
    if (!report || !report.hasUnseenReplies || seenRef.current === report.id) {
      return;
    }

    seenRef.current = report.id;
    markMyReportSeen(report.id)
      .then(() => {
        setData((previous) =>
          previous?.report
            ? {
                ...previous,
                report: { ...previous.report, hasUnseenReplies: false },
              }
            : previous
        );
        window.dispatchEvent(new Event("reports:changed"));
        onSeen?.();
      })
      .catch(() => {
        seenRef.current = "";
      });
  }, [onSeen, report, setData]);

  const handleReply = async (event) => {
    event.preventDefault();
    if (sending) return;
    const text = reply.trim();
    if (!text) {
      setReplyError("Write a reply first.");
      return;
    }

    setSending(true);
    setReplyError("");
    try {
      const result = await replyToMyReport(report.id, text);
      setData(result);
      setReply("");
      window.dispatchEvent(new Event("reports:changed"));
      onChanged?.();
      toast.success(tr("Reply sent"));
    } catch (failure) {
      setReplyError(getErrorMessage(failure));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      open={Boolean(reportId)}
      onClose={onClose}
      title={report?.reference || "Report"}
      description={report?.title}
      variant="drawer"
    >
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="skeleton h-6 w-1/2" />
          <div className="skeleton h-20 w-full" />
          <div className="skeleton h-28 w-full" />
          <span className="sr-only" role="status"> {tr("Loading report")} </span>
        </div>
      ) : error ? (
        <ErrorState
          title={tr("This report did not load")}
          message={error}
          onRetry={reload}
        />
      ) : report ? (
        <div className="space-y-5 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              tone={REPORT_STATUS_TONES[report.status]}
              status={report.status}
            >
              {report.status === "wont_fix"
                ? "Won't fix"
                : report.status.replaceAll("_", " ")}
            </StatusPill>
            <StatusPill
              tone={REPORT_TYPE_TONES[report.type]}
              status={report.type}
            >
              {tr(REPORT_TYPE_LABELS[report.type])}
            </StatusPill>
            <StatusPill
              tone={REPORT_SEVERITY_TONES[report.severity]}
              status={report.severity}
            >
              {tr(REPORT_SEVERITY_LABELS[report.severity])}
            </StatusPill>
            <span className="text-xs text-muted"> {tr("Sent")} {formatDateTime(report.createdAt)}
            </span>
          </div>

          <section>
            <h3 className="font-display text-sm font-semibold text-text"> {tr("What happened")} </h3>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-text-2">
              {report.description}
            </p>
          </section>

          {report.expectedResponse ? (
            <section className="rounded-control bg-mist px-3 py-2.5">
              <p className="text-xs font-semibold text-text">{tr("Expected response")}</p>
              <p className="mt-1 text-sm text-text-2">
                {report.expectedResponse}
                {report.expectedResponseAt
                  ? ` Target: ${formatDateTime(report.expectedResponseAt)}.`
                  : ""}
              </p>
            </section>
          ) : null}

          {report.stepsToReproduce ? (
            <section>
              <h3 className="font-display text-sm font-semibold text-text"> {tr("Steps to reproduce")} </h3>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-text-2">
                {report.stepsToReproduce}
              </p>
            </section>
          ) : null}

          <section className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-text"> {tr("Conversation")} </h3>
            <ReportThread
              messages={report.thread || []}
              perspective="reporter"
              emptyText="No replies yet. We will answer here."
            />
          </section>

          <form className="space-y-3 border-t border-line-soft pt-4" onSubmit={handleReply}>
            <Textarea
              label={tr("Reply")}
              value={reply}
              onChange={(event) => {
                setReply(event.target.value);
                setReplyError("");
              }}
              rows={3}
              maxLength={1000}
              disabled={!report.canReply || sending}
              error={replyError}
              hint={
                report.canReply
                  ? report.replyReopens
                    ? "Replying within 14 days reopens this report."
                    : "The platform team will see this message."
                  : "This report is closed. Start a new report if something else needs attention."
              }
            />
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs tabular-nums text-muted">
                {reply.length}/1000
              </p>
              <Button
                type="submit"
                size="sm"
                loading={sending}
                disabled={!report.canReply || !reply.trim()}
              > {tr("Send reply")} </Button>
            </div>
          </form>

          {CLOSED.includes(report.status) && !report.canReply ? (
            <p className="rounded-control bg-mist px-3 py-2 text-xs text-muted"> {tr("This report is closed. If it is still happening, send a new report.")} </p>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
