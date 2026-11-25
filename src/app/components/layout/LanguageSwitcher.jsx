import { Languages } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/cn";

const OPTIONS = [
  { value: "en", label: "English", short: "EN", lang: "en", dir: "ltr" },
  { value: "ar", label: "العربية", short: "ع", lang: "ar", dir: "rtl" },
];

export default function LanguageSwitcher({ compact = false, className }) {
  const { language, setLanguage, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t("common.language")}
      data-language-switcher=""
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-control border border-line-strong bg-surface p-0.5",
        className
      )}
    >
      {!compact ? (
        <Languages
          className="mx-1 h-4 w-4 text-muted"
          strokeWidth={1.7}
          aria-hidden="true"
        />
      ) : null}
      {OPTIONS.map((option) => {
        const active = language === option.value;
        return (
          <button
            key={option.value}
            type="button"
            lang={option.lang}
            dir={option.dir}
            aria-pressed={active}
            aria-label={option.label}
            title={option.label}
            onClick={() => setLanguage(option.value)}
            className={cn(
              "inline-flex h-8 items-center justify-center rounded-[7px] font-semibold transition-colors",
              compact ? "h-11 min-w-11 px-2 text-xs" : "min-h-11 min-w-11 px-2 text-[12.5px]",
              active
                ? "bg-primary text-on-primary"
                : "text-text-2 hover:bg-hover hover:text-text"
            )}
          >
            {compact ? option.short : option.label}
          </button>
        );
      })}
    </div>
  );
}
