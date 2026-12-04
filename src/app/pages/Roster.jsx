import { useEffect, useMemo, useState } from "react";
import { Copy, Plus } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import DataTable from "@/components/data/DataTable";
import FilterBar from "@/components/data/FilterBar";
import Input from "@/components/ui/Input";
import PageHeader from "@/components/ui/PageHeader";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import { listDepartments, listSites } from "@/api/organization.api";
import {
  acceptShiftSuggestions,
  copyPreviousWeek,
  createShift,
  getRoster,
  getShiftSuggestions,
  listShifts,
  saveRoster,
  updateShift,
} from "@/api/roster.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { addDays, deviceToday, weekdayLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

const DAY = 86400000;
const weekStartOf = (date) => {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
};
const weeksBetween = (from, to) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (7 * DAY));

const encodeCell = (cell) =>
  cell?.off ? "off" : cell?.shiftId ? `shift:${cell.shiftId}` : "";
const cellKey = (employeeId, date) => `${employeeId}:${date}`;

const EMPTY_FORM = { name: "", start: "09:00", end: "17:00", graceMinutes: "" };

export default function Roster() {
  useDocumentTitle("Weekly roster");

  const [weekStart, setWeekStart] = useState(() => weekStartOf(deviceToday()));
  const [siteId, setSiteId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [draft, setDraft] = useState({});
  const [initial, setInitial] = useState({});
  const [saving, setSaving] = useState(false);
  const [shiftSheet, setShiftSheet] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [shiftVersion, setShiftVersion] = useState(0);

  const roster = useResource(
    () =>
      getRoster({
        weekStart,
        siteId: siteId || undefined,
        departmentId: departmentId || undefined,
      }),
    [weekStart, siteId, departmentId]
  );

  const shifts = useResource(() => listShifts(), [shiftVersion]);
  const suggestions = useResource(() => getShiftSuggestions(), [shiftVersion]);
  const departments = useResource(() => listDepartments(), []);
  const sites = useResource(() => listSites(), []);

  const data = roster.data;
  const employees = data?.employees ?? [];
  const dates = data?.dates ?? [];
  const allShifts = shifts.data?.shifts ?? [];
  const shiftOptions = allShifts.filter((shift) => shift.isActive !== false);

  useEffect(() => {
    if (!data) return;
    const next = {};
    for (const employee of data.employees) {
      for (const cell of employee.cells) {
        next[cellKey(employee.id, cell.date)] = encodeCell(cell);
      }
    }
    setInitial(next);
    setDraft(next);
  }, [data]);

  const changes = useMemo(
    () =>
      Object.keys(draft).filter((key) => draft[key] !== initial[key]),
    [draft, initial]
  );

  const update = (employeeId, date, value) =>
    setDraft((current) => ({ ...current, [cellKey(employeeId, date)]: value }));

  const handleSave = async () => {
    if (changes.length === 0) return;
    setSaving(true);
    try {
      const cells = changes.map((key) => {
        const [employeeId, date] = key.split(":");
        const value = draft[key];
        return {
          employeeId,
          date,
          ...(value === "off"
            ? { off: true }
            : value.startsWith("shift:")
              ? { shiftId: value.slice(6) }
              : {}),
        };
      });
      await saveRoster(weekStart, cells);
      toast.success(tr("Roster saved"));
      roster.reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      const result = await copyPreviousWeek({
        weekStart,
        siteId: siteId || undefined,
        departmentId: departmentId || undefined,
      });
      toast.success(tr("{count} cells copied", { count: result?.copied ?? 0 }));
      roster.reload();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  const handleCreateShift = async () => {
    try {
      await createShift({
        name: form.name,
        start: form.start,
        end: form.end,
        ...(form.graceMinutes === "" ? {} : { graceMinutes: Number(form.graceMinutes) }),
      });
      toast.success(tr("Shift created"));
      setForm(EMPTY_FORM);
      setShiftSheet(false);
      setShiftVersion((value) => value + 1);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  const handleToggleShift = async (shift) => {
    try {
      await updateShift(shift.id, { isActive: shift.isActive === false });
      toast.success(tr("Shift updated"));
      setShiftVersion((value) => value + 1);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  const handleSuggestion = async (name) => {
    try {
      await acceptShiftSuggestions([name]);
      toast.success(tr("Shift created"));
      setShiftVersion((value) => value + 1);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    }
  };

  const cellSelect = (employee, date) => {
    const key = cellKey(employee.id, date);
    const value = draft[key] ?? "";
    const cell = employee.cells.find((entry) => entry.date === date);
    return (
      <Select
        aria-label={`${employee.name} ${formatDate(date)}`}
        value={value}
        onChange={(event) => update(employee.id, date, event.target.value)}
      >
        <option value="">
          {cell?.shiftName && cell.shiftName !== "Company default"
            ? tr("Default: {name}", { name: cell.shiftName })
            : tr("Default")}
        </option>
        {shiftOptions.map((shift) => (
          <option key={shift.id} value={`shift:${shift.id}`}>
            {shift.name}
          </option>
        ))}
        <option value="off">{tr("Off")}</option>
      </Select>
    );
  };

  const columns = [
    {
      key: "employee",
      header: "Employee",
      priority: 1,
      render: (row) => (
        <div className="min-w-0">
          <p className="font-semibold">{row.name}</p>
          <p className="text-xs text-muted">{row.code}</p>
        </div>
      ),
    },
    ...dates.map((date) => ({
      key: date,
      header: `${weekdayLabel(date)} ${date.slice(8, 10)}`,
      priority: 2,
      render: (row) => cellSelect(row, date),
    })),
  ];

  const locationFilter = (sites.data?.sites ?? []).length
    ? {
        key: "site",
        label: "Site",
        allLabel: "All sites",
        value: siteId,
        onChange: setSiteId,
        options: (sites.data?.sites ?? []).map((site) => ({
          value: site.id,
          label: site.name,
        })),
      }
    : {
        key: "department",
        label: "Department",
        allLabel: "All departments",
        value: departmentId,
        onChange: setDepartmentId,
        options: (departments.data?.departments ?? []).map((department) => ({
          value: department.id,
          label: department.name,
        })),
      };

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Weekly roster")}
        description={tr(
          "Assign a shift, a day off, or leave a day on the employee's default."
        )}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleCopy}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              {tr("Copy last week")}
            </Button>
            <Button onClick={handleSave} loading={saving} disabled={changes.length === 0}>
              {tr("Save roster")}
            </Button>
          </div>
        }
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
            >
              {tr("Previous week")}
            </Button>
            <span className="text-sm font-medium tabular-nums">
              {weekStart} — {addDays(weekStart, 6)}
            </span>
            <Button
              variant="secondary"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
            >
              {tr("Next week")}
            </Button>
          </div>
          <span className="text-xs text-muted">
            {weeksBetween(weekStart, weekStartOf(deviceToday())) === 0
              ? tr("This week")
              : `${tr("Week of")} ${weekStart}`}
          </span>
        </div>
      </Card>

      <FilterBar
        filters={[locationFilter]}
        onClear={() => {
          setSiteId("");
          setDepartmentId("");
        }}
      />

      <DataTable
        columns={columns}
        rows={employees}
        getRowId={(row) => row.id}
        loading={roster.loading}
        error={roster.error}
        errorTitle={tr("The roster did not load")}
        onRetry={roster.reload}
        minWidthClass="min-w-[64rem]"
        empty={{
          title: tr("No employees match"),
          description: tr("Change the filter, or add employees first."),
        }}
      />

      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              {tr("Shift templates")}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {tr("Morning, evening and night windows your roster can use.")}
            </p>
          </div>
          <Button variant="secondary" onClick={() => setShiftSheet(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {tr("Add shift")}
          </Button>
        </div>

        <ul className="mt-4 divide-y divide-line-soft">
          {allShifts.length === 0 ? (
            <li className="py-3 text-sm text-muted">{tr("No shifts yet.")}</li>
          ) : (
            allShifts.map((shift) => (
              <li key={shift.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-sm font-medium">
                  {shift.name}
                  {shift.isActive === false ? (
                    <span className="ms-2 text-xs text-muted">{tr("Inactive")}</span>
                  ) : null}
                </span>
                <span className="flex items-center gap-3">
                  <span className="text-sm tabular-nums text-muted">
                    {shift.start}–{shift.end}
                    {shift.crossesMidnight ? ` (+1)` : ""}
                  </span>
                  <Button variant="ghost" onClick={() => handleToggleShift(shift)}>
                    {shift.isActive === false ? tr("Activate") : tr("Deactivate")}
                  </Button>
                </span>
              </li>
            ))
          )}
        </ul>

        {(suggestions.data?.suggestions ?? []).some((suggestion) => !suggestion.exists) ? (
          <div className="mt-4 rounded-lg border border-line-soft p-3">
            <p className="text-sm font-medium">{tr("Suggested shifts")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(suggestions.data?.suggestions ?? [])
                .filter((suggestion) => !suggestion.exists)
                .map((suggestion) => (
                  <Button
                    key={suggestion.name}
                    variant="secondary"
                    onClick={() => handleSuggestion(suggestion.name)}
                  >
                    {suggestion.name} {suggestion.start}–{suggestion.end}
                  </Button>
                ))}
            </div>
          </div>
        ) : null}
      </Card>

      <Sheet
        open={shiftSheet}
        onClose={() => setShiftSheet(false)}
        title={tr("Add shift")}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setShiftSheet(false)}>
              {tr("Cancel")}
            </Button>
            <Button className="flex-1" onClick={handleCreateShift} disabled={!form.name.trim()}>
              {tr("Save")}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label={tr("Shift name")}
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <Input
            type="time"
            label={tr("Start time")}
            value={form.start}
            onChange={(event) => setForm({ ...form, start: event.target.value })}
          />
          <Input
            type="time"
            label={tr("End time")}
            value={form.end}
            onChange={(event) => setForm({ ...form, end: event.target.value })}
          />
          <Input
            type="number"
            label={tr("Grace minutes (optional)")}
            value={form.graceMinutes}
            onChange={(event) => setForm({ ...form, graceMinutes: event.target.value })}
          />
        </div>
      </Sheet>
    </div>
  );
}
