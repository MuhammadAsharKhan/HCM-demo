import StatCard from "@/components/ui/StatCard";
import { formatHours, percentLabel } from "@/lib/time";
import { tr } from "@/i18n/translate";

export default function AttendanceSummary({ summary, className }) {
  const cards = [
    { label: tr("Present"), value: summary?.present ?? 0 },
    { label: tr("Late"), value: summary?.late ?? 0 },
    { label: tr("Half days"), value: summary?.halfDay ?? 0 },
    { label: tr("Absent"), value: summary?.absent ?? 0 },
    { label: tr("On leave"), value: summary?.onLeave ?? 0 },
    { label: tr("Attendance rate"), value: percentLabel(summary?.attendanceRate) },
    { label: tr("Hours worked"), value: formatHours(summary?.workedMinutes) },
  ];

  return (
    <div
      className={
        className ||
        "grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
      }
    >
      {cards.map((card) => (
        <StatCard key={card.label} label={card.label} value={card.value} />
      ))}
    </div>
  );
}
