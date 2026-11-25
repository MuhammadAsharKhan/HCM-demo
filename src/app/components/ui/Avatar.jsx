import { cn } from "@/lib/cn";

const sizes = {
  sm: { box: "h-7 w-7", text: "text-[12px]" },
  md: { box: "h-[34px] w-[34px]", text: "text-[12px]" },
  lg: { box: "h-11 w-11", text: "text-[13px]" },
  xl: { box: "h-16 w-16", text: "text-[18px]" },
};

const initialsOf = (name) =>
  (name || "?")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

export default function Avatar({
  user,
  name: nameProp,
  size = "md",
  ring = false,
  className,
  ...props
}) {
  const dimension = sizes[size] || sizes.md;
  const name = user?.name || nameProp || "";

  if (user?.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={name || "Avatar"}
        className={cn(
          "shrink-0 rounded-full object-cover",
          dimension.box,
          ring && "outline outline-2 outline-surface",
          className
        )}
        {...props}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      data-avatar-initials=""
      className={cn(
        "flex shrink-0 select-none items-center justify-center rounded-full bg-avatar-bg font-display font-semibold text-avatar-ink",
        dimension.box,
        dimension.text,
        ring && "outline outline-2 outline-surface",
        className
      )}
      {...props}
    >
      {initialsOf(name)}
    </span>
  );
}
