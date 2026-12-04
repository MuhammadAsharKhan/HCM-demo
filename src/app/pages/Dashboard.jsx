import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LayoutDashboard, Plus } from "lucide-react";
import toast from "react-hot-toast";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import { LiveMeetingBanner } from "@/components/meetings/MeetingSpotlight";
import MyDay from "@/components/dashboard/MyDay";
import FilterBar from "@/components/data/FilterBar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import PageSection from "@/components/ui/PageSection";
import { getAdminDashboard, getHrDashboard, getMyDashboard } from "@/api/dashboard.api";
import { getMeetingSummary } from "@/api/meetings.api";
import { listDepartments } from "@/api/organization.api";
import { useAuth } from "@/hooks/useAuth";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { addDays, todayInZone } from "@/lib/time";
import { tr } from "@/i18n/translate";

const AdminDashboard = lazy(() => import("@/components/dashboard/AdminDashboard"));
const HrDashboard = lazy(() => import("@/components/dashboard/HrDashboard"));
const EmployeeDashboard = lazy(() => import("@/components/dashboard/EmployeeDashboard"));
// These dialogs are only needed after a click. Loading them with the page made
// the browser fetch the phone-input and user-management chunks before the
// greeting could paint on a throttled phone.
const EmployeeFormModal = lazy(() => import("@/components/employees/EmployeeFormModal"));
const CreateHrModal = lazy(() => import("@/components/users/CreateHrModal"));
const TemporaryPasswordModal = lazy(
  () => import("@/components/users/TemporaryPasswordModal")
);

const PERIODS = [
  { value: "month", label: "This month" },
  { value: "week", label: "Last 7 days" },
  { value: "year", label: "This year" },
];

const rangeFor = (period, timeZone) => {
  const today = todayInZone(timeZone);

  if (period === "week") return { from: addDays(today, -6), to: today };
  if (period === "year") return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return { from: `${today.slice(0, 7)}-01`, to: today };
};

function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid grid-cols-2 gap-2.5 min-[1100px]:grid-cols-4 min-[1100px]:gap-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton h-[126px] rounded-card" />
        ))}
      </div>
      <div className="grid gap-4 min-[1100px]:grid-cols-[1.6fr_1fr]">
        <div className="skeleton h-[268px] rounded-card" />
        <div className="skeleton h-[268px] rounded-card" />
      </div>
      <div className="grid gap-4 min-[1100px]:grid-cols-[1fr_1.6fr]">
        <div className="skeleton h-[230px] rounded-card" />
        <div className="skeleton h-[230px] rounded-card" />
      </div>
      <span className="sr-only" role="status"> {tr("Loading the dashboard")} </span>
    </div>
  );
}

export default function Dashboard() {
  useDocumentTitle("Dashboard");

  const { user } = useAuth();
  const timeZone = useCompanyTimeZone();
  const role = user?.role;
  const canFilter = role === "admin" || role === "hr";

  const [searchParams, setSearchParams] = useSearchParams();
  const initialRange = useMemo(() => rangeFor("month", timeZone), [timeZone]);
  const dateParam = (name) => {
    const value = searchParams.get(name) || "";
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
  };
  const [period, setPeriod] = useState(() =>
    dateParam("from") ? searchParams.get("period") || "" : searchParams.get("period") || "month"
  );
  const [from, setFrom] = useState(
    () => dateParam("from") || initialRange.from
  );
  const [to, setTo] = useState(() => dateParam("to") || initialRange.to);
  const [departmentId, setDepartmentId] = useState(
    () => searchParams.get("department") || ""
  );

  const syncUrl = ({ nextPeriod, nextFrom, nextTo, nextDepartment }) => {
    const params = new URLSearchParams();
    if (nextPeriod) params.set("period", nextPeriod);
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    if (nextDepartment) params.set("department", nextDepartment);
    setSearchParams(params, { replace: true });
  };

  const [employeeOpen, setEmployeeOpen] = useState(false);
  const [hrOpen, setHrOpen] = useState(false);
  const [temporary, setTemporary] = useState(null);

  // Download and parse the role's dashboard while the numbers are in flight,
  // instead of after they arrive. The chart library lives in its own chunk, so
  // this stays small.
  useEffect(() => {
    if (role === "admin") void import("@/components/dashboard/AdminDashboard");
    else if (role === "hr") void import("@/components/dashboard/HrDashboard");
    else if (role === "employee") void import("@/components/dashboard/EmployeeDashboard");
  }, [role]);

  const dashboardCacheKey = user?.id
    ? `dashboard:${user.id}:${role}:${from}:${to}:${departmentId}`
    : "";

  const { data, loading, error, reload } = useResource(() => {
    if (role === "admin") {
      return getAdminDashboard({
        from,
        to,
        department: departmentId || undefined,
      }).then((admin) => ({ admin }));
    }

    if (role === "hr") {
      return Promise.all([
        getHrDashboard({ from, to, department: departmentId || undefined }),
        getMyDashboard(),
      ]).then(([hr, me]) => ({ hr, me }));
    }

    return getMyDashboard().then((me) => ({ me }));
  }, [role, from, to, departmentId, user?.id], {
    cacheKey: dashboardCacheKey,
    cacheTtl: 600_000,
  });

  const { data: org } = useResource(
    () => (canFilter ? listDepartments() : Promise.resolve(null)),
    [canFilter, user?.id],
    { cacheKey: canFilter && user?.id ? `departments:${user.id}` : "", cacheTtl: 300_000 }
  );
  const meetings = useResource(() => getMeetingSummary(), [role, user?.id], {
    cacheKey: user?.id ? `meetings:${user.id}:${role}` : "",
    cacheTtl: 60_000,
  });
  const departments = org?.departments || [];

  const applyPeriod = (next, nextDepartment = departmentId) => {
    setPeriod(next);
    const range = rangeFor(next, timeZone);
    setFrom(range.from);
    setTo(range.to);
    syncUrl({
      nextPeriod: next,
      nextFrom: range.from,
      nextTo: range.to,
      nextDepartment,
    });
  };

  const applyDepartment = (next) => {
    setDepartmentId(next);
    syncUrl({
      nextPeriod: period,
      nextFrom: from,
      nextTo: to,
      nextDepartment: next,
    });
  };

  const filterBar = canFilter ? (
    <FilterBar
      dense={role === "admin"}
      filters={[
        {
          key: "period",
          label: "Period",
          allLabel: "Custom range",
          value: period,
          onChange: applyPeriod,
          options: PERIODS,
        },
        {
          key: "department",
          label: "Department",
          allLabel: "All departments",
          value: departmentId,
          onChange: applyDepartment,
          options: departments.map((department) => ({
            value: department.id,
            label: department.name,
          })),
        },
      ]}
      dateRange={{
        from,
        to,
        onFromChange: (value) => {
          setFrom(value);
          setPeriod("");
          syncUrl({
            nextPeriod: "",
            nextFrom: value,
            nextTo: to,
            nextDepartment: departmentId,
          });
        },
        onToChange: (value) => {
          setTo(value);
          setPeriod("");
          syncUrl({
            nextPeriod: "",
            nextFrom: from,
            nextTo: value,
            nextDepartment: departmentId,
          });
        },
      }}
      onClear={() => {
        setDepartmentId("");
        applyPeriod("month", "");
      }}
    />
  ) : null;

  const actions =
    role === "admin" ? (
      <>
        <Button
          variant="secondary"
          className="w-full rounded-pill px-5 sm:w-auto"
          onClick={() => setEmployeeOpen(true)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> {tr("Add employee")} </Button>
        <Button className="w-full rounded-pill px-5 sm:w-auto" onClick={() => setHrOpen(true)}> {tr("Create HR login")} </Button>
      </>
    ) : role === "hr" ? (
      <>
        <Button
          variant="secondary"
          className="w-full rounded-pill px-5 sm:w-auto"
          onClick={() => setEmployeeOpen(true)}
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> {tr("Add employee")} </Button>
        <Button as={Link} to="/leave/requests" className="w-full rounded-pill px-5 sm:w-auto"> {tr("Review leave")} </Button>
      </>
    ) : role === "employee" ? (
      <>
        <Button
          as={Link}
          to="/me/attendance"
          variant="secondary"
          className="w-full rounded-pill px-5 sm:w-auto"
        > {tr("My attendance")} </Button>
        <Button as={Link} to="/me/leave" className="w-full rounded-pill px-5 sm:w-auto"> {tr("Request leave")} </Button>
      </>
    ) : null;

  return (
    <div>
      <DashboardHeader name={user?.name} actions={actions} />
      <LiveMeetingBanner summary={meetings.data} />

      {error ? (
        <ErrorState
          title={tr("The dashboard did not load")}
          message={error}
          onRetry={reload}
        />
      ) : null}

      {!error && loading && !data ? <DashboardSkeleton /> : null}

      {!error && data ? (
        <Suspense fallback={<DashboardSkeleton />}>
          {role === "admin" ? (
            <AdminDashboard
              data={data.admin}
              loading={loading}
              error={error}
              onRetry={reload}
              filters={{ from, to, departmentId }}
              filterBar={filterBar}
              meetings={meetings.data}
              meetingsLoading={meetings.loading}
              meetingsError={meetings.error}
              onRetryMeetings={meetings.reload}
              onAddEmployee={() => setEmployeeOpen(true)}
            />
          ) : null}

          {role === "hr" ? (
            <>
              <HrDashboard
                data={data.hr}
                loading={loading}
                error={error}
                onRetry={reload}
                filterBar={filterBar}
                onAddEmployee={() => setEmployeeOpen(true)}
              />
              <div className="mt-6">
                <PageSection
                  title={tr("My day")}
                  description={tr("Your own check-in, hours, leave and latest payslip.")}
                >
                  <MyDay
                    data={data.me}
                    loading={loading}
                    error=""
                    onRetry={reload}
                  />
                </PageSection>
              </div>
            </>
          ) : null}

          {role === "employee" ? (
            <EmployeeDashboard
              data={data.me}
              loading={loading}
              error={error}
              onRetry={reload}
            />
          ) : null}

          {!role ? (
            <Card className="p-6">
              <EmptyState
                icon={LayoutDashboard}
                title={tr("No dashboard for this account")}
                description={tr("Sign in with an admin, HR or employee account.")}
              />
            </Card>
          ) : null}
        </Suspense>
      ) : null}

      {employeeOpen ? (
        <Suspense fallback={null}>
          <EmployeeFormModal
            open={employeeOpen}
            mode="create"
            onClose={() => setEmployeeOpen(false)}
            onSaved={(result) => {
              setEmployeeOpen(false);
              if (result.invitationSent) {
                toast.success(`Invitation sent to ${result.employee.email}`);
              } else {
                setTemporary({
                  title: "Employee account created",
                  accountName: `${result.employee.name} (${result.employee.code})`,
                  password: result.temporaryPassword,
                  phone: result.employee?.phone ?? "",
                });
              }
              reload();
            }}
          />
        </Suspense>
      ) : null}

      {hrOpen ? (
        <Suspense fallback={null}>
          <CreateHrModal
            open={hrOpen}
            onClose={() => setHrOpen(false)}
            onCreated={(result) => {
              setHrOpen(false);
              if (result.invitationSent) {
                toast.success(`Invitation sent to ${result.user.email}`);
              } else {
                setTemporary({
                  title: "HR account created",
                  accountName: `${result.user.name} (${result.user.email})`,
                  password: result.temporaryPassword,
                  phone: result.employee?.phone ?? "",
                });
              }
              reload();
            }}
          />
        </Suspense>
      ) : null}

      {temporary ? (
        <Suspense fallback={null}>
          <TemporaryPasswordModal
            open
            onClose={() => setTemporary(null)}
            title={temporary.title}
            accountName={temporary.accountName}
            password={temporary.password}
            phone={temporary.phone}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
