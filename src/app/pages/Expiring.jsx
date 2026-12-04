import { useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import FilterBar from "@/components/data/FilterBar";
import ExpiryStatusChip from "@/components/expiry/ExpiryStatusChip";
import WhatsAppShareButton from "@/components/share/WhatsAppShareButton";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import { exportExpiring, getExpiring } from "@/api/documents.api";
import { listDepartments, listSites } from "@/api/organization.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { saveBlob } from "@/lib/download";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

const TYPE_FILTERS = [
  { value: "passport", label: "Passport" },
  { value: "emirates_id", label: "Emirates ID" },
  { value: "residence_visa", label: "Residence visa" },
  { value: "labour_card", label: "Labour card" },
  { value: "other", label: "Other document" },
  { value: "contract", label: "Contract" },
  { value: "probation", label: "Probation period" },
];

const WINDOWS = [
  { value: "7", label: "Next 7 days" },
  { value: "30", label: "Next 30 days" },
  { value: "60", label: "Next 60 days" },
  { value: "expired", label: "Expired" },
];

export default function Expiring() {
  useDocumentTitle("Expiring soon");

  const [type, setType] = useState("");
  const [window, setWindow] = useState("60");
  const [siteId, setSiteId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [exporting, setExporting] = useState(false);

  const query = {
    type: type || undefined,
    window,
    siteId: siteId || undefined,
    departmentId: departmentId || undefined,
  };

  const { data, loading, error, reload } = useResource(
    () => getExpiring(query),
    [type, window, siteId, departmentId]
  );

  const { data: org } = useResource(
    () => Promise.all([listSites(), listDepartments()]),
    []
  );
  const sites = org?.[0]?.sites || [];
  const departments = org?.[1]?.departments || [];
  const items = data?.items || [];

  const clearFilters = () => {
    setType("");
    setWindow("60");
    setSiteId("");
    setDepartmentId("");
  };

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);

    try {
      const file = await exportExpiring(query);
      saveBlob(file.blob, file.filename);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setExporting(false);
    }
  };

  // A site filter only makes sense once sites exist; otherwise the department
  // is the useful grouping.
  const locationFilter = sites.length
    ? {
        key: "site",
        label: "Site",
        allLabel: "All sites",
        value: siteId,
        onChange: setSiteId,
        options: sites.map((site) => ({ value: site.id, label: site.name })),
      }
    : {
        key: "department",
        label: "Department",
        allLabel: "All departments",
        value: departmentId,
        onChange: setDepartmentId,
        options: departments.map((department) => ({
          value: department.id,
          label: department.name,
        })),
      };

  const columns = [
    {
      key: "employee",
      header: "Employee",
      priority: 1,
      render: (row) => (
        <Link
          to={`/employees/${row.employeeId}`}
          className="inline-flex min-h-11 items-center font-semibold text-text no-underline hover:text-primary lg:min-h-0"
        >
          {row.employeeName}
        </Link>
      ),
    },
    {
      key: "label",
      header: "Item",
      priority: 2,
      render: (row) => (row.label ? tr(row.label) : tr("Document")),
    },
    {
      key: "expiryDate",
      header: "Expires on",
      render: (row) => formatDate(row.expiryDate),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <ExpiryStatusChip item={row} />,
    },
    {
      key: "location",
      header: sites.length ? "Site" : "Department",
      render: (row) => (sites.length ? row.site : row.department) || "-",
      hideOnPhone: true,
    },
    {
      key: "notify",
      header: "",
      render: (row) => (
        <WhatsAppShareButton
          kind="documentExpiry"
          phone={row.employeePhone}
          values={{
            label: tr(row.label || "Document"),
            date: formatDate(row.expiryDate),
          }}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Expiring soon")}
        description={tr(
          "Documents, contracts and probation end dates, soonest first."
        )}
        actions={
          <Button
            variant="secondary"
            onClick={handleExport}
            loading={exporting}
            disabled={items.length === 0}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {tr("Export CSV")}
          </Button>
        }
      />

      <FilterBar
        filters={[
          {
            key: "type",
            label: "Type",
            allLabel: "All types",
            value: type,
            onChange: setType,
            options: TYPE_FILTERS,
          },
          {
            key: "window",
            label: "Window",
            allLabel: "All dates",
            value: window,
            onChange: setWindow,
            options: WINDOWS,
          },
          locationFilter,
        ]}
        onClear={clearFilters}
      />

      <DataTable
        columns={columns}
        rows={items}
        getRowId={(row) => `${row.kind}-${row.id}-${row.type}`}
        loading={loading}
        error={error}
        errorTitle={tr("The expiring list did not load")}
        onRetry={reload}
        minWidthClass="min-w-[34rem]"
        empty={{
          title: tr("Nothing in this window"),
          description: tr(
            "Change the window or the type, or add expiry dates on an employee's Documents and dates section."
          ),
        }}
      />
    </div>
  );
}
