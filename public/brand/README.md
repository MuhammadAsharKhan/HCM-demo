# Default brand assets

Fixed product assets, supplied as artwork and shipped unedited. `Logo` draws the
mark inline and renders the `PRODUCT_NAME` wordmark as text, so the app does not
depend on a network image.

- `../favicon.svg` — the product mark used by the browser tab (48x48 artwork).
- `default-logo.svg` — the same mark for reuse outside the app.
- `favicon-32.png` — 32x32 raster fallback for browsers without SVG icons.
- `apple-touch-icon.png` — 180x180 icon for iOS home screens.
- `icon-192.png`, `icon-512.png` — install icons named by `site.webmanifest`.
- `icon-512-maskable.png` — the maskable 512x512 variant for adaptive icons.
- `site.webmanifest` — installed-app name, brand blue theme and those icons.

Email headers load `icon-192.png` from the public origin. There is no logo upload
or editable brand colour.
