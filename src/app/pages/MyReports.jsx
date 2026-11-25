import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Flag } from "lucide-react";
import DataTable from "@/components/data/DataTable";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import StatusPill from "@/components/ui/StatusBadge";
import { listMyReports } from "@/api/reports.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useReportProblem } from "@/context/ReportProblemContext";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import {
  REPORT_STATUS_LABELS,
  REPORT_STATUS_TONES,
  REPORT_TYPE_LABELS,
  REPORT_TYPE_TONES,
} from "@/lib/reports";
import MyReportDrawer from "@/components/reports/MyReportDrawer";
import { tr } from "@/i18n/translate";

const PAGE_SIZE = 10;

const statusLabel = (status) =>
  REPORT_STATUS_LABELS[status] ?? status.replaceAll("_", " ");

export default function MyReports() {
  useDocumentTitle("My reports");

  const reports = useReportProblem();
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const selectedId = searchParams.get("report");

  const { data, loading, error, reload } = useResource(
    () => listMyReports({ page, limit: PAGE_SIZE }),
    [page, refreshKey]
  );

  const rows = data?.reports || [];
  const refresh = () => setRefreshKey((current) => current + 1);

  const openReport = (report) => {
    const next = new URLSearchParams(searchParams);
    next.set("report", report.id);
    setSearchParams(next);
  };

  const closeReport = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("report");
    setSearchParams(next, { replace: true });
  };

  const columns = [
    {
      key: "reference",
      header: "Reference",
      priority: 2,
      className: "whitespace-nowrap",
      render: (report) => (
        <span className="flex items-center gap-2 font-medium">
          {report.reference}
          {report.hasUnseenReplies ? (
            <span
              className="h-2 w-2 rounded-full bg-primary"
              aria-label={tr("New reply")}
            />
          ) : null}
        </span>
      ),
    },
    {
      key: "title",
      header: "Report",
      priority: 1,
      className: "min-w-[15rem]",
      render: (report) => (
        <span className="font-medium text-text">{report.title}</span>
      ),
    },
    {
      key: "type",
      header: "Type",
      priority: 2,
      render: (report) => (
        <StatusPill
          tone={REPORT_TYPE_TONES[report.type]}
          status={tr(report.type)}
        >
          {tr(REPORT_TYPE_LABELS[report.type])}
        </StatusPill>
      ),
    },
    {
      key: "status",
      header: "Status",
      priority: 1,
      render: (report) => (
        <StatusPill
          tone={REPORT_STATUS_TONES[report.status]}
          status={report.status}
        >
          {tr(statusLabel(report.status))}
        </StatusPill>
      ),
    },
    {
      key: "createdAt",
      header: "Sent",
      priority: 2,
      className: "whitespace-nowrap text-muted",
      render: (report) => formatDate(report.createdAt),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("My reports")}
        description={tr("Reports you have sent, and replies from the platform team.")}
        actions={
          reports?.canReport ? (
            <Button onClick={() => reports.openReport()}>
              <Flag className="h-4 w-4" aria-hidden="true" /> {tr("Report a problem")} </Button>
          ) : null
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        errorTitle="Your reports did not load"
        onRetry={reload}
        minWidthClass="min-w-[720px]"
        onRowClick={openReport}
        renderMobileRow={(report) => (
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[15px] font-semibold text-text">
                  <span className="truncate">{report.title}</span>
                  {report.hasUnseenReplies ? (
                    <span
                      className="h-2 w-2 shrink-0 rounded-full bg-primary"
                      aria-label={tr("New reply")}
                    />
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {report.reference} · {tr(REPORT_TYPE_LABELS[report.type])} ·{" "}
                  {formatDate(report.createdAt)}
                </p>
              </div>
              <StatusPill
                tone={REPORT_STATUS_TONES[report.status]}
                status={report.status}
              >
                {tr(statusLabel(report.status))}
              </StatusPill>
            </div>
          </div>
        )}
        empty={{
          icon: Flag,
          title: tr("You haven't reported anything yet."),
          description: tr("When something goes wrong, tell us from the account menu."),
          action: reports?.canReport ? (
            <Button
              variant="secondary"
              onClick={() => reports.openReport()}
            > {tr("Report a problem")} </Button>
          ) : null,
        }}
        pagination={
          data?.pagination
            ? {
                page: data.pagination.page,
                pages: data.pagination.pages,
                total: data.pagination.total,
                onChange: setPage,
                itemLabel: "reports",
                itemLabelSingular: "report",
                disabled: loading,
              }
            : undefined
        }
      />

      <MyReportDrawer
        reportId={selectedId}
        onClose={closeReport}
        onChanged={refresh}
        onSeen={reload}
      />
    </div>
  );
}
