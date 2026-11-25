import { ChevronLeft, ChevronRight } from "lucide-react";
import useIsPhone from "@/hooks/useIsPhone";
import { cn } from "@/lib/cn";
import Select from "./Select";
import { tr } from "@/i18n/translate";

export default function Pagination({
  page,
  pages,
  total,
  onChange,
  disabled = false,
  itemLabel = "items",
  itemLabelSingular = "item",
  pageSize,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  className,
  ...props
}) {
  const isPhone = useIsPhone();
  const currentPage = Math.min(Math.max(1, Number(page) || 1), pages);
  const from = total === 0 ? 0 : (currentPage - 1) * (pageSize || total) + 1;
  const to =
    pageSize && total > 0
      ? Math.min(total, currentPage * pageSize)
      : total;

  if (!pages || pages <= 1) return null;

  // On a phone the pager is one compact bar, no page size picker.
  if (isPhone) {
    return (
      <div
        className={cn("flex items-center justify-between gap-2", className)}
        {...props}
      >
        <button
          type="button"
          onClick={() => onChange(currentPage - 1)}
          disabled={disabled || currentPage <= 1}
          aria-label={tr("Previous page")}
          className="flex h-11 w-11 items-center justify-center rounded-control border border-line-strong bg-surface text-text-2 disabled:opacity-40"
        >
          <ChevronLeft className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
        </button>

        <p className="font-display text-sm font-semibold tabular-nums text-text">
          {tr("Page")} <bdi dir="ltr" data-page-indicator>{currentPage} / {pages}</bdi>
        </p>

        <button
          type="button"
          onClick={() => onChange(currentPage + 1)}
          disabled={disabled || currentPage >= pages}
          aria-label={tr("Next page")}
          className="flex h-11 w-11 items-center justify-center rounded-control border border-line-strong bg-surface text-text-2 disabled:opacity-40"
        >
          <ChevronRight className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
      {...props}
    >
      <p className="text-[13px] text-muted"> {tr("Showing")}{" "}
        <span className="tabular-nums text-text-2">{from}</span> {tr("to")}{" "}
        <span className="tabular-nums text-text-2">{to}</span> {tr("of")}{" "}
        <span className="tabular-nums text-text-2">{total}</span>{" "}
        {tr(total === 1 ? itemLabelSingular || "item" : itemLabel || "items")}
      </p>

      <div className="flex items-center gap-2">
        {onPageSizeChange && pageSize ? (
          <div className="me-1 w-[124px]">
            <Select
              aria-label={tr("Rows per page")}
              value={String(pageSize)}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
              placeholder={tr("Rows")}
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size} {tr("per page")} </option>
              ))}
            </Select>
          </div>
        ) : null}

        <div className="flex items-center gap-1 rounded-pill border border-line-strong bg-surface p-1">
          <button
            type="button"
            onClick={() => onChange(currentPage - 1)}
            disabled={disabled || currentPage <= 1}
            aria-label={tr("Previous page")}
            className="flex h-10 w-10 items-center justify-center rounded-pill text-text-2 hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </button>

          <span className="px-2 font-display text-[13px] font-semibold tabular-nums text-text">
            <bdi dir="ltr" data-page-indicator>{currentPage} / {pages}</bdi>
          </span>

          <button
            type="button"
            onClick={() => onChange(currentPage + 1)}
            disabled={disabled || currentPage >= pages}
            aria-label={tr("Next page")}
            className="flex h-10 w-10 items-center justify-center rounded-pill text-text-2 hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
