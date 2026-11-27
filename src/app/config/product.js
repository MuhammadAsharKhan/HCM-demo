// The product name shown to people. Technical identifiers keep the "hcm"
// spelling: package names, routes, storage keys and environment variables are
// not branding.
export const PRODUCT_NAME = "People Workspace";

// Wraps the Latin product name so an Arabic sentence cannot reorder it. The
// characters are invisible left-to-right and pop-directional isolates.
export const isolateProductName = (name = PRODUCT_NAME) =>
  `\u2066${name}\u2069`;
