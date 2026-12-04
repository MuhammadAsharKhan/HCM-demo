import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import EmployeeAttendanceTab from "@/components/employees/EmployeeAttendanceTab";
import EmployeeCodeModal from "@/components/employees/EmployeeCodeModal";
import EmployeeFormModal from "@/components/employees/EmployeeFormModal";
import EmployeeLeaveTab from "@/components/employees/EmployeeLeaveTab";
import OnboardingChecklistCard from "@/components/onboarding/OnboardingChecklistCard";
import EmployeePayrollTab from "@/components/employees/EmployeePayrollTab";
import EmployeeProfileTab from "@/components/employees/EmployeeProfileTab";
import SalaryModal from "@/components/employees/SalaryModal";
import Button from "@/components/ui/Button";
import ErrorState from "@/components/ui/ErrorState";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PageHeader from "@/components/ui/PageHeader";
import PageLoading from "@/components/ui/PageLoading";
import StatusBadge from "@/components/ui/StatusBadge";
import Tabs, { tabId, tabPanelId } from "@/components/ui/Tabs";
import { getEmployeeOverview } from "@/api/employees.api";
import { eraseEmployee, exportEmployeeData } from "@/api/employeePrivacy.api";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useConfirm } from "@/hooks/useConfirm";
import { useResource } from "@/hooks/useResource";
import { deviceMonth } from "@/lib/time";
import { tr } from "@/i18n/translate";

const TAB_IDS = {
  profile: "profile",
  attendance: "attendance",
  leave: "leave",
  payroll: "payroll",
  onboarding: "onboarding",
};

const TABS = [
  { id: TAB_IDS.profile, label: "Profile" },
  { id: TAB_IDS.attendance, label: "Attendance" },
  { id: TAB_IDS.leave, label: "Leave" },
  { id: TAB_IDS.payroll, label: "Payroll" },
  { id: TAB_IDS.onboarding, label: "Onboarding" },
];

const TABS_PREFIX = "employee-360";

export default function EmployeeDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { ask, dialogProps } = useConfirm();

  const [tab, setTab] = useState(TAB_IDS.profile);
  const [month, setMonth] = useState(deviceMonth());
  const [editOpen, setEditOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const [salaryOpen, setSalaryOpen] = useState(false);

  const { data, loading, error, reload } = useResource(
    () => getEmployeeOverview(id, month),
    [id, month]
  );

  const profile = data?.profile;
  const isHr = user?.role === "hr";
  const canViewSalary = user?.role === "admin" || isHr;
  const isAdmin = user?.role === "admin";

  useDocumentTitle(profile?.name || "Employee");

  if (loading && !profile) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <PageLoading />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        {canViewSalary ? (
          <Button as={Link} to="/employees" variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {tr("Employees")} </Button>
        ) : null}
        <ErrorState
          title={tr("This employee record did not load")}
          message={error}
          onRetry={canViewSalary ? reload : undefined}
        />
      </div>
    );
  }

  const meta = [profile.code, profile.department, profile.designation]
    .filter(Boolean)
    .join(" · ");

  const exportData = async (format) => {
    try {
      await exportEmployeeData(profile.id, format);
    } catch (failure) {
      toast.error(failure?.response?.data?.message || "The export could not be created");
    }
  };

  const erase = () => {
    ask({
      title: "Erase this former employee's personal data?",
      description:
        "Name, contact details, national ID, face template, leave attachments and payslip names are removed. Attendance totals remain without location. This cannot be undone.",
      confirmLabel: "Erase personal data",
      run: async () => {
        await eraseEmployee(profile.id);
        toast.success(tr("Employee personal data erased"));
        reload();
      },
    });
  };

  return (
    <div className="space-y-6">
      {canViewSalary ? (
        <Button as={Link} to="/employees" variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {tr("Employees")} </Button>
      ) : null}

      <PageHeader
        title={profile.name}
        description={meta}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="employee" status={profile.status} />
            {isHr ? (
              <Button variant="secondary" onClick={() => setEditOpen(true)}> {tr("Edit employee")} </Button>
            ) : null}
            {isAdmin ? (
              <>
                <Button variant="secondary" onClick={() => setCodeOpen(true)}> {tr("Edit code")} </Button>
                <Button variant="secondary" onClick={() => exportData("json")}>
                  <Download className="h-4 w-4" aria-hidden="true" /> {tr("Data JSON")} </Button>
                <Button variant="secondary" onClick={() => exportData("pdf")}>
                  <Download className="h-4 w-4" aria-hidden="true" /> {tr("Data PDF")} </Button>
                {profile.status === "exited" && !profile.erasedAt ? (
                  <Button variant="secondary" className="text-danger" onClick={erase}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> {tr("Erase data")} </Button>
                ) : null}
              </>
            ) : null}
          </div>
        }
      />

      <Tabs
        tabs={TABS}
        value={tab}
        onChange={setTab}
        idPrefix={TABS_PREFIX}
        label={tr("Employee sections")}
      />

      <div
        role="tabpanel"
        id={tabPanelId(TABS_PREFIX, tab)}
        aria-labelledby={tabId(TABS_PREFIX, tab)}
        tabIndex={0}
      >
        {tab === TAB_IDS.profile ? (
          <EmployeeProfileTab employee={profile} canManageFace={isHr} />
        ) : null}

        {tab === TAB_IDS.attendance ? (
          <EmployeeAttendanceTab
            attendance={data.attendance}
            month={month}
            onMonthChange={setMonth}
          />
        ) : null}

        {tab === TAB_IDS.leave ? (
          <EmployeeLeaveTab
            balances={data.leaveBalances}
            recentLeaves={data.recentLeaves}
          />
        ) : null}

        {tab === TAB_IDS.onboarding ? (
          <OnboardingChecklistCard employeeId={profile.id} />
        ) : null}

        {tab === TAB_IDS.payroll ? (
          <EmployeePayrollTab
            employee={profile}
            payslips={data.payslips}
            canViewSalary={canViewSalary}
            canEditSalary={isHr}
            onEditSalary={() => setSalaryOpen(true)}
          />
        ) : null}
      </div>

      {editOpen ? (
        <EmployeeFormModal
          open={editOpen}
          mode="edit"
          employee={profile}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            toast.success(tr("Employee updated"));
            reload();
          }}
        />
      ) : null}

      {codeOpen ? (
        <EmployeeCodeModal
          open={codeOpen}
          employee={profile}
          onClose={() => setCodeOpen(false)}
          onSaved={() => {
            setCodeOpen(false);
            toast.success(tr("Employee code updated"));
            reload();
          }}
        />
      ) : null}

      {salaryOpen ? (
        <SalaryModal
          open={salaryOpen}
          employee={profile}
          onClose={() => setSalaryOpen(false)}
          onSaved={() => {
            setSalaryOpen(false);
            toast.success(tr("Salary updated"));
            reload();
          }}
        />
      ) : null}

      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
