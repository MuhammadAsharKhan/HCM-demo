import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "@/hooks/useAuth";
import { tr } from "@/i18n/translate";

const EVENTS = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"];

export default function IdleTimeout() {
  const { idleTimeoutMinutes, user, logout } = useAuth();
  const navigate = useNavigate();
  const timer = useRef(null);
  const active = Boolean(user) && Number(idleTimeoutMinutes) > 0;

  useEffect(() => {
    if (!active) return undefined;

    const clear = () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
    const expire = async () => {
      await logout();
      toast.error(tr("Signed out after a period of inactivity"));
      navigate("/login", { replace: true });
    };
    const reset = () => {
      clear();
      timer.current = window.setTimeout(expire, Number(idleTimeoutMinutes) * 60 * 1000);
    };

    EVENTS.forEach((name) => window.addEventListener(name, reset, { passive: true }));
    reset();

    return () => {
      clear();
      EVENTS.forEach((name) => window.removeEventListener(name, reset));
    };
  }, [active, idleTimeoutMinutes, logout, navigate]);

  return null;
}
