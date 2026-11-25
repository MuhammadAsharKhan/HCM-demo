import { useAuth } from "@/hooks/useAuth";
import { useSetup } from "@/context/SetupContext";
import {
  DEMO_MODE,
  DEMO_REGION_COMPANIES,
  readDemoRegion,
} from "@/demo/demoMode.js";

const BRAND_FALLBACK = "Your company";

export default function useBrand() {
  const { company } = useAuth();
  const { companyName: setupCompanyName } = useSetup();
  // Before demo sign-in there is no session company yet, so the chosen region
  // profile supplies the name used by the sign-in page and the tab.
  const demoName = DEMO_MODE
    ? DEMO_REGION_COMPANIES[readDemoRegion()] ?? ""
    : "";
  const name =
    String(company?.name || setupCompanyName || demoName || "").trim() ||
    BRAND_FALLBACK;

  return { name, initial: name.charAt(0).toUpperCase() };
}