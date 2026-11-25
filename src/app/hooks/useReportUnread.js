import { useEffect, useRef, useState } from "react";
import {
  getPlatformReportSummary,
} from "@/api/platformReports.api";
import { getMyReportUnreadCount } from "@/api/reports.api";

const POLL_MS = 60000;

const usePolledReportCount = (load) => {
  const [count, setCount] = useState(0);
  const loaderRef = useRef(load);
  loaderRef.current = load;

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const data = await loaderRef.current();
        if (active) setCount(Number(data?.count ?? data?.unread) || 0);
      } catch {
        // A failed poll leaves the previous number in place.
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };

    refresh();
    const timer = window.setInterval(refresh, POLL_MS);
    window.addEventListener("reports:changed", refresh);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("reports:changed", refresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return count;
};

export const useMyReportUnreadCount = () =>
  usePolledReportCount(getMyReportUnreadCount);

export const usePlatformReportUnreadCount = () =>
  usePolledReportCount(getPlatformReportSummary);
