import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as authApi from "@/api/auth.api";
import { resetCompanyFormatting, setCompanyFormatting } from "@/lib/format";
import { clearProblemContext } from "@/lib/problemContext";
import { clearAllCache } from "@/lib/resourceCache";
import {
  clearToken,
  forgetSession,
  hasSessionHint,
  rememberSession,
  setToken,
} from "@/lib/tokenStore";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [company, setCompany] = useState(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [privacy, setPrivacy] = useState(null);
  const [twoFactor, setTwoFactor] = useState(null);
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState(0);
  const [loading, setLoading] = useState(true);
  const lastCompanyFetch = useRef(0);

  const applySession = useCallback((session) => {
    setToken(session.accessToken);
    rememberSession();
    setUser(session.user);
    setEmployee(session.employee ?? null);
    setCompany(session.company ?? null);
    setMustChangePassword(Boolean(session.mustChangePassword));
    setPrivacy(session.privacy ?? null);
    setTwoFactor(session.twoFactor ?? null);
    setIdleTimeoutMinutes(Number(session.idleTimeoutMinutes ?? 0));
    return session;
  }, []);

  const dropSession = useCallback(() => {
    clearAllCache();
    clearProblemContext();
    clearToken();
    forgetSession();
    setUser(null);
    setEmployee(null);
    setCompany(null);
    resetCompanyFormatting();
    setMustChangePassword(false);
    setPrivacy(null);
    setTwoFactor(null);
    setIdleTimeoutMinutes(0);
  }, []);

  useEffect(() => {
    let active = true;

    // A full page load restores the session from the httpOnly refresh cookie.
    // Without the hint there is nothing to restore, and asking anyway would
    // put a 401 in the console of every visitor.
    const bootstrap = async () => {
      if (!hasSessionHint()) {
        if (active) setLoading(false);
        return;
      }

      try {
        const session = await authApi.refresh();
        if (active) applySession(session);
      } catch {
        if (active) dropSession();
      } finally {
        if (active) setLoading(false);
      }
    };

    bootstrap();

    const handleLogout = () => dropSession();
    const handlePasswordRequired = () => setMustChangePassword(true);

    window.addEventListener("auth:logout", handleLogout);
    window.addEventListener("auth:passwordChangeRequired", handlePasswordRequired);

    return () => {
      active = false;
      window.removeEventListener("auth:logout", handleLogout);
      window.removeEventListener(
        "auth:passwordChangeRequired",
        handlePasswordRequired
      );
    };
  }, [applySession, dropSession]);

  // One module-level setter feeds every date and time helper. It runs before
  // the first page paints after sign-in.
  useEffect(() => {
    setCompanyFormatting({
      ...(company ?? {}),
      timeDisplay: user?.timeDisplay,
      employeeTimeZone: employee?.timezone,
    });
  }, [company, employee?.timezone, user?.timeDisplay]);

  const refreshCompany = useCallback(async () => {
    lastCompanyFetch.current = Date.now();
    const result = await authApi.getCompany();
    setCompany(result.company ?? null);
    return result.company;
  }, []);

  // A settings save, a tab returning to the foreground or a fresh focus can
  // carry a timezone change. At most one request a minute, and none when
  // signed out.
  useEffect(() => {
    if (!user) return undefined;

    const refreshIfStale = () => {
      if (Date.now() - lastCompanyFetch.current < 60 * 1000) return;
      refreshCompany().catch(() => {});
    };
    const handleChanged = () => refreshCompany().catch(() => {});
    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshIfStale();
    };

    window.addEventListener("focus", refreshIfStale);
    window.addEventListener("company:changed", handleChanged);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("focus", refreshIfStale);
      window.removeEventListener("company:changed", handleChanged);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshCompany, user]);

  const login = useCallback(
    async (credentials) => {
      // A different account must never inherit the previous account's cached
      // dashboard, even though the keys also carry the user id.
      clearAllCache();
      const result = await authApi.login(credentials);
      return result?.requiresTwoFactor ? result : applySession(result);
    },
    [applySession]
  );

  const completeTwoFactor = useCallback(
    async (challengeToken, code) =>
      applySession(await authApi.verifyTwoFactor({ challengeToken, code })),
    [applySession]
  );

  const acceptPrivacy = useCallback(async () => {
    const session = await authApi.acceptPrivacy();
    setUser(session.user ?? null);
    setPrivacy(session.privacy ?? null);
    setTwoFactor(session.twoFactor ?? null);
    setIdleTimeoutMinutes(Number(session.idleTimeoutMinutes ?? 0));
    return session;
  }, []);

  const changePassword = useCallback(
    async (passwordChange) =>
      applySession(await authApi.changePassword(passwordChange)),
    [applySession]
  );

  const logout = useCallback(async () => {
    await authApi.logout().catch(() => {});
    dropSession();
  }, [dropSession]);

  // Reloads the account summary after a profile edit or a role change.
  const refreshAccount = useCallback(async () => {
    const account = await authApi.getMe();
    setUser(account.user);
    setEmployee(account.employee ?? null);
    setCompany(account.company ?? null);
    setMustChangePassword(Boolean(account.mustChangePassword));
    setPrivacy(account.privacy ?? null);
    setTwoFactor(account.twoFactor ?? null);
    setIdleTimeoutMinutes(Number(account.idleTimeoutMinutes ?? 0));
    return account;
  }, []);

  const applyEmployee = useCallback((nextEmployee) => {
    setEmployee(nextEmployee ?? null);
  }, []);

  const authValue = useMemo(
    () => ({
      user,
      employee,
      company,
      mustChangePassword,
      privacy,
      twoFactor,
      idleTimeoutMinutes,
      loading,
      login,
      completeTwoFactor,
      acceptPrivacy,
      logout,
      changePassword,
      refreshAccount,
      refreshCompany,
      applySession,
      applyEmployee,
    }),
    [
      user,
      employee,
      company,
      mustChangePassword,
      privacy,
      twoFactor,
      idleTimeoutMinutes,
      loading,
      login,
      completeTwoFactor,
      acceptPrivacy,
      logout,
      changePassword,
      refreshAccount,
      refreshCompany,
      applySession,
      applyEmployee,
    ]
  );

  return (
    <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
  );
}
