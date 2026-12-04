import { useState } from "react";
import Button from "@/components/ui/Button";
import DateInput from "@/components/ui/DateInput";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import PhoneInput from "@/components/ui/PhoneInput";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";
import Switch from "@/components/ui/Switch";
import Textarea from "@/components/ui/Textarea";
import {
  listDepartments,
  listDesignations,
  listHolidayCalendars,
  listSites,
  listWorkSchedules,
} from "@/api/organization.api";
import { registerEmployee, updateEmployee } from "@/api/employees.api";
import { useAuth } from "@/hooks/useAuth";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { formatMoney } from "@/lib/format";
import { timezoneOptions } from "@/lib/regions";
import {
  GENDER_OPTIONS,
  isBusinessDate,
  validateEmail,
  validateName,
} from "@/lib/validation";
import { tr } from "@/i18n/translate";

const HRA_PERCENT = 40;
const MEDICAL_PERCENT = 10;
const STATUS_OPTIONS = [
  { value: "probation", label: "Probation" },
  { value: "active", label: "Active" },
  { value: "exited", label: "Exited" },
];

const emptyForm = () => ({
  name: "",
  email: "",
  departmentId: "",
  designationId: "",
  siteId: "",
  joinDate: "",
  contractEndDate: "",
  probationEndDate: "",
  basicSalary: "",
  gender: "",
  phone: "",
  address: "",
  addressLine1: "",
  addressLine2: "",
  region: "",
  postalCode: "",
  nationalId: "",
  dateOfBirth: "",
  timezone: "",
  workScheduleId: "",
  holidayCalendarId: "",
  status: "active",
  exitDate: "",
});

const formFromEmployee = (employee) => ({
  name: employee.name || "",
  email: employee.email || "",
  departmentId: employee.departmentId || "",
  designationId: employee.designationId || "",
  siteId: employee.siteId || "",
  joinDate: employee.joinDate || "",
  contractEndDate: employee.contractEndDate || "",
  probationEndDate: employee.probationEndDate || "",
  basicSalary: String(employee.basicSalary ?? ""),
  gender: employee.gender || "",
  phone: employee.phone || "",
  address: employee.address || "",
  addressLine1: employee.addressLine1 || "",
  addressLine2: employee.addressLine2 || "",
  region: employee.region || "",
  postalCode: employee.postalCode || "",
  nationalId: employee.nationalId || "",
  dateOfBirth: employee.dateOfBirth || "",
  timezone: employee.timezone || "",
  workScheduleId: employee.workScheduleId || "",
  holidayCalendarId: employee.holidayCalendarId || "",
  status: employee.status || "active",
  exitDate: employee.exitDate || "",
});

const validate = (form, mode) => {
  const errors = {};

  const nameError = validateName(form.name);
  if (nameError) errors.name = nameError;

  const emailError = validateEmail(form.email);
  if (emailError) errors.email = emailError;

  if (!form.departmentId) errors.departmentId = tr("Choose a department");
  if (!isBusinessDate(form.joinDate)) errors.joinDate = "Choose a join date";
  if (form.dateOfBirth && !isBusinessDate(form.dateOfBirth)) {
    errors.dateOfBirth = "Enter the date as YYYY-MM-DD";
  }
  if (form.nationalId.trim().length > 64) {
    errors.nationalId = "Use 64 characters or fewer";
  }
  if (form.addressLine1.trim().length > 200) errors.addressLine1 = "Use 200 characters or fewer";
  if (form.addressLine2.trim().length > 200) errors.addressLine2 = "Use 200 characters or fewer";
  if (form.region.trim().length > 100) errors.region = "Use 100 characters or fewer";
  if (form.postalCode.trim().length > 32) errors.postalCode = "Use 32 characters or fewer";
  if (form.exitDate && !isBusinessDate(form.exitDate)) {
    errors.exitDate = "Enter the date as YYYY-MM-DD";
  }
  if (form.exitDate && form.joinDate && form.exitDate < form.joinDate) {
    errors.exitDate = "Exit date is before the join date";
  }
  if (form.contractEndDate && !isBusinessDate(form.contractEndDate)) {
    errors.contractEndDate = "Enter the date as YYYY-MM-DD";
  }
  if (form.probationEndDate && !isBusinessDate(form.probationEndDate)) {
    errors.probationEndDate = "Enter the date as YYYY-MM-DD";
  }

  if (mode === "create") {
    const salary = Number(form.basicSalary);
    if (!form.basicSalary) errors.basicSalary = "Basic salary is required";
    else if (!(salary > 0)) errors.basicSalary = "Basic salary must be above 0";
  }

  return errors;
};

export default function EmployeeFormModal({
  open,
  onClose,
  mode = "create",
  employee,
  onSaved,
}) {
  const mountedRef = useMountedRef();
  const { company } = useAuth();
  const nationalIdLabel = company?.nationalIdLabel?.trim() || "National ID";
  const { data, loading, error, reload } = useResource(
    () =>
      Promise.all([
        listDepartments({ active: "true" }),
        listDesignations(),
        listWorkSchedules({ active: "true" }),
        listHolidayCalendars(),
        listSites(),
      ]),
    []
  );

  const [form, setForm] = useState(() =>
    mode === "edit" && employee ? formFromEmployee(employee) : emptyForm()
  );
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sendInvitation, setSendInvitation] = useState(false);

  const departments = data?.[0]?.departments || [];
  const designations = data?.[1]?.designations || [];
  const schedules = data?.[2]?.schedules || [];
  const calendars = data?.[3]?.calendars || [];
  const sites = data?.[4]?.sites || [];
  // An employee already on a deactivated site keeps it listed, so saving an
  // unrelated field does not silently move them.
  const siteChoices = sites.filter(
    (site) => site.isActive || site.id === form.siteId
  );
  const designationChoices = form.departmentId
    ? designations.filter(
        (designation) =>
          !designation.departmentId || designation.departmentId === form.departmentId
      )
    : designations;

  const basicSalary = Number(form.basicSalary) || 0;
  const grossPreview = basicSalary * (1 + HRA_PERCENT / 100 + MEDICAL_PERCENT / 100);

  const update = (field) => (event) => {
    const { value } = event.target;
    setForm((previous) => {
      const next = { ...previous, [field]: value };
      if (field === "departmentId") next.designationId = "";
      return next;
    });
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const close = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = validate(form, mode);
    setFieldErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);

    const payload = {
      name: form.name.trim().normalize("NFC"),
      email: form.email.trim(),
      departmentId: form.departmentId,
      designationId: form.designationId || null,
      siteId: form.siteId || null,
      joinDate: form.joinDate,
      contractEndDate: form.contractEndDate || null,
      probationEndDate: form.probationEndDate || null,
      gender: form.gender || undefined,
      phone: form.phone.trim(),
      address: form.address.trim(),
      addressLine1: form.addressLine1.trim(),
      addressLine2: form.addressLine2.trim(),
      region: form.region.trim(),
      postalCode: form.postalCode.trim(),
      nationalId: form.nationalId.trim(),
      dateOfBirth: form.dateOfBirth || undefined,
      timezone: form.timezone || undefined,
      workScheduleId: form.workScheduleId || null,
      holidayCalendarId: form.holidayCalendarId || null,
    };

    try {
      const result =
        mode === "create"
          ? await registerEmployee({
              ...payload,
              basicSalary,
              status: form.status === "probation" ? "probation" : "active",
              sendInvitation,
            })
          : await updateEmployee(employee.id, {
              ...payload,
              status: form.status,
              exitDate: form.exitDate || null,
            });

      if (!mountedRef.current) return;
      onSaved(result);
    } catch (failure) {
      if (!mountedRef.current) return;
      setFieldErrors(getFieldErrors(failure));
      setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={tr(mode === "create" ? "Register employee" : "Edit employee")}
      description={
        mode === "create"
          ? tr("The employee record and its sign-in account are created together.")
          : tr("Setting an exit date ends the record and deactivates the sign-in.")
      }
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}> {tr("Cancel")} </Button>
          <Button onClick={handleSubmit} loading={saving}>
            {mode === "create" ? tr("Create employee") : tr("Save changes")}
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
          label={tr("Email")}
          type="email"
          autoComplete="off"
          value={form.email}
          onChange={update("email")}
          error={fieldErrors.email}
          hint={tr("This is the sign-in address and must be unique.")}
        />

        {error ? (
          <div className="space-y-2 rounded-control border border-line px-3 py-2">
            <p className="text-sm text-muted"> {tr("Departments did not load.")} </p>
            <Button variant="secondary" size="sm" onClick={reload}> {tr("Try again")} </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label={tr("Department")}
              value={form.departmentId}
              onChange={update("departmentId")}
              error={fieldErrors.departmentId}
              disabled={loading}
            >
              <option value="">
                {loading ? tr("Loading departments") : tr("Choose a department")}
              </option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
            <Select
              label={tr("Designation")}
              value={form.designationId}
              onChange={update("designationId")}
              error={fieldErrors.designationId}
              disabled={loading}
              hint={
                form.departmentId
                  ? "Only designations of the chosen department are listed."
                  : undefined
              }
            >
              <option value="">{tr("No designation")}</option>
              {designationChoices.map((designation) => (
                <option key={designation.id} value={designation.id}>
                  {designation.name}
                </option>
              ))}
            </Select>
          </div>
        )}

        <Select
          label={tr("Site")}
          value={form.siteId}
          onChange={update("siteId")}
          error={fieldErrors.siteId}
          hint={tr("Optional. The employee's primary work location.")}
        >
          <option value="">{tr("No site")}</option>
          {siteChoices.map((site) => (
            <option key={site.id} value={site.id}>
              {site.isActive ? site.name : `${site.name} (${tr("Inactive")})`}
            </option>
          ))}
        </Select>

        <div className="grid gap-4 sm:grid-cols-2">
          <DateInput
            label={tr("Join date")}
            value={form.joinDate}
            onChange={update("joinDate")}
            error={fieldErrors.joinDate}
          />
          {mode === "create" ? (
            <Input
              label={tr("Basic salary")}
              type="number"
              min={0}
              step={1000}
              inputMode="numeric"
              value={form.basicSalary}
              onChange={update("basicSalary")}
              error={fieldErrors.basicSalary}
              hint={`Monthly amount in the company currency. Gross is ${formatMoney(grossPreview)}.`}
            />
          ) : (
            <DateInput
              label={tr("Exit date")}
              value={form.exitDate}
              onChange={update("exitDate")}
              error={fieldErrors.exitDate}
              hint="Leave empty while the employee is still with the company."
            />
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <DateInput
            label={tr("Contract end date (optional)")}
            value={form.contractEndDate}
            onChange={update("contractEndDate")}
            error={fieldErrors.contractEndDate}
            hint={tr("Feeds the expiry reminders and the Expiring soon list.")}
          />
          <DateInput
            label={tr("Probation end date (optional)")}
            value={form.probationEndDate}
            onChange={update("probationEndDate")}
            error={fieldErrors.probationEndDate}
            hint={tr("Feeds the expiry reminders and the Expiring soon list.")}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={tr("Gender")}
            value={form.gender}
            onChange={update("gender")}
            error={fieldErrors.gender}
          >
            <option value="">{tr("Not set")}</option>
            {GENDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <Select
            label={tr("Status")}
            value={form.status}
            onChange={update("status")}
            error={fieldErrors.status}
          >
            {STATUS_OPTIONS.filter((option) =>
              mode === "create" ? option.value !== "exited" : true
            ).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <PhoneInput
            label={tr("Phone")}
            value={form.phone}
            onChange={update("phone")}
            error={fieldErrors.phone}
            defaultCountry={company?.country}
          />
          <DateInput
            label={tr("Date of birth")}
            value={form.dateOfBirth}
            onChange={update("dateOfBirth")}
            error={fieldErrors.dateOfBirth}
          />
        </div>

        <Input
          label={nationalIdLabel}
          value={form.nationalId}
          onChange={update("nationalId")}
          error={fieldErrors.nationalId}
          hint="Optional. Visible to Admin and HR; lists show only the last four characters."
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={tr("Address line 1")} value={form.addressLine1} onChange={update("addressLine1")} error={fieldErrors.addressLine1} />
          <Input label={tr("Address line 2 (optional)")} value={form.addressLine2} onChange={update("addressLine2")} error={fieldErrors.addressLine2} />
          <Input label={tr("Region or state (optional)")} value={form.region} onChange={update("region")} error={fieldErrors.region} />
          <Input label={tr("Postal code (optional)")} value={form.postalCode} onChange={update("postalCode")} error={fieldErrors.postalCode} />
        </div>

        <Select
          label={tr("Work timezone (optional)")}
          value={form.timezone}
          onChange={update("timezone")}
          hint="Used for this employee's display. Office hours remain on the company calendar."
        >
          <option value="">{tr("Company timezone")}</option>
          {timezoneOptions().map((zone) => (
            <option key={zone.value} value={zone.value}>
              {zone.label}
            </option>
          ))}
        </Select>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={tr("Work schedule")}
            value={form.workScheduleId}
            onChange={update("workScheduleId")}
            hint="Overrides the department and company default."
          >
            <option value="">{tr("Company default")}</option>
            {schedules.map((schedule) => (
              <option key={schedule.id} value={schedule.id}>
                {schedule.name}
              </option>
            ))}
          </Select>
          <Select
            label={tr("Holiday calendar")}
            value={form.holidayCalendarId}
            onChange={update("holidayCalendarId")}
            hint="Overrides the department and company default."
          >
            <option value="">{tr("Company default")}</option>
            {calendars.map((calendar) => (
              <option key={calendar.id} value={calendar.id}>
                {calendar.name}
              </option>
            ))}
          </Select>
        </div>

        {mode === "create" ? (
          <>
            <Switch
              label={tr("Email an invitation instead of a temporary password")}
              hint="The link is single-use and expires automatically. No password is shown here."
              checked={sendInvitation}
              onChange={(event) => setSendInvitation(event.target.checked)}
              disabled={saving}
            />
            <p className="rounded-control border border-line bg-surface px-3 py-2 text-xs text-muted"> {tr("Basic")} {formatMoney(basicSalary)} {tr("with house rent at")} {HRA_PERCENT}{tr("% and medical at")} {MEDICAL_PERCENT}{tr("% gives a gross of")} {formatMoney(grossPreview)}.
            </p>
          </>
        ) : null}

        <FormError>{formError}</FormError>
      </form>
    </Modal>
  );
}
