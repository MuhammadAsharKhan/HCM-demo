/**
 * Workspace design tokens.
 *
 * Every colour resolves through the RGB-channel variables in src/index.css, so
 * the light and dark blocks are the only places a colour is written and every
 * alpha utility (`bg-surface/80`, `text-on-ink/70`) keeps working.
 */
const token = (name) => `rgb(var(${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  // Hover styles only where a pointer can actually hover; a phone never keeps
  // a hover state after a tap.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        background: token("--background"),
        surface: {
          DEFAULT: token("--surface"),
          raised: token("--surface-raised"),
          sunken: token("--surface-sunken"),
          track: token("--surface-track"),
          muted: token("--surface-muted"),
        },
        hover: token("--hover"),
        line: {
          DEFAULT: token("--line"),
          soft: token("--line-soft"),
          strong: token("--line-strong"),
        },
        text: {
          DEFAULT: token("--text"),
          2: token("--text-secondary"),
          secondary: token("--text-secondary"),
        },
        muted: token("--muted"),

        "on-primary": token("--on-primary"),
        "on-ink": token("--on-ink"),
        primary: {
          DEFAULT: token("--primary"),
          hover: token("--primary-hover"),
          solid: token("--primary-solid"),
          soft: token("--primary-soft"),
          tint: token("--primary-tint"),
          foreground: token("--on-primary"),
        },
        link: token("--link"),
        focus: token("--focus-ring"),
        overlay: token("--overlay"),
        glass: token("--glass"),
        highlight: token("--highlight"),

        side: {
          DEFAULT: token("--side"),
          ink: token("--side-ink"),
        },
        alert: {
          dot: token("--alert-dot"),
        },
        avatar: {
          bg: token("--avatar-bg"),
          ink: token("--avatar-ink"),
        },

        ink: {
          DEFAULT: token("--ink"),
          2: token("--ink-2"),
          3: token("--ink-3"),
        },
        mist: token("--background"),

        success: {
          DEFAULT: token("--success"),
          soft: token("--success-soft"),
          strong: token("--success-strong"),
        },
        warning: {
          DEFAULT: token("--warning"),
          soft: token("--warning-soft"),
        },
        danger: {
          DEFAULT: token("--danger"),
          soft: token("--danger-soft"),
          "soft-hover": token("--danger-soft-hover"),
        },
        info: {
          DEFAULT: token("--info"),
          soft: token("--info-soft"),
        },
        violet: {
          DEFAULT: token("--violet"),
          soft: token("--violet-soft"),
        },
        neutral: {
          DEFAULT: token("--neutral"),
          soft: token("--neutral-soft"),
        },
        "hero-button": token("--hero-button"),
        "hero-button-hover": token("--hero-button-hover"),
        "hero-button-text": token("--hero-button-text"),
      },

      fontFamily: {
        sans: [
          "Instrument Sans",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
        display: [
          "Instrument Sans",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "sans-serif",
        ],
      },

      fontSize: {
        xs: ["13px", { lineHeight: "1.45" }],
        sm: ["14px", { lineHeight: "1.5" }],
        base: ["15px", { lineHeight: "1.55" }],
        md: ["17px", { lineHeight: "1.5" }],
        lg: ["20px", { lineHeight: "1.4" }],
        xl: ["24px", { lineHeight: "1.3" }],
        "2xl": ["30px", { lineHeight: "1.2" }],
        "3xl": ["40px", { lineHeight: "1.1" }],
        "4xl": ["52px", { lineHeight: "1" }],
      },

      borderRadius: {
        small: "var(--r-small)",
        control: "var(--r-control)",
        card: "var(--r-card)",
        modal: "var(--r-card)",
        pill: "var(--r-pill)",
      },

      backgroundImage: {
        "brand-gradient": "var(--brand-gradient)",
        "ink-gradient": "var(--ink-gradient)",
        "hero-gradient": "var(--hero-gradient)",
        "lime-gradient": "var(--lime-gradient)",
        "summary-gradient": "var(--summary-gradient)",
        "calendar-stripes": "var(--calendar-stripes)",
        "pay-gradient": "var(--pay-gradient)",
        "pay-glow": "radial-gradient(circle at 80% 20%, var(--pay-glow), transparent 70%)",
      },

      transitionTimingFunction: {
        brand: "cubic-bezier(.2,.8,.2,1)",
      },

      spacing: {
        18: "4.5rem",
      },

      keyframes: {
        drift: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "dot-pulse": {
          "0%, 100%": { transform: "scale(1)", opacity: "1" },
          "50%": { transform: "scale(1.55)", opacity: "0.45" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "25%": { transform: "translateX(-4px)" },
          "75%": { transform: "translateX(4px)" },
        },
        "ring-bell": {
          "0%, 100%": { transform: "rotate(0deg)" },
          "20%": { transform: "rotate(12deg)" },
          "45%": { transform: "rotate(-9deg)" },
          "70%": { transform: "rotate(5deg)" },
        },
        "caret-blink": {
          "0%, 45%": { opacity: "1" },
          "55%, 100%": { opacity: "0" },
        },
        "spin-slow": {
          to: { transform: "rotate(360deg)" },
        },
      },

      animation: {
        drift: "drift 14s ease-in-out infinite",
        "dot-pulse": "dot-pulse 2s ease-in-out infinite",
        shimmer: "shimmer 1.4s linear infinite",
        shake: "shake 300ms cubic-bezier(.2,.8,.2,1)",
        "ring-bell": "ring-bell 600ms cubic-bezier(.2,.8,.2,1)",
        "caret-blink": "caret-blink 1s steps(1, end) infinite",
        "spin-slow": "spin-slow 8s linear infinite",
      },
    },
  },
  plugins: [],
};
