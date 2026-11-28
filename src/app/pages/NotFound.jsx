import { Link } from "react-router-dom";
import Logo from "@/components/brand/Logo";
import AppShell from "@/components/layout/AppShell";
import PlatformShell from "@/components/platform/PlatformShell";
import Button from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { DASHBOARD_PATH, LOGIN_PATH } from "@/lib/navigation";
import { tr } from "@/i18n/translate";

function NotFoundBody() {
  const { user } = useAuth();

  return (
    <div className="max-w-lg space-y-4 py-8 sm:py-16">
      <p className="text-sm font-medium text-text-2">404</p>
      <h1 className="text-3xl font-semibold tracking-tight"> {tr("This page does not exist.")} </h1>
      <p className="text-sm text-muted"> {tr("The link may be outdated, or the page moved.")} </p>
      <Button
        as={Link}
        to={user ? DASHBOARD_PATH : LOGIN_PATH}
        variant="secondary"
      >
        {tr(user ? "Back to dashboard" : "Go to sign in")}
      </Button>
    </div>
  );
}

export default function NotFound() {
  useDocumentTitle("Page not found");

  const { user } = useAuth();
  const body = <NotFoundBody />;

  if (!user) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
        <Logo variant="full" size={30} className="mb-6" />
        {body}
      </div>
    );
  }
  if (user.role === "superadmin") return <PlatformShell>{body}</PlatformShell>;
  return <AppShell notFound>{body}</AppShell>;
}
