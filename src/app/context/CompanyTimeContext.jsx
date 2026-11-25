import { createContext, useContext } from "react";
import { useCompany } from "@/hooks/useCompany";

const CompanyTimeContext = createContext(undefined);

// The session carries the company timezone for every role. The provider keeps
// the existing component path so pages can migrate without a rename.
export function CompanyTimeProvider({ children }) {
  const company = useCompany();
  return (
    <CompanyTimeContext.Provider value={company?.timezone || undefined}>
      {children}
    </CompanyTimeContext.Provider>
  );
}

export const useCompanyTimeZone = () => useContext(CompanyTimeContext);
