import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Flag,
  Inbox,
  MessageSquare,
} from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import FilterBar from "@/components/data/FilterBar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Checkbox from "@/components/ui/Checkbox";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import Select from "@/components/ui/Select";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusBadge";
import SegmentedControl from "@/components/ui/SegmentedControl";
import PlatformReportDrawer from "@/components/reports/PlatformReportDrawer";
import ReportCheckbox from "@/components/reports/ReportCheckbox";
import {
  deletePlatformReport,
  exportPlatformReports,
  getPlatformReportSummary,
  listPlatformReports,
  updatePlatformReport,
} from "@/api/platformReports.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { describeError, getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import {
  formatReportMinutes,
  REPORT_PRIORITY_LABELS,
  REPORT_PRIORITY_OPTIONS,
  REPORT_PRIORITY_TONES,
  REPORT_ROLE_LABELS,
  REPORT_ROLE_OPTIONS,
  REPORT_SEVERITY_LABELS,
  REPORT_SEVERITY_OPTIONS,
  REPORT_SEVERITY_TONES,
  REPORT_STATUS_LABELS,
  REPORT_STATUS_OPTIONS,
  REPORT_STATUS_TONES,
  REPORT_SUPPORT_LEVEL_LABELS,
  REPORT_SUPPORT_LEVEL_OPTIONS,
  REPORT_SUPPORT_LEVEL_TONES,
  REPORT_TYPE_LABELS,
  REPORT_TYPE_OPTIONS,
  REPORT_TYPE_TONES,
  reportDueLabel,
} from "@/lib/reports";
import { tr } from "@/i18n/translate";

const PAGE_SIZE_OPTIONS = [10, 25, 50];
const STATUS_FILTERS = [
  { value: "all", label: tr("All") },
  ...REPORT_STATUS_OPTIONS,
];
const SUMMARY_CARDS = [
  { key: "openCount", label: tr("Open"), icon: Inbox, hint: tr("Every open report") },
  {
    key: "overdueCount",
    label: tr("Overdue"),
    icon: AlertTriangle,
    hint: tr("Past the first-response target"),
  },
  {
    key: "criticalOpen",
    label: tr("Critical open"),
    icon: Flag,
    hint: tr("Critical and still open"),
  },
  {
    key: "payrollWindowCriticalOpen",
    label: tr("Payroll critical"),
    icon: AlertTriangle,
    hint: tr("Critical payroll-window reports"),
  },
  {
    key: "dueSoonCount",
    label: tr("Due in 4 hours"),
    icon: Clock,
    hint: tr("Targets approaching"),
  },
  { key: "newCount", label: tr("New"), icon: Inbox, hint: tr("Not opened yet") },
  {
    key: "inProgress",
    label: tr("In progress"),
    icon: Clock,
    hint: tr("Being worked on"),
  },
  {
    key: "waiting",
    label: tr("Waiting for reporter"),
    icon: MessageSquare,
    hint: tr("The reporter has the next turn"),
  },
  {
    key: "resolvedThisWeek",
    label: tr("Resolved this week"),
    icon: CheckCircle2,
    hint: tr("Resolved or closed since Monday"),
  },
  {
    key: "onTimeReplyPercent",
    label: tr("Replied on time this month"),
    icon: CheckCircle2,
    hint: tr("First replies within target"),
  },
];

const statusValue = (value) =>
  REPORT_STATUS_OPTIONS.some((option) => option.value === value) ? value : "";

const typeValue = (value) =>
  REPORT_TYPE_OPTIONS.some((option) => option.value === value) ? value : "";

const severityValue = (value) =>
  REPORT_SEVERITY_OPTIONS.some((option) => option.value === value)
    ? value
    : "";

const priorityValue = (value) =>
  REPORT_PRIORITY_OPTIONS.some((option) => option.value === value) ? value : "";

const roleValue = (value) =>
  REPORT_ROLE_OPTIONS.some((option) => option.value === value) ? value : "";

const supportLevelValue = (value) =>
  REPORT_SUPPORT_LEVEL_OPTIONS.some((option) => option.value === value)
    ? value
    : "";

export default function PlatformReports() {
  useDocumentTitle("Reports");

  const navigate = useNavigate();
  const { id: detailId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramsString = searchParams.toString();
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState("");
  const [bulkPriority, setBulkPriority] = useState("");
  const [bulkBusy, setBulkBusy] = useState("");
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [includeNotes, setIncludeNotes] = useState(false);
  const [exporting, setExporting] = useState(false);
  const listRequest = useRef(0);
  const summaryRequest = useRef(0);
  const [listState, setListState] = useState({
    data: null,
    loading: true,
    error: null,
  });
  const [summaryState, setSummaryState] = useState({
    data: null,
    loading: true,
    error: "",
  });

  const query = useMemo(() => {
    const read = (key) => searchParams.get(key) || "";
    const page = Math.max(1, Number(read("page")) || 1);
    const requestedLimit = Number(read("limit"));
    const limit = PAGE_SIZE_OPTIONS.includes(requestedLimit)
      ? requestedLimit
      : 10;

    return {
      page,
      limit,
      status: statusValue(read("status")) || undefined,
      type: typeValue(read("type")) || undefined,
      severity: severityValue(read("severity")) || undefined,
      priority: priorityValue(read("priority")) || undefined,
      supportLevel: supportLevelValue(read("supportLevel")) || undefined,
      role: roleValue(read("role")) || undefined,
      overdue: read("overdue") === "true" || undefined,
      from: read("from") || undefined,
      to: read("to") || undefined,
      search: read("search").slice(0, 120).trim() || undefined,
    };
  }, [paramsString]);

  const fetchList = useCallback(
    async ({ quiet = false } = {}) => {
      const request = listRequest.current + 1;
      listRequest.current = request;
      if (!quiet) {
        setListState((previous) => ({
          ...previous,
          loading: true,
          error: null,
        }));
      }

      try {
        const result = await listPlatformReports(query);
        if (request !== listRequest.current) return;
        setListState({ data: result, loading: false, error: null });
      } catch (failure) {
        if (request !== listRequest.current) return;
        setListState((previous) => ({
          ...previous,
          loading: false,
          error: describeError(failure),
        }));
      }
    },
    [query]
  );

  const fetchSummary = useCallback(async ({ quiet = false } = {}) => {
    const request = summaryRequest.current + 1;
    summaryRequest.current = request;
    if (!quiet) {
      setSummaryState((previous) => ({
        ...previous,
        loading: true,
        error: "",
      }));
    }

    try {
      const result = await getPlatformReportSummary();
      if (request !== summaryRequest.current) return;
      setSummaryState({ data: result, loading: false, error: "" });
    } catch (failure) {
      if (request !== summaryRequest.current) return;
      setSummaryState((previous) => ({
        ...previous,
        loading: false,
        error: getErrorMessage(failure),
      }));
    }
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  useEffect(() => {
    setSelectedIds([]);
    setBulkStatus("");
    setBulkPriority("");
  }, [paramsString]);

  const refreshAll = useCallback(() => {
    fetchList({ quiet: true });
    fetchSummary({ quiet: true });
  }, [fetchList, fetchSummary]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") refreshAll();
    };
    const timer = window.setInterval(tick, 60000);
    return () => window.clearInterval(timer);
  }, [refreshAll]);

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setSearchParams(next);
  };

  const setPage = (nextPage) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) next.delete("page");
    else next.set("page", String(nextPage));
    setSearchParams(next);
  };

  const setLimit = (value) => {
    const next = new URLSearchParams(searchParams);
    if (Number(value) === 10) next.delete("limit");
    else next.set("limit", String(value));
    next.delete("page");
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const list = listState.data;
  const pagination = list?.pagination;
  const summary = summaryState.data;
  const summaryValue = (key) => {
    if (!summary) return "–";
    if (key === "onTimeReplyPercent") {
      return `${summary.onTimeReplyPercent ?? 0}% (${summary.repliedThisMonth ?? 0})`;
    }
    return summary[key] ?? 0;
  };

  const openDetail = (report) => {
    const search = paramsString ? `?${paramsString}` : "";
    navigate(`/platform/reports/${report.id}${search}`);
  };

  const closeDetail = () => {
    const search = paramsString ? `?${paramsString}` : "";
    navigate(`/platform/reports${search}`, { replace: true });
  };

  const toggleSelection = (id, checked) => {
    setSelectedIds((previous) =>
      checked
        ? [...new Set([...previous, id])]
        : previous.filter((value) => value !== id)
    );
  };

  const applyBulk = async () => {
    if (selectedIds.length === 0 || bulkBusy) return;
    const payload = {};
    if (bulkStatus) payload.status = bulkStatus;
    if (bulkPriority) payload.priority = bulkPriority;
    if (Object.keys(payload).length === 0) return;

    setBulkBusy("apply");
    try {
      await Promise.all(
        selectedIds.map((id) => updatePlatformReport(id, payload))
      );
      toast.success(
        `${selectedIds.length} report${selectedIds.length === 1 ? "" : "s"} updated`
      );
      setSelectedIds([]);
      setBulkStatus("");
      setBulkPriority("");
      refreshAll();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBulkBusy("");
    }
  };

  const deleteSelected = async () => {
    if (selectedIds.length === 0 || bulkBusy) return;
    setBulkBusy("delete");
    try {
      await Promise.all(selectedIds.map((id) => deletePlatformReport(id)));
      toast.success(
        `${selectedIds.length} report${selectedIds.length === 1 ? "" : "s"} deleted`
      );
      setSelectedIds([]);
      setBulkDeleteOpen(false);
      refreshAll();
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBulkBusy("");
    }
  };

  const exportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await exportPlatformReports({
        status: query.status,
        type: query.type,
        severity: query.severity,
        priority: query.priority,
        supportLevel: query.supportLevel,
        role: query.role,
        overdue: query.overdue ? "true" : undefined,
        from: query.from,
        to: query.to,
        search: query.search,
        includeInternalNote: includeNotes ? "true" : "false",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "problem-reports.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setExportOpen(false);
      toast.success(tr("Export ready"));
    } catch {
      toast.error(tr("The export did not work. Try again."));
    } finally {
      setExporting(false);
    }
  };

  const detailSearch = paramsString ? `?${paramsString}` : "";

  const columns = [
    {
      key: "title",
      header: tr("Report"),
      priority: 1,
      className: "min-w-[17rem]",
      render: (report) => (
        <div className="flex items-start gap-2">
          <ReportCheckbox
            checked={selectedIds.includes(report.id)}
            onChange={(checked) => toggleSelection(report.id, checked)}
            label={tr("Select {id}", { id: report.reference })}
          />
          <div className="min-w-0 pt-1.5">
            <p className="flex items-center gap-2 font-medium text-text">
              <Link
                to={`/platform/reports/${report.id}${detailSearch}`}
                onClick={(event) => event.stopPropagation()}
                className="line-clamp-2 hover:text-link"
              >
                {report.title}
              </Link>
              {!report.readBySuperadminAt ? (
                <>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span className="sr-only">{tr("Unread")}</span>
                </>
              ) : null}
            </p>
            <p className="mt-0.5 text-xs text-muted">{report.reference}</p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: tr("Type"),
      priority: 2,
      render: (report) => (
        <StatusPill
          tone={REPORT_TYPE_TONES[report.type]}
          status={report.type}
        >
          {tr(REPORT_TYPE_LABELS[report.type])}
        </StatusPill>
      ),
    },
    {
      key: "severity",
      header: tr("Severity"),
      priority: 2,
      render: (report) => (
        <StatusPill
          tone={REPORT_SEVERITY_TONES[report.severity]}
          status={report.severity}
        >
          {tr(REPORT_SEVERITY_LABELS[report.severity])}
        </StatusPill>
      ),
    },
    {
      key: "priority",
      header: tr("Priority"),
      priority: 2,
      render: (report) => (
        <StatusPill
          tone={REPORT_PRIORITY_TONES[report.priority]}
          status={report.priority}
        >
          {tr(REPORT_PRIORITY_LABELS[report.priority])}
        </StatusPill>
      ),
    },
    {
      key: "supportLevel",
      header: tr("Support"),
      priority: 2,
      render: (report) => (
        <StatusPill
          tone={REPORT_SUPPORT_LEVEL_TONES[report.supportLevel]}
          status={report.supportLevel}
        >
          {tr(REPORT_SUPPORT_LEVEL_LABELS[report.supportLevel])}
        </StatusPill>
      ),
    },
    {
      key: "due",
      header: tr("Due"),
      priority: 1,
      className: "whitespace-nowrap",
      render: (report) => (
        <span
          className={
            report.isOverdue ? "font-semibold text-danger" : "text-muted"
          }
        >
          {reportDueLabel(report)}
        </span>
      ),
    },
    {
      key: "reporter",
      header: tr("Reporter"),
      priority: 2,
      render: (report) => (
        <div>
          <p className="font-medium text-text">{report.reporterName}</p>
          <p className="mt-0.5 text-xs text-muted">
            {tr(REPORT_ROLE_LABELS[report.reporterRole] || report.reporterRole)}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: tr("Status"),
      priority: 1,
      render: (report) => (
        <StatusPill
          tone={REPORT_STATUS_TONES[report.status]}
          status={report.status}
        >
          {tr(REPORT_STATUS_LABELS[report.status])}
        </StatusPill>
      ),
    },
    {
      key: "createdAt",
      header: tr("Sent"),
      priority: 3,
      className: "whitespace-nowrap text-muted",
      render: (report) => formatDate(report.createdAt),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Reports")}
        description={tr("Problem reports from Admin, HR and employees. Only the platform team can see them.")}
        actions={
          <>
            <div className="w-24">
              <Select
                label={tr("Rows")}
                value={String(query.limit)}
                onChange={(event) => setLimit(event.target.value)}
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </Select>
            </div>
            <Button variant="secondary" onClick={() => setExportOpen(true)}>
              <Download className="h-4 w-4" aria-hidden="true" /> {tr("Export")} </Button>
          </>
        }
      />

      {summaryState.error ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p role="alert" className="text-sm text-danger"> {tr("The summary did not load.")} </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchSummary()}
          > {tr("Try again")} </Button>
        </Card>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SUMMARY_CARDS.map(({ key, label, icon, hint }) => (
            <StatCard
              key={key}
              label={label}
              value={summaryValue(key)}
              hint={hint}
              icon={icon}
            />
          ))}
        </section>
      )}

      <SegmentedControl
        label={tr("Report status")}
        options={STATUS_FILTERS}
        value={query.status || "all"}
        onChange={(value) => setParam("status", value === "all" ? "" : value)}
      />

      <FilterBar
        search={{
          value: searchParams.get("search") || "",
          onChange: (value) => setParam("search", value),
          placeholder: tr("Search reports"),
          label: tr("Search reports"),
        }}
        filters={[
          {
            key: "type",
            label: tr("Type"),
            allLabel: tr("All types"),
            value: searchParams.get("type") || "",
            onChange: (value) => setParam("type", value),
            options: REPORT_TYPE_OPTIONS,
          },
          {
            key: "severity",
            label: tr("Severity"),
            allLabel: tr("All severities"),
            value: searchParams.get("severity") || "",
            onChange: (value) => setParam("severity", value),
            options: REPORT_SEVERITY_OPTIONS,
          },
          {
            key: "priority",
            label: tr("Priority"),
            allLabel: tr("All priorities"),
            value: searchParams.get("priority") || "",
            onChange: (value) => setParam("priority", value),
            options: REPORT_PRIORITY_OPTIONS,
          },
          {
            key: "supportLevel",
            label: tr("Support level"),
            allLabel: tr("All support levels"),
            value: searchParams.get("supportLevel") || "",
            onChange: (value) => setParam("supportLevel", value),
            options: REPORT_SUPPORT_LEVEL_OPTIONS,
          },
          {
            key: "role",
            label: tr("Reporter role"),
            allLabel: tr("All roles"),
            value: searchParams.get("role") || "",
            onChange: (value) => setParam("role", value),
            options: REPORT_ROLE_OPTIONS,
          },
        ]}
        dateRange={{
          from: searchParams.get("from") || "",
          to: searchParams.get("to") || "",
          onFromChange: (value) => setParam("from", value),
          onToChange: (value) => setParam("to", value),
        }}
        actions={
          <Button
            variant={query.overdue ? "primary" : "secondary"}
            onClick={() => setParam("overdue", query.overdue ? "" : "true")}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {query.overdue ? tr("Showing overdue") : tr("Overdue only")}
          </Button>
        }
        onClear={clearFilters}
      />

      {selectedIds.length > 0 ? (
        <Card className="space-y-3 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-text">
              {selectedIds.length} {tr("selected")} </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="danger"
                size="sm"
                disabled={Boolean(bulkBusy)}
                onClick={() => setBulkDeleteOpen(true)}
              > {tr("Delete selected")} </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={Boolean(bulkBusy)}
                onClick={() => {
                  setSelectedIds([]);
                  setBulkStatus("");
                  setBulkPriority("");
                }}
              > {tr("Clear")} </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Select
                label={tr("Change status")}
                value={bulkStatus}
                onChange={(event) => setBulkStatus(event.target.value)}
              >
                <option value="">{tr("Choose a status")}</option>
                {REPORT_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {tr(option.label)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="min-w-0 flex-1">
              <Select
                label={tr("Change priority")}
                value={bulkPriority}
                onChange={(event) => setBulkPriority(event.target.value)}
              >
                <option value="">{tr("Choose a priority")}</option>
                {REPORT_PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {tr(option.label)}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              className="sm:mb-0"
              size="sm"
              loading={bulkBusy === "apply"}
              disabled={Boolean(bulkBusy) || (!bulkStatus && !bulkPriority)}
              onClick={applyBulk}
            > {tr("Apply")} </Button>
          </div>
        </Card>
      ) : null}

      <DataTable
        columns={columns}
        rows={list?.reports || []}
        loading={listState.loading && !list}
        error={!list ? listState.error : null}
        errorTitle="Reports did not load"
        onRetry={() => fetchList()}
        onRowClick={openDetail}
        minWidthClass="min-w-[1220px]"
        empty={{
          icon: Flag,
          title: tr("No reports. Everything looks calm."),
          description:
            paramsString && !detailId
              ? tr("Try a different filter or clear the filters.")
              : tr("Reports from Admin, HR and employees will appear here."),
        }}
        pagination={
          pagination
            ? {
                page: pagination.page,
                pages: pagination.pages,
                total: pagination.total,
                onChange: setPage,
                itemLabel: "reports",
                itemLabelSingular: "report",
                disabled: listState.loading,
              }
            : undefined
        }
      />

      <PlatformReportDrawer
        reportId={detailId}
        onClose={closeDetail}
        onChanged={refreshAll}
        onDeleted={() => {
          closeDetail();
          refreshAll();
        }}
      />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={deleteSelected}
        title={`Delete ${selectedIds.length} report${selectedIds.length === 1 ? "" : "s"}?`}
        description={tr("The reports and their conversations will be removed.")}
        confirmLabel={tr("Delete reports")}
        loading={bulkBusy === "delete"}
      />

      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={tr("Export reports")}
        description={tr("The CSV follows the filters on this page. Screenshots are never included.")}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setExportOpen(false)}
              disabled={exporting}
            > {tr("Cancel")} </Button>
            <Button onClick={exportCsv} loading={exporting}>
              <Download className="h-4 w-4" aria-hidden="true" /> {tr("Export CSV")} </Button>
          </>
        }
      >
        <Checkbox
          label={tr("Include internal notes")}
          checked={includeNotes}
          onChange={(event) => setIncludeNotes(event.target.checked)}
          hint={tr("Leave this off to export only the reporter-facing details.")}
        />
      </Modal>
    </div>
  );
}
