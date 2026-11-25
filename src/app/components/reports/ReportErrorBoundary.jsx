import { Component } from "react";
import ErrorState from "@/components/ui/ErrorState";
import { tr } from "@/i18n/translate";

function CrashFallback({ error }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-mist px-4 py-10">
      <ErrorState
        className="w-full max-w-xl"
        title={tr("This page stopped working")}
        message={tr("Something went wrong on our side. Reload the page to keep working. If it keeps happening, report a problem.")}
        onRetry={() => window.location.reload()}
        retryLabel={tr("Reload page")}
        reportError={error?.message || "The page stopped unexpectedly."}
      />
    </div>
  );
}

export default class ReportErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return <CrashFallback error={this.state.error} />;
    }

    return this.props.children;
  }
}
