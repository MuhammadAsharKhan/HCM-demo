import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import DemoTable from "@/demo/components/DemoTable.jsx";
import { getSites } from "@/demo/opsApi.js";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDate, formatRatio } from "@/lib/format";
import { tr } from "@/i18n/translate";

const Stat = ({ label, value }) => (
  <Card className="p-3.5">
    <p className="text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted">
      {tr(label)}
    </p>
    <p className="mt-1 font-display text-[22px] font-semibold text-text">
      {value}
    </p>
  </Card>
);

const Fact = ({ label, value }) => (
  <div>
    <dt className="text-[11px] uppercase tracking-[0.04em] text-muted">
      {tr(label)}
    </dt>
    <dd className="text-[13px] font-semibold text-text">{value}</dd>
  </div>
);

export default function DemoSites() {
  useDocumentTitle("Sites");
  const { data, loading, error } = useResource(() => getSites(), []);
  const sites = data?.sites ?? [];

  const columns = [
    { key: "name", label: "Site", render: (site) => site.name },
    {
      key: "city",
      label: "Location",
      render: (site) => `${site.city} · ${site.area}`,
    },
    { key: "employees", label: "Employees" },
    { key: "atWork", label: "At work" },
    { key: "late", label: "Late" },
    { key: "absent", label: "Absent" },
    { key: "onLeave", label: "On leave" },
    { key: "expiringDocuments", label: "Expiring" },
    {
      key: "attendanceRate",
      label: "Attendance rate",
      render: (site) => formatRatio(site.attendanceRate),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={tr("Sites")}
        description={tr(
          "Site teams, today's attendance and the documents that need attention."
        )}
      />

      {loading ? <p className="text-[13.5px] text-muted">…</p> : null}
      {error ? (
        <p className="rounded-card border border-line bg-surface p-4 text-[13.5px] text-muted">
          {error}
        </p>
      ) : null}

      {data ? (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat label="Sites" value={data.totals.sites} />
            <Stat label="Employees" value={data.totals.employees} />
            <Stat label="At work" value={data.totals.atWork} />
            <Stat label="On leave" value={data.totals.onLeave} />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {sites.map((site) => (
              <Card key={site.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-semibold text-text">
                      {site.name}
                    </p>
                    <p className="truncate text-[12.5px] text-muted">
                      {site.city} · {site.area}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11.5px] font-semibold text-link">
                    {site.employees}
                  </span>
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
                  <Fact label="At work" value={site.atWork} />
                  <Fact label="On leave" value={site.onLeave} />
                  <Fact label="Late" value={site.late} />
                  <Fact label="Expiring" value={site.expiringDocuments} />
                </dl>

                <p className="mt-3 border-t border-line pt-2 text-[12px] text-muted">
                  {site.shifts.map((shift) => tr(shift)).join(" · ") || "—"}
                  {" · "}
                  {tr("Attendance rate")} {formatRatio(site.attendanceRate)}
                </p>
              </Card>
            ))}
          </div>

          <Card className="p-4">
            <h2 className="text-[14px] font-semibold text-text">
              {tr("Site attendance")}
            </h2>
            <p className="mb-3 text-[12.5px] text-muted">
              {formatDate(data.date)}
            </p>
            <DemoTable
              columns={columns}
              rows={sites}
              empty="No sample data in this profile"
            />
          </Card>
        </>
      ) : null}
    </div>
  );
}
