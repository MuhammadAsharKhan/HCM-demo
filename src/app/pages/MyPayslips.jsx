import DataTable from "@/components/data/DataTable";
import { PayslipPdfButton } from "@/components/payroll/PayslipDrawer";
import PageHeader from "@/components/ui/PageHeader";
import { listMyPayslips } from "@/api/payroll.api";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatMoney } from "@/lib/format";
import { monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

export default function MyPayslips() {
  useDocumentTitle(tr("My payslips"));

  const { data, loading, error, reload } = useResource(
    () => listMyPayslips(),
    []
  );
  const payslips = data?.payslips || [];

  const columns = [
    {
      key: "month",
      header: "Month",
      priority: 1,
      render: (payslip) => (
        <span className="font-medium">{monthLabel(payslip.month)}</span>
      ),
    },
    {
      key: "net",
      header: "Net",
      mobileLabel: "Net",
      priority: 2,
      className: "whitespace-nowrap text-end tabular-nums",
      render: (payslip) => (
        <span className="font-medium">{formatMoney(payslip.netPay)}</span>
      ),
    },
    {
      key: "gross",
      header: "Gross",
      mobileLabel: "Gross",
      priority: 2,
      className: "whitespace-nowrap text-end tabular-nums",
      render: (payslip) => formatMoney(payslip.earnedGross),
    },
    {
      key: "deductions",
      header: "Deductions",
      priority: 3,
      className: "whitespace-nowrap text-end tabular-nums",
      render: (payslip) =>
        formatMoney(payslip.deductions ?? payslip.attendanceDeduction),
    },
    {
      key: "tax",
      header: "Tax",
      priority: 3,
      className: "whitespace-nowrap text-end tabular-nums",
      render: (payslip) => formatMoney(payslip.tax),
    },
    {
      key: "pdf",
      header: "",
      className: "text-end",
      render: (payslip) => (
        <PayslipPdfButton payslipId={payslip.id} month={payslip.month} />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("My payslips")}
        description={tr("Only finalized payslips appear here. The PDF is the same document payroll keeps.")}
      />

      <DataTable
        columns={columns}
        rows={payslips}
        loading={loading}
        error={error}
        errorTitle={tr("Your payslips did not load")}
        onRetry={reload}
        empty={{
          title: tr("No payslips yet"),
          description: tr(
            "A payslip appears here after the Admin finalizes the month it belongs to."
          ),
        }}
      />
    </div>
  );
}
