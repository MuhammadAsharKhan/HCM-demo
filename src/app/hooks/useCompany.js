import { useAuth } from "@/hooks/useAuth";

export const useCompany = () => useAuth().company;
