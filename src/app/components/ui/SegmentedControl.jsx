import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

/**
 * Used for filters such as Pending, Approved, Rejected, All, and for the theme
 * choice. The active segment is one pill that slides, so the eye follows a
 * single element.
 *
 * `fill` makes the segments share the whole track. Without it the track is as
 * wide as its segments, which is what a filter row on a phone wants.
 */
export default function SegmentedControl({
  options = [],
  value,
  onChange,
  label = "Filter",
  className,
  disabled = false,
  fill = false,
  ...props
}) {
  const trackRef = useRef(null);
  const [pill, setPill] = useState({ left: 0, width: 0 });

  // The pill is placed from the measured box, not from offsetLeft with a
  // translate: in an RTL track a positive translate moves the wrong way and the
  // pill ends up off the track. Both boxes are measured in the same pass, so an
  // ancestor's scale animation cancels out.
  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const active = track.querySelector('[aria-checked="true"]');
    if (!active) return;

    const trackBox = track.getBoundingClientRect();
    const activeBox = active.getBoundingClientRect();
    setPill({ left: activeBox.left - trackBox.left, width: activeBox.width });
  }, []);

  useLayoutEffect(() => {
    // A filter row stays as wide as its segments and can scroll, so the active
    // one is brought into view first. A filling control never scrolls.
    const active = fill
      ? null
      : trackRef.current?.querySelector('[aria-checked="true"]');
    active?.scrollIntoView({ inline: "center", block: "nearest" });
    measure();
  }, [measure, value, options.length, fill]);

  // Fonts, a resized window or an opened menu all change the segment widths.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => measure());
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure]);

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label={label}
      className={cn(
        "no-scrollbar relative max-w-full snap-x overflow-x-auto rounded-[14px] bg-surface-track p-1",
        fill ? "flex w-full" : "inline-flex",
        className
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="absolute bottom-1 top-1 rounded-[8px] border border-line-strong bg-surface-raised transition-[left,width] duration-200 ease-brand"
        style={{ left: pill.left, width: pill.width }}
      />

      {options.map((option) => {
        const active = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-disabled={disabled || undefined}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative z-10 flex min-h-10 items-center rounded-[10px] px-3.5 py-2 font-display text-[14px] font-semibold",
              fill ? "flex-1 justify-center" : "shrink-0 snap-start",
              active ? "text-text" : "text-text-2 hover:text-text",
              disabled && "cursor-not-allowed opacity-50"
            )}
          >
            {tr(option.label)}
          </button>
        );
      })}
    </div>
  );
}
