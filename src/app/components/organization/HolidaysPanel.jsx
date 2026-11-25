import { useRef, useState } from "react";
import { Plus, Upload } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import Button from "@/components/ui/Button";
import Checkbox from "@/components/ui/Checkbox";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import DateInput from "@/components/ui/DateInput";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import PageSection from "@/components/ui/PageSection";
import Select from "@/components/ui/Select";
import StatusBadge from "@/components/ui/StatusBadge";
import Textarea from "@/components/ui/Textarea";
import {
  createHoliday,
  createHolidayCalendar,
  deleteHoliday,
  deleteHolidayCalendar,
  downloadHolidayTemplate,
  importHolidays,
  listHolidayCalendars,
  listHolidays,
  updateHoliday,
  updateHolidayCalendar,
} from "@/api/organization.api";
import { useConfirm } from "@/hooks/useConfirm";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { isBusinessDate } from "@/lib/validation";
import { tr } from "@/i18n/translate";

const EMPTY_HOLIDAY = { date: "", name: "" };
const EMPTY_CALENDAR = { name: "", description: "", isDefault: false, isActive: true };

const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const validateHoliday = (form) => {
  const errors = {};

  if (!isBusinessDate(form.date)) errors.date = "Choose a date";
  if (form.name.trim().length < 2) {
    errors.name = "Name must be at least 2 characters";
  }

  return errors;
};

const validateCalendar = (form) => {
  const errors = {};

  if (form.name.trim().length < 2) {
    errors.name = "Name must be at least 2 characters";
  }

  return errors;
};

export default function HolidaysPanel() {
  const { data, loading, error, reload } = useResource(
    () => Promise.all([listHolidayCalendars(), listHolidays()]),
    []
  );
  const { ask, dialogProps } = useConfirm();
  const mountedRef = useMountedRef();
  const fileInputRef = useRef(null);

  const [selectedId, setSelectedId] = useState("");
  const [holidayOpen, setHolidayOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState(null);
  const [holidayForm, setHolidayForm] = useState(EMPTY_HOLIDAY);
  const [holidayErrors, setHolidayErrors] = useState({});
  const [holidayFormError, setHolidayFormError] = useState("");
  const [savingHoliday, setSavingHoliday] = useState(false);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [editingCalendar, setEditingCalendar] = useState(null);
  const [calendarForm, setCalendarForm] = useState(EMPTY_CALENDAR);
  const [calendarErrors, setCalendarErrors] = useState({});
  const [calendarFormError, setCalendarFormError] = useState("");
  const [savingCalendar, setSavingCalendar] = useState(false);
  const [importing, setImporting] = useState(false);

  const calendars = data?.[0]?.calendars || [];
  const legacyCount = data?.[0]?.legacyCount || 0;
  const allHolidays = data?.[1]?.holidays || [];

  const fallbackId =
    calendars.find((calendar) => calendar.isDefault)?.id ||
    calendars[0]?.id ||
    (legacyCount > 0 ? "legacy" : "");
  const activeId =
    selectedId &&
    (selectedId === "legacy"
      ? legacyCount > 0
      : calendars.some((calendar) => calendar.id === selectedId))
      ? selectedId
      : fallbackId;
  const activeCalendar = calendars.find((calendar) => calendar.id === activeId) || null;
  const showingLegacy = activeId === "legacy";
  const holidays = allHolidays.filter(
    (holiday) =>
      (holiday.calendarId ?? null) ===
      (showingLegacy ? null : activeCalendar?.id ?? null)
  );

  const openCreateHoliday = () => {
    setEditingHoliday(null);
    setHolidayForm(EMPTY_HOLIDAY);
    setHolidayErrors({});
    setHolidayFormError("");
    setHolidayOpen(true);
  };

  const openEditHoliday = (holiday) => {
    setEditingHoliday(holiday);
    setHolidayForm({ date: holiday.date, name: holiday.name });
    setHolidayErrors({});
    setHolidayFormError("");
    setHolidayOpen(true);
  };

  const closeHoliday = () => {
    if (savingHoliday) return;
    setHolidayOpen(false);
  };

  const openCreateCalendar = () => {
    setEditingCalendar(null);
    setCalendarForm(EMPTY_CALENDAR);
    setCalendarErrors({});
    setCalendarFormError("");
    setCalendarOpen(true);
  };

  const openEditCalendar = () => {
    if (!activeCalendar) return;
    setEditingCalendar(activeCalendar);
    setCalendarForm({
      name: activeCalendar.name,
      description: activeCalendar.description || "",
      isDefault: activeCalendar.isDefault,
      isActive: activeCalendar.isActive,
    });
    setCalendarErrors({});
    setCalendarFormError("");
    setCalendarOpen(true);
  };

  const closeCalendar = () => {
    if (savingCalendar) return;
    setCalendarOpen(false);
  };

  const updateHoliday = (field) => (event) => {
    const { value } = event.target;
    setHolidayForm((previous) => ({ ...previous, [field]: value }));
    setHolidayErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const updateCalendar = (field) => (event) => {
    const { value, type, checked } = event.target;
    setCalendarForm((previous) => ({
      ...previous,
      [field]: type === "checkbox" ? checked : value,
    }));
    setCalendarErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const handleHolidaySubmit = async (event) => {
    event.preventDefault();
    if (savingHoliday) return;

    const nextErrors = validateHoliday(holidayForm);
    setHolidayErrors(nextErrors);
    setHolidayFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      date: holidayForm.date,
      name: holidayForm.name.trim(),
      calendarId: showingLegacy ? null : activeCalendar?.id ?? null,
    };

    setSavingHoliday(true);

    try {
      if (editingHoliday) {
        await updateHoliday(editingHoliday.id, payload);
        toast.success(tr("Holiday updated"));
      } else {
        await createHoliday(payload);
        toast.success(tr("Holiday created"));
      }

      if (!mountedRef.current) return;
      setHolidayOpen(false);
      reload();
    } catch (failure) {
      if (!mountedRef.current) return;
      setHolidayErrors(getFieldErrors(failure));
      setHolidayFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSavingHoliday(false);
    }
  };

  const handleCalendarSubmit = async (event) => {
    event.preventDefault();
    if (savingCalendar) return;

    const nextErrors = validateCalendar(calendarForm);
    setCalendarErrors(nextErrors);
    setCalendarFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      name: calendarForm.name.trim(),
      description: calendarForm.description.trim(),
      isDefault: calendarForm.isDefault,
      isActive: calendarForm.isActive,
    };

    setSavingCalendar(true);

    try {
      if (editingCalendar) {
        await updateHolidayCalendar(editingCalendar.id, payload);
        toast.success(tr("Holiday calendar updated"));
      } else {
        const result = await createHolidayCalendar(payload);
        setSelectedId(result.calendar.id);
        toast.success(tr("Holiday calendar created"));
      }

      if (!mountedRef.current) return;
      setCalendarOpen(false);
      reload();
    } catch (failure) {
      if (!mountedRef.current) return;
      setCalendarErrors(getFieldErrors(failure));
      setCalendarFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSavingCalendar(false);
    }
  };

  const handleTemplate = async () => {
    if (!activeCalendar) return;

    try {
      const { blob, filename } = await downloadHolidayTemplate(activeCalendar.id);
      saveBlob(blob, filename);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !activeCalendar || importing) return;

    setImporting(true);

    try {
      const result = await importHolidays(activeCalendar.id, file);
      const report = result.report;
      const skipped = report.errors?.length ?? 0;

      if (skipped > 0) {
        toast.error(
          `${report.imported} rows imported, ${skipped} skipped. Check the first invalid date or name and try again.`
        );
      } else {
        toast.success(
          `${report.imported} rows imported (${report.created} new, ${report.updated} updated)`
        );
      }

      if (!mountedRef.current) return;
      reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setImporting(false);
    }
  };

  const holidayColumns = [
    {
      key: "date",
      header: "Date",
      className: "whitespace-nowrap tabular-nums",
      render: (holiday) => formatDate(holiday.date),
    },
    {
      key: "name",
      header: "Name",
      className: "font-medium",
      render: (holiday) => holiday.name,
    },
    {
      key: "calendar",
      header: "Calendar",
      className: "text-muted",
      render: (holiday) =>
        holiday.calendarId ? activeCalendar?.name ?? "Assigned" : "Company-wide",
    },
    {
      key: "actions",
      header: "Actions",
      render: (holiday) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEditHoliday(holiday)}> {tr("Edit")} </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-danger hover:text-danger"
            onClick={() =>
              ask({
                title: "Delete holiday",
                description: `${holiday.name} on ${formatDate(holiday.date)} will be removed.`,
                run: async () => {
                  await deleteHoliday(holiday.id);
                  toast.success(tr("Holiday deleted"));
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
    <div className="space-y-6">
      <PageSection
        title={tr("Holiday calendars")}
        description={tr("Each calendar is assigned to employees or departments. The company default applies otherwise, and old company-wide rows stay in every calendar.")}
        actions={
          <Button onClick={openCreateCalendar}>
            <Plus className="h-4 w-4" aria-hidden="true" /> {tr("New calendar")} </Button>
        }
      >
        {calendars.length === 0 && legacyCount === 0 ? (
          <p className="rounded-control border border-line bg-surface px-3 py-2 text-sm text-muted"> {tr("No calendars yet. Create one before importing holidays.")} </p>
        ) : (
          <div className="flex flex-col gap-3 rounded-control border border-line bg-surface p-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Select
                label={tr("Calendar")}
                value={activeId}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {calendars.map((calendar) => (
                  <option key={calendar.id} value={calendar.id}>
                    {calendar.name}
                    {calendar.isDefault ? " (default)" : ""}
                  </option>
                ))}
                {legacyCount > 0 ? (
                  <option value="legacy">{tr("Company-wide (legacy)")}</option>
                ) : null}
              </Select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeCalendar ? (
                <StatusBadge kind="account" status={activeCalendar.isActive ? "active" : "inactive"} />
              ) : null}
              <Button
                variant="secondary"
                size="sm"
                onClick={openEditCalendar}
                disabled={!activeCalendar}
              > {tr("Edit calendar")} </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-danger hover:text-danger"
                disabled={!activeCalendar || activeCalendar.isDefault}
                onClick={() =>
                  ask({
                    title: "Delete holiday calendar",
                    description: `"${activeCalendar.name}" will be removed. It must not hold holidays or be assigned.`,
                    run: async () => {
                      await deleteHolidayCalendar(activeCalendar.id);
                      setSelectedId("");
                      toast.success(tr("Holiday calendar deleted"));
                      reload();
                    },
                  })
                }
              > {tr("Delete calendar")} </Button>
            </div>
          </div>
        )}
      </PageSection>

      <PageSection
        title={showingLegacy ? tr("Company-wide holidays") : tr("Holidays")}
        description={tr("CSV columns are date and name. Imports update a matching date and never add bundled holidays.")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={handleImport}
            />
            <Button
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
              loading={importing}
              disabled={!activeCalendar}
            >
              <Upload className="h-4 w-4" aria-hidden="true" /> {tr("Import CSV")} </Button>
            <Button
              variant="secondary"
              onClick={handleTemplate}
              disabled={!activeCalendar}
            > {tr("Template")} </Button>
            <Button onClick={openCreateHoliday} disabled={!activeId}>
              <Plus className="h-4 w-4" aria-hidden="true" /> {tr("New holiday")} </Button>
          </div>
        }
      >
        <DataTable
          columns={holidayColumns}
          rows={holidays}
          loading={loading}
          error={error}
          errorTitle="Holidays did not load"
          onRetry={reload}
          empty={{
            title: showingLegacy ? "No company-wide rows" : "No holidays in this calendar",
            description: showingLegacy
              ? "Old rows without a calendar appear here."
              : "Add a holiday or import a CSV for this calendar.",
          }}
        />
      </PageSection>

      <Modal
        open={holidayOpen}
        onClose={closeHoliday}
        title={editingHoliday ? "Edit holiday" : "New holiday"}
        description={
          showingLegacy
            ? "This company-wide row applies to every calendar."
            : `Saved in ${activeCalendar?.name ?? "the chosen calendar"}.`
        }
        footer={
          <>
            <Button variant="secondary" onClick={closeHoliday} disabled={savingHoliday}> {tr("Cancel")} </Button>
            <Button onClick={handleHolidaySubmit} loading={savingHoliday}>
              {editingHoliday ? "Save changes" : "Create holiday"}
            </Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleHolidaySubmit} noValidate>
          <DateInput
            label={tr("Date")}
            value={holidayForm.date}
            onChange={updateHoliday("date")}
            error={holidayErrors.date}
          />
          <Input
            label={tr("Name")}
            value={holidayForm.name}
            onChange={updateHoliday("name")}
            error={holidayErrors.name}
          />

          <FormError>{holidayFormError}</FormError>
        </form>
      </Modal>

      <Modal
        open={calendarOpen}
        onClose={closeCalendar}
        title={editingCalendar ? "Edit holiday calendar" : "New holiday calendar"}
        description={tr("The default calendar is used when an employee or department has no assignment.")}
        footer={
          <>
            <Button variant="secondary" onClick={closeCalendar} disabled={savingCalendar}> {tr("Cancel")} </Button>
            <Button onClick={handleCalendarSubmit} loading={savingCalendar}>
              {editingCalendar ? "Save changes" : "Create calendar"}
            </Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleCalendarSubmit} noValidate>
          <Input
            label={tr("Name")}
            value={calendarForm.name}
            onChange={updateCalendar("name")}
            error={calendarErrors.name}
          />
          <Textarea
            label={tr("Description")}
            rows={2}
            value={calendarForm.description}
            onChange={updateCalendar("description")}
            error={calendarErrors.description}
          />
          <Checkbox
            label={tr("Company default")}
            checked={calendarForm.isDefault}
            onChange={updateCalendar("isDefault")}
          />
          <Checkbox
            label={tr("Active")}
            checked={calendarForm.isActive}
            onChange={updateCalendar("isActive")}
          />

          <FormError>{calendarFormError}</FormError>
        </form>
      </Modal>

      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
