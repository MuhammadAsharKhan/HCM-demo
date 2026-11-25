import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import DateInput from "@/components/ui/DateInput";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import { applyLeave, previewLeave } from "@/api/leave.api";
import { useMountedRef } from "@/hooks/useMountedRef";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import { tr } from "@/i18n/translate";

const PREVIEW_DELAY = 350;
const EMPTY = {
  leaveTypeCode: "",
  startDate: "",
  endDate: "",
  duration: "full_day",
  hours: "",
  reason: "",
};

const previewLine = (preview) => {
  if (!preview) return "";
  if (preview.valid) {
    const remaining =
      preview.remaining === null
        ? "This type has no yearly limit."
        : `${preview.remaining} day(s) left after this request.`;
    return `${preview.days} day(s). ${remaining}`;
  }
  return preview.reason || "These dates cannot be used";
};

export default function LeaveRequestForm({
  leaveTypes = [],
  suggestion,
  onApplied,
}) {
  const mountedRef = useMountedRef();
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [checking, setChecking] = useState(false);

  const selectedType = leaveTypes.find((type) => type.code === form.leaveTypeCode);
  const canUseHalfDay = Boolean(selectedType?.allowHalfDay);
  const canUseHourly = Boolean(selectedType?.allowHourly);
  const attachmentRequired = Boolean(
    preview?.attachmentRequired || selectedType?.attachmentRequired
  );

  // A suggestion from the assistant fills the fields but never submits.
  useEffect(() => {
    if (!suggestion) return;
    setForm((previous) => ({
      ...previous,
      leaveTypeCode: suggestion.type || previous.leaveTypeCode,
      startDate: suggestion.startDate || previous.startDate,
      endDate: suggestion.endDate || previous.endDate,
      reason: suggestion.reason || previous.reason,
    }));
    setFieldErrors({});
  }, [suggestion]);

  useEffect(() => {
    const { leaveTypeCode, startDate, endDate, duration, hours } = form;

    if (!leaveTypeCode || !startDate || !endDate) {
      setPreview(null);
      setChecking(false);
      return undefined;
    }

    let active = true;
    setChecking(true);
    const timer = setTimeout(async () => {
      try {
        const result = await previewLeave({
          leaveTypeCode,
          startDate,
          endDate,
          duration,
          ...(duration === "hours" && hours !== ""
            ? { hours: Number(hours) }
            : {}),
        });
        if (active) setPreview(result);
      } catch (failure) {
        if (active) {
          setPreview({ valid: false, reason: getErrorMessage(failure), days: 0 });
        }
      } finally {
        if (active) setChecking(false);
      }
    }, PREVIEW_DELAY);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [form.leaveTypeCode, form.startDate, form.endDate, form.duration, form.hours]);

  const update = (field) => (event) => {
    const { value } = event.target;
    setForm((previous) => ({
      ...previous,
      [field]: value,
      ...(field === "leaveTypeCode" ? { duration: "full_day", hours: "" } : {}),
    }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const errors = {};
    if (!form.leaveTypeCode) errors.leaveTypeCode = "Choose a leave type";
    if (!form.startDate) errors.startDate = "Choose a start date";
    if (!form.endDate) errors.endDate = "Choose an end date";
    if (form.duration === "hours") {
      const hours = Number(form.hours);
      if (!Number.isFinite(hours) || hours <= 0) {
        errors.hours = "Enter the number of hours";
      }
    }
    if (attachmentRequired && !file) {
      errors.attachment = "An attachment is required for this leave type";
    }
    if (form.reason.trim().length < 3) {
      errors.reason = "Describe the reason, at least 3 characters";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (!preview?.valid) return;

    setSaving(true);
    setFormError("");

    try {
      const result = await applyLeave({
        leaveTypeCode: form.leaveTypeCode,
        startDate: form.startDate,
        endDate: form.endDate,
        duration: form.duration,
        ...(form.duration === "hours" ? { hours: Number(form.hours) } : {}),
        reason: form.reason.trim(),
        ...(file ? { attachment: file } : {}),
      });
      if (!mountedRef.current) return;

      setForm(EMPTY);
      setFile(null);
      setFileKey((current) => current + 1);
      setPreview(null);
      onApplied(result);
    } catch (failure) {
      if (!mountedRef.current) return;
      setFieldErrors(getFieldErrors(failure));
      setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const canSubmit =
    Boolean(preview?.valid) &&
    form.reason.trim().length >= 3 &&
    (!attachmentRequired || file) &&
    !saving;

  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold tracking-tight">{tr("Apply for leave")}</h2>
      <p className="mt-1 text-sm text-muted"> {tr("Working days only. Weekends and holidays are skipped.")} </p>

      <form className="mt-4 space-y-4" onSubmit={handleSubmit} noValidate>
        <Select
          label={tr("Leave type")}
          value={form.leaveTypeCode}
          onChange={update("leaveTypeCode")}
          error={fieldErrors.leaveTypeCode}
        >
          <option value="">{tr("Choose a leave type")}</option>
          {leaveTypes.map((type) => (
            <option key={type.code} value={type.code}>
              {leaveTypeLabel(type)}
              {type.isPaid ? "" : ` ${tr("(unpaid)")}`}
            </option>
          ))}
        </Select>

        <div className="grid gap-4 sm:grid-cols-2">
          <DateInput
            label={tr("From")}
            value={form.startDate}
            max={form.endDate || undefined}
            onChange={update("startDate")}
            error={fieldErrors.startDate}
          />
          <DateInput
            label={tr("To")}
            value={form.endDate}
            min={form.startDate || undefined}
            onChange={update("endDate")}
            error={fieldErrors.endDate}
          />
        </div>

        {canUseHalfDay || canUseHourly ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label={tr("Duration")}
              value={form.duration}
              onChange={update("duration")}
            >
              <option value="full_day">{tr("Full day")}</option>
              {canUseHalfDay ? <option value="half_day">{tr("Half day")}</option> : null}
              {canUseHourly ? <option value="hours">{tr("Hours")}</option> : null}
            </Select>
            {form.duration === "hours" ? (
              <Input
                label={tr("Hours")}
                type="number"
                min={0.25}
                step={0.25}
                value={form.hours}
                onChange={update("hours")}
                error={fieldErrors.hours}
              />
            ) : null}
          </div>
        ) : null}

        <p
          className={
            preview && !preview.valid
              ? "text-xs text-danger"
              : "text-xs text-muted"
          }
          role="status"
        >
          {checking
            ? "Checking the dates"
            : preview
              ? previewLine(preview)
              : tr("Pick a type and two dates to see the working days.")}
        </p>

        <Textarea
          label={tr("Reason")}
          rows={3}
          value={form.reason}
          onChange={update("reason")}
          error={fieldErrors.reason}
        />

        <div>
          <label className="text-sm font-medium" htmlFor="leave-attachment"> {tr("Attachment")} {attachmentRequired ? "" : tr("(optional)")}
          </label>
          <input
            key={fileKey}
            id="leave-attachment"
            className="mt-1 block min-h-11 w-full text-sm text-muted file:me-3 file:rounded-md file:border-0 file:bg-surface-raised file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
            onChange={(event) => {
              setFile(event.target.files?.[0] || null);
              setFieldErrors((previous) => ({ ...previous, attachment: undefined }));
            }}
          />
          {attachmentRequired ? (
            <p className="mt-1 text-xs text-muted"> {tr("A medical note or supporting document is required for this type.")} </p>
          ) : null}
          {fieldErrors.attachment ? (
            <p className="mt-1 text-xs text-danger">{fieldErrors.attachment}</p>
          ) : null}
        </div>

        <FormError>{formError}</FormError>

        <Button type="submit" loading={saving} disabled={!canSubmit}> {tr("Apply")} </Button>
      </form>
    </Card>
  );
}
