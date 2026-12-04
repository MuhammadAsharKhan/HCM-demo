import { CalendarDays, Clock3, Megaphone, Wallet } from "lucide-react";
import KpiCard from "@/components/dashboard/KpiCard";
import MyDay from "@/components/dashboard/MyDay";
import MyShiftCard from "@/components/roster/MyShiftCard";
import { formatMoney, formatNumber } from "@/lib/format";
import { monthLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

const asDays = (value) => {
  if (value === null || value === undefined) return "-";
  return tr("{count} days", { count: Number(value) || 0 });
};

export default function EmployeeDashboard({ data, loading, error, onRetry }) {
  const leaveBalance =
    data?.leaveBalance ?? data?.leaveBalances?.find((row) => row.code === "annual")?.remaining;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2.5 min-[1100px]:grid-cols-4 min-[1100px]:gap-4">
        <KpiCard
          icon={Clock3}
          label={tr("Hours today")}
          value={`${formatNumber(data?.hoursToday || 0, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}h`}
          tag={tr("Today")}
          tagTone="success"
          note={tr("worked")}
          loading={loading}
        />
        <KpiCard
          icon={CalendarDays}
          label={tr("Leave balance")}
          value={asDays(leaveBalance)}
          tag={data?.leaveBalances?.length ? tr("Available") : tr("None")}
          tagTone="neutral"
          note={tr("remaining")}
          loading={loading}
        />
        <KpiCard
          icon={Wallet}
          label={tr("Last payslip")}
          value={data?.lastPayslip ? formatMoney(data.lastPayslip.netPay) : "-"}
          tag={data?.lastPayslip ? monthLabel(data.lastPayslip.month) : tr("Not yet")}
          tagTone="neutral"
          loading={loading}
        />
        <KpiCard
          icon={Megaphone}
          label={tr("Unread announcements")}
          value={data?.unreadAnnouncements ?? data?.announcements?.length ?? 0}
          tag={tr("Latest")}
          tagTone="neutral"
          note={tr("company news")}
          loading={loading}
        />
      </div>

      <MyDay data={data} loading={loading} error={error} onRetry={onRetry} />

      <MyShiftCard />
    </div>
  );
}
