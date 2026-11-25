import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ReportProblemModal from "@/components/reports/ReportProblemModal";
import { useAuth } from "@/hooks/useAuth";
import {
  clearProblemContext,
  installProblemContext,
} from "@/lib/problemContext";

const ReportProblemContext = createContext(null);
const REPORTING_ROLES = ["admin", "hr", "employee"];

export const useReportProblem = () => useContext(ReportProblemContext);

export function ReportProblemProvider({ children }) {
  const { user, mustChangePassword } = useAuth();
  const [request, setRequest] = useState(null);
  const previousUserId = useRef(null);
  const canReport =
    Boolean(user) &&
    REPORTING_ROLES.includes(user.role) &&
    !mustChangePassword;

  useEffect(() => installProblemContext(), []);

  useEffect(() => {
    const userId = user?.id || null;
    if (previousUserId.current && previousUserId.current !== userId) {
      clearProblemContext();
    }
    previousUserId.current = userId;
  }, [user?.id]);

  useEffect(() => {
    if (!canReport) setRequest(null);
  }, [canReport]);

  const openReport = useCallback(
    (draft = {}) => {
      if (!canReport) return;
      setRequest({ ...draft, openedAt: Date.now() });
    },
    [canReport]
  );

  const closeReport = useCallback(() => setRequest(null), []);

  const value = useMemo(
    () => ({ canReport, openReport }),
    [canReport, openReport]
  );

  return (
    <ReportProblemContext.Provider value={value}>
      {children}
      <ReportProblemModal
        open={Boolean(request)}
        initialDraft={request}
        onClose={closeReport}
      />
    </ReportProblemContext.Provider>
  );
}
