import { useState } from "react";
import CompanySettings from "@/components/organization/CompanySettings";
import DepartmentsPanel from "@/components/organization/DepartmentsPanel";
import DesignationsPanel from "@/components/organization/DesignationsPanel";
import HolidaysPanel from "@/components/organization/HolidaysPanel";
import LeaveTypesPanel from "@/components/organization/LeaveTypesPanel";
import OnboardingPanel from "@/components/organization/OnboardingPanel";
import SitesPanel from "@/components/organization/SitesPanel";
import WorkSchedulesPanel from "@/components/organization/WorkSchedulesPanel";
import PageHeader from "@/components/ui/PageHeader";
import Tabs, { tabId, tabPanelId } from "@/components/ui/Tabs";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { tr } from "@/i18n/translate";

const TABS = [
  { id: "company", label: "Company" },
  { id: "departments", label: "Departments" },
  { id: "sites", label: "Sites" },
  { id: "designations", label: "Designations" },
  { id: "leave-types", label: "Leave types" },
  { id: "work-schedules", label: "Work schedules" },
  { id: "onboarding", label: "Onboarding" },
  { id: "holidays", label: "Holidays" },
];

const PANELS = {
  company: CompanySettings,
  departments: DepartmentsPanel,
  sites: SitesPanel,
  designations: DesignationsPanel,
  "leave-types": LeaveTypesPanel,
  "work-schedules": WorkSchedulesPanel,
  onboarding: OnboardingPanel,
  holidays: HolidaysPanel,
};

export default function Organization() {
  useDocumentTitle("Organization");

  const [tab, setTab] = useState("company");
  const ActivePanel = PANELS[tab];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("Organization")}
        description={tr("Company rules, departments, sites, designations, leave types, work schedules, onboarding and holidays.")}
      />

      <Tabs
        tabs={TABS}
        value={tab}
        onChange={setTab}
        idPrefix="organization"
        label={tr("Organization sections")}
      />

      <div
        role="tabpanel"
        id={tabPanelId("organization", tab)}
        aria-labelledby={tabId("organization", tab)}
        className="pt-2"
      >
        <ActivePanel />
      </div>
    </div>
  );
}
