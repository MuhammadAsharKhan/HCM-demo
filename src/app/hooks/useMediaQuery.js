import { useCallback, useSyncExternalStore } from "react";

/**
 * True when the media query matches, already on the first render. The snapshot
 * is read synchronously, so a phone never paints the desktop layout first.
 */
export default function useMediaQuery(query) {
  const subscribe = useCallback(
    (notify) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    [query]
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  }, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
