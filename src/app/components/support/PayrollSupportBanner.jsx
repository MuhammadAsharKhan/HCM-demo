import { Link } from "react-router-dom";
import { LifeBuoy } from "lucide-react";
import Card from "@/components/ui/Card";
import { getSupport } from "@/api/support.api";
import { useAuth } from "@/hooks/useAuth";
import { useResource } from "@/hooks/useResource";
import { tr } from "@/i18n/translate";

/** Extended-hours notice for the two payroll screens Admin and HR can open. */
export default function PayrollSupportBanner() {
  const { user } = useAuth();
  const { data } = useResource(getSupport, []);
  const status = data?.status;
  const support = data?.support;

  if (!["admin", "hr"].includes(user?.role) || !status?.inPayrollWindow) {
    return null;
  }

  return (
    <Card className="border-warning/30 bg-warning-soft p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-surface text-warning">
            <LifeBuoy className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-warning"> {tr("Payroll window: extended support is active")} </p>
            <p className="mt-1 text-sm text-warning"> {tr("Critical payroll issues get a")}{" "}
              {support?.payrollWindowCriticalMinutes ?? 30}{tr("-minute first-response target.")} </p>
          </div>
        </div>
        <Link
          to="/support"
          className="inline-flex h-10 items-center rounded-control border border-warning/30 bg-surface px-3 text-sm font-semibold text-warning"
        > {tr("Support details")} </Link>
      </div>
    </Card>
  );
}
