import { Link } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import DemoBanner from "@/demo/components/DemoBanner.jsx";
import PageLoading from "@/components/ui/PageLoading";
import ErrorState from "@/components/ui/ErrorState";
import { getLegalPage } from "@/api/legal.api";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { formatDate } from "@/lib/format";
import { tr } from "@/i18n/translate";

export default function LegalPage({ slug }) {
  const { user } = useAuth();
  const { data, loading, error, reload } = useResource(
    () => getLegalPage(slug),
    [slug]
  );
  const page = data?.page;
  useDocumentTitle(page?.title || "Legal");

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <PageLoading />
      </div>
    );
  }
  if (error) {
    return (
      <ErrorState
        title={tr("This page did not load")}
        message={error}
        onRetry={reload}
      />
    );
  }

  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-16">
      <DemoBanner />
      {user?.role === "superadmin" && !page.published ? (
        <div className="mb-6 rounded-card border border-warning bg-warning-soft px-4 py-3 text-sm text-warning"> {tr("Template: have your lawyer review this text. It is unpublished; edit and publish it in Platform → Legal and hosting.")} </div>
      ) : null}
      <div className="prose prose-slate max-w-none text-text prose-headings:font-display prose-headings:tracking-tight prose-a:text-link">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{page.body}</ReactMarkdown>
      </div>
      <p className="mt-10 text-xs text-muted">
        {page.published ? `Published ${formatDate(page.publishedAt)}` : "Draft template"} ·{" "}
        <Link className="text-link hover:underline" to="/privacy">{tr("Privacy")}</Link>{" "}
        <Link className="text-link hover:underline" to="/terms">{tr("Terms")}</Link>{" "}
        <Link className="text-link hover:underline" to="/security">{tr("Security")}</Link>
      </p>
    </article>
  );
}
