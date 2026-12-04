import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calculator, CheckCircle2, Download, Lock } from "lucide-react";
import toast from "react-hot-toast";
import DataTable from "@/components/data/DataTable";
import SampleDownloads from "@/demo/components/SampleDownloads.jsx";
import PayslipDrawer from "@/components/payroll/PayslipDrawer";
import WhatsAppShareButton from "@/components/share/WhatsAppShareButton";
import PayrollSupportBanner from "@/components/support/PayrollSupportBanner";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PageHeader from "@/components/ui/PageHeader";
import PageLoading from "@/components/ui/PageLoading";
import StatCard from "@/components/ui/StatCard";
import StatusBadge from "@/components/ui/StatusBadge";
import {
  approvePayrollRun,
  createPayrollRun,
  downloadPayrollRegister,
  finalizePayrollRun,
  getPayrollRun,
} from "@/api/payroll.api";
import {
  downloadBankTransferSample,
  downloadPayrollSummary,
} from "@/demo/demoExports.api.js";
import { useAuth } from "@/hooks/useAuth";
import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { useConfirm } from "@/hooks/useConfirm";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { saveBlob } from "@/lib/download";
import { formatDateTimeIn, formatMoney } from "@/lib/format";
import { monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

const altTextOf = (payslip) =>
  `${payslip.snapshot?.employeeName ?? "Payslip"} for ${monthLabel(payslip.month)}`;

export default function PayrollRun() {
  const { id } = useParams();
  const { user } = useAuth();
  const timeZone = useCompanyTimeZone();
  const [selected, setSelected] = useState(null);
  const [recalculating, setRecalculating] = useState(false);
  const [registerBusy, setRegisterBusy] = useState(false);
  const [approving, setApproving] = useState(false);

  const { data, loading, error, reload } = useResource(() => getPayrollRun(id), [id]);
  const { ask, dialogProps } = useConfirm();

  const run = data?.run;
  const payslips = data?.payslips || [];
  const isDraft = run?.status === "draft";
  const isApproved = run?.status === "approved";
  const isFinalized = run?.status === "finalized";
  const isHr = user?.role === "hr";
  const isAdmin = user?.role === "admin";

  useDocumentTitle(
    run ? tr("Payroll - {month}", { month: monthLabel(run.month) }) : tr("Payroll run")
  );

  const recalculate = () => {
    ask({
      title: "Recalculate this draft?",
      description:
        "Every payslip in the month is rebuilt from the current attendance, leave and salary records. Any manual fixup is lost.",
      confirmLabel: "Recalculate",
      run: async () => {
        setRecalculating(true);
        try {
          await createPayrollRun(run.month);
          toast.success(tr("Draft recalculated"));
          reload();
        } catch (failure) {
          toast.error(getErrorMessage(failure));
          reload();
        } finally {
          setRecalculating(false);
        }
      },
    });
  };

  const downloadRegister = async () => {
    if (registerBusy) return;
    setRegisterBusy(true);
    try {
      const file = await downloadPayrollRegister(run.id, run.month);
      saveBlob(file.blob, file.filename);
      toast.success(tr("Payroll register downloaded"));
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setRegisterBusy(false);
    }
  };

  const approve = () => {
    ask({
      title: "Approve this run?",
      description:
        "Approve confirms the numbers. The Admin still finalizes the month, and only then do employees see their payslips.",
      confirmLabel: "Approve",
      run: async () => {
        setApproving(true);
        try {
          await approvePayrollRun(run.id);
          toast.success(tr("Payroll approved"));
          reload();
        } catch (failure) {
          toast.error(getErrorMessage(failure));
          reload();
        } finally {
          setApproving(false);
        }
      },
    });
  };

  const finalize = () => {
    ask({
      title: "Finalize this month?",
      description:
        "Finalizing locks the month for everybody. Payslips become visible to employees and the run cannot be recalculated or edited again.",
      confirmLabel: "Finalize",
      run: async () => {
        try {
          await finalizePayrollRun(run.id);
          toast.success(tr("Payroll finalized"));
          reload();
        } catch (failure) {
          toast.error(getErrorMessage(failure));
          reload();
        }
      },
    });
  };

  const columns = [
    {
      key: "employee",
      header: "Employee",
      priority: 1,
      render: (payslip) => (
        <div className="min-w-0">
          <p className="font-medium">{payslip.snapshot?.employeeName}</p>
          <p className="mt-0.5 text-xs tabular-nums text-muted">
            {payslip.snapshot?.employeeCode}
          </p>
        </div>
      ),
    },
    {
      key: "net",
      header: "Net",
      priority: 2,
      className: "whitespace-nowrap text-end tabular-nums",
      render: (payslip) => formatMoney(payslip.netPay),
    },
    {
      key: "department",
      header: "Department",
      priority: 2,
      className: "whitespace-nowrap",
      render: (payslip) => payslip.snapshot?.department || "-",
    },
    {
      key: "gross",
      header: "Gross",
      priority: 2,
      className: "whitespace-nowrap text-end tabular-nums",
      render: (payslip) => formatMoney(payslip.earnedGross),
    },
    {
      key: "eligibleDays",
      header: tr("Eligible"),
      priority: 3,
      className: "tabular-nums",
      render: (payslip) => payslip.eligibleDays,
    },
    {
      key: "absentDays",
      header: "Absent",
      priority: 3,
      className: "tabular-nums",
      render: (payslip) => payslip.absentDays,
    },
    {
      key: "unpaidDays",
      header: tr("Unpaid"),
      priority: 3,
      className: "tabular-nums",
      render: (payslip) => payslip.unpaidDays,
    },
    {
      key: "halfDays",
      header: tr("Half"),
      priority: 3,
      className: "tabular-nums",
      render: (payslip) => payslip.halfDays,
    },
    {
      key: "deduction",
      header: tr("Deduction"),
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
      key: "notify",
      header: "",
      priority: 3,
      render: (payslip) =>
        isFinalized ? (
          <WhatsAppShareButton
            kind="payslipReady"
            phone={payslip.snapshot?.employeePhone}
            values={{ month: monthLabel(run.month) }}
          />
        ) : null,
    },
  ];

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <PageLoading />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Link
          to="/payroll"
          className="inline-flex h-11 items-center gap-1 text-sm text-text-2 hover:text-text"
        >
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {tr("All runs")} </Link>
        <Card className="p-6">
          <p className="text-sm font-medium">{tr("This run did not load")}</p>
          <p className="mt-1 text-sm text-muted">{error.message}</p>
          <Button variant="secondary" className="mt-4" onClick={reload}> {tr("Try again")} </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">        <Link
          to="/payroll"
          className="inline-flex h-11 items-center gap-1 text-sm text-text-2 hover:text-text"
        >
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {tr("All runs")} </Link>

      <PageHeader
        title={tr("Payroll - {month}", { month: monthLabel(run.month) })}
        description={
          isDraft
            ? `${
                run.createdBy?.name
                  ? `${
                      run.createdAt
                        ? tr("Created by {name} on {date}.", {
                            name: run.createdBy.name,
                            date: formatDateTimeIn(run.createdAt, timeZone),
                          })
                        : tr("Created by {name}.", { name: run.createdBy.name })
                    } `
                  : ""
              }${tr("Draft. Employees cannot see these payslips yet.")}`
            : isApproved
              ? tr("Approved, waiting for the Admin to finalize.")
              : `${run.createdBy?.name ? `${tr("Created by {name}.", { name: run.createdBy.name })} ` : ""}${tr("The month is locked.")}`
        }
        actions={
          <>
            <StatusBadge kind="payroll" status={run.status} />
            <Button variant="secondary" onClick={downloadRegister} loading={registerBusy}>
              <Download className="h-4 w-4" aria-hidden="true" /> {tr("Register CSV")} </Button>
            {isHr && isDraft ? (
              <Button variant="secondary" onClick={recalculate} loading={recalculating}>
                <Calculator className="h-4 w-4" aria-hidden="true" /> {tr("Recalculate")} </Button>
            ) : null}
            {!isFinalized && !isApproved ? (
              <Button variant="secondary" onClick={approve} loading={approving}>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {tr("Approve")} </Button>
            ) : null}
            {isAdmin && !isFinalized ? (
              <Button onClick={finalize}>
                <Lock className="h-4 w-4" aria-hidden="true" /> {tr("Finalize")} </Button>
            ) : null}
          </>
        }
      />

      <PayrollSupportBanner />

      <SampleDownloads
        downloads={[
          {
            label: tr("Payroll summary CSV"),
            load: () =>
              payslips.length ? downloadPayrollSummary(run.id, run.month) : null,
          },
          ...(run.demoBankTransfer
            ? [
                {
                  label: tr("Sample bank transfer file (illustrative format)"),
                  load: () =>
                    payslips.length ? downloadBankTransferSample(run.id, run.month) : null,
                },
              ]
            : []),
        ]}
      />

      {isDraft && isHr ? (
        <Card className="border-dashed p-4">
          <p className="text-sm font-medium">{tr("Draft, not visible to employees")}</p>
          <p className="mt-1 text-sm text-muted">
            {run.createdBy?.name
              ? `Created by ${run.createdBy.name} on ${formatDateTimeIn(run.createdAt, timeZone)}. `
              : ""}
            {run.recalculatedBy?.name
              ? `Last recalculated by ${run.recalculatedBy.name}. `
              : ""} {tr("Recalculate as often as you need. Once the Admin finalizes the month, it locks for good.")} </p>
        </Card>
      ) : null}

      {!isDraft ? (
        <Card className="border-success/40 bg-primary-soft p-4">
          <p className="text-sm font-medium">
            {run.finalizedBy?.name
              ? tr("Finalized by {name} on {date}", {
                  name: run.finalizedBy.name,
                  date: formatDateTimeIn(run.finalizedAt, timeZone),
                })
              : "Finalized"}
          </p>
          <p className="mt-1 text-sm text-muted"> {tr("The payslips are visible to employees and the month can no longer be recalculated.")} </p>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label={tr("Employees")} value={run.totals?.employees ?? 0} />
        <StatCard
          label={tr("Gross")}
          value={formatMoney(run.totals?.gross)}
          valueClassName="text-lg"
        />
        <StatCard
          label={tr("Deductions")}
          value={formatMoney(run.totals?.deductions)}
          valueClassName="text-lg"
        />
        <StatCard label={tr("Tax")} value={formatMoney(run.totals?.tax)} valueClassName="text-lg" />
        <StatCard label={tr("Net")} value={formatMoney(run.totals?.net)} valueClassName="text-lg" />
      </div>

      <DataTable
        columns={columns}
        rows={payslips}
        onRowClick={(payslip) => setSelected(payslip)}
        empty={{
          title: "No payslips in this run",
          description:
            "Nobody was eligible this month. Recalculate after checking join dates and salaries.",
        }}
      />

      {selected ? (
        <PayslipDrawer
          key={selected.id}
          open
          payslip={selected}
          onClose={() => setSelected(null)}
        />
      ) : null}

      <ConfirmDialog {...dialogProps} />
      <p className="sr-only">
        {payslips.length} {tr("payslips.")} {payslips.map(altTextOf).join(". ")}
      </p>
    </div>
  );
}
