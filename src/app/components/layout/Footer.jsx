import useBrand from "@/hooks/useBrand";
import { Link } from "react-router-dom";
import DemoTools from "@/demo/components/DemoTools.jsx";
import { tr } from "@/i18n/translate";

export default function Footer() {
  const brand = useBrand();

  return (
    <footer className="relative z-10 px-4 py-5 text-center text-[12.5px] text-muted lg:px-10">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span>{tr(brand.name)}</span>
        <Link
          className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-text hover:underline"
          to="/privacy"
        > {tr("Privacy")} </Link>
        <Link
          className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-text hover:underline"
          to="/terms"
        > {tr("Terms")} </Link>
        <Link
          className="inline-flex min-h-11 min-w-11 items-center justify-center hover:text-text hover:underline"
          to="/security"
        > {tr("Security")} </Link>
        <DemoTools variant="footer" />
      </div>
    </footer>
  );
}
