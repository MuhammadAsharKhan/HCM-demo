import { useMemo, useState } from "react";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import DemoTable from "@/demo/components/DemoTable.jsx";
import { getRoster } from "@/demo/opsApi.js";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import { getActiveLanguage, tr } from "@/i18n/translate";

const selectClass =
  "h-11 w-full rounded-control border border-line bg-surface px-3 text-[14px] text-text sm:h-10 sm:w-auto";

const dayLabel = (date) =>
  new Intl.DateTimeFormat(getActiveLanguage() === "ar" ? "ar" : "en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));

const StatusChip = ({ status }) => {
  const tone =
    status === "leave"
      ? "bg-warning-soft text-warning"
      : status === "scheduled"
        ? "bg-primary-soft text-link"
        : "bg-mist text-muted";
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${tone}`}
    >
      {tr(status === "leave" ? "Leave" : status === "scheduled" ? "Scheduled" : "Off")}
    </span>
  );
};

export default function DemoRoster() {
  useDocumentTitle("Weekly roster");
  const [siteId, setSiteId] = useState("");
  const [shiftId, setShiftId] = useState("");

  const roster = useResource(
    () => getRoster({ siteId: siteId || undefined, shiftId: shiftId || undefined }),
    [siteId, shiftId]
  );

  const data = roster.data;
  const days = data?.days ?? [];

  // One row per person: the week's status for each working day.
  const rows = useMemo(() => {
    const people = new Map();
    for (const row of data?.rows ?? []) {
      if (!people.has(row.employeeId)) {
        people.set(row.employeeId, {
          id: row.employeeId,
          name: row.employeeName,
          code: row.employeeCode,
          siteName: row.siteName,
          shiftName: row.shiftName,
          days: {},
        });
      }
      people.get(row.employeeId).days[row.date] = row.status;
    }
    return [...people.values()].sort((left, right) =>
      String(left.siteName).localeCompare(String(right.siteName)) ||
      String(left.name).localeCompare(String(right.name))
    );
  }, [data]);

  const columns = [
    {
      key: "name",
      label: "Employee",
      render: (row) => (
        <span className="block">
          <span className="block font-semibold">{row.name}</span>
          <span className="block text-[12px] text-muted">{row.code}</span>
        </span>
      ),
    },
    { key: "site", label: "Site", render: (row) => row.siteName },
    { key: "shift", label: "Shift", render: (row) => tr(row.shiftName) },
    ...days.map((date) => ({
      key: date,
      label: dayLabel(date),
      render: (row) => <StatusChip status={row.days[date] ?? "off"} />,
    })),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={tr("Weekly roster")}
        description={tr("The published week by site, shift and person.")}
      />

      <div className="flex flex-wrap gap-2 print:hidden">
        <select
          aria-label={tr("Site")}
          className={selectClass}
          value={siteId}
          onChange={(event) => setSiteId(event.target.value)}
        >
          <option value="">{tr("All sites")}</option>
          {(data?.sites ?? []).map((site) => (
            <option key={site.id} value={site.id}>
              {site.name}
            </option>
          ))}
        </select>
        <select
          aria-label={tr("Shift")}
          className={selectClass}
          value={shiftId}
          onChange={(event) => setShiftId(event.target.value)}
        >
          <option value="">{tr("All shifts")}</option>
          {(data?.shifts ?? []).map((shift) => (
            <option key={shift.id} value={shift.id}>
              {tr(shift.name)}
            </option>
          ))}
        </select>
      </div>

      {roster.loading ? <p className="text-[13.5px] text-muted">…</p> : null}
      {roster.error ? (
        <p className="rounded-card border border-line bg-surface p-4 text-[13.5px] text-muted">
          {roster.error}
        </p>
      ) : null}

      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-text">
            {data?.weekStart ? tr("Week of {date}", { date: formatDate(data.weekStart) }) : tr("This week")}
          </h2>
          <p className="text-[12.5px] text-muted">
            {tr("Morning")} · {tr("Evening")} · {tr("Night")}
          </p>
        </div>
        <DemoTable
          columns={columns}
          rows={rows}
          getKey={(row) => row.id}
          empty="No sample data in this profile"
        />
      </Card>
    </div>
  );
}
