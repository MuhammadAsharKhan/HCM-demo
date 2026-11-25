import { useCompanyTimeZone } from "@/context/CompanyTimeContext";
import { formatLongDate, greetingFor } from "@/lib/format";
import { tr } from "@/i18n/translate";

const firstNameOf = (name) =>
  String(name || "").trim().split(/\s+/)[0] || "there";

export default function DashboardHeader({
  name,
  actions,
  subtitle = "Here is how the company looks today.",
}) {
  const timeZone = useCompanyTimeZone();

  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[28px] font-[700] leading-[1.08] tracking-[-0.03em] text-text sm:text-[32px]">
          {greetingFor(timeZone)}, {firstNameOf(name)}
        </h1>
        <p className="mt-1.5 text-[14px] leading-6 text-muted sm:text-[15px]">
          {formatLongDate(new Date(), timeZone)}. {tr(subtitle)}
        </p>
      </div>

      {actions ? (
        <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto sm:justify-end">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
