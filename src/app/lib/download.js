// A blob from axios or a CSV built here is saved through the same anchor, so
// downloads behave the same in every browser.
export const saveBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const isIos = () => {
  if (typeof navigator === "undefined") return false;
  const platform = navigator.platform || "";
  const userAgent = navigator.userAgent || "";
  const touchPoints = navigator.maxTouchPoints || 0;
  return (
    /iPad|iPhone|iPod/i.test(platform) ||
    /iPad|iPhone|iPod/i.test(userAgent) ||
    (platform === "MacIntel" && touchPoints > 1)
  );
};

const anchorDownloadSupported = () =>
  typeof document !== "undefined" &&
  "download" in document.createElement("a");

// iOS ignores the anchor download attribute in several versions, and any
// browser without it needs the one-time URL instead of a blob.
const needsOneTimeLink = () => isIos() || !anchorDownloadSupported();

// The caller supplies both halves so the branch selection lives in one place.
export const downloadFile = async ({ loadBlob, createLink, filename }) => {
  if (needsOneTimeLink()) {
    const link = await createLink();
    if (!link?.url) throw new Error("The download link was not created");
    window.location.assign(link.url);
    return "link";
  }

  const file = await loadBlob();
  saveBlob(file.blob, file.filename || filename);
  return "blob";
};

const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

export const saveCsv = (rows, filename) => {
  const text = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  saveBlob(new Blob([text], { type: "text/csv;charset=utf-8" }), filename);
};

export const filenameFromDisposition = (header, fallback) => {
  const match = typeof header === "string" ? header.match(/filename="?([^";]+)"?/) : null;
  return match?.[1] || fallback;
};
