import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Download, Plus, Upload, Users } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import FilterBar from "@/components/data/FilterBar";
import EmployeeFormModal from "@/components/employees/EmployeeFormModal";
import ImportCsvModal from "@/components/employees/ImportCsvModal";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import Progress from "@/components/ui/Progress";
import StatusBadge from "@/components/ui/StatusBadge";
import TemporaryPasswordModal from "@/components/users/TemporaryPasswordModal";
import {
  createExportLink,
  exportEmployees,
  listEmployees,
} from "@/api/employees.api";
import {
  listDepartments,
  listDesignations,
  listSites,
} from "@/api/organization.api";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { downloadFile } from "@/lib/download";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const PAGE_SIZE = 10;

const STATUS_FILTERS = [
  { value: "probation", label: "Probation" },
  { value: "active", label: "Active" },
  { value: "exited", label: "Exited" },
];

export default function Employees() {
  useDocumentTitle("Employees");

  const { user } = useAuth();
  const navigate = useNavigate();
  const isHr = user?.role === "hr";
  const [searchParams] = useSearchParams();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [departmentId, setDepartmentId] = useState("");
  const [designationId, setDesignationId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [status, setStatus] = useState("");
  const [onboarding, setOnboarding] = useState(
    () => searchParams.get("onboarding") || ""
  );
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [created, setCreated] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const next = searchParams.get("search") || "";
    if (next !== search) {
      setSearch(next);
      setPage(1);
    }
  }, [search, searchParams]);

  useEffect(() => {
    const next = searchParams.get("onboarding") || "";
    if (next !== onboarding) setOnboarding(next);
  }, [onboarding, searchParams]);

  const { data, loading, error, reload } = useResource(
    () =>
      listEmployees({
        page,
        limit: PAGE_SIZE,
        search: search || undefined,
        departmentId: departmentId || undefined,
        designationId: designationId || undefined,
        siteId: siteId || undefined,
        status: status || undefined,
        onboarding: onboarding || undefined,
      }),
    [page, search, departmentId, designationId, siteId, status, onboarding]
  );

  const { data: org } = useResource(
    () => Promise.all([listDepartments(), listDesignations(), listSites()]),
    []
  );

  const departments = org?.[0]?.departments || [];
  const designations = org?.[1]?.designations || [];
  const sites = org?.[2]?.sites || [];
  const employees = data?.employees || [];
  const pagination = data?.pagination;

  const clearFilters = () => {
    setSearch("");
    setDepartmentId("");
    setDesignationId("");
    setSiteId("");
    setStatus("");
    setOnboarding("");
    setPage(1);
  };

  const handleCreated = (result) => {
    setFormOpen(false);
    if (result.invitationSent) {
      toast.success(`Invitation sent to ${result.employee.email}`);
    } else {
      setCreated({
        accountName: `${result.employee.name} (${result.employee.code})`,
        password: result.temporaryPassword,
        phone: result.employee?.phone ?? "",
      });
    }
    setPage(1);
    reload();
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);

    try {
      await downloadFile({
        loadBlob: exportEmployees,
        createLink: createExportLink,
        filename: "employees.csv",
      });
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setExporting(false);
    }
  };

  const columns = [
    {
      key: "name",
      header: "Name",
      priority: 1,
      render: (employee) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={employee.name} size="md" />
          <div className="min-w-0">
            <Link
              to={`/employees/${employee.id}`}
              className="inline-flex min-h-11 items-center font-semibold text-text no-underline hover:text-primary lg:min-h-0"
            >
              {employee.name}
            </Link>
            <p className="truncate text-[12.5px] text-muted">{employee.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      priority: 2,
      render: (employee) => employee.department || "-",
    },
    {
      key: "designation",
      header: "Role",
      priority: 2,
      className: "text-muted",
      render: (employee) => employee.designation || "-",
    },
    {
      key: "site",
      header: "Site",
      priority: 2,
      className: "text-muted",
      render: (employee) => employee.site || tr("No site"),
    },
    {
      key: "status",
      header: "Status",
      priority: 1,
      render: (employee) => <StatusBadge kind="employee" status={employee.status} />,
    },
    {
      key: "onboarding",
      header: "Onboarding",
      priority: 2,
      render: (employee) =>
        employee.onboarding?.total > 0 ? (
          <div className="w-28">
            <Progress
              value={employee.onboarding.completed}
              max={employee.onboarding.total}
              hint={`${employee.onboarding.completed}/${employee.onboarding.total}`}
            />
          </div>
        ) : (
          <span className="text-xs text-muted">{tr("Not started")}</span>
        ),
    },
    {
      key: "joinDate",
      header: "Joined",
      priority: 3,
      className: "whitespace-nowrap text-muted",
      render: (employee) => formatDate(employee.joinDate),
    },
  ];

  const hasFilters =
    search || departmentId || designationId || siteId || status || onboarding;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Employees")}
        description={
          data
            ? tr("{shown} of {total} people shown", {
                shown: employees.length,
                total: pagination?.total ?? employees.length,
              })
            : tr("Every person record in the company.")
        }
        actions={
          isHr ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={handleExport} loading={exporting}>
                <Download className="h-4 w-4" aria-hidden="true" /> {tr("Export CSV")} </Button>
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                <Upload className="h-4 w-4" aria-hidden="true" /> {tr("Import CSV")} </Button>
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> {tr("Register employee")} </Button>
            </div>
          ) : null
        }
      />

      <FilterBar
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: "Search by name, code or email",
          label: "Search employees",
        }}
        filters={[
          {
            key: "department",
            label: "Department",
            allLabel: "All departments",
            value: departmentId,
            onChange: (value) => {
              setDepartmentId(value);
              setPage(1);
            },
            options: departments.map((department) => ({
              value: department.id,
              label: department.name,
            })),
          },
          {
            key: "designation",
            label: "Designation",
            allLabel: "All designations",
            value: designationId,
            onChange: (value) => {
              setDesignationId(value);
              setPage(1);
            },
            options: designations.map((designation) => ({
              value: designation.id,
              label: designation.name,
            })),
          },
          {
            key: "site",
            label: "Site",
            allLabel: "All sites",
            value: siteId,
            onChange: (value) => {
              setSiteId(value);
              setPage(1);
            },
            options: sites.map((site) => ({
              value: site.id,
              label: site.name,
            })),
          },
          {
            key: "status",
            label: "Status",
            allLabel: "All statuses",
            value: status,
            onChange: (value) => {
              setStatus(value);
              setPage(1);
            },
            options: STATUS_FILTERS,
          },
          {
            key: "onboarding",
            label: "Onboarding",
            allLabel: "All onboarding states",
            value: onboarding,
            onChange: (value) => {
              setOnboarding(value);
              setPage(1);
            },
            options: [
              { value: "incomplete", label: "Onboarding in progress" },
              { value: "complete", label: "Onboarding complete" },
            ],
          },
        ]}
        onClear={clearFilters}
      />

      <DataTable
        columns={columns}
        rows={employees}
        loading={loading}
        error={error}
        errorTitle="Employees did not load"
        onRetry={reload}
        onRowClick={(employee) => navigate(`/employees/${employee.id}`)}
        empty={{
          icon: Users,
          title: hasFilters
            ? "No employee matches these filters"
            : "No employees yet",
          description: hasFilters
            ? "Try a different search or clear the filters."
              : isHr
                ? "Register the first employee to start the records."
                : "Employees appear here once HR adds them.",
        }}
        pagination={
          pagination
            ? {
                page: pagination.page,
                pages: pagination.pages,
                total: pagination.total,
                onChange: setPage,
                itemLabel: "employees",
                itemLabelSingular: "employee",
                disabled: loading,
              }
            : undefined
        }
      />

      {formOpen ? (
        <EmployeeFormModal
          open={formOpen}
          mode="create"
          onClose={() => setFormOpen(false)}
          onSaved={handleCreated}
        />
      ) : null}

      {importOpen ? (
        <ImportCsvModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          onImported={reload}
        />
      ) : null}

      <TemporaryPasswordModal
        open={Boolean(created)}
        onClose={() => setCreated(null)}
        title={tr("Employee account created")}
        accountName={created?.accountName}
        password={created?.password}
        phone={created?.phone}
      />
    </div>
  );
}
