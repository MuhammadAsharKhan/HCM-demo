import useMediaQuery from "./useMediaQuery";

// Phone: under 640px. Tablet: 640 to 1023px. Desktop: 1024px and up.
// A landscape phone is wider than 640 but only a few hundred pixels tall, so
// it gets the phone shell too, with compact bars.
const PHONE_QUERY = "(max-width: 639px), (max-height: 499px) and (pointer: coarse)";

export default function useIsPhone() {
  return useMediaQuery(PHONE_QUERY);
}
