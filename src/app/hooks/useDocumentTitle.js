import { useEffect } from "react";
import useBrand from "@/hooks/useBrand";
import { DEMO_MODE } from "@/demo/demoMode.js";
import { tr } from "@/i18n/translate";

export const useDocumentTitle = (title) => {
  const { name } = useBrand();

  useEffect(() => {
    if (DEMO_MODE) {
      // The demo tab always names the company and says that it is a demo. The
      // page part is the translated page title, never a raw route.
      const page = title ? tr(title) : "";
      document.title = page ? `${page} · ${name} · Demo` : `${name} · Demo`;
      return;
    }
    document.title = title ? `${tr(title)} · ${name}` : name;
  }, [title, name]);
};
