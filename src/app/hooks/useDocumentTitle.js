import { useEffect } from "react";
import useBrand from "@/hooks/useBrand";
import { DEMO_MODE } from "@/demo/demoMode.js";
import { PRODUCT_NAME } from "@/config/product";
import { tr } from "@/i18n/translate";

export const useDocumentTitle = (title) => {
  const { name } = useBrand();

  useEffect(() => {
    if (DEMO_MODE) {
      // The demo tab names the company first, then the product. The
      // page part is the translated page title, never a raw route.
      const page = title ? tr(title) : "";
      document.title = page ? `${page} · ${name} · ${PRODUCT_NAME}` : `${name} · ${PRODUCT_NAME}`;
      return;
    }
    document.title = title ? `${tr(title)} · ${name}` : name;
  }, [title, name]);
};
