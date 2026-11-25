import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

export function Table({
  columns,
  className,
  minWidthClass = "min-w-[38rem]",
  children,
  ...props
}) {
  return (
    <div
      role="region"
      aria-label={tr("Data table")}
      tabIndex={0}
      className={cn(
        "max-w-full overflow-x-auto rounded-card border border-line bg-surface",
        className
      )}
      {...props}
    >
      <table
        className={cn(
          "w-full border-collapse text-start text-sm",
          minWidthClass
        )}
      >
        <thead className="sticky top-0 z-10 bg-hover">
          <tr>
            {columns.map((column, index) => (
              <th
                key={`${index}-${column}`}
                scope="col"
                className="whitespace-nowrap border-b border-line px-5 py-2.5 text-[12.5px] font-[550] text-muted"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function TableRow({ className, children, ...props }) {
  return (
    <tr
      className={cn(
        "group border-b border-line transition-colors duration-150 last:border-b-0 hover:bg-hover",
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableCell({ className, children, ...props }) {
  const keepWrapping = className?.includes("whitespace-");
  return (
    <td
      className={cn("px-5 py-3", !keepWrapping && "whitespace-nowrap", className)}
      {...props}
    >
      {children}
    </td>
  );
}
