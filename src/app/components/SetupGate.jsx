import { Navigate, Outlet, useLocation } from "react-router-dom";
import ErrorState from "@/components/ui/ErrorState";
import PageLoading from "@/components/ui/PageLoading";
import { useSetup } from "@/context/SetupContext";
import { useAuth } from "@/hooks/useAuth";
import { tr } from "@/i18n/translate";

const SETUP_PATH = "/setup";

export default function SetupGate() {
  const { loading, setupComplete, failed, reload } = useSetup();
  const { user } = useAuth();
  const { pathname } = useLocation();

  // A restored session already proves setup is complete. Waiting for the
  // status request before rendering the app added a whole round trip to every
  // hard reload, so only a signed-out visitor waits for it.
  if (loading && !user) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-mist">
        <PageLoading label={tr("Checking setup")} />
      </div>
    );
  }

  if (failed && !user) {
    return (
      <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-md items-center px-4">
        <ErrorState
          className="w-full"
          title={tr("Setup status did not load")}
          message="This is the demo version. The full product includes this feature."
          onRetry={reload}
        />
      </div>
    );
  }

  if (!loading && !setupComplete && pathname !== SETUP_PATH) {
    return <Navigate to={SETUP_PATH} replace />;
  }

  // A session created by the setup request navigates away from this path, so
  // only a visitor without a session is sent to the sign-in screen.
  if (setupComplete && pathname === SETUP_PATH && !user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
