import { cn } from "@/lib/cn";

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
      viewBox={mark ? "0 0 40 40" : "0 0 115 40"}
      width={mark ? pixels : (pixels * 115) / 40}
      height={pixels}
      role="img"
      aria-label="HCM"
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
        <path
          transform="translate(52 0)"
          fill="currentColor"
          d="M1.42 29.5H5.34V21.49H13.41V29.5H17.33V10.5H13.41V18.13H5.34V10.5H1.42Z M29.19 29.81C33.64 29.81 36.96 27.06 37.55 22.83H33.6C33.12 25.06 31.48 26.34 29.24 26.34C26 26.34 24.11 23.88 24.11 20.01C24.11 16.12 26.01 13.66 29.24 13.66C31.5 13.66 33.14 14.95 33.59 17.19H37.55C36.96 12.95 33.64 10.19 29.19 10.19C23.96 10.19 20.16 13.94 20.16 20.01C20.16 26.04 23.97 29.81 29.19 29.81Z M40.33 29.5H44.19V20.47C44.19 19.21 44.12 17.08 44.07 15.07C44.72 17.19 45.36 19.3 45.75 20.47L49.01 29.5H52.19L55.41 20.47C55.82 19.26 56.48 17.02 57.13 14.8C57.08 16.89 57 19.15 57 20.47V29.5H60.84V10.5H55.11L52.02 19.35C51.67 20.47 51.07 22.47 50.61 24.11C50.15 22.47 49.55 20.47 49.2 19.35L46.06 10.5H40.33Z"
        />
      )}
    </svg>
  );
}
