import { Link, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import toast from "react-hot-toast";
import Button from "@/components/ui/Button";
import PageLoading from "@/components/ui/PageLoading";
import { getLegalPage } from "@/api/legal.api";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useResource } from "@/hooks/useResource";
import { getErrorMessage } from "@/lib/errors";
import { homePathForRole } from "@/lib/navigation";
import { tr } from "@/i18n/translate";

export default function Consent() {
  useDocumentTitle("Privacy notice");
  const { user, company, privacy, acceptPrivacy } = useAuth();
  const navigate = useNavigate();
  const { data, loading } = useResource(() => getLegalPage("privacy"), []);
  const terms = useResource(() => getLegalPage("terms"), []);
  const page = data?.page;

  const accept = async () => {
    try {
      await acceptPrivacy();
      toast.success(tr("Privacy notice accepted"));
      navigate(homePathForRole(user?.role), { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="w-full">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-text"> {tr("Before you continue")} </h1>
      <p className="mt-1 text-sm text-muted">
        {company?.name || "Your company"} {tr("needs you to read and accept this privacy notice and acceptable use. Version")} {privacy?.currentVersion ?? 1}.
      </p>

      {loading ? (
        <div className="mt-6 flex min-h-40 items-center justify-center">
          <PageLoading />
        </div>
      ) : (
        <div className="mt-5 max-h-[52vh] overflow-y-auto rounded-card border border-line bg-surface p-5 text-sm leading-relaxed text-text-2">
          <div className="prose max-w-none prose-headings:font-display prose-headings:tracking-tight prose-headings:text-text prose-p:text-text-2">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{page?.body || ""}</ReactMarkdown>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-3 text-xs">
        <Link className="text-link hover:underline" to="/privacy">{tr("Privacy notice")}</Link>
        <Link className="text-link hover:underline" to="/terms">{tr("Terms of use")}</Link>
        <Link className="text-link hover:underline" to="/security">{tr("Security overview")}</Link>
      </div>

      <details className="mt-4 rounded-control border border-line bg-surface px-3 py-2 text-sm">
        <summary className="cursor-pointer font-medium text-text">{tr("Acceptable use")}</summary>
        <div className="prose mt-2 max-h-48 overflow-y-auto text-xs text-text-2">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{terms.data?.page?.body || "See the Terms of use."}</ReactMarkdown>
        </div>
      </details>

      <Button className="mt-6 w-full" size="lg" onClick={accept}> {tr("Accept privacy notice and acceptable use")} </Button>
    </div>
  );
}
