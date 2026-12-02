import { tr } from "@/i18n/translate";

// A small responsive table for the demo's own screens: a real table from the
// tablet breakpoint up, one card per row on a phone. It keeps the demo's
// mobile-first rule without depending on the copied screens' table.
export default function DemoTable({ columns, rows, getKey, empty }) {
  if (!rows?.length) {
    return (
      <p className="rounded-card border border-line bg-surface p-4 text-[13.5px] text-muted">
        {tr(empty ?? "No sample data in this profile")}
      </p>
    );
  }

  return (
    <div>
      <div className="hidden overflow-x-auto rounded-card border border-line bg-surface sm:block">
        <table className="w-full border-collapse text-start">
          <thead>
            <tr className="border-b border-line">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className="whitespace-nowrap px-3 py-2.5 text-start text-[11.5px] font-semibold uppercase tracking-[0.05em] text-muted"
                >
                  {tr(column.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={getKey ? getKey(row) : row.id ?? index}
                className="border-b border-line last:border-b-0"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className="whitespace-nowrap px-3 py-2.5 text-[13.5px] text-text"
                  >
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 sm:hidden">
        {rows.map((row, index) => (
          <div
            key={getKey ? getKey(row) : row.id ?? index}
            className="rounded-card border border-line bg-surface p-3"
          >
            <p className="text-[14px] font-semibold text-text">
              {columns[0].render
                ? columns[0].render(row)
                : row[columns[0].key]}
            </p>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
              {columns.slice(1).map((column) => (
                <div key={column.key} className="min-w-0">
                  <dt className="text-[11px] uppercase tracking-[0.04em] text-muted">
                    {tr(column.label)}
                  </dt>
                  <dd className="truncate text-[13px] text-text">
                    {column.render ? column.render(row) : row[column.key]}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
