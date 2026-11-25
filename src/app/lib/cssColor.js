/** Canvas cannot use CSS classes, so read the token as a real colour string. */
export default function cssColor(name, fallback = "currentColor") {
  try {
    const channels = getComputedStyle(document.documentElement)
      .getPropertyValue(name)
      .trim();
    return channels ? `rgb(${channels})` : fallback;
  } catch {
    return fallback;
  }
}
