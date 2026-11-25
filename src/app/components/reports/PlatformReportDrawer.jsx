import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  ChevronDown,
  Image as ImageIcon,
} from "lucide-react";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import CopyButton from "@/components/ui/CopyButton";
import ErrorState from "@/components/ui/ErrorState";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import StatusPill from "@/components/ui/StatusBadge";
import Textarea from "@/components/ui/Textarea";
import {
  deletePlatformReport,
  getPlatformReport,
  getPlatformReportScreenshot,
  replyToPlatformReport,
  updatePlatformReport,
} from "@/api/platformReports.api";
import { useResource } from "@/hooks/useResource";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import {
  REPORT_PRIORITY_LABELS,
  REPORT_PRIORITY_OPTIONS,
  REPORT_PRIORITY_TONES,
  REPORT_ROLE_LABELS,
  REPORT_SEVERITY_LABELS,
  REPORT_SEVERITY_TONES,
  REPORT_STATUS_LABELS,
  REPORT_STATUS_OPTIONS,
  REPORT_STATUS_TONES,
  REPORT_SUPPORT_LEVEL_LABELS,
  REPORT_SUPPORT_LEVEL_OPTIONS,
  REPORT_SUPPORT_LEVEL_TONES,
  REPORT_TYPE_LABELS,
  REPORT_TYPE_TONES,
  reportDueLabel,
} from "@/lib/reports";
import ReportThread from "./ReportThread";
import { tr } from "@/i18n/translate";

const CLOSED = ["resolved", "wont_fix"];

const contextText = (context = {}) => {
  const lines = [
    `Page: ${context.route || "-"}`,
    `App version: ${context.appVersion || "-"}`,
    `Theme: ${context.theme || "-"}`,
    `Screen: ${context.viewport?.w || 0} x ${context.viewport?.h || 0}`,
    `Browser: ${context.userAgent || "-"}`,
    `Connection: ${context.online ? "Online" : "Offline"}`,
    `Time zone: ${context.timezone || "-"}`,
  ];

  lines.push("Recent errors:");
  if (!context.capturedErrors?.length) lines.push("- None");
  for (const entry of context.capturedErrors || []) {
    lines.push(
      `- ${entry.message || "Unknown error"}${entry.source ? ` (${entry.source})` : ""}`
    );
  }

  lines.push("Failed requests:");
  if (!context.failedRequests?.length) lines.push("- None");
  for (const entry of context.failedRequests || []) {
    lines.push(`- ${entry.method || "GET"} ${entry.path || "-"} (${entry.status})`);
  }

  return lines.join("\n");
};

const DetailRow = ({ label, children }) => (
  <div className="grid gap-0.5 py-2 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-3">
    <dt className="text-xs font-semibold text-muted">{label}</dt>
    <dd className="min-w-0 break-words text-xs text-text-2">{children}</dd>
  </div>
);

export default function PlatformReportDrawer({
  reportId,
  onClose,
  onChanged,
  onDeleted,
}) {
  const [busy, setBusy] = useState("");
  const [reply, setReply] = useState("");
  const [replyError, setReplyError] = useState("");
  const [note, setNote] = useState("");
  const [noteState, setNoteState] = useState("");
  const [technicalOpen, setTechnicalOpen] = useState(false);
  const [shotUrl, setShotUrl] = useState("");
  const [shotError, setShotError] = useState("");
  const [shotOpen, setShotOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const readRef = useRef("");
  const { data, loading, error, reload, setData } = useResource(
    () => (reportId ? getPlatformReport(reportId) : Promise.resolve(null)),
    [reportId]
  );
  const report = data?.report;
  const context = report?.context || {};

  useEffect(() => {
    setReply("");
    setReplyError("");
    setTechnicalOpen(false);
    setShotOpen(false);
    setDeleteOpen(false);
    setShotError("");
  }, [report?.id]);

  useEffect(() => {
    setNote(report?.internalNote || "");
    setNoteState("");
  }, [report?.id, report?.internalNote]);

  // Reopening the same report should refresh the badge and list again, even
  // when the previous visit already marked it read.
  useEffect(() => {
    readRef.current = "";
  }, [reportId]);

  useEffect(() => {
    if (!report || readRef.current === report.id) return;
    readRef.current = report.id;
    window.dispatchEvent(new Event("reports:changed"));
    onChanged?.();
  }, [onChanged, report]);

  useEffect(() => {
    if (!report?.screenshot) {
      setShotUrl("");
      return undefined;
    }

    let active = true;
    let objectUrl = "";
    setShotUrl("");
    setShotError("");

    getPlatformReportScreenshot(report.id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setShotUrl(objectUrl);
      })
      .catch(() => {
        if (active) setShotError("The screenshot did not load.");
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [report?.id, report?.screenshot?.size]);

  const patchReport = async (payload, message, key) => {
    if (!report || busy) return;
    setBusy(key);
    try {
      const result = await updatePlatformReport(report.id, payload);
      setData(result);
      toast.success(message);
      onChanged?.();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy("");
    }
  };

  const changeStatus = (status) => {
    if (!status || status === report.status) return;
    const message =
      status === "resolved"
        ? "Report marked resolved"
        : status === "wont_fix"
          ? "Report marked won't fix"
          : status === "new"
            ? "Report reopened"
            : "Report status updated";
    patchReport({ status }, message, "status");
  };

  const sendReply = async (setWaiting) => {
    if (busy) return;
    const text = reply.trim();
    if (!text) {
      setReplyError("Write a reply first.");
      return;
    }

    setBusy(setWaiting ? "reply-wait" : "reply");
    setReplyError("");
    try {
      const result = await replyToPlatformReport(report.id, {
        text,
        setWaiting,
      });
      setData(result);
      setReply("");
      toast.success(setWaiting ? "Reply sent and waiting for reporter" : "Reply sent");
      onChanged?.();
    } catch (failure) {
      setReplyError(getErrorMessage(failure));
    } finally {
      setBusy("");
    }
  };

  const saveNote = async () => {
    if (!report || noteState === "saving") return;
    if (note === (report.internalNote || "")) return;

    setNoteState("saving");
    try {
      const result = await updatePlatformReport(report.id, {
        internalNote: note,
      });
      setData(result);
      setNoteState("saved");
      onChanged?.();
    } catch (failure) {
      setNoteState("error");
      toast.error(getErrorMessage(failure));
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy("delete");
    try {
      await deletePlatformReport(report.id);
      setDeleteOpen(false);
      toast.success(tr("Report deleted"));
      onDeleted?.();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
      setBusy("");
    }
  };

  return (
    <>
      <Modal
        open={Boolean(reportId)}
        onClose={onClose}
        title={report?.reference || "Report"}
        description={report?.title}
        variant="drawer"
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <div className="skeleton h-6 w-2/3" />
            <div className="skeleton h-12 w-full" />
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
          <div className="space-y-6 pb-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill
                tone={REPORT_STATUS_TONES[report.status]}
                status={report.status}
              >
                {tr(REPORT_STATUS_LABELS[report.status])}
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
              <StatusPill
                tone={REPORT_PRIORITY_TONES[report.priority]}
                status={report.priority}
              >
                {tr(REPORT_PRIORITY_LABELS[report.priority])}
              </StatusPill>
              <StatusPill
                tone={REPORT_SUPPORT_LEVEL_TONES[report.supportLevel]}
                status={report.supportLevel}
              >
                {tr(REPORT_SUPPORT_LEVEL_LABELS[report.supportLevel])}
              </StatusPill>
              <span className="text-xs text-muted"> {tr("Sent")} {formatDateTime(report.createdAt)}
              </span>
            </div>

            <div className="rounded-card border border-line bg-mist p-3">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted"> {tr("First-response target")} </p>
              <p
                className={cn(
                  "mt-1 text-sm font-semibold",
                  report.isOverdue ? "text-danger" : "text-text"
                )}
              >
                {reportDueLabel(report)}
              </p>
              <p className="mt-1 text-xs text-muted">
                {report.firstResponseDueAt
                  ? `Target ${formatDateTime(report.firstResponseDueAt)}. This is a target, not a guarantee.`
                  : "No first-response target is set."}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Select
                label={tr("Status")}
                value={report.status}
                onChange={(event) => changeStatus(event.target.value)}
                disabled={Boolean(busy)}
              >
                {REPORT_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>

              <Select
                label={tr("Priority")}
                value={report.priority}
                onChange={(event) =>
                  patchReport(
                    { priority: event.target.value },
                    "Priority updated",
                    "priority"
                  )
                }
                disabled={Boolean(busy)}
              >
                {REPORT_PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>

              <Select
                label={tr("Support level")}
                value={report.supportLevel}
                onChange={(event) =>
                  patchReport(
                    { supportLevel: event.target.value },
                    "Support level updated",
                    "supportLevel"
                  )
                }
                disabled={Boolean(busy)}
              >
                {REPORT_SUPPORT_LEVEL_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>

            <section className="rounded-card bg-mist p-3.5">
              <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted"> {tr("Reporter")} </p>
              <p className="mt-1 font-display text-sm font-semibold text-text">
                {report.reporterName}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {tr(REPORT_ROLE_LABELS[report.reporterRole] || report.reporterRole)}
                {context.timezone ? ` · ${context.timezone}` : ""}
              </p>
            </section>

            <section>
              <h3 className="font-display text-sm font-semibold text-text"> {tr("What happened")} </h3>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-text-2">
                {report.description}
              </p>
            </section>

            {report.stepsToReproduce ? (
              <section>
                <h3 className="font-display text-sm font-semibold text-text"> {tr("Steps to reproduce")} </h3>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-text-2">
                  {report.stepsToReproduce}
                </p>
              </section>
            ) : null}

            <section className="rounded-card border border-line">
              <button
                type="button"
                onClick={() => setTechnicalOpen((previous) => !previous)}
                aria-expanded={technicalOpen}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-start"
              >
                <span className="font-display text-sm font-semibold text-text"> {tr("Technical details")} </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted transition-transform",
                    technicalOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              {technicalOpen ? (
                <div className="border-t border-line-soft px-3 pb-3 pt-2">
                  <div className="flex justify-end">
                    <CopyButton
                      value={contextText(context)}
                      label={tr("Copy as text")}
                      showLabel
                      announce
                    />
                  </div>
                  <dl className="divide-y divide-line-soft">
                    <DetailRow label={tr("Page")}>{context.route || "-"}</DetailRow>
                    <DetailRow label={tr("App version")}>
                      {context.appVersion || "-"}
                    </DetailRow>
                    <DetailRow label={tr("Theme")}>{context.theme || "-"}</DetailRow>
                    <DetailRow label={tr("Screen")}>
                      {context.viewport?.w || 0} × {context.viewport?.h || 0}
                    </DetailRow>
                    <DetailRow label={tr("Browser")}>
                      {context.userAgent || "-"}
                    </DetailRow>
                    <DetailRow label={tr("Connection")}>
                      {context.online ? "Online" : "Offline"}
                    </DetailRow>
                    <DetailRow label={tr("Time zone")}>
                      {context.timezone || "-"}
                    </DetailRow>
                    <DetailRow label={tr("Recent errors")}>
                      {context.capturedErrors?.length ? (
                        <ul className="space-y-1">
                          {context.capturedErrors.map((entry, index) => (
                            <li key={`${entry.time}-${index}`}>
                              {entry.message || "Unknown error"}
                              {entry.source ? ` (${entry.source})` : ""}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "None"
                      )}
                    </DetailRow>
                    <DetailRow label={tr("Failed requests")}>
                      {context.failedRequests?.length ? (
                        <ul className="space-y-1">
                          {context.failedRequests.map((entry, index) => (
                            <li key={`${entry.time}-${index}`}>
                              {entry.method || "GET"} {entry.path || "-"} (
                              {entry.status})
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "None"
                      )}
                    </DetailRow>
                  </dl>
                </div>
              ) : null}
            </section>

            {report.screenshot ? (
              <section>
                <h3 className="font-display text-sm font-semibold text-text"> {tr("Screenshot")} </h3>
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => shotUrl && setShotOpen(true)}
                    disabled={!shotUrl}
                    aria-label={tr("Open screenshot larger")}
                    className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-control border border-line bg-surface-sunken"
                  >
                    {shotUrl ? (
                      <img
                        src={shotUrl}
                        alt={tr("Attached screenshot")}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="px-1 text-center text-[11px] text-muted">
                        {shotError || "Loading"}
                      </span>
                    )}
                  </button>
                  <div className="min-w-0 text-xs text-muted">
                    <p className="flex items-center gap-1.5 font-medium text-text-2">
                      <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" /> {tr("Attached image")} </p>
                    <p className="mt-1">
                      {Math.max(1, Math.ceil(report.screenshot.size / 1024))} {tr("KB")} </p>
                  </div>
                </div>
              </section>
            ) : null}

            <section className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-text"> {tr("Conversation")} </h3>
              <ReportThread
                messages={report.thread || []}
                perspective="superadmin"
                timeZone={context.timezone}
                emptyText="No replies yet."
              />
            </section>

            <section className="space-y-3 border-t border-line-soft pt-4">
              <Textarea
                label={tr("Reply to reporter")}
                value={reply}
                onChange={(event) => {
                  setReply(event.target.value);
                  setReplyError("");
                }}
                rows={3}
                maxLength={1000}
                error={replyError}
                disabled={Boolean(busy)}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs tabular-nums text-muted">
                  {reply.length}/1000
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    loading={busy === "reply"}
                    disabled={Boolean(busy) || !reply.trim()}
                    onClick={() => sendReply(false)}
                  > {tr("Send reply")} </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === "reply-wait"}
                    disabled={Boolean(busy) || !reply.trim()}
                    onClick={() => sendReply(true)}
                  > {tr("Reply and mark as waiting")} </Button>
                </div>
              </div>
            </section>

            <section className="space-y-2 border-t border-line-soft pt-4">
              <Textarea
                label={tr("Internal note")}
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteState("");
                }}
                onBlur={saveNote}
                rows={3}
                maxLength={2000}
                hint="Only you can see this."
              />
              <div className="flex items-center justify-between gap-2 text-xs text-muted">
                <span>
                  {noteState === "saving"
                    ? "Saving"
                    : noteState === "saved"
                      ? "Saved"
                      : noteState === "error"
                        ? "Could not save. Try again."
                        : "Saves when you leave the field."}
                </span>
                <span className="tabular-nums">{note.length}/2000</span>
              </div>
            </section>

            <section className="flex flex-wrap gap-2 border-t border-line-soft pt-4">
              {!CLOSED.includes(report.status) ? (
                <>
                  <Button
                    size="sm"
                    variant="success"
                    onClick={() => changeStatus("resolved")}
                    disabled={Boolean(busy)}
                  > {tr("Mark resolved")} </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => changeStatus("wont_fix")}
                    disabled={Boolean(busy)}
                  > {tr("Won't fix")} </Button>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => changeStatus("new")}
                  disabled={Boolean(busy)}
                > {tr("Reopen")} </Button>
              )}
              <Button
                size="sm"
                variant="danger"
                onClick={() => setDeleteOpen(true)}
                disabled={Boolean(busy)}
              > {tr("Delete")} </Button>
            </section>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={shotOpen}
        onClose={() => setShotOpen(false)}
        title={tr("Screenshot")}
        className="max-w-4xl"
      >
        {shotUrl ? (
          <img
            src={shotUrl}
            alt={`Screenshot attached to ${report?.reference || "report"}`}
            className="mx-auto max-h-[70vh] w-auto max-w-full object-contain"
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={remove}
        title={tr("Delete this report?")}
        description={`${report?.reference || "This report"} and its conversation will be removed.`}
        confirmLabel="Delete report"
        loading={busy === "delete"}
      />
    </>
  );
}
