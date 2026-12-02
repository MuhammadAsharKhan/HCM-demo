import DataTable from "@/components/data/DataTable";
import PageSection from "@/components/ui/PageSection";
import { tr } from "@/i18n/translate";

const columns = [
  {
    key: "site",
    header: "Site",
    render: (row) => (row.siteName ? tr(row.siteName) : tr("No site")),
  },
  {
    key: "present",
    header: "Present",
    className: "tabular-nums",
    render: (row) => row.present,
  },
  {
    key: "late",
    header: "Late",
    className: "tabular-nums",
    render: (row) => row.late,
  },
  {
    key: "absent",
    header: "Absent",
    className: "tabular-nums",
    render: (row) => row.absent,
  },
];

/** Today's attendance split by site. Six sites plus "Other" come from the server. */
export default function SiteTodayCard({ rows = [], loading = false }) {
  return (
    <PageSection
      title={tr("By site today")}
      description={tr("Present, late and absent people for each site today.")}
      className="min-w-0"
    >
      <DataTable
        columns={columns}
        rows={rows}
        getRowId={(row) => row.siteId || "no-site"}
        minWidthClass="min-w-[20rem]"
        loading={loading}
        empty={{
          title: "No sites set up",
          description:
            "Add sites in Organization to see today's attendance by site.",
        }}
      />
    </PageSection>
  );
}
