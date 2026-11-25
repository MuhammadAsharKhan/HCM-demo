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
import StatusBadge from "@/components/ui/StatusBadge";
import LeaveRolloverPanel from "@/components/leave/LeaveRolloverPanel";
import {
  createLeaveType,
  deleteLeaveType,
  listLeaveTypes,
  updateLeaveType,
} from "@/api/organization.api";
import { useConfirm } from "@/hooks/useConfirm";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import { tr } from "@/i18n/translate";

const EMPTY_FORM = {
  code: "",
  name: "",
  yearlyQuota: "",
  isPaid: true,
  accrualMethod: "annual_grant",
  carryOverLimit: 0,
  carryOverExpiryMonths: 0,
  allowNegativeBalance: false,
  allowHalfDay: false,
  allowHourly: false,
  minimumNoticeDays: 0,
  attachmentRequired: false,
  includePublicHolidays: false,
  proratePartialYear: false,
  eligibilityGender: "any",
  minTenureMonths: 0,
  probationDays: 0,
};
const CODE_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const validate = (form) => {
  const errors = {};

  if (!form.name.trim()) {
    errors.name = "Name is required";
  } else if (form.name.trim().length < 2) {
    errors.name = "Name must be at least 2 characters";
  }

  if (!form.code.trim()) {
    errors.code = "Code is required";
  } else if (!CODE_PATTERN.test(form.code.trim())) {
    errors.code = "Use lowercase letters, numbers and single dashes";
  }

  if (form.yearlyQuota !== "") {
    const quota = Number(form.yearlyQuota);
    if (!Number.isInteger(quota) || quota < 0) {
      errors.yearlyQuota = "Use a whole number, or leave it blank";
    }
  }

  return errors;
};

export default function LeaveTypesPanel() {
  const { data, loading, error, reload } = useResource(
    () => listLeaveTypes(),
    []
  );
  const { ask, dialogProps } = useConfirm();
  const mountedRef = useMountedRef();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const leaveTypes = data?.leaveTypes || [];
  const presets = data?.presets || [];

  const applyPreset = (preset) => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      code: preset.code,
      name: preset.name,
      isPaid: preset.isPaid,
      accrualMethod: preset.accrualMethod || "annual_grant",
    });
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (leaveType) => {
    setEditing(leaveType);
    setForm({
      ...EMPTY_FORM,
      code: leaveType.code,
      name: leaveType.name,
      yearlyQuota:
        leaveType.yearlyQuota === null ? "" : String(leaveType.yearlyQuota),
      isPaid: leaveType.isPaid,
      accrualMethod: leaveType.accrualMethod || "annual_grant",
      carryOverLimit: leaveType.carryOverLimit ?? 0,
      carryOverExpiryMonths: leaveType.carryOverExpiryMonths ?? 0,
      allowNegativeBalance: Boolean(leaveType.allowNegativeBalance),
      allowHalfDay: Boolean(leaveType.allowHalfDay),
      allowHourly: Boolean(leaveType.allowHourly),
      minimumNoticeDays: leaveType.minimumNoticeDays ?? 0,
      attachmentRequired: Boolean(leaveType.attachmentRequired),
      includePublicHolidays: Boolean(leaveType.includePublicHolidays),
      proratePartialYear: Boolean(leaveType.proratePartialYear),
      eligibilityGender: leaveType.eligibility?.gender || "any",
      minTenureMonths: leaveType.eligibility?.minTenureMonths ?? 0,
      probationDays: leaveType.eligibility?.probationDays ?? 0,
    });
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = validate(form);
    setFieldErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      code: form.code.trim().toLowerCase(),
      name: form.name.trim(),
      yearlyQuota: form.yearlyQuota === "" ? null : Number(form.yearlyQuota),
      isPaid: form.isPaid,
      accrualMethod: form.accrualMethod,
      carryOverLimit: Number(form.carryOverLimit || 0),
      carryOverExpiryMonths: Number(form.carryOverExpiryMonths || 0),
      allowNegativeBalance: form.allowNegativeBalance,
      allowHalfDay: form.allowHalfDay,
      allowHourly: form.allowHourly,
      minimumNoticeDays: Number(form.minimumNoticeDays || 0),
      attachmentRequired: form.attachmentRequired,
      includePublicHolidays: form.includePublicHolidays,
      proratePartialYear: form.proratePartialYear,
      eligibility: {
        gender: form.eligibilityGender,
        minTenureMonths: Number(form.minTenureMonths || 0),
        probationDays: Number(form.probationDays || 0),
      },
    };

    setSaving(true);

    try {
      if (editing) {
        await updateLeaveType(editing.id, payload);
        toast.success(tr("Leave type updated"));
      } else {
        await createLeaveType(payload);
        toast.success(tr("Leave type created"));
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
      header: "Name",
      className: "font-medium",
      render: (leaveType) => leaveTypeLabel(leaveType),
    },
    {
      key: "code",
      header: "Code",
      className: "font-mono text-xs text-muted",
      render: (leaveType) => leaveType.code,
    },
    {
      key: "quota",
      header: "Yearly quota",
      className: "tabular-nums",
      render: (leaveType) =>
        leaveType.yearlyQuota === null
          ? tr("Unlimited")
          : tr("{count} days", { count: leaveType.yearlyQuota }),
    },
    {
      key: "policy",
      header: "Policy",
      className: "text-xs text-muted",
      render: (leaveType) =>
        `${tr(leaveType.accrualMethod || "annual_grant")}${
          leaveType.carryOverLimit
            ? ` · ${tr("carry {count}", { count: leaveType.carryOverLimit })}`
            : ""
        }`,
    },
    {
      key: "paid",
      header: "Pay",
      render: (leaveType) => (
        <StatusBadge tone={leaveType.isPaid ? "success" : "accent"}>
          {leaveType.isPaid ? tr("Paid") : tr("Unpaid")}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (leaveType) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => openEdit(leaveType)}> {tr("Edit")} </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-danger hover:text-danger"
            onClick={() =>
              ask({
                title: "Delete leave type",
                description: `"${leaveType.name}" will be removed.`,
                run: async () => {
                  await deleteLeaveType(leaveType.id);
                  toast.success(tr("Leave type deleted"));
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
      title={tr("Leave types")}
      description={tr("Quotas feed the leave balance and payroll deductions.")}
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" /> {tr("New leave type")} </Button>
      }
    >
      {presets.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">{tr("Start from a preset:")}</span>
          {presets.map((preset) => (
            <Button
              key={preset.code}
              variant="secondary"
              size="sm"
              onClick={() => applyPreset(preset)}
            >
              {leaveTypeLabel(preset)}
            </Button>
          ))}
        </div>
      ) : null}
      <DataTable
        columns={columns}
        rows={leaveTypes}
        loading={loading}
        error={error}
        errorTitle="Leave types did not load"
        onRetry={reload}
        empty={{
          title: "No leave types yet",
          description: "Add the leave your company offers.",
        }}
      />

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? "Edit leave type" : "New leave type"}
        description={tr("The code is a lowercase slug used by the API.")}
        footer={
          <>
            <Button variant="secondary" onClick={closeForm} disabled={saving}> {tr("Cancel")} </Button>
            <Button onClick={handleSubmit} loading={saving}>
              {editing ? "Save changes" : "Create leave type"}
            </Button>
          </>
        }
      >
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <Input
            label={tr("Name")}
            value={form.name}
            onChange={update("name")}
            error={fieldErrors.name}
          />
          <Input
            label={tr("Code")}
            value={form.code}
            onChange={update("code")}
            error={fieldErrors.code}
            hint="For example annual or unpaid-leave"
          />
          <Input
            label={tr("Yearly quota")}
            type="number"
            min={0}
            step={1}
            value={form.yearlyQuota}
            onChange={update("yearlyQuota")}
            error={fieldErrors.yearlyQuota}
            hint="Leave it blank for unlimited."
          />
          <Checkbox
            label={tr("Paid leave")}
            checked={form.isPaid}
            onChange={update("isPaid")}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label={tr("Accrual method")}
              value={form.accrualMethod}
              onChange={update("accrualMethod")}
            >
              <option value="annual_grant">{tr("Annual grant")}</option>
              <option value="monthly_accrual">{tr("Monthly accrual")}</option>
              <option value="per_hours_worked">{tr("Per hours worked")}</option>
              <option value="none">{tr("No automatic grant")}</option>
            </Select>
            <Input
              label={tr("Carry-over limit (days)")}
              type="number"
              min={0}
              step={0.5}
              value={form.carryOverLimit}
              onChange={update("carryOverLimit")}
              hint="0 turns carry-over off."
            />
            <Input
              label={tr("Carry-over expiry (months)")}
              type="number"
              min={0}
              max={24}
              value={form.carryOverExpiryMonths}
              onChange={update("carryOverExpiryMonths")}
              hint="0 means no expiry."
            />
            <Input
              label={tr("Minimum notice (days)")}
              type="number"
              min={0}
              value={form.minimumNoticeDays}
              onChange={update("minimumNoticeDays")}
            />
            <Select
              label={tr("Gender eligibility")}
              value={form.eligibilityGender}
              onChange={update("eligibilityGender")}
            >
              <option value="any">{tr("Any employee")}</option>
              <option value="female">{tr("Female")}</option>
              <option value="male">{tr("Male")}</option>
              <option value="other">{tr("Other")}</option>
            </Select>
            <Input
              label={tr("Minimum tenure (months)")}
              type="number"
              min={0}
              value={form.minTenureMonths}
              onChange={update("minTenureMonths")}
            />
            <Input
              label={tr("Probation wait (days)")}
              type="number"
              min={0}
              value={form.probationDays}
              onChange={update("probationDays")}
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Checkbox
              label={tr("Allow half-day leave")}
              checked={form.allowHalfDay}
              onChange={update("allowHalfDay")}
            />
            <Checkbox
              label={tr("Allow hourly leave")}
              checked={form.allowHourly}
              onChange={update("allowHourly")}
            />
            <Checkbox
              label={tr("Allow negative balance")}
              checked={form.allowNegativeBalance}
              onChange={update("allowNegativeBalance")}
            />
            <Checkbox
              label={tr("Require an attachment")}
              checked={form.attachmentRequired}
              onChange={update("attachmentRequired")}
            />
            <Checkbox
              label={tr("Prorate partial years")}
              checked={form.proratePartialYear}
              onChange={update("proratePartialYear")}
            />
            <Checkbox
              label={tr("Count public holidays as leave")}
              checked={form.includePublicHolidays}
              onChange={update("includePublicHolidays")}
            />
          </div>

          <FormError>{formError}</FormError>
        </form>
      </Modal>

      <div className="mt-5">
        <LeaveRolloverPanel />
      </div>

      <ConfirmDialog {...dialogProps} />
    </PageSection>
  );
}
