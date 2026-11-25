const RELOAD_KEY = "hcm:preload-reload";

const chunkError = (reason) =>
  /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|loading chunk [\w-]+ failed/i.test(
    String(reason?.message ?? reason ?? "")
  );

const defaultStorage = () => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

export const installPreloadReload = ({
  windowRef = window,
  storage = defaultStorage(),
} = {}) => {
  if (!storage) return () => {};
  let reloading = false;

  const reloadOnce = () => {
    if (reloading) return;
    try {
      if (storage.getItem(RELOAD_KEY)) return;
      storage.setItem(RELOAD_KEY, "1");
    } catch {
      return;
    }
    reloading = true;
    windowRef.location.reload();
  };

  const onPreloadError = (event) => {
    event.preventDefault?.();
    reloadOnce();
  };

  const onUnhandledRejection = (event) => {
    if (!chunkError(event.reason)) return;
    event.preventDefault?.();
    reloadOnce();
  };

  windowRef.addEventListener("vite:preloadError", onPreloadError);
  windowRef.addEventListener("unhandledrejection", onUnhandledRejection);

  return () => {
    windowRef.removeEventListener("vite:preloadError", onPreloadError);
    windowRef.removeEventListener("unhandledrejection", onUnhandledRejection);
  };
};
