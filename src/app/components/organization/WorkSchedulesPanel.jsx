import { useState } from "react";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import PageSection from "@/components/ui/PageSection";
import Select from "@/components/ui/Select";
import { intlLocaleFor } from "@/i18n/core";
import StatusBadge from "@/components/ui/StatusBadge";
import Textarea from "@/components/ui/Textarea";
import {
  createWorkSchedule,
  deleteWorkSchedule,
  listWorkSchedules,
  updateWorkSchedule,
} from "@/api/organization.api";
import { useConfirm } from "@/hooks/useConfirm";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { tr, getActiveLanguage } from "@/i18n/translate";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekdayShort = (weekday) =>
  new Intl.DateTimeFormat(intlLocaleFor(getActiveLanguage()), {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2024, 0, 7 + Number(weekday))));
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const KINDS = [
  { value: "full_time", label: "Full time" },
  { value: "part_time", label: "Part time" },
  { value: "shift", label: "Shift" },
  { value: "custom", label: "Custom" },
];

const defaultDay = (weekday) => ({
  weekday,
  working: weekday >= 1 && weekday <= 5,
  start: "09:00",
  end: "17:00",
  breakMinutes: 0,
  expectedMinutes: 480,
  halfDayMinutes: 240,
});

const emptyForm = () => ({
  name: "",
  description: "",
  kind: "full_time",
  days: WEEKDAYS.map((_, weekday) => defaultDay(weekday)),
  graceMinutes: "",
  overtimeEnabled: false,
  overtimeAfterMinutes: 0,
  overtimeMultiplier: 1.5,
  isDefault: false,
  isActive: true,
});

const formFromSchedule = (schedule) => ({
  name: schedule.name,
  description: schedule.description || "",
  kind: schedule.kind || "full_time",
  days: WEEKDAYS.map((_, weekday) => {
    const day = schedule.days?.find((item) => item.weekday === weekday);
    return day
      ? {
          weekday,
          working: day.working,
          start: day.start,
          end: day.end,
          breakMinutes: String(day.breakMinutes ?? 0),
          expectedMinutes: String(day.expectedMinutes ?? 480),
          halfDayMinutes: String(day.halfDayMinutes ?? 240),
        }
      : defaultDay(weekday);
  }),
  graceMinutes:
    schedule.graceMinutes === null || schedule.graceMinutes === undefined
      ? ""
      : String(schedule.graceMinutes),
  overtimeEnabled: Boolean(schedule.overtime?.enabled),
  overtimeAfterMinutes: String(schedule.overtime?.afterMinutes ?? 0),
  overtimeMultiplier: String(schedule.overtime?.multiplier ?? 1.5),
  isDefault: Boolean(schedule.isDefault),
  isActive: schedule.isActive !== false,
});

const workingDays = (days) => (days || []).filter((day) => day.working);

const scheduleSummary = (schedule) => {
  const working = workingDays(schedule.days);
  if (working.length === 0) return tr("No working days");

  const labels = working.map((day) => weekdayShort(day.weekday)).join("، ");
  const ranges = [...new Set(working.map((day) => `${day.start}-${day.end}`))].join(", ");
  return `${labels} · ${ranges}`;
};

const validate = (form) => {
  const errors = {};

  if (form.name.trim().length < 2) {
    errors.name = "Name must be at least 2 characters";
  }

  const working = workingDays(form.days);
  if (working.length === 0) {
    errors.days = "Choose at least one working day";
  }

  for (const day of working) {
    if (!TIME_PATTERN.test(day.start) || !TIME_PATTERN.test(day.end)) {
      errors.days = tr("Use HH:mm times for {day}", {
        day: tr(WEEKDAYS[day.weekday]),
      });
      break;
    }
    if (!(Number(day.expectedMinutes) > 0) || !(Number(day.halfDayMinutes) > 0)) {
      errors.days = tr("Expected and half-day minutes must be above 0 for {day}", {
        day: tr(WEEKDAYS[day.weekday]),
      });
      break;
    }
    if (Number(day.halfDayMinutes) > Number(day.expectedMinutes)) {
      errors.days = tr("Half-day minutes cannot exceed expected minutes for {day}", {
        day: tr(WEEKDAYS[day.weekday]),
      });
      break;
    }
  }

  if (
    form.graceMinutes !== "" &&
    (!Number.isInteger(Number(form.graceMinutes)) || Number(form.graceMinutes) < 0)
  ) {
    errors.graceMinutes = "Use a whole number of minutes";
  }

  if (form.overtimeEnabled) {
    if (
      !Number.isInteger(Number(form.overtimeAfterMinutes)) ||
      Number(form.overtimeAfterMinutes) < 0
    ) {
      errors.overtimeAfterMinutes = "Use a whole number of minutes";
    }
    if (!(Number(form.overtimeMultiplier) >= 1)) {
      errors.overtimeMultiplier = "Use a multiplier of at least 1";
    }
  }

  return errors;
};

export default function WorkSchedulesPanel() {
  const { data, loading, error, reload } = useResource(
    () => listWorkSchedules(),
    []
  );
  const { ask, dialogProps } = useConfirm();
  const mountedRef = useMountedRef();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const schedules = data?.schedules || [];

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (schedule) => {
    setEditing(schedule);
    setForm(formFromSchedule(schedule));
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
  };

  const update = (field) => (event) => {
    const { value, type, checked } = event.target;
    setForm((previous) => ({
      ...previous,
      [field]: type === "checkbox" ? checked : value,
    }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const updateDay = (weekday, field) => (event) => {
    const { value, type, checked } = event.target;
    setForm((previous) => ({
      ...previous,
      days: previous.days.map((day) =>
        day.weekday === weekday
          ? { ...day, [field]: type === "checkbox" ? checked : value }
          : day
      ),
    }));
    setFieldErrors((previous) => ({ ...previous, days: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = validate(form);
    setFieldErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      kind: form.kind,
      days: form.days.map((day) => ({
        weekday: day.weekday,
        working: day.working,
        start: day.start,
        end: day.end,
        breakMinutes: Number(day.breakMinutes || 0),
        expectedMinutes: Number(day.expectedMinutes),
        halfDayMinutes: Number(day.halfDayMinutes),
      })),
      graceMinutes: form.graceMinutes === "" ? null : Number(form.graceMinutes),
      overtime: {
        enabled: form.overtimeEnabled,
        afterMinutes: Number(form.overtimeAfterMinutes || 0),
        multiplier: Number(form.overtimeMultiplier || 1.5),
      },
      isDefault: form.isDefault,
      isActive: form.isActive,
    };

    setSaving(true);

    try {
      if (editing) {
        await updateWorkSchedule(editing.id, payload);
        toast.success(tr("Work schedule updated"));
      } else {
        await createWorkSchedule(payload);
        toast.success(tr("Work schedule created"));
      }

      if (!mountedRef.current) return;
      setFormOpen(false);
      reload();
    } catch (failure) {
      if (!mountedRef.current) return;
      setFieldErrors(getFieldErrors(failure));
      setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const columns = [
    {
      key: "name",
      header: "Schedule",
      render: (schedule) => (
        <div>
          <p className="font-medium">{schedule.name}</p>
          <p className="text-xs text-muted">{scheduleSummary(schedule)}</p>
        </div>
      ),
    },
    {
      key: "kind",
      header: "Kind",
      render: (schedule) => KINDS.find((kind) => kind.value === schedule.kind)?.label ?? schedule.kind,
    },
    {
      key: "grace",
      header: "Grace",
      className: "whitespace-nowrap tabular-nums",
      render: (schedule) =>
        schedule.graceMinutes === null ? "Company" : `${schedule.graceMinutes} min`,
    },
    {
      key: "overtime",
      header: "Overtime",
      className: "whitespace-nowrap",
      render: (schedule) =>
        schedule.overtime?.enabled
          ? `After ${schedule.overtime.afterMinutes} min · ${schedule.overtime.multiplier}x`
          : "Off",
    },
    {
      key: "status",
      header: "Status",
      render: (schedule) => (
        <div className="flex flex-wrap gap-1">
          {schedule.isDefault ? <StatusBadge tone="accent">{tr("Default")}</StatusBadge> : null}
          <StatusBadge kind="account" status={schedule.isActive ? "active" : "inactive"} />
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (schedule) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEdit(schedule)}> {tr("Edit")} </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-danger hover:text-danger"
            onClick={() =>
              ask({
                title: "Delete work schedule",
                description: `"${schedule.name}" will be removed. It must not be assigned or the default.`,
                run: async () => {
                  await deleteWorkSchedule(schedule.id);
                  toast.success(tr("Work schedule deleted"));
                  reload();
                },
              })
            }
          > {tr("Delete")} </Button>
        </div>
      ),
    },
  ];

  return (
    <PageSection
      title={tr("Work schedules")}
      description={tr("Employee assignment overrides the department, then the company default applies. A shift whose end is not after its start crosses midnight.")}
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" /> {tr("New schedule")} </Button>
      }
    >
      <DataTable
        columns={columns}
        rows={schedules}
        loading={loading}
        error={error}
        errorTitle="Work schedules did not load"
        onRetry={reload}
        empty={{
          title: "No work schedules yet",
          description: "Create a schedule for full-time, part-time or shift teams.",
        }}
      />

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? "Edit work schedule" : "New work schedule"}
        description={tr("Each weekday has its own start, end, expected minutes and half-day threshold.")}
        footer={
          <>
            <Button variant="secondary" onClick={closeForm} disabled={saving}> {tr("Cancel")} </Button>
            <Button onClick={handleSubmit} loading={saving}>
              {editing ? "Save changes" : "Create schedule"}
            </Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={tr("Name")}
              value={form.name}
              onChange={update("name")}
              error={fieldErrors.name}
            />
            <Select label={tr("Kind")} value={form.kind} onChange={update("kind")}>
              {KINDS.map((kind) => (
                <option key={kind.value} value={kind.value}>
                  {kind.label}
                </option>
              ))}
            </Select>
          </div>

          <Textarea
            label={tr("Description")}
            rows={2}
            value={form.description}
            onChange={update("description")}
            error={fieldErrors.description}
          />

          <div className="space-y-2">
            <p className="font-display text-sm font-semibold">{tr("Week")}</p>
            {fieldErrors.days ? (
              <p className="text-xs text-danger">{fieldErrors.days}</p>
            ) : null}
            <div className="space-y-2">
              {form.days.map((day) => (
                <div
                  key={day.weekday}
                  className="grid gap-3 rounded-control border border-line p-3 sm:grid-cols-[6.5rem_5.5rem_5.5rem_1fr_1fr] sm:items-end"
                >
                  <Checkbox
                    label={tr(WEEKDAYS[day.weekday])}
                    checked={day.working}
                    onChange={updateDay(day.weekday, "working")}
                  />
                  <Input
                    label={tr("Start")}
                    type="time"
                    value={day.start}
                    onChange={updateDay(day.weekday, "start")}
                    disabled={!day.working}
                  />
                  <Input
                    label={tr("End")}
                    type="time"
                    value={day.end}
                    onChange={updateDay(day.weekday, "end")}
                    disabled={!day.working}
                  />
                  <Input
                    label={tr("Expected min")}
                    type="number"
                    min={1}
                    step={1}
                    value={day.expectedMinutes}
                    onChange={updateDay(day.weekday, "expectedMinutes")}
                    disabled={!day.working}
                  />
                  <Input
                    label={tr("Half-day min")}
                    type="number"
                    min={1}
                    step={1}
                    value={day.halfDayMinutes}
                    onChange={updateDay(day.weekday, "halfDayMinutes")}
                    disabled={!day.working}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={tr("Grace minutes")}
              type="number"
              min={0}
              step={1}
              value={form.graceMinutes}
              onChange={update("graceMinutes")}
              error={fieldErrors.graceMinutes}
              hint="Leave empty to use the company setting."
            />
            <div className="space-y-2">
              <Checkbox
                label={tr("Active")}
                checked={form.isActive}
                onChange={update("isActive")}
              />
              <Checkbox
                label={tr("Company default")}
                checked={form.isDefault}
                onChange={update("isDefault")}
                hint="Used when neither the employee nor their department has a schedule."
              />
            </div>
          </div>

          <div className="space-y-3 rounded-control border border-line p-3">
            <Checkbox
              label={tr("Track overtime")}
              checked={form.overtimeEnabled}
              onChange={update("overtimeEnabled")}
              hint="Minutes worked beyond the expected day plus the threshold are stored on attendance."
            />
            {form.overtimeEnabled ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={tr("After extra minutes")}
                  type="number"
                  min={0}
                  step={1}
                  value={form.overtimeAfterMinutes}
                  onChange={update("overtimeAfterMinutes")}
                  error={fieldErrors.overtimeAfterMinutes}
                />
                <Input
                  label={tr("Multiplier")}
                  type="number"
                  min={1}
                  step={0.1}
                  value={form.overtimeMultiplier}
                  onChange={update("overtimeMultiplier")}
                  error={fieldErrors.overtimeMultiplier}
                />
              </div>
            ) : null}
          </div>

          <FormError>{formError}</FormError>
        </form>
      </Modal>

      <ConfirmDialog {...dialogProps} />
    </PageSection>
  );
}
