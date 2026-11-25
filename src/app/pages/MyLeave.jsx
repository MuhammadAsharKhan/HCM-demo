import { useState } from "react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import LeaveBalanceCards from "@/components/leave/LeaveBalanceCards";
import LeaveCalendar from "@/components/leave/LeaveCalendar";
import LeaveAttachmentButton from "@/components/leave/LeaveAttachmentButton";
import LeaveRequestForm from "@/components/leave/LeaveRequestForm";
import { leaveTypeLabel } from "@/lib/leaveTypes";
import SmartLeaveBox from "@/components/leave/SmartLeaveBox";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ErrorState from "@/components/ui/ErrorState";
import PageHeader from "@/components/ui/PageHeader";
import PageSection from "@/components/ui/PageSection";
import StatusBadge from "@/components/ui/StatusBadge";
import { cancelLeave, getLeaveBalance, listLeaveRequests } from "@/api/leave.api";
import { listLeaveTypes } from "@/api/organization.api";
import { useConfirm } from "@/hooks/useConfirm";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDate, formatDateRange } from "@/lib/format";
import { deviceToday } from "@/lib/time";
import { tr } from "@/i18n/translate";

const PAGE_SIZE = 10;

const canCancel = (request) =>
  request.status === "pending" ||
  (request.status === "approved" && request.startDate > deviceToday());

export default function MyLeave() {
  useDocumentTitle("My leave");

  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [suggestion, setSuggestion] = useState(null);
  const { ask, dialogProps } = useConfirm();

  const refresh = () => setRefreshKey((current) => current + 1);

  const balance = useResource(() => getLeaveBalance(), [refreshKey]);
  const types = useResource(() => listLeaveTypes(), []);
  const history = useResource(
    () => listLeaveRequests({ page, limit: PAGE_SIZE }),
    [page, refreshKey]
  );

  const balances = balance.data?.balances || [];
  const leaveTypes = types.data?.leaveTypes || [];
  const typeName = (code) =>
    leaveTypeLabel(
      code,
      balances.find((item) => item.code === code)?.name ||
        leaveTypes.find((item) => item.code === code)?.name ||
        code
    );

  const columns = [
    {
      key: "type",
      header: "Type",
      priority: 1,
      render: (request) =>
        leaveTypeLabel(request.leaveTypeCode, request.leaveTypeName) ||
        typeName(request.leaveTypeCode),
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
      key: "status",
      header: "Status",
      priority: 1,
      render: (request) => <StatusBadge kind="leave" status={request.status} />,
    },
    {
      key: "attachment",
      header: "",
      priority: 3,
      render: (request) => <LeaveAttachmentButton request={request} />,
    },
    {
      key: "comment",
      header: "Decision comment",
      priority: 3,
      className: "text-muted",
      render: (request) => request.decisionComment || "-",
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (request) =>
        canCancel(request) ? (
          <Button
            variant="ghost"
            size="sm"
            className="text-danger hover:text-danger"
            onClick={() =>
              ask({
                title: "Cancel leave request",
                description: `${typeName(request.leaveTypeCode)} from ${formatDate(
                  request.startDate
                )} to ${formatDate(request.endDate)} will be cancelled.`,
                confirmLabel: "Cancel request",
                run: async () => {
                  await cancelLeave(request.id);
                  toast.success(tr("Leave request cancelled"));
                  refresh();
                },
              })
            }
          > {tr("Cancel")} </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("My leave")}
        description={tr("Your balances and requests for this year.")}
      />

      {balance.error ? (
        <ErrorState
          title={tr("Leave balances did not load")}
          message={balance.error}
          onRetry={balance.reload}
        />
      ) : (
        <LeaveBalanceCards balances={balances} loading={balance.loading} />
      )}

      <LeaveCalendar
        title={tr("Team leave calendar")}
        description={tr("Approved leave. Other employees' reasons and leave types stay hidden.")}
        showNames={false}
      />

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <SmartLeaveBox onSuggestion={setSuggestion} typeName={typeName} />

        <LeaveRequestForm
          leaveTypes={leaveTypes}
          suggestion={suggestion}
          onApplied={() => {
            setSuggestion(null);
            toast.success(tr("Leave request submitted"));
            setPage(1);
            refresh();
          }}
        />
      </div>

      <PageSection
        title={tr("My requests")}
        description={tr("Newest first. An approved request that starts later can be cancelled.")}
      >
        <DataTable
          columns={columns}
          rows={history.data?.requests || []}
          loading={history.loading}
          error={history.error}
          errorTitle="Your leave requests did not load"
          onRetry={history.reload}
          empty={{
            title: "No leave requests yet",
            description: "Use the form above to send the first one.",
          }}
          pagination={
            history.data?.pagination
              ? {
                  page: history.data.pagination.page,
                  pages: history.data.pagination.pages,
                  total: history.data.pagination.total,
                  onChange: setPage,
                  itemLabel: "requests",
                  itemLabelSingular: "request",
                  disabled: history.loading,
                }
              : undefined
          }
        />
      </PageSection>

      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
