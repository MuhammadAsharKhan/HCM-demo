import { Navigate, Outlet, useLocation } from "react-router-dom";
import PageLoading from "@/components/ui/PageLoading";
import { useAuth } from "@/hooks/useAuth";
import {
  CHANGE_PASSWORD_PATH,
  CONSENT_PATH,
  SECURITY_PATH,
  homePathForRole,
} from "@/lib/navigation";
import { tr } from "@/i18n/translate";

export default function ProtectedRoute({ roles, children }) {
  const { user, mustChangePassword, privacy, twoFactor, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-mist">
        <PageLoading label={tr("Loading your session")} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // A temporary password blocks every screen except the change form, which is
  // also the one company screen the Superadmin may use.
  if (mustChangePassword) {
    if (location.pathname !== CHANGE_PASSWORD_PATH) {
      return <Navigate to={CHANGE_PASSWORD_PATH} replace />;
    }
    return children || <Outlet />;
  }

  if (
    user.role !== "superadmin" &&
    privacy &&
    !privacy.accepted &&
    location.pathname !== CONSENT_PATH &&
    location.pathname !== SECURITY_PATH
  ) {
    return <Navigate to={CONSENT_PATH} replace />;
  }

  if (
    twoFactor?.setupRequired &&
    ![SECURITY_PATH, "/platform/security"].includes(location.pathname)
  ) {
    return <Navigate to={SECURITY_PATH} replace />;
  }

  const home = homePathForRole(user.role);

  // The vendor console and the company workspace never share a route.
  if (user.role === "superadmin" && !location.pathname.startsWith("/platform")) {
    return <Navigate to={home} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to={home} replace />;
  }

  return children || <Outlet />;
}
