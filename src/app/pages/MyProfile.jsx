import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import FaceEnrolModal from "@/components/attendance/FaceEnrolModal";
import EmployeeDocumentsCard from "@/components/employees/EmployeeDocumentsCard";
import OnboardingChecklistCard from "@/components/onboarding/OnboardingChecklistCard";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import FormError from "@/components/ui/FormError";
import Input from "@/components/ui/Input";
import PhoneInput from "@/components/ui/PhoneInput";
import PageHeader from "@/components/ui/PageHeader";
import Select from "@/components/ui/Select";
import StatusBadge from "@/components/ui/StatusBadge";
import Textarea from "@/components/ui/Textarea";
import { ThemeAppearance } from "@/components/ui/ThemeToggle";
import { getFaceStatus, removeMyFace } from "@/api/attendance.api";
import { exportMyData, getEmployeeProfile, updateMyProfile } from "@/api/profile.api";
import { ROLE_LABELS } from "@/config/menus";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { useAuth } from "@/hooks/useAuth";
import { useConfirm } from "@/hooks/useConfirm";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useMountedRef } from "@/hooks/useMountedRef";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage, getFieldErrors } from "@/lib/errors";
import { formatDateTimeIn } from "@/lib/format";
import { CHANGE_PASSWORD_PATH, SECURITY_PATH } from "@/lib/navigation";
import { timezoneOptions } from "@/lib/regions";
import { tr } from "@/i18n/translate";

const EMPTY_CONTACT = {
  phone: "",
  address: "",
  addressLine1: "",
  addressLine2: "",
  region: "",
  postalCode: "",
  timezone: "",
  timeDisplay: "company",
};

const validate = (form) => {
  const errors = {};

  if (form.phone.length > 30) errors.phone = "Phone is too long";
  if (form.addressLine1.length > 200) errors.addressLine1 = "Address line is too long";
  if (form.addressLine2.length > 200) errors.addressLine2 = "Address line is too long";
  if (form.region.length > 100) errors.region = "Region is too long";
  if (form.postalCode.length > 32) errors.postalCode = "Postal code is too long";

  return errors;
};

export default function MyProfile() {
  useDocumentTitle("My profile");

  const { user, employee, applyEmployee, company } = useAuth();
  const { refreshAccount } = useAuth();
  const { data, loading, error } = useResource(
    () =>
      employee?.id
        ? getEmployeeProfile(employee.id)
        : Promise.resolve({ employee: null }),
    [employee?.id]
  );
  const mountedRef = useMountedRef();
  const timeZone = useCompanyTimeZone();

  const faceEnabled = company?.faceRecognitionEnabled === true;
  const face = useResource(
    () => (faceEnabled ? getFaceStatus() : Promise.resolve({ enabled: false })),
    [faceEnabled]
  );
  const { ask, dialogProps } = useConfirm();
  const [enrolOpen, setEnrolOpen] = useState(false);

  const [form, setForm] = useState(EMPTY_CONTACT);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const record = data?.employee || null;

  useEffect(() => {
    if (!record) return;
    setForm({
      phone: record.phone || "",
      address: record.address || "",
      addressLine1: record.addressLine1 || "",
      addressLine2: record.addressLine2 || "",
      region: record.region || "",
      postalCode: record.postalCode || "",
      timezone: record.timezone || "",
      timeDisplay: user?.timeDisplay || "company",
    });
  }, [record, user?.timeDisplay]);

  const update = (field) => (event) => {
    const { value } = event.target;
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => ({ ...previous, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = validate(form);
    setFieldErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);

    try {
      const result = await updateMyProfile({
        phone: form.phone.trim(),
        address: form.address.trim(),
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim(),
        region: form.region.trim(),
        postalCode: form.postalCode.trim(),
        timezone: form.timezone || null,
        timeDisplay: form.timeDisplay,
      });
      if (!mountedRef.current) return;

      if (result.employee) {
        applyEmployee({
          id: result.employee.id,
          code: result.employee.code,
          name: result.employee.name,
          department: employee?.department ?? null,
          designation: employee?.designation ?? null,
          status: result.employee.status,
          timezone: result.employee.timezone ?? null,
        });
        setForm({
          phone: result.employee.phone || "",
          address: result.employee.address || "",
          addressLine1: result.employee.addressLine1 || "",
          addressLine2: result.employee.addressLine2 || "",
          region: result.employee.region || "",
          postalCode: result.employee.postalCode || "",
          timezone: result.employee.timezone || "",
          timeDisplay: result.user?.timeDisplay || form.timeDisplay,
        });
      }
      await refreshAccount();
      toast.success(tr("Profile updated"));
    } catch (failure) {
      if (!mountedRef.current) return;
      setFieldErrors(getFieldErrors(failure));
      setFormError(getErrorMessage(failure));
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };

  const downloadMyData = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const data = await exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "my-data.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(tr("Your data export is ready"));
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title={tr("My profile")}
        description={tr("Your employee record and the contact details you can change.")}
        actions={
          <>
            <Button
              variant="secondary"
              loading={exporting}
              onClick={downloadMyData}
            > {tr("Download my data")} </Button>
            <Button as={Link} to={SECURITY_PATH} variant="secondary"> {tr("Security")} </Button>
            <Button as={Link} to={CHANGE_PASSWORD_PATH} variant="secondary"> {tr("Change password")} </Button>
          </>
        }
      />

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Employee record")}</h2>

        {loading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="skeleton h-8 w-full" />
            ))}
          </div>
        ) : (
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted">{tr("Name")}</dt>
              <dd className="mt-0.5 font-medium">{user?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{tr("Email")}</dt>
              <dd className="mt-0.5 break-all"><bdi>{user?.email}</bdi></dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{tr("Role")}</dt>
              <dd className="mt-0.5">{tr(ROLE_LABELS[user?.role] || "-")}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{tr("Employee code")}</dt>
              <dd className="mt-0.5 tabular-nums">{employee?.code || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{tr("Department")}</dt>
              <dd className="mt-0.5">{employee?.department || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{tr("Designation")}</dt>
              <dd className="mt-0.5">{employee?.designation || "-"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">{tr("Status")}</dt>
              <dd className="mt-0.5">
                <StatusBadge kind="employee" status={employee?.status} />
              </dd>
            </div>
          </dl>
        )}
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-semibold tracking-tight">{tr("Contact details")}</h2>
        <p className="mt-1 text-sm text-muted"> {tr("Phone and address are the only fields you can edit here.")} </p>

        {error ? (
          <p className="mt-4 rounded-control border border-line bg-surface px-3 py-2 text-xs text-muted"> {tr("Saved contact details did not load. You can still update them below.")} </p>
        ) : null}

        <form className="mt-4 max-w-xl space-y-4" onSubmit={handleSubmit} noValidate>
          <PhoneInput
            label={tr("Phone")}
            value={form.phone}
            onChange={update("phone")}
            error={fieldErrors.phone}
            defaultCountry={company?.country}
            hint={tr("Stored in international format.")}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={tr("Address line 1")} value={form.addressLine1} onChange={update("addressLine1")} error={fieldErrors.addressLine1} />
            <Input label={tr("Address line 2 (optional)")} value={form.addressLine2} onChange={update("addressLine2")} error={fieldErrors.addressLine2} />
            <Input label={tr("Region or state (optional)")} value={form.region} onChange={update("region")} error={fieldErrors.region} />
            <Input label={tr("Postal code (optional)")} value={form.postalCode} onChange={update("postalCode")} error={fieldErrors.postalCode} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label={tr("Time display")}
              value={form.timeDisplay}
              onChange={update("timeDisplay")}
              hint={tr("Device time follows this browser's timezone.")}
            >
              <option value="company">{tr("Company time")}</option>
              <option value="device">{tr("Device time")}</option>
            </Select>
            <Select
              label={tr("My work timezone (optional)")}
              value={form.timezone}
              onChange={update("timezone")}
              hint={tr("Leave empty to use the company timezone.")}
            >
              <option value="">{tr("Company timezone")}</option>
              {timezoneOptions().map((zone) => (
                <option key={zone.value} value={zone.value}>{zone.label}</option>
              ))}
            </Select>
          </div>

          <FormError>{formError}</FormError>

          <Button type="submit" loading={saving} disabled={loading}> {tr("Save changes")} </Button>
        </form>
      </Card>

      <EmployeeDocumentsCard
        employeeId={employee?.id}
        includeReference={false}
      />

      {employee?.id ? (
        <OnboardingChecklistCard employeeId={employee.id} readOnly />
      ) : null}

      <Card className="p-6">
        <ThemeAppearance />
        <p className="mt-3 text-xs text-muted"> {tr("The choice is stored in this browser only.")} </p>
      </Card>

      {company?.faceRecognitionEnabled === true ? (
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">{tr("Face enrolment")}</h2>
            <p className="mt-1 text-sm text-muted"> {tr("Camera check-in can compare your face with a template you enrol here.")} </p>
          </div>
          {face.loading || face.data?.available === false ? null : (
            <StatusBadge
              kind="face"
              status={face.data?.enrolled ? "enrolled" : "not_enrolled"}
            />
          )}
        </div>

        {face.loading ? (
          <div className="mt-4 skeleton h-5 w-48" aria-busy="true" />
        ) : face.error ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted">{face.error.message}</p>
            <Button variant="secondary" size="sm" onClick={face.reload}> {tr("Try again")} </Button>
          </div>
        ) : face.data?.available === false ? null : (
          <>
            <p className="mt-4 text-sm text-text-2">
              {face.data?.enrolled && face.data?.enrolledAt
                ? `Enrolled on ${formatDateTimeIn(face.data.enrolledAt, timeZone)}`
                : "No template is stored for your account yet."}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => setEnrolOpen(true)}>
                {face.data?.enrolled ? "Enrol again" : "Enrol face"}
              </Button>
              {face.data?.enrolled ? (
                <Button
                  variant="secondary"
                  onClick={() =>
                    ask({
                      title: "Remove face enrolment?",
                      description:
                        "Camera check-in stops comparing your face until you enrol again.",
                      confirmLabel: "Remove",
                      run: async () => {
                        await removeMyFace();
                        toast.success(tr("Face enrolment removed"));
                        face.reload();
                      },
                    })
                  }
                > {tr("Remove")} </Button>
              ) : null}
            </div>

            <p className="mt-3 text-xs text-muted"> {tr("Only a numeric face template is stored, never a photo.")} </p>
          </>
        )}
      </Card>
      ) : null}

      <FaceEnrolModal
        open={enrolOpen}
        onClose={() => setEnrolOpen(false)}
        onEnrolled={() => {
          setEnrolOpen(false);
          toast.success(tr("Face enrolled"));
          face.reload();
        }}
      />

      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
