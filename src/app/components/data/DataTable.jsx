import { Fragment, useState } from "react";
import { ChevronRight, Inbox, MoreHorizontal } from "lucide-react";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import Pagination from "@/components/ui/Pagination";
import Sheet from "@/components/ui/Sheet";
import { Table, TableCell, TableRow } from "@/components/ui/Table";
import useIsPhone from "@/hooks/useIsPhone";
import useMediaQuery from "@/hooks/useMediaQuery";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const SKELETON_ROWS = 5;
const SKELETON_WIDTHS = ["w-3/4", "w-1/2", "w-2/3", "w-1/3", "w-1/2", "w-2/3"];

const cellValue = (column, row) =>
  column.render ? column.render(row) : row[column.key];

const isStatusColumn = (column) =>
  column.key === "status" || String(column.header).toLowerCase() === "status";

const isActionColumn = (column) =>
  !column.header ||
  ["actions", "decision", "pdf"].includes(column.key) ||
  ["actions", "decision"].includes(String(column.header).toLowerCase());

const priorityOf = (column) => column.priority || 1;

function SkeletonTable({ headers, minWidthClass }) {
  return (
    <Table columns={headers} minWidthClass={minWidthClass}>
      {Array.from({ length: SKELETON_ROWS }).map((_, rowIndex) => (
        <TableRow key={rowIndex}>
          {headers.map((__, cellIndex) => (
            <TableCell key={cellIndex}>
              <div
                className={cn(
                  "skeleton h-3",
                  SKELETON_WIDTHS[cellIndex % SKELETON_WIDTHS.length]
                )}
              />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </Table>
  );
}

/** The phone card: what the row is, its state and up to three facts. */
function PhoneCard({
  row,
  columns,
  renderMobileRow,
  onRowClick,
  renderExpanded,
}) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const primary = columns[0];
  const statusColumn = columns.find(isStatusColumn);
  const actions = columns.filter(isActionColumn);
  const detailColumns = columns.filter(
    (column) =>
      column !== primary && !isStatusColumn(column) && !isActionColumn(column)
  );
  const facts = detailColumns.filter((column) => priorityOf(column) <= 2);
  const extras = detailColumns.filter((column) => !facts.includes(column));

  const hasSheet =
    actions.length > 0 || extras.length > 0 || Boolean(renderExpanded);

  const open = () => {
    if (onRowClick) onRowClick(row);
    else if (hasSheet) setSheetOpen(true);
  };

  return (
    <li className="border-b border-line-soft last:border-b-0">
      <div className="flex items-start gap-2 px-4 py-3">
        {/* Not a button: cells contain their own links, so the row itself is
            the click target and keeps them usable. */}
        <div
          onClick={onRowClick || hasSheet ? open : undefined}
          className="min-w-0 flex-1 text-start"
        >
          {renderMobileRow ? (
            renderMobileRow(row)
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 text-[15px] font-semibold text-text">
                  {cellValue(primary, row)}
                </div>
                {statusColumn ? (
                  <div className="shrink-0">{cellValue(statusColumn, row)}</div>
                ) : null}
              </div>

              {facts.length > 0 ? (
                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted">
                  {facts.slice(0, 3).map((column, index) => (
                    <span key={column.key} className="flex items-center gap-1.5">
                      {index > 0 ? <span aria-hidden="true">·</span> : null}
                      <span className="min-w-0">
                        {/* Two bare numbers say nothing; a column can name
                            itself on the phone card. */}
                        {column.mobileLabel ? (
                          <span className="me-1">{tr(column.mobileLabel)}</span>
                        ) : null}
                        {cellValue(column, row)}
                      </span>
                    </span>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>

        {hasSheet ? (
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label={tr("Row actions")}
            className="-me-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted active:bg-primary-soft"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : onRowClick ? (
          <ChevronRight
            className="mt-2.5 h-4 w-4 shrink-0 text-muted rtl:-scale-x-100"
            aria-hidden="true"
          />
        ) : null}
      </div>

      {sheetOpen ? (
        <Sheet open onClose={() => setSheetOpen(false)} title={tr("Details")}>
          {renderExpanded ? renderExpanded(row) : null}
          {extras.length > 0 ? (
            <dl className="divide-y divide-line-soft">
              {extras.map((column) => (
                <div
                  key={column.key}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <dt className="text-[13px] text-muted">{tr(column.header)}</dt>
                  <dd dir="auto" className="text-end text-sm">{cellValue(column, row)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {actions.length > 0 ? (
            <div className="mt-3 flex flex-col gap-2">
              {actions.map((column) => (
                <div key={column.key} className="flex flex-col gap-1">
                  {column.header ? (
                    <p className="text-[13px] font-semibold text-muted">
                      {tr(column.header)}
                    </p>
                  ) : null}
                  {cellValue(column, row)}
                </div>
              ))}
            </div>
          ) : null}
        </Sheet>
      ) : null}
    </li>
  );
}

export default function DataTable({
  columns,
  rows = [],
  getRowId = (row) => row.id ?? row._id,
  loading = false,
  error = "",
  errorTitle = "This list did not load",
  onRetry,
  empty,
  pagination,
  renderExpanded,
  renderMobileRow,
  onRowClick,
  className,
  minWidthClass,
}) {
  const isPhone = useIsPhone();
  const isTablet = useMediaQuery("(min-width: 640px) and (max-width: 1023px)");
  const [expandedId, setExpandedId] = useState(null);
  const [detailId, setDetailId] = useState(null);

  // A phone has no hover, so the actions live behind a button in the row.
  const visibleColumns = isTablet
    ? columns.filter((column) => priorityOf(column) <= 2)
    : columns;
  const hiddenOnTablet = isTablet ? columns.length !== visibleColumns.length : false;

  const columnCount = visibleColumns.length + (renderExpanded || hiddenOnTablet ? 1 : 0);
  const headers = [
    ...visibleColumns.map((column) => tr(column.header ?? "")),
    ...(renderExpanded || hiddenOnTablet ? [""] : []),
  ];

  if (error) {
    return (
      <ErrorState
        className={className}
        title={errorTitle}
        message={error}
        onRetry={onRetry}
      />
    );
  }

  if (loading) {
    if (isPhone) {
      return (
        <div className={cn("space-y-3", className)} aria-busy="true">
          {Array.from({ length: SKELETON_ROWS }).map((_, index) => (
            <div key={index} className="rounded-card bg-surface p-4">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton mt-2 h-3 w-1/2" />
            </div>
          ))}
          <span className="sr-only" role="status"> {tr("Loading")} </span>
        </div>
      );
    }

    return (
      <div className={className} aria-busy="true">
        <SkeletonTable headers={headers} minWidthClass={minWidthClass} />
        <span className="sr-only" role="status"> {tr("Loading")} </span>
      </div>
    );
  }

  if (rows.length === 0) {
    const state = { icon: Inbox, title: "Nothing here yet", ...empty };

    return (
      <EmptyState
        className={className}
        icon={state.icon}
        title={tr(state.title)}
        description={tr(state.description)}
        action={state.action}
      />
    );
  }

  if (isPhone) {
    return (
      <div className={cn("space-y-4", className)}>
        <ul className="overflow-hidden rounded-card bg-surface">
          {rows.map((row) => (
            <PhoneCard
              key={getRowId(row)}
              row={row}
              columns={columns}
              renderMobileRow={renderMobileRow}
              onRowClick={onRowClick}
              renderExpanded={renderExpanded}
            />
          ))}
        </ul>

        {pagination ? (
          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            total={pagination.total}
            onChange={pagination.onChange}
            itemLabel={pagination.itemLabel}
            itemLabelSingular={pagination.itemLabelSingular}
            disabled={pagination.disabled}
          />
        ) : null}
      </div>
    );
  }

  const detailRow = detailId ? rows.find((row) => getRowId(row) === detailId) : null;

  return (
    <div className={cn("space-y-4", className)}>
      <Table columns={headers} minWidthClass={minWidthClass}>
        {rows.map((row) => {
          const rowId = getRowId(row);
          const expanded = renderExpanded ? expandedId === rowId : false;

          return (
            <Fragment key={rowId}>
              <TableRow
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? "cursor-pointer" : undefined}
              >
                {visibleColumns.map((column) => (
                  <TableCell key={column.key} dir="auto" className={column.className}>
                    {cellValue(column, row)}
                  </TableCell>
                ))}
                {renderExpanded || hiddenOnTablet ? (
                  <TableCell className="w-12 text-end">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-expanded={expanded || detailId === rowId}
                      aria-label={
                        renderExpanded
                          ? expanded
                            ? tr("Hide details")
                            : tr("Show details")
                          : tr("More details")
                      }
                      onClick={() => {
                        if (renderExpanded) {
                          setExpandedId(expanded ? null : rowId);
                          return;
                        }
                        setDetailId(detailId === rowId ? null : rowId);
                      }}
                    >
                      <ChevronRight
                        className={cn(
                          "h-4 w-4 transition-transform rtl:-scale-x-100",
                          (expanded || detailId === rowId) && "rotate-90"
                        )}
                        aria-hidden="true"
                      />
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
              {expanded ? (
                <TableRow>
                  <TableCell colSpan={columnCount} className="whitespace-normal bg-surface">
                    {renderExpanded(row)}
                  </TableCell>
                </TableRow>
              ) : null}
            </Fragment>
          );
        })}
      </Table>

      {detailRow ? (
        <Sheet open onClose={() => setDetailId(null)} title={tr("Details")}>
          <dl className="divide-y divide-line-soft">
            {columns
              .filter((column) => priorityOf(column) > 2)
              .map((column) => (
                <div
                  key={column.key}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <dt className="text-[13px] text-muted">{tr(column.header)}</dt>
                  <dd dir="auto" className="text-end text-sm">{cellValue(column, detailRow)}</dd>
                </div>
              ))}
          </dl>
        </Sheet>
      ) : null}

      {pagination ? (
        <Pagination
          page={pagination.page}
          pages={pagination.pages}
          total={pagination.total}
          onChange={pagination.onChange}
          itemLabel={pagination.itemLabel}
          itemLabelSingular={pagination.itemLabelSingular}
          disabled={pagination.disabled}
        />
      ) : null}
    </div>
  );
}
