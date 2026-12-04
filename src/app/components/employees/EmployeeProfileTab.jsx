import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import StatusBadge from "@/components/ui/StatusBadge";
import EmployeeDocumentsCard from "@/components/employees/EmployeeDocumentsCard";
import { getEmployeeFaceStatus, removeEmployeeFace } from "@/api/attendance.api";
import { listHolidayCalendars, listWorkSchedules } from "@/api/organization.api";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { useAuth } from "@/hooks/useAuth";
import { useConfirm } from "@/hooks/useConfirm";
import { useResource } from "@/hooks/useResource";
import { formatDate, formatDateTimeIn } from "@/lib/format";
import { tr } from "@/i18n/translate";

const Detail = ({ label, value }) => (
  <div>
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="mt-0.5 break-words text-sm">{value || "-"}</dd>
  </div>
);

const GENDER_LABELS = { male: "Male", female: "Female", other: "Other" };
const genderLabel = (value) => (GENDER_LABELS[value] ? tr(GENDER_LABELS[value]) : "-");

export default function EmployeeProfileTab({ employee, canManageFace = false }) {
  const timeZone = useCompanyTimeZone();
  const { company, user } = useAuth();
  const canManageDocuments = user?.role === "admin" || user?.role === "hr";
  const nationalIdLabel = company?.nationalIdLabel?.trim() || tr("National ID");
  const { ask, dialogProps } = useConfirm();

  const showFace = canManageFace && company?.faceRecognitionEnabled === true;
  const face = useResource(
    () =>
      showFace && employee.id
        ? getEmployeeFaceStatus(employee.id)
        : Promise.resolve(null),
    [showFace, employee.id]
  );
  const assignments = useResource(
    () => Promise.all([listWorkSchedules(), listHolidayCalendars()]),
    []
  );

  const scheduleLabel = !employee.workScheduleId
    ? tr("Company default")
    : assignments.data
      ? assignments.data[0].schedules.find(
          (schedule) => schedule.id === employee.workScheduleId
        )?.name ?? tr("Assigned schedule")
      : tr("Loading…");
  const calendarLabel = !employee.holidayCalendarId
    ? tr("Company default")
    : assignments.data
      ? assignments.data[1].calendars.find(
          (calendar) => calendar.id === employee.holidayCalendarId
        )?.name ?? tr("Assigned calendar")
      : tr("Loading…");

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label={tr("Employee code")} value={employee.code} />
          <Detail label={tr("Email")} value={employee.email} />
          <Detail label={tr("Phone")} value={employee.phone} />
          <Detail label={tr("Department")} value={employee.department} />
          <Detail label={tr("Designation")} value={employee.designation} />
          <Detail label={tr("Site")} value={employee.site || tr("No site")} />
          <div>
            <dt className="text-xs text-muted">{tr("Status")}</dt>
            <dd className="mt-1">
              <StatusBadge kind="employee" status={employee.status} />
            </dd>
          </div>
          <Detail label={tr("Work schedule")} value={scheduleLabel} />
          <Detail label={tr("Holiday calendar")} value={calendarLabel} />
          <Detail label={tr("Join date")} value={formatDate(employee.joinDate)} />
          <Detail label={tr("Exit date")} value={employee.exitDate ? formatDate(employee.exitDate) : "-"} />
          <Detail
            label={tr("Contract end date")}
            value={employee.contractEndDate ? formatDate(employee.contractEndDate) : "-"}
          />
          <Detail
            label={tr("Probation end date")}
            value={employee.probationEndDate ? formatDate(employee.probationEndDate) : "-"}
          />
          <Detail label={tr("Date of birth")} value={employee.dateOfBirth ? formatDate(employee.dateOfBirth) : "-"} />
          <Detail label={tr("Gender")} value={genderLabel(employee.gender)} />
          {employee.nationalId ? (
            <Detail label={nationalIdLabel} value={employee.nationalId} />
          ) : null}
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs text-muted">{tr("Address")}</dt>
            <dd className="mt-0.5 whitespace-pre-line break-words text-sm">
              <span dir="auto">
                {[employee.addressLine1, employee.addressLine2, employee.region, employee.postalCode]
                  .filter(Boolean)
                  .join("\n") || employee.address || "-"}
              </span>
            </dd>
          </div>
        </dl>
      </Card>

      {showFace ? (
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight">{tr("Face enrolment")}</h2>
              <p className="mt-1 text-sm text-muted"> {tr("Camera check-in compares this employee with a template they enrol themselves.")} </p>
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
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-text-2">
                {face.data?.enrolled && face.data?.enrolledAt
                  ? tr("Enrolled on {date}", {
                      date: formatDateTimeIn(face.data.enrolledAt, timeZone),
                    })
                  : tr("This employee has not enrolled a face.")}
              </p>
              {face.data?.enrolled ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    ask({
                      title: "Remove this face enrolment?",
                      description:
                        "Camera check-in stops comparing this employee's face until they enrol again.",
                      confirmLabel: "Remove",
                      run: async () => {
                        await removeEmployeeFace(employee.id);
                        toast.success(tr("Face enrolment removed"));
                        face.reload();
                      },
                    })
                  }
                > {tr("Remove enrolment")} </Button>
              ) : null}
            </div>
          )}

          <p className="mt-3 text-xs text-muted"> {tr("The template itself is never returned by the API or written to the audit log.")} </p>
        </Card>
      ) : null}

      <EmployeeDocumentsCard
        employeeId={employee.id}
        canManage={canManageDocuments}
      />

      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
