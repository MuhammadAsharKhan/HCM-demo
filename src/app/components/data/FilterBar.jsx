import { useEffect, useRef, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import Button from "@/components/ui/Button";
import DateInput from "@/components/ui/DateInput";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Sheet from "@/components/ui/Sheet";
import useIsPhone from "@/hooks/useIsPhone";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const DEBOUNCE_MS = 400;

function SearchField({ search }) {
  const [draft, setDraft] = useState(search.value || "");
  const onChangeRef = useRef(search.onChange);
  const currentValue = search.value || "";

  useEffect(() => {
    onChangeRef.current = search.onChange;
  }, [search.onChange]);

  // A cleared filter from the page wins over whatever is still typed here.
  useEffect(() => {
    setDraft(currentValue);
  }, [currentValue]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = draft.trim();
      if (next !== currentValue.trim()) onChangeRef.current?.(next);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [draft, currentValue]);

  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <Input
        type="search"
        enterKeyHint="search"
        aria-label={tr(search.label || search.placeholder || "Search")}
        placeholder={tr(search.placeholder || "Search")}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        className="ps-9"
      />
    </div>
  );
}

/** The selects and date range, shared by the inline bar and the phone sheet. */
function FilterFields({ filters, fields, dateRange, columns = 1 }) {
  return (
    <div className={cn("grid gap-3", columns === 2 && "sm:grid-cols-2")}>
      {filters.map((filter) => (
        <Select
          key={filter.key}
          label={tr(filter.label)}
          value={filter.value || ""}
          onChange={(event) => filter.onChange(event.target.value)}
        >
          <option value="">{tr(filter.allLabel || `All ${filter.label}`)}</option>
          {filter.options.map((option) => (
            <option key={option.value} value={option.value}>
              {tr(option.label)}
            </option>
          ))}
        </Select>
      ))}

      {fields.map((field) => (
        <Input
          key={field.key}
          label={tr(field.label)}
          placeholder={tr(field.placeholder || field.label)}
          value={field.value || ""}
          onChange={(event) => field.onChange(event.target.value)}
        />
      ))}

      {dateRange ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <DateInput
            label={tr(dateRange.fromLabel || "From")}
            value={dateRange.from || ""}
            max={dateRange.to || undefined}
            onChange={(event) => dateRange.onFromChange(event.target.value)}
          />
          <DateInput
            label={tr(dateRange.toLabel || "To")}
            value={dateRange.to || ""}
            min={dateRange.from || undefined}
            onChange={(event) => dateRange.onToChange(event.target.value)}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function FilterBar({
  search,
  filters = [],
  fields = [],
  dateRange,
  onClear,
  actions,
  className,
  dense = false,
}) {
  const isPhone = useIsPhone();
  const [sheetOpen, setSheetOpen] = useState(false);

  const activeCount =
    filters.filter((filter) => filter.value).length +
    fields.filter((field) => field.value).length +
    (dateRange?.from ? 1 : 0) +
    (dateRange?.to ? 1 : 0);

  if (isPhone) {
    return (
      <div className={cn("space-y-3", className)}>
        {search ? <SearchField search={search} /> : null}

        <div className="flex items-end gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> {tr("Filters")} {activeCount > 0 ? (
              <span className="ms-1 flex h-5 min-w-5 items-center justify-center rounded-pill bg-primary-solid px-1 text-[12px] font-bold text-on-primary">
                {activeCount}
              </span>
            ) : null}
          </Button>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>

        <Sheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title={tr("Filters")}
          footer={
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  onClear?.();
                  setSheetOpen(false);
                }}
                disabled={activeCount === 0 && !search?.value}
              > {tr("Clear")} </Button>
              <Button className="flex-1" onClick={() => setSheetOpen(false)}> {tr("Apply")} </Button>
            </div>
          }
        >
          <FilterFields filters={filters} fields={fields} dateRange={dateRange} />
          {filters.length === 0 && fields.length === 0 && !dateRange ? (
            <p className="text-sm text-muted">{tr("Nothing to filter on this page.")}</p>
          ) : null}
        </Sheet>
      </div>
    );
  }

  const anyActive =
    Boolean(search?.value) ||
    activeCount > 0;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-[16px] bg-surface px-3 py-3 lg:flex-row lg:items-center lg:justify-between",
        className
      )}
    >
      <div
        className={cn(
          "flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end",
          dense &&
            "xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
        )}
      >
        {search ? <SearchField search={search} /> : null}

        {filters.map((filter) => (
          <div
            key={filter.key}
            className={cn("w-full sm:w-44", dense && "xl:w-auto xl:min-w-0")}
          >
            <Select
              aria-label={tr(filter.label)}
              value={filter.value || ""}
              onChange={(event) => filter.onChange(event.target.value)}
            >
              <option value="">{tr(filter.allLabel || `All ${filter.label}`)}</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {tr(option.label)}
                </option>
              ))}
            </Select>
          </div>
        ))}

        {fields.map((field) => (
          <div
            key={field.key}
            className={cn("w-full sm:w-44", dense && "xl:w-auto xl:min-w-0")}
          >
            <Input
              aria-label={tr(field.label)}
              placeholder={tr(field.placeholder || field.label)}
              value={field.value || ""}
              onChange={(event) => field.onChange(event.target.value)}
            />
          </div>
        ))}

        {dateRange ? (
          <div
            className={cn(
              "flex w-full flex-col gap-3 sm:flex-row sm:items-end",
              dense && "xl:contents"
            )}
          >
            <div className={cn("w-full sm:w-44", dense && "xl:w-auto xl:min-w-0")}>
              <DateInput
                label={tr(dateRange.fromLabel || "From")}
                value={dateRange.from || ""}
                max={dateRange.to || undefined}
                onChange={(event) => dateRange.onFromChange(event.target.value)}
              />
            </div>
            <div className={cn("w-full sm:w-44", dense && "xl:w-auto xl:min-w-0")}>
              <DateInput
                label={tr(dateRange.toLabel || "To")}
                value={dateRange.to || ""}
                min={dateRange.from || undefined}
                onChange={(event) => dateRange.onToChange(event.target.value)}
              />
            </div>
          </div>
        ) : null}

        {anyActive && onClear ? (
          <Button
            variant="ghost"
            size="sm"
            className={cn("h-11 shrink-0", dense && "xl:justify-self-end")}
            onClick={onClear}
          > {tr("Clear filters")} </Button>
        ) : null}
      </div>

      {actions ? (
        <div className="flex shrink-0 items-end gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
