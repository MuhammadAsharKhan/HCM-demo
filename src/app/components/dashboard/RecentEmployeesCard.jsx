import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

function Skeleton() {
  return (
    <div className="space-y-3 px-5 py-4" aria-busy="true">
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <div className="skeleton h-[34px] w-[34px] rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-1/3" />
            <div className="skeleton h-3 w-1/4" />
          </div>
          <div className="skeleton h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

export default function RecentEmployeesCard({
  employees = [],
  loading = false,
  error = "",
  onRetry,
  onAddEmployee,
}) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <div className="flex items-start justify-between gap-4 px-5 pt-[18px]">
        <div>
          <h2 className="text-[15.5px] font-[650] tracking-[-0.005em]">{tr("Recent employees")}</h2>
          <p className="mt-0.5 text-[13.5px] text-muted"> {tr("People who joined most recently")} </p>
        </div>
        <Link
          to="/employees"
          className="inline-flex min-h-11 shrink-0 items-center text-[13.5px] font-semibold text-link no-underline hover:underline"
        > {tr("View all")} </Link>
      </div>

      {loading ? <Skeleton /> : null}

      {!loading && error ? (
        <div className="px-5 py-12 text-center" role="alert">
          <p className="text-sm text-danger">{error}</p>
          {onRetry ? (
            <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}> {tr("Try again")} </Button>
          ) : null}
        </div>
      ) : null}

      {!loading && !error && employees.length === 0 ? (
        <EmptyState
          icon={Users}
          title={tr("No employees yet")}
          description={tr("New people appear here as soon as they are registered.")}
          action={
            onAddEmployee ? (
              <Button variant="secondary" size="sm" onClick={onAddEmployee}> {tr("Add employee")} </Button>
            ) : (
              <Button as={Link} to="/employees" variant="secondary" size="sm"> {tr("Open employees")} </Button>
            )
          }
          className="py-10"
        />
      ) : null}

      {!loading && !error && employees.length > 0 ? (
        <div className="mt-2.5 max-w-full overflow-x-auto" data-allow-scroll>
          <table className="w-full table-fixed border-collapse text-start text-sm sm:min-w-[660px] sm:table-auto">
            <thead className="bg-hover">
              <tr>
                <th scope="col" className="border-b border-line px-3 py-2.5 text-[12.5px] font-[550] text-muted sm:px-5"> {tr("Name")} </th>
                <th scope="col" className="hidden border-b border-line px-3 py-2.5 text-[12.5px] font-[550] text-muted sm:table-cell sm:px-5"> {tr("Department")} </th>
                <th scope="col" className="hidden border-b border-line px-3 py-2.5 text-[12.5px] font-[550] text-muted sm:table-cell sm:px-5"> {tr("Joined")} </th>
                <th scope="col" className="border-b border-line px-3 py-2.5 text-[12.5px] font-[550] text-muted sm:px-5"> {tr("Status")} </th>
              </tr>
            </thead>
            <tbody>
              {employees.slice(0, 5).map((employee) => (
                <tr
                  key={employee.id}
                  className="border-b border-line last:border-b-0 hover:bg-hover"
                >
                  <td className="px-3 py-3 sm:px-5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={employee.name} size="md" />
                      <div className="min-w-0 max-w-[180px] flex-1">
                        <Link
                          to={`/employees/${employee.id}`}
                          title={employee.name}
                          className="block truncate py-3 font-semibold text-text no-underline hover:text-primary lg:py-0"
                        >
                          <bdi>{employee.name}</bdi>
                        </Link>
                        <p className="truncate text-[12.5px] text-muted" title={employee.email}>
                          <bdi>{employee.email}</bdi>
                        </p>
                      </div>
                    </div>
                  </td>
                  <td
                    className="hidden max-w-[180px] truncate px-3 py-3 text-text-2 sm:table-cell sm:px-5"
                    title={employee.department || tr("No department")}
                    dir="auto"
                  >
                    {employee.department || "-"}
                  </td>
                  <td className="hidden whitespace-nowrap px-3 py-3 tabular-nums text-text-2 sm:table-cell sm:px-5">
                    {employee.joinDate ? formatDate(employee.joinDate) : "-"}
                  </td>
                  <td className="px-3 py-3 sm:px-5">
                    <StatusBadge kind="employee" status={employee.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Card>
  );
}
