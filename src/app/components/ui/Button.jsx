import { forwardRef } from "react";
import { cn } from "@/lib/cn";
import BarsLoader from "../brand/BarsLoader";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 rounded-control border font-display font-semibold no-underline " +
  "transition-[background-color,filter,transform] duration-150 ease-brand " +
  "disabled:pointer-events-none disabled:opacity-50";

const variants = {
  primary:
    "border-transparent bg-primary text-on-primary hover:brightness-[1.08] active:scale-[0.985]",
  secondary:
    "border-line-strong bg-surface text-text hover:bg-hover active:scale-[0.985]",
  ghost:
    "border-transparent bg-transparent text-text-2 hover:bg-hover hover:text-text active:scale-[0.985]",
  danger:
    "border-transparent bg-danger-soft text-danger hover:bg-danger-soft-hover active:scale-[0.985]",
  success:
    "border-transparent bg-success-soft text-success hover:bg-success-soft/80 active:scale-[0.985]",
};

// A phone gets 44px controls; from the tablet breakpoint the desktop density
// returns. Small buttons keep a 40px tap area on every screen.
const sizes = {
  sm: "h-10 px-3 text-[13px]",
  md: "h-11 px-3.5 text-[14px] sm:h-10",
  lg: "h-11 px-4 text-[14px]",
  icon: "h-11 w-11 px-0 sm:h-10 sm:w-10",
};

const Button = forwardRef(function Button(
  {
    as: Component = "button",
    className,
    variant = "primary",
    size = "md",
    loading = false,
    disabled = false,
    type = "button",
    children,
    ...props
  },
  ref
) {
  const isButton = Component === "button";

  return (
    <Component
      ref={ref}
      {...(isButton ? { type, disabled: disabled || loading } : {})}
      aria-busy={loading || undefined}
      className={cn(
        base,
        variants[variant] || variants.primary,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    >
      {loading ? <BarsLoader size={16} /> : null}
      {children}
    </Component>
  );
});

export default Button;
