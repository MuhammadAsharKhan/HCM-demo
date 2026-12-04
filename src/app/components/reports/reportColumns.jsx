import { formatMoney } from "@/lib/format";
import { formatHours } from "@/lib/time";
import { tr } from "@/i18n/translate";

const number = (value) => (
  <span className="block text-end tabular-nums">{value ?? 0}</span>
);

const money = (value, currency) => (
  <span className="block whitespace-nowrap text-end tabular-nums">
    {formatMoney(value, { currency })}
  </span>
);

const employee = (row) => (
  <>
    <span className="block font-medium text-text">{row.name}</span>
    <span className="block text-xs text-muted">{row.code}</span>
  </>
);

export const reportRowId = (row) =>
  row.employeeId ? `employee-${row.employeeId}` : `site-${row.siteId ?? "none"}`;

const attendanceCounts = [
  { key: "present", header: "Present", render: (row) => number(row.present) },
  { key: "late", header: "Late", render: (row) => number(row.late) },
  { key: "halfDay", header: "Half days", render: (row) => number(row.halfDay) },
  { key: "absent", header: "Absent", render: (row) => number(row.absent) },
  {
    key: "missingCheckout",
    header: "Missing checkout",
    render: (row) => number(row.missingCheckout),
  },
  { key: "onLeave", header: "On leave", render: (row) => number(row.onLeave) },
  { key: "off", header: "Days off", render: (row) => number(row.off) },
  {
    key: "hours",
    header: "Total hours",
    render: (row) => number(formatHours(row.workedMinutes)),
  },
];

export const reportColumns = (kind, report) => {
  if (kind === "sites") {
    return [
      {
        key: "site",
        header: "Site",
        priority: 1,
        render: (row) => row.siteName || tr("No site"),
      },
      {
        key: "employees",
        header: "Employees",
        priority: 2,
        render: (row) => number(row.employees),
      },
      ...attendanceCounts,
    ];
  }

  if (kind === "payroll") {
    return [
      { key: "employee", header: "Employee", priority: 1, render: employee },
      {
        key: "department",
        header: "Department",
        priority: 2,
        render: (row) => row.department || "-",
      },
      {
        key: "gross",
        header: "Gross",
        render: (row) => money(row.gross, report?.currency),
      },
      {
        key: "deductions",
        header: "Deductions",
        render: (row) => money(row.deductions, report?.currency),
      },
      {
        key: "tax",
        header: "Tax",
        render: (row) => money(row.tax, report?.currency),
      },
      {
        key: "net",
        header: "Net pay",
        render: (row) => money(row.net, report?.currency),
      },
    ];
  }

  return [
    { key: "employee", header: "Employee", priority: 1, render: employee },
    {
      key: "department",
      header: "Department",
      priority: 2,
      render: (row) => row.department || "-",
    },
    ...attendanceCounts,
  ];
};
