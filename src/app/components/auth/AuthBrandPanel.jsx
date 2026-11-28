import { CalendarCheck, MapPin, Wallet } from "lucide-react";
import Logo from "@/components/brand/Logo";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const FEATURES = [
  { icon: MapPin, key: "Check in with location and camera" },
  { icon: CalendarCheck, key: "Leave requests with approvals" },
  { icon: Wallet, key: "Payslips you can download" },
];

export default function AuthBrandPanel({ variant = "panel", controls }) {
  const isBanner = variant === "banner";

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden bg-side",
        // A phone gets a short banner so the form is never pushed off screen.
        isBanner ? "min-h-[184px] sm:min-h-[200px]" : "h-full min-h-[640px]"
      )}
    >
      {/* 1px grid, faded toward the edges */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-100"
        style={{
          backgroundImage: "var(--auth-grid)",
          backgroundSize: "56px 56px",
          WebkitMaskImage: "var(--auth-mask)",
          maskImage: "var(--auth-mask)",
        }}
      />

      {/* two glows, drifting very slowly */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute rounded-full bg-primary/45 blur-[120px] animate-drift"
          style={{ width: "58%", height: "58%", left: "-8%", top: "2%" }}
        />
        <div
          className="absolute rounded-full bg-primary/20 blur-[110px] animate-drift"
          style={{
            width: "46%",
            height: "46%",
            right: "-6%",
            bottom: "-8%",
            animationDelay: "-5s",
          }}
        />
      </div>

      {/* The company tile sits in the lower end corner, clear of the copy.
          Logical insets keep it on the far side from the copy in RTL too. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-0 opacity-[0.14]"
        style={
          isBanner
            ? { insetInlineEnd: "-18px", bottom: "-18px" }
            : { insetInlineEnd: "-24px", bottom: "4%" }
        }
      >
        <Logo variant="mark" size={isBanner ? 116 : 220} />
      </div>

      <div
        className={cn(
          "relative z-10 flex h-full flex-col",
          isBanner ? "px-5 py-4 pb-12 sm:p-6 sm:pb-12" : "p-8 lg:p-12"
        )}
      >
        <div className="flex items-center gap-3">
          {/* The banner is short, and its top row also holds the language and
              theme controls, so the lockup is smaller there than on the
              desktop panel. On the narrowest phones even that lockup would
              meet the controls, so the banner keeps only the mark there and
              the panel keeps the name. */}
          {isBanner ? (
            <Logo
              variant="mark"
              size={30}
              className="text-white min-[380px]:hidden"
            />
          ) : null}
          <Logo
            variant="full"
            size={isBanner ? 30 : 38}
            className={cn("text-white", isBanner && "hidden min-[380px]:block")}
          />

          {/* Language and theme travel with the banner instead of floating
              over it, so the row keeps its gutter at every width. */}
          {isBanner && controls ? (
            <div className="ms-auto flex shrink-0 items-center gap-2">
              {controls}
            </div>
          ) : null}
        </div>

        <div className={cn("max-w-[520px]", isBanner ? "mt-4" : "mt-auto pb-2")}>
          <h1
            className={cn(
              "font-display font-extrabold text-on-ink",
              // The banner is only 200px tall and the form sheet covers its last
              // 40px, so the headline has to stay short and high.
              isBanner
                ? "text-[16px] leading-[1.4] sm:text-[20px]"
                : "text-[46px]"
            )}
            // The tight display leading belongs to the big desktop headline.
            // On the banner it would squeeze Arabic, whose ascenders sit well
            // above a 1.05 line box, so the banner keeps its leading-[1.4].
            style={
              isBanner ? undefined : { lineHeight: 1.05, letterSpacing: "-0.03em" }
            }
          > {tr("People, attendance and payroll in one place.")} </h1>

          {isBanner ? null : (
            <p
              className="mt-5 text-[17px] text-on-ink/75"
              style={{ maxWidth: "46ch" }}
            > {tr("Sign in to manage your team, or to check in and see your own records.")} </p>
          )}
        </div>

        {isBanner ? null : (
          <ul className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, key }) => (
              <li
                key={key}
                className="flex items-center gap-3 text-[15px] text-on-ink/85"
              >
                <Icon
                  className="h-5 w-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                {tr(key)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
