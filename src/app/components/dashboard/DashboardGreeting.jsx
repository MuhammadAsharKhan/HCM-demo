import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";
import { greetingFor } from "@/lib/format";
import { getActiveLanguage, tr } from "@/i18n/translate";

const firstNameOf = (name) => String(name || "").trim().split(" ")[0] || "there";
const greetingSeparator = () => (getActiveLanguage() === "ar" ? "، " : ", ");

/**
 * The dashboard's one orchestrated moment. The greeting rises with its opacity
 * on mount, so a data refresh never replays it.
 */
export default function DashboardGreeting({
  name,
  context,
  actions = [],
  timeZone,
  className,
}) {
  return (
    <section
      aria-label={tr("Greeting")}
      className={cn("relative", className)}
    >
      <div className="relative overflow-hidden rounded-modal bg-hero-gradient p-4 sm:p-8">
        <div
          className="relative z-10"
          style={{ animation: "greeting-rise 400ms cubic-bezier(.2,.8,.2,1) both" }}
        >
          <h1 className="font-display text-[21px] font-extrabold leading-tight tracking-[-0.03em] text-on-ink sm:text-[34px]">
            {greetingFor(timeZone)}
            {greetingSeparator()}
            <bdi>{firstNameOf(name)}</bdi>
          </h1>

          {context ? (
            <p className="mt-1.5 max-w-[52ch] text-[14px] text-on-ink/80 sm:mt-2 sm:text-[15px]">
              {context}
            </p>
          ) : null}

          {actions.length > 0 ? (
            <div className="mt-4 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
              {actions.map((action, index) =>
                action.to ? (
                  <Link
                    key={action.label}
                    to={action.to}
                    data-theme-allow-white={index === 0 ? "" : undefined}
                    className={cn(
                      "inline-flex h-11 w-full items-center justify-center rounded-control px-5 font-display text-[14.5px] font-semibold sm:w-auto",
                      index === 0
                        ? "bg-hero-button text-hero-button-text hover:bg-hero-button-hover"
                        : "border border-on-ink/30 bg-on-ink/10 text-on-ink hover:bg-on-ink/20"
                    )}
                  >
                    {action.label}
                  </Link>
                ) : (
                  <button
                    key={action.label}
                    type="button"
                    onClick={action.onClick}
                    data-theme-allow-white={index === 0 ? "" : undefined}
                    className={cn(
                      "inline-flex h-11 w-full items-center justify-center rounded-control px-5 font-display text-[14.5px] font-semibold sm:w-auto",
                      index === 0
                        ? "bg-hero-button text-hero-button-text hover:bg-hero-button-hover"
                        : "border border-on-ink/30 bg-on-ink/10 text-on-ink hover:bg-on-ink/20"
                    )}
                  >
                    {action.label}
                  </button>
                )
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
