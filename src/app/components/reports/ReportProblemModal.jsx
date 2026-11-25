import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  ChevronDown,
  ImagePlus,
  X,
} from "lucide-react";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import SegmentedControl from "@/components/ui/SegmentedControl";
import Textarea from "@/components/ui/Textarea";
import { createReport } from "@/api/reports.api";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import {
  buildReportContext,
  readProblemContext,
} from "@/lib/problemContext";
import {
  REPORT_SEVERITY_OPTIONS,
  REPORT_TYPE_OPTIONS,
} from "@/lib/reports";
import {
  buildReportPayload,
  hasReportContent,
  reportDraftFrom,
  SCREENSHOT_MAX_BYTES,
  validateReportDraft,
  validateScreenshot,
} from "@/lib/reportForm";
import { tr } from "@/i18n/translate";

const FIELD_LIMITS = { title: 120, description: 2000, steps: 1000 };

const fileName = (file) => {
  if (!file) return "";
  return `${file.name} · ${Math.max(1, Math.ceil(file.size / 1024))} KB`;
};

const TechnicalRow = ({ label, children }) => (
  <div className="grid gap-0.5 py-2 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-3">
    <dt className="text-xs font-semibold text-muted">{label}</dt>
    <dd className="min-w-0 text-xs text-text-2">{children}</dd>
  </div>
);

export default function ReportProblemModal({
  open,
  initialDraft,
  onClose,
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const fileRef = useRef(null);
  const [draft, setDraft] = useState(() => reportDraftFrom(initialDraft));
  const [screenshot, setScreenshot] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [screenshotError, setScreenshotError] = useState("");
  const [includeTechnical, setIncludeTechnical] = useState(true);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [technicalOpen, setTechnicalOpen] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [created, setCreated] = useState(null);
  const [discardOpen, setDiscardOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    setDraft(reportDraftFrom(initialDraft));
    setScreenshot(null);
    setScreenshotError("");
    setIncludeTechnical(true);
    setStepsOpen(Boolean(initialDraft?.stepsToReproduce));
    setTechnicalOpen(false);
    setTouched({});
    setSubmitting(false);
    setServerError("");
    setCreated(null);
    setDiscardOpen(false);
  }, [open, initialDraft]);

  useEffect(() => {
    if (!screenshot) {
      setPreviewUrl("");
      return undefined;
    }

    const url = URL.createObjectURL(screenshot);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshot]);

  const errors = validateReportDraft(draft);
  const visibleErrors = Object.fromEntries(
    Object.entries(errors).filter(([field]) => touched[field])
  );
  const formValid = Object.keys(errors).length === 0 && !screenshotError;
  const technical = buildReportContext({
    route: pathname,
    includeTechnical: true,
    extraError: draft.errorMessage,
  });

  const update = (field) => (event) => {
    const value = event.target.value;
    setDraft((previous) => ({ ...previous, [field]: value }));
  };

  const markTouched = (field) => () =>
    setTouched((previous) => ({ ...previous, [field]: true }));

  const chooseFile = (event) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;

    const message = validateScreenshot(file);
    if (message) {
      setScreenshot(null);
      setScreenshotError(message);
      event.target.value = "";
      return;
    }

    setScreenshot(file);
    setScreenshotError("");
    event.target.value = "";
  };

  const removeFile = () => {
    setScreenshot(null);
    setScreenshotError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const requestClose = () => {
    if (submitting) return;
    if (created) {
      onClose();
      return;
    }
    if (hasReportContent(draft, screenshot)) {
      setDiscardOpen(true);
      return;
    }
    onClose();
  };

  const openMyReports = () => {
    const id = created?.id;
    onClose();
    navigate(id ? `/reports?report=${encodeURIComponent(id)}` : "/reports");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting || !formValid) return;

    setSubmitting(true);
    setServerError("");

    try {
      const payload = buildReportPayload({
        draft,
        includeTechnical,
        route: pathname,
        captured: readProblemContext(),
      });
      const result = await createReport({ ...payload, screenshot });
      setCreated(result.report);
      window.dispatchEvent(new Event("reports:changed"));
    } catch (failure) {
      setServerError(getErrorMessage(failure));
    } finally {
      setSubmitting(false);
    }
  };

  const footer = created ? (
    <>
      <Button variant="secondary" onClick={onClose}> {tr("Close")} </Button>
      <Button onClick={openMyReports}>{tr("View my reports")}</Button>
    </>
  ) : (
    <>
      <Button variant="secondary" onClick={requestClose} disabled={submitting}> {tr("Cancel")} </Button>
      <Button
        type="submit"
        form="report-problem-form"
        loading={submitting}
        disabled={!formValid}
      > {tr("Send report")} </Button>
    </>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={requestClose}
        title={created ? "Report sent" : "Report a problem"}
        description={
          created
            ? "The platform team has it now."
            : "Tell us what happened. We will reply in My reports."
        }
        footer={footer}
        intent={created ? "success" : undefined}
        dismissible={!submitting}
        className="max-w-xl"
      >
        {created ? (
          <div
            className="flex flex-col items-center py-4 text-center"
            role="status"
            aria-live="polite"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="mt-4 font-display text-lg font-bold text-text"> {tr("Thank you, we will look into it.")} </p>
            <p className="mt-1 text-sm text-muted"> {tr("Your reference is")}{" "}
              <span className="font-semibold text-text">{created.reference}</span>
              .
            </p>
            <p className="mt-4 max-w-sm text-sm text-text-2"> {tr("A reply appears in My reports. You can check the status there at any time.")} </p>
            {created.expectedResponse ? (
              <p className="mt-2 max-w-sm text-sm text-text-2">
                {created.expectedResponse}
              </p>
            ) : null}
          </div>
        ) : (
          <form
            id="report-problem-form"
            className="space-y-5"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="space-y-2">
              <p className="font-display text-sm font-semibold text-text"> {tr("Type")} </p>
              <SegmentedControl
                label={tr("Report type")}
                options={REPORT_TYPE_OPTIONS}
                value={draft.type}
                onChange={(value) =>
                  setDraft((previous) => ({ ...previous, type: value }))
                }
              />
            </div>

            <div className="space-y-2">
              <p className="font-display text-sm font-semibold text-text"> {tr("How bad is it?")} </p>
              <SegmentedControl
                label={tr("How bad is it")}
                options={REPORT_SEVERITY_OPTIONS}
                value={draft.severity}
                onChange={(value) =>
                  setDraft((previous) => ({ ...previous, severity: value }))
                }
              />
            </div>

            <Input
              label={tr("Title")}
              value={draft.title}
              onChange={update("title")}
              onBlur={markTouched("title")}
              maxLength={FIELD_LIMITS.title}
              error={visibleErrors.title}
              placeholder={tr("A short summary, for example: Payroll page does not open")}
              required
            />

            <div>
              <Textarea
                label={tr("What happened?")}
                value={draft.description}
                onChange={update("description")}
                onBlur={markTouched("description")}
                maxLength={FIELD_LIMITS.description}
                error={visibleErrors.description}
                rows={5}
                placeholder={tr("What were you doing, and what went wrong?")}
                required
              />
              <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs text-muted"> {tr("Don't include passwords or salary figures.")} </p>
                <p className="shrink-0 text-xs tabular-nums text-muted">
                  {draft.description.length}/{FIELD_LIMITS.description}
                </p>
              </div>
            </div>

            <div className="rounded-control border border-line">
              <button
                type="button"
                onClick={() => setStepsOpen((previous) => !previous)}
                aria-expanded={stepsOpen}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-start"
              >
                <span>
                  <span className="block font-display text-sm font-semibold text-text"> {tr("Steps to reproduce")} </span>
                  <span className="mt-0.5 block text-xs text-muted"> {tr("Optional. Helpful when it happens again.")} </span>
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-muted transition-transform",
                    stepsOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              {stepsOpen ? (
                <div className="border-t border-line-soft px-3 pb-3 pt-3">
                  <Textarea
                    label={tr("Steps")}
                    value={draft.stepsToReproduce}
                    onChange={update("stepsToReproduce")}
                    onBlur={markTouched("stepsToReproduce")}
                    maxLength={FIELD_LIMITS.steps}
                    error={visibleErrors.stepsToReproduce}
                    rows={4}
                    placeholder={"1. Open the page\n2. Choose a date\n3. Press Save"}
                  />
                  <p className="mt-1 text-end text-xs tabular-nums text-muted">
                    {draft.stepsToReproduce.length}/{FIELD_LIMITS.steps}
                  </p>
                </div>
              ) : null}
            </div>

            <div>
              <p className="font-display text-sm font-semibold text-text"> {tr("Screenshot")} </p>
              <p className="mt-0.5 text-xs text-muted"> {tr("Optional. PNG, JPEG or WebP up to")}{" "}
                {Math.round(SCREENSHOT_MAX_BYTES / 1024)} {tr("KB.")} </p>

              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={chooseFile}
                className="sr-only"
                tabIndex={-1}
              />

              {screenshot ? (
                <div className="mt-2 flex items-center gap-3 rounded-control border border-line bg-surface-sunken p-2">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={tr("Screenshot preview")}
                      className="h-14 w-14 rounded-small border border-line object-cover"
                    />
                  ) : null}
                  <p className="min-w-0 flex-1 truncate text-xs text-text-2">
                    {fileName(screenshot)}
                  </p>
                  <button
                    type="button"
                    onClick={removeFile}
                    aria-label={tr("Remove screenshot")}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  className="mt-2"
                  onClick={() => fileRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" /> {tr("Attach a screenshot")} </Button>
              )}

              {screenshotError ? (
                <p role="alert" className="mt-1 text-xs text-danger">
                  {screenshotError}
                </p>
              ) : null}

              <p className="mt-2 text-xs text-muted"> {tr("Screenshots may show data from this page. Only attach one if you are comfortable with the platform team seeing it.")} </p>
            </div>

            <div className="rounded-control border border-line">
              <button
                type="button"
                onClick={() => setTechnicalOpen((previous) => !previous)}
                aria-expanded={technicalOpen}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-start"
              >
                <span>
                  <span className="block font-display text-sm font-semibold text-text"> {tr("Technical details")} </span>
                  <span className="mt-0.5 block text-xs text-muted"> {tr("What the platform team will receive with this report.")} </span>
                </span>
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
                  <Checkbox
                    label={tr("Include technical details")}
                    checked={includeTechnical}
                    onChange={(event) =>
                      setIncludeTechnical(event.target.checked)
                    }
                    hint="Turn this off to send only the page address."
                  />

                  {includeTechnical ? (
                    <dl className="mt-2 divide-y divide-line-soft">
                      <TechnicalRow label={tr("Page")}>{technical.route}</TechnicalRow>
                      <TechnicalRow label={tr("App version")}>
                        {technical.appVersion || "Unknown"}
                      </TechnicalRow>
                      <TechnicalRow label={tr("Theme")}>
                        {technical.theme}
                      </TechnicalRow>
                      <TechnicalRow label={tr("Browser")}>
                        <span className="block break-words">
                          {technical.userAgent || "Unknown"}
                        </span>
                      </TechnicalRow>
                      <TechnicalRow label={tr("Screen size")}>
                        {technical.viewport.w} × {technical.viewport.h}
                      </TechnicalRow>
                      <TechnicalRow label={tr("Connection")}>
                        {technical.online ? "Online" : "Offline"}
                      </TechnicalRow>
                      <TechnicalRow label={tr("Time zone")}>
                        {technical.timezone || "Unknown"}
                      </TechnicalRow>
                      <TechnicalRow label={tr("Recent errors")}>
                        {technical.capturedErrors.length === 0 ? (
                          "None"
                        ) : (
                          <ul className="space-y-1">
                            {technical.capturedErrors.map((error, index) => (
                              <li key={`${error.time}-${index}`}>
                                {error.message || "Unknown error"}
                                {error.source ? ` (${error.source})` : ""}
                              </li>
                            ))}
                          </ul>
                        )}
                      </TechnicalRow>
                      <TechnicalRow label={tr("Failed requests")}>
                        {technical.failedRequests.length === 0 ? (
                          "None"
                        ) : (
                          <ul className="space-y-1">
                            {technical.failedRequests.map((request, index) => (
                              <li key={`${request.time}-${index}`}>
                                {request.method} {request.path} · {request.status}
                              </li>
                            ))}
                          </ul>
                        )}
                      </TechnicalRow>
                    </dl>
                  ) : (
                    <p className="mt-2 text-xs text-muted"> {tr("Only the page address will be included.")} </p>
                  )}
                </div>
              ) : null}
            </div>

            <FormError>{serverError}</FormError>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        onConfirm={() => {
          setDiscardOpen(false);
          onClose();
        }}
        title={tr("Discard this report?")}
        description={tr("Your message will not be sent.")}
        confirmLabel="Discard"
        cancelLabel="Keep writing"
      />
    </>
  );
}
