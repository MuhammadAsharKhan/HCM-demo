import { useSyncExternalStore } from "react";

// A keyboard takes more than this much of the viewport. Bars and toolbars that
// fit inside a smaller change are not the keyboard.
const KEYBOARD_MIN = 150;

const subscribe = (notify) => {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};

  viewport.addEventListener("resize", notify);
  viewport.addEventListener("scroll", notify);
  window.addEventListener("orientationchange", notify);

  return () => {
    viewport.removeEventListener("resize", notify);
    viewport.removeEventListener("scroll", notify);
    window.removeEventListener("orientationchange", notify);
  };
};

const getSnapshot = () => {
  const viewport = window.visualViewport;
  if (!viewport) return false;
  const layoutHeight = document.documentElement.clientHeight;
  return layoutHeight - viewport.height > KEYBOARD_MIN;
};

/** True while the on-screen keyboard covers the bottom of the page. */
export default function useKeyboardOpen() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
