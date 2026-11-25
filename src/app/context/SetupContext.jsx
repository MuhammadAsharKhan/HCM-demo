import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getPublicBranding, getSetupStatus } from "@/api/setup.api";

const SetupContext = createContext(null);

const INITIAL_STATE = {
  loading: true,
  setupComplete: false,
  failed: false,
  defaults: { country: "", currency: "", locale: "" },
  companyName: "",
};

export function SetupProvider({ children }) {
  const [state, setState] = useState(INITIAL_STATE);

  const loadStatus = useCallback(async () => {
    setState(INITIAL_STATE);

    try {
      const status = await getSetupStatus();
      setState({
        ...status,
        loading: false,
        setupComplete: Boolean(status.setupComplete),
        failed: false,
        defaults: status.defaults || INITIAL_STATE.defaults,
        companyName: status.companyName || "",
      });
    } catch {
      let branding = null;
      try {
        branding = await getPublicBranding();
      } catch {
        // The setup status and public company endpoint are both down. The
        // sign-in screen still renders with the fixed product mark.
      }

      setState({
        loading: false,
        setupComplete: false,
        failed: true,
        defaults: INITIAL_STATE.defaults,
        companyName: branding?.companyName || "",
      });
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const markComplete = useCallback((brand = {}) => {
    setState((previous) => ({
      ...previous,
      loading: false,
      setupComplete: true,
      failed: false,
      companyName: brand.companyName ?? previous.companyName,
    }));
  }, []);

  const value = useMemo(
    () => ({ ...state, reload: loadStatus, markComplete }),
    [state, loadStatus, markComplete]
  );

  return (
    <SetupContext.Provider value={value}>{children}</SetupContext.Provider>
  );
}

export const useSetup = () => {
  const context = useContext(SetupContext);

  if (!context) {
    throw new Error("useSetup must be used inside SetupProvider");
  }

  return context;
};