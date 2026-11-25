import useMediaQuery from "./useMediaQuery";

/** True on touch devices, where hovers and popovers behave differently. */
export default function useIsTouch() {
  return useMediaQuery("(pointer: coarse)");
}
