import { cn } from "@/lib/cn";
import { PRODUCT_NAME } from "@/config/product";

// The supplied brand mark, drawn inline so neither the app nor a test needs a
// network image. The wordmark stays live text so it always spells the current
// product name instead of a baked-in set of glyphs.
export default function Logo({
  variant = "full",
  size = 38,
  className,
  decorative = false,
  ...props
}) {
  const pixels = Math.max(16, Number(size) || 38);
  const mark = variant === "mark";
  // The lockup is 48 tall; the wordmark is drawn at the same optical size as
  // before (17.5/40) so the header still reads at 28–38 px.
  // 62 px of mark and gap, then the measured wordmark (181 px at 21 px) with a
  // little slack for a fallback font.
  const lockupWidth = 62 + 181 + 9;

  return (
    <svg
      viewBox={mark ? "0 0 48 48" : `0 0 ${lockupWidth} 48`}
      width={mark ? pixels : (pixels * lockupWidth) / 48}
      height={pixels}
      {...(decorative
        ? { "aria-hidden": "true", focusable: "false" }
        : { role: "img", "aria-label": PRODUCT_NAME })}
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <rect width="48" height="48" rx="14" className="logo-tile" />
      <path
        d="M16 21H26A5 5 0 0 1 31 26V36A5 5 0 0 1 26 41H12.5A1.5 1.5 0 0 1 11 39.5V26A5 5 0 0 1 16 21Z"
        className="logo-glyph"
      />
      <circle cx="33.5" cy="16.5" r="8.75" className="logo-tile" />
      <circle cx="33.5" cy="16.5" r="7" className="logo-glyph" />
      {mark ? null : (
        <text
          x="62"
          y="33.5"
          fill="currentColor"
          direction="ltr"
          fontFamily="'Instrument Sans', ui-sans-serif, system-ui, sans-serif"
          fontSize="21"
          fontWeight="700"
          letterSpacing="-0.42"
        >
          {PRODUCT_NAME}
        </text>
      )}
    </svg>
  );
}
