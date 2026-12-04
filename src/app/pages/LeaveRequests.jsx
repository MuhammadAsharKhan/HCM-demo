import { useState } from "react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import SampleDownloads from "@/demo/components/SampleDownloads.jsx";
import FilterBar from "@/components/data/FilterBar";
import LeaveAttachmentButton from "@/components/leave/LeaveAttachmentButton";
import LeaveCalendar from "@/components/leave/LeaveCalendar";
import LeaveDecisionModal from "@/components/leave/LeaveDecisionModal";
import WhatsAppShareButton from "@/components/share/WhatsAppShareButton";
import Button from "@/components/ui/Button";
import PageHeader from "@/components/ui/PageHeader";
import StatusBadge from "@/components/ui/StatusBadge";
import Tabs from "@/components/ui/Tabs";
import { listLeaveRequests } from "@/api/leave.api";
import { downloadLeaveCsv } from "@/demo/demoExports.api.js";
import { useAuth } from "@/hooks/useAuth";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useHrEmployeeIds } from "@/hooks/useHrEmployeeIds";
import { useResource } from "@/hooks/useResource";
import { formatDateRange } from "@/lib/format";
import { tr } from "@/i18n/translate";

const PAGE_SIZE = 10;
const TABS_PREFIX = "leave-requests";

const TABS = [
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "all", label: "All" },
];

export default function LeaveRequests() {
  useDocumentTitle("Leave requests");

  const { user, employee } = useAuth();
  const { employeeIds: hrEmployeeIds, loading: hrLoading } = useHrEmployeeIds();

  const [tab, setTab] = useState("pending");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [modal, setModal] = useState(null);

  const { data, loading, error, reload } = useResource(
    () =>
      listLeaveRequests({
        status: tab === "all" ? undefined : tab,
        search: search || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: PAGE_SIZE,
      }),
    [tab, search, from, to, page]
  );

  const canDecide = (request) => {
    if (user?.role === "hr") return request.employeeId !== employee?.id;
    if (user?.role === "admin") return hrEmployeeIds.has(request.employeeId);
    return false;
  };

  const denyReason = (request) => {
    if (user?.role === "hr") return tr("Your own requests are decided by the Admin.");
    if (user?.role === "admin" && !hrEmployeeIds.has(request.employeeId)) {
      return tr("An admin decides requests from HR employees only.");
    }
    return "";
  };

  const columns = [
    {
      key: "employee",
      header: "Employee",
      priority: 1,
      render: (request) => (
        <div className="min-w-0">
          <p className="font-medium">{request.employeeName || "-"}</p>
          <p className="mt-0.5 text-xs tabular-nums text-muted">
            {request.employeeCode}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      priority: 2,
      className: "whitespace-nowrap",
      render: (request) =>
        leaveTypeLabel(request.leaveTypeCode, request.leaveTypeName),
    },
    {
      key: "dates",
      header: "Dates",
      priority: 1,
      className: "whitespace-nowrap",
      render: (request) => formatDateRange(request.startDate, request.endDate),
    },
    {
      key: "days",
      header: "Days",
      priority: 2,
      className: "tabular-nums",
      render: (request) => request.days,
    },
    {
      key: "reason",
      header: "Reason",
      priority: 3,
      className: "max-w-[16rem] text-muted",
      render: (request) => (
        <span className="line-clamp-2" title={request.reason} dir="auto">
          {request.reason}
        </span>
      ),
    },
    {
      key: "attachment",
      header: "",
      priority: 3,
      render: (request) => <LeaveAttachmentButton request={request} />,
    },
    {
      key: "status",
      header: "Status",
      priority: 1,
      className: "whitespace-nowrap align-top",
      render: (request) => <StatusBadge kind="leave" status={request.status} />,
    },
    {
      key: "actions",
      header: "Decision",
      className: "min-w-[13rem] max-w-[18rem] whitespace-normal align-top",
      render: (request) =>
        request.status !== "pending" ? (
          <div className="space-y-1.5">
            <p className="max-w-[16rem] break-words text-xs text-muted" dir="auto">
              {request.decisionComment || tr("No comment")}
            </p>
            {request.status === "approved" || request.status === "rejected" ? (
              <WhatsAppShareButton
                kind="leaveDecision"
                phone={request.employeePhone}
                values={{
                  dates: formatDateRange(request.startDate, request.endDate),
                  status: request.status,
                }}
              />
            ) : null}
          </div>
        ) : hrLoading ? null : canDecide(request) ? (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setModal({ request, decision: "approve" })}
            > {tr("Approve")} </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-danger hover:text-danger"
              onClick={() => setModal({ request, decision: "reject" })}
            > {tr("Reject")} </Button>
          </div>
        ) : (
          <p className="max-w-[16rem] break-words text-xs text-muted">
            {denyReason(request)}
          </p>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Leave requests")}
        description={tr("Every request, with the decision and the comment that came with it.")}
      />

      <SampleDownloads
        downloads={[
          {
            label: tr("Leave CSV"),
            load: () => downloadLeaveCsv(from || undefined, to || undefined),
          },
        ]}
      />

      <Tabs
        tabs={TABS}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setPage(1);
        }}
        idPrefix={TABS_PREFIX}
        label={tr("Leave request status")}
      />

      <FilterBar
        search={{
          value: search,
          onChange: (value) => {
            setSearch(value);
            setPage(1);
          },
          placeholder: "Search by employee name or code",
          label: "Search leave requests by employee name or code",
        }}
        dateRange={{
          from,
          to,
          onFromChange: (value) => {
            setFrom(value);
            setPage(1);
          },
          onToChange: (value) => {
            setTo(value);
            setPage(1);
          },
        }}
        onClear={() => {
          setSearch("");
          setFrom("");
          setTo("");
          setPage(1);
        }}
      />

      <DataTable
        columns={columns}
        rows={data?.requests || []}
        loading={loading}
        error={error}
        errorTitle={tr("Leave requests did not load")}
        onRetry={reload}
        empty={{
          title:
            search || from || to
              ? tr("No request matches these filters")
              : tr(
                  {
                    all: "No leave requests",
                    pending: "No pending leave requests",
                    approved: "No approved leave requests",
                    rejected: "No rejected leave requests",
                  }[tab]
                ),
          description:
            search || from || to
              ? tr("Try a different employee name, code or date range.")
              : tr("Requests appear here as soon as employees send them."),
        }}
        minWidthClass="min-w-[68rem]"
        pagination={
          data?.pagination
            ? {
                page: data.pagination.page,
                pages: data.pagination.pages,
                total: data.pagination.total,
                onChange: setPage,
                itemLabel: "requests",
                itemLabelSingular: "request",
                disabled: loading,
              }
            : undefined
        }
      />

      <LeaveCalendar
        title={tr("Leave calendar")}
        description={tr("Approved leave across the company. Employees never see another person's reason or leave type.")}
      />

      {modal ? (
        <LeaveDecisionModal
          key={`${modal.request.id}-${modal.decision}`}
          open
          request={modal.request}
          decision={modal.decision}
          onClose={() => setModal(null)}
          onDecided={() => {
            setModal(null);
            toast.success(
              modal.decision === "approve"
                ? tr("Leave approved")
                : tr("Leave rejected")
            );
            reload();
          }}
        />
      ) : null}
    </div>
  );
}
