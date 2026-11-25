import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import Sheet from "@/components/ui/Sheet";
import Spinner from "@/components/ui/Spinner";
import {
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/api/notifications.api";
import {
  getUnreadCount as getPlatformUnreadCount,
  listNotifications as listPlatformNotifications,
  markAllNotificationsRead as markAllPlatformNotificationsRead,
  markNotificationRead as markPlatformNotificationRead,
} from "@/api/platform.api";
import useIsPhone from "@/hooks/useIsPhone";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { tr } from "@/i18n/translate";

const POLL_MS = 30000;
const LIST_LIMIT = 8;

export default function NotificationBell({ platform = false }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [marking, setMarking] = useState(false);
  const [ringing, setRinging] = useState(false);
  const containerRef = useRef(null);
  const previousCount = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isPhone = useIsPhone();

  // A page change closes the panel, so it never covers the next screen.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Ring once when the unread count goes up, never on the first read.
  useEffect(() => {
    if (previousCount.current === null) {
      previousCount.current = count;
      return;
    }

    if (count > previousCount.current) {
      setRinging(true);
      const timer = setTimeout(() => setRinging(false), 600);
      previousCount.current = count;
      return () => clearTimeout(timer);
    }

    previousCount.current = count;
  }, [count]);

  const loadCount = useCallback(async () => {
    try {
      const data = platform
        ? await getPlatformUnreadCount()
        : await getUnreadCount();
      setCount(data.count);
    } catch {
      // A failed poll leaves the previous count in place.
    }
  }, [platform]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (!active) return;
      await loadCount();
    };

    poll();
    const timer = setInterval(poll, POLL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [loadCount]);

  useEffect(() => {
    if (!open || isPhone) return;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isPhone]);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const request = platform ? listPlatformNotifications : listNotifications;
      const data = await request({ page: 1, limit: LIST_LIMIT });
      setItems(data.notifications);
      setCount(data.unreadCount ?? 0);
    } catch (failure) {
      setError(getErrorMessage(failure));
    } finally {
      setLoading(false);
    }
  }, [platform]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) loadList();
  };

  const handleMarkAll = async () => {
    if (marking) return;
    setMarking(true);

    try {
      await (platform
        ? markAllPlatformNotificationsRead()
        : markAllNotificationsRead());
      setItems((previous) =>
        previous.map((item) => ({
          ...item,
          readAt: item.readAt || new Date().toISOString(),
        }))
      );
      setCount(0);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setMarking(false);
    }
  };

  const handleOpenItem = async (item) => {
    setOpen(false);

    if (!item.readAt) {
      setItems((previous) =>
        previous.map((row) =>
          row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row
        )
      );
      setCount((previous) => Math.max(0, previous - 1));
      await (platform ? markPlatformNotificationRead : markNotificationRead)(
        item.id
      ).catch(() => {});
    }

    if (item.link) navigate(item.link);
  };

  const list = loading ? (
    <div className="flex justify-center py-8">
      <Spinner size={20} />
      <span className="sr-only">{tr("Loading notifications")}</span>
    </div>
  ) : error ? (
    <div className="space-y-3 px-1 py-6 text-center">
      <p className="text-sm text-muted">{error}</p>
      <Button variant="secondary" size="sm" onClick={loadList}> {tr("Try again")} </Button>
    </div>
  ) : items.length === 0 ? (
    <p className="py-8 text-center text-sm text-muted">{tr("No notifications yet.")}</p>
  ) : (
    <ul className="divide-y divide-line-soft">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => handleOpenItem(item)}
            className={cn(
              "flex min-h-[64px] w-full flex-col justify-center gap-1 rounded-[10px] px-2 py-3 text-start active:bg-primary-soft",
              !item.readAt && "bg-primary-soft/60"
            )}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="text-sm font-semibold text-text">{item.title}</span>
              {!item.readAt ? (
                <>
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span className="sr-only">{tr("Unread")}</span>
                </>
              ) : null}
            </span>
            {item.message ? (
              <span className="block text-xs text-text-2">{item.message}</span>
            ) : null}
            <span className="block text-xs text-muted">
              {formatDateTime(item.createdAt)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );

  const markAll = items.some((item) => !item.readAt) ? (
    <Button
      variant="secondary"
      size="sm"
      onClick={handleMarkAll}
      loading={marking}
      className="w-full"
    >
      <CheckCheck className="h-4 w-4" aria-hidden="true" /> {tr("Mark all read")} </Button>
  ) : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={
          count > 0
            ? tr("Notifications, {count} unread", { count })
            : tr("Notifications")
        }
        className={cn(
          "relative flex h-11 w-11 items-center justify-center rounded-control border border-line-strong bg-surface text-text-2 hover:bg-hover sm:h-10 sm:w-10",
          ringing && "animate-ring-bell"
        )}
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {count > 0 ? (
          <span
            className="absolute end-2 top-2 h-2 w-2 rounded-full bg-alert-dot"
            aria-hidden="true"
          />
        ) : null}
      </button>

      {open && isPhone ? (
        <Sheet
          open
          onClose={() => setOpen(false)}
          title={tr("Notifications")}
          footer={markAll || undefined}
          fullScreen
        >
          {list}
        </Sheet>
      ) : null}

      {open && !isPhone ? (
        <div
          aria-label={tr("Notifications")}
          className="animate-pop-in absolute end-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] origin-top-right overflow-hidden rounded-card border border-line bg-surface-raised rtl:origin-top-left"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line-soft px-4 py-3">
            <p className="font-display text-sm font-bold text-text"> {tr("Notifications")} </p>
            {items.some((item) => !item.readAt) ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAll}
                loading={marking}
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> {tr("Mark all read")} </Button>
            ) : null}
          </div>

          <div className="max-h-80 overflow-y-auto overscroll-contain px-2 py-1">
            {list}
          </div>
        </div>
      ) : null}
    </div>
  );
}
