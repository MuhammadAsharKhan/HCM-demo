import { cn } from "@/lib/cn";
import { PRODUCT_NAME } from "@/config/product";

// The tile is fixed brand artwork. The wordmark is drawn as text so it always
// spells the current product name instead of a baked-in set of glyphs.
export default function Logo({
  variant = "full",
  size = 38,
  className,
  ...props
}) {
  const pixels = Math.max(16, Number(size) || 38);
  const mark = variant === "mark";

  return (
    <svg
      viewBox={mark ? "0 0 40 40" : "0 0 206 40"}
      width={mark ? pixels : (pixels * 206) / 40}
      height={pixels}
      role="img"
      aria-label={PRODUCT_NAME}
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect width="40" height="40" rx="4" className="logo-tile" />
      <rect x="11" y="11" width="5" height="18" className="logo-glyph" />
      <rect x="24" y="18" width="5" height="11" className="logo-glyph" />
      <rect x="13" y="20" width="14" height="4" className="logo-glyph" />
      <circle cx="26.5" cy="12.5" r="3" className="logo-glyph" />
      {mark ? null : (
        <text
          x="52"
          y="27.5"
          fill="currentColor"
          direction="ltr"
          fontFamily="'Instrument Sans', ui-sans-serif, system-ui, sans-serif"
          fontSize="17.5"
          fontWeight="700"
          letterSpacing="-0.35"
        >
          {PRODUCT_NAME}
        </text>
      )}
    </svg>
  );
}
