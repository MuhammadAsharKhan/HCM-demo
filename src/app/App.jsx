import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import useIsPhone from "@/hooks/useIsPhone";
import AppShell from "@/components/layout/AppShell";
import AuthLayout from "@/components/layout/AuthLayout";
import ScrollManager from "@/components/layout/ScrollManager";
import GuestRoute from "@/components/GuestRoute";
import ProtectedRoute from "@/components/ProtectedRoute";
import PlatformShell from "@/components/platform/PlatformShell";
import ReportErrorBoundary from "@/components/reports/ReportErrorBoundary";
import SetupGate from "@/components/SetupGate";
import { ReportProblemProvider } from "@/context/ReportProblemContext";
import PageLoading from "@/components/ui/PageLoading";
import Login from "@/pages/Login";
import Setup from "@/pages/Setup";

const Support = lazy(() => import("@/pages/Support"));

// Every other screen is its own chunk. The first paint only pays for the shell
// and the sign-in screen, not for payroll tables, charts or the assistant.
const AdminUsers = lazy(() => import("@/pages/AdminUsers"));
const AcceptInvitation = lazy(() => import("@/pages/AcceptInvitation"));
const Announcements = lazy(() => import("@/pages/Announcements"));
const AttendanceBoard = lazy(() => import("@/pages/AttendanceBoard"));
const AuditLog = lazy(() => import("@/pages/AuditLog"));
const ChangePassword = lazy(() => import("@/pages/ChangePassword"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Consent = lazy(() => import("@/pages/Consent"));
const EmployeeDetail = lazy(() => import("@/pages/EmployeeDetail"));
const Employees = lazy(() => import("@/pages/Employees"));
const DemoSites = lazy(() => import("@/demo/pages/DemoSites.jsx"));
const DemoExpiring = lazy(() => import("@/demo/pages/DemoExpiring.jsx"));
const DemoRoster = lazy(() => import("@/demo/pages/DemoRoster.jsx"));
const DemoOnboarding = lazy(() => import("@/demo/pages/DemoOnboarding.jsx"));
const DemoReports = lazy(() => import("@/demo/pages/DemoReports.jsx"));
const LeaveRequests = lazy(() => import("@/pages/LeaveRequests"));
const MeetingDetail = lazy(() => import("@/pages/MeetingDetail"));
const MeetingRoom = lazy(() => import("@/pages/MeetingRoom"));
const Meetings = lazy(() => import("@/pages/Meetings"));
const MyAttendance = lazy(() => import("@/pages/MyAttendance"));
const MyLeave = lazy(() => import("@/pages/MyLeave"));
const MyPayslips = lazy(() => import("@/pages/MyPayslips"));
const MyProfile = lazy(() => import("@/pages/MyProfile"));
const MyReports = lazy(() => import("@/pages/MyReports"));
const Security = lazy(() => import("@/pages/Security"));
const LegalPage = lazy(() => import("@/pages/LegalPage"));
const NotFound = lazy(() => import("@/pages/NotFound"));
const Organization = lazy(() => import("@/pages/Organization"));
const Payroll = lazy(() => import("@/pages/Payroll"));
const PayrollRules = lazy(() => import("@/pages/PayrollRules"));
const PayrollRun = lazy(() => import("@/pages/PayrollRun"));
const PlatformAiSettings = lazy(
  () => import("@/pages/platform/PlatformAiSettings")
);
const PlatformAiUsage = lazy(
  () => import("@/pages/platform/PlatformAiUsage")
);
const PlatformOverview = lazy(
  () => import("@/pages/platform/PlatformOverview")
);
const PlatformReports = lazy(
  () => import("@/pages/platform/PlatformReports")
);
const PlatformSupport = lazy(
  () => import("@/pages/platform/PlatformSupport")
);
const PlatformLegal = lazy(() => import("@/pages/platform/PlatformLegal"));

// Development only. The import is dropped from production bundles.
const DevShowcase = import.meta.env.DEV
  ? lazy(() => import("@/components/ui/Showcase"))
  : null;

const pageFallback = (
  <div className="flex min-h-[40vh] items-center justify-center">
    <PageLoading />
  </div>
);

export default function App() {
  const isPhone = useIsPhone();

  return (
    <ReportProblemProvider>
      <ReportErrorBoundary>
        <>
          <ScrollManager />

      <Suspense fallback={pageFallback}>
        <Routes>
          <Route path="/privacy" element={<LegalPage slug="privacy" />} />
          <Route path="/terms" element={<LegalPage slug="terms" />} />
          <Route path="/security" element={<LegalPage slug="security" />} />
          {DevShowcase ? (
            <Route
              path="/dev/ui"
              element={
                <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
                  <DevShowcase />
                </div>
              }
            />
          ) : null}

          <Route element={<SetupGate />}>
            <Route element={<AuthLayout />}>
              <Route path="/setup" element={<Setup />} />
              <Route
                path="/accept-invitation"
                element={<AcceptInvitation />}
              />
            </Route>

            <Route
              element={
                <GuestRoute>
                  <AuthLayout />
                </GuestRoute>
              }
            >
              <Route path="/login" element={<Login />} />
            </Route>

            <Route element={<ProtectedRoute roles={["superadmin"]} />}>
              <Route element={<PlatformShell />}>
                <Route path="/platform" element={<PlatformOverview />} />
                <Route
                  path="/platform/ai-settings"
                  element={<PlatformAiSettings />}
                />
                <Route
                  path="/platform/ai-usage"
                  element={<PlatformAiUsage />}
                />
                <Route
                  path="/platform/reports"
                  element={<PlatformReports />}
                />
                <Route
                  path="/platform/reports/:id"
                  element={<PlatformReports />}
                />
                <Route
                  path="/platform/support"
                  element={<PlatformSupport />}
                />
                <Route path="/platform/legal" element={<PlatformLegal />} />
                <Route path="/platform/security" element={<Security />} />
              </Route>
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route path="/meetings/:id/room" element={<MeetingRoom />} />
              <Route element={<AuthLayout />}>
                <Route path="/consent" element={<Consent />} />
                <Route
                  path="/change-password"
                  element={<ChangePassword />}
                />
              </Route>

              <Route element={<AppShell />}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/announcements" element={<Announcements />} />
                <Route path="/meetings" element={<Meetings />} />
                <Route path="/meetings/:id" element={<MeetingDetail />} />
                <Route path="/support" element={<Support />} />
                <Route path="/me/security" element={<Security />} />

                <Route
                  element={
                    <ProtectedRoute roles={["admin", "hr", "employee"]} />
                  }
                >
                  <Route path="/reports" element={<MyReports />} />
                </Route>

                <Route element={<ProtectedRoute roles={["admin"]} />}>
                  <Route path="/admin/organization" element={<Organization />} />
                  <Route path="/admin/users" element={<AdminUsers />} />
                  <Route path="/admin/payroll-rules" element={<PayrollRules />} />
                  <Route path="/admin/audit" element={<AuditLog />} />
                </Route>

                {/* The server decides who may open a record, so an employee
                    who guesses another id gets its 403 message. */}
                <Route path="/employees/:id" element={<EmployeeDetail />} />

                <Route element={<ProtectedRoute roles={["admin", "hr"]} />}>
                  <Route path="/employees" element={<Employees />} />
                  <Route path="/sites" element={<DemoSites />} />
                  <Route path="/expiring" element={<DemoExpiring />} />
                  <Route path="/roster" element={<DemoRoster />} />
                  <Route path="/onboarding" element={<DemoOnboarding />} />
                  <Route path="/monthly-reports" element={<DemoReports />} />
                  <Route path="/attendance" element={<AttendanceBoard />} />
                  <Route path="/leave/requests" element={<LeaveRequests />} />
                  <Route path="/payroll" element={<Payroll />} />
                  <Route path="/payroll/:id" element={<PayrollRun />} />
                </Route>

                <Route element={<ProtectedRoute roles={["hr", "employee"]} />}>
                  <Route path="/me/attendance" element={<MyAttendance />} />
                  <Route path="/me/leave" element={<MyLeave />} />
                  <Route path="/me/payslips" element={<MyPayslips />} />
                  <Route path="/me/profile" element={<MyProfile />} />
                </Route>

              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>

          <Toaster
            position={isPhone ? "top-center" : "bottom-center"}
        containerStyle={
          isPhone
            ? {
                top: "calc(3.5rem + env(safe-area-inset-top) + 8px)",
                left: 8,
                right: 8,
              }
            : undefined
        }
        ariaProps={{ role: "status", "aria-live": "polite" }}
            toastOptions={{
              duration: 4000,
              style: {
                background: "rgb(var(--toast-bg))",
                color: "rgb(var(--toast-text))",
                border: "1px solid rgb(var(--line-strong))",
                borderRadius: "10px",
                fontFamily: "Instrument Sans, system-ui, sans-serif",
                fontSize: "13.5px",
                fontWeight: "500",
                padding: "10px 16px",
              },
              success: {
                iconTheme: {
                  primary: "rgb(var(--success-strong))",
                  secondary: "rgb(var(--toast-bg))",
                },
              },
              error: {
                iconTheme: {
                  primary: "rgb(var(--danger))",
                  secondary: "rgb(var(--toast-bg))",
                },
              },
            }}
          />
        </>
      </ReportErrorBoundary>
    </ReportProblemProvider>
  );
}
