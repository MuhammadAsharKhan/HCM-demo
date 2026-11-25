import { Navigate, Outlet, useLocation } from "react-router-dom";
import PageLoading from "@/components/ui/PageLoading";
import { useAuth } from "@/hooks/useAuth";
import {
  CHANGE_PASSWORD_PATH,
  homePathForRole,
  redirectPath,
} from "@/lib/navigation";
import { tr } from "@/i18n/translate";

export default function GuestRoute({ children }) {
  const { user, mustChangePassword, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-mist">
        <PageLoading label={tr("Loading your session")} />
      </div>
    );
  }

  if (user) {
    if (mustChangePassword) {
      return <Navigate to={CHANGE_PASSWORD_PATH} replace />;
    }
    return (
      <Navigate
        to={redirectPath(location, homePathForRole(user.role))}
        replace
      />
    );
  }

  return children || <Outlet />;
}
