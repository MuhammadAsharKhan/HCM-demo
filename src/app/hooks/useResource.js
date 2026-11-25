import { useCallback, useEffect, useRef, useState } from "react";
import { describeError } from "@/lib/errors";
import { clearCache, readCache, writeCache } from "@/lib/resourceCache";

// One read request with the three states every data view needs. Pass the
// values that identify the request in deps; reload() re-runs it.
//
// cacheKey is optional. With it, a previous answer paints immediately and the
// request still runs, so the screen is useful even while the network is slow.
export const useResource = (loader, deps = [], { cacheKey, cacheTtl } = {}) => {
  const [data, setData] = useState(() =>
    cacheKey ? readCache(cacheKey, cacheTtl) : null
  );
  const [loading, setLoading] = useState(
    () => !(cacheKey && readCache(cacheKey, cacheTtl))
  );
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const loaderRef = useRef(loader);

  useEffect(() => {
    loaderRef.current = loader;
  }, [loader]);

  useEffect(() => {
    let active = true;
    const cached = cacheKey ? readCache(cacheKey, cacheTtl) : null;

    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setData(null);
      setLoading(true);
    }
    setError(null);

    loaderRef
      .current()
      .then((result) => {
        if (!active) return;
        setData(result);
        if (cacheKey) writeCache(cacheKey, result, cacheTtl);
      })
      .catch((failure) => {
        if (!active) return;
        // A cached answer is better than an error screen while a refresh fails.
        if (!cached) {
          setError(describeError(failure));
          setData(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [...deps, version, cacheKey]);

  const reload = useCallback(() => {
    if (cacheKey) clearCache(cacheKey);
    setVersion((current) => current + 1);
  }, [cacheKey]);

  return { data, loading, error, reload, setData };
};
