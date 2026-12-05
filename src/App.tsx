import React, { useEffect, Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { supabaseService } from "./lib/supabase/client";
import { AppLayout } from "./components/layout/AppLayout";
import { SuperAdminRoute } from "./components/admin/SuperAdminRoute";
import { ToastProvider } from "./components/common/Toast";
import { OfflineProvider } from "./lib/offline";
import { LanguageProvider } from "./lib/i18n/LanguageContext";

// Code-split every route so initial load and tab switches stay ultra-lightweight
const LandingPage = lazy(() => import("./pages/landing/LandingPage").then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import("./pages/auth/LoginPage").then((m) => ({ default: m.LoginPage })));
const ClientPortalPage = lazy(() => import("./pages/portal/ClientPortalPage").then((m) => ({ default: m.ClientPortalPage })));
const AdminLoginPage = lazy(() => import("./pages/admin/AdminLoginPage").then((m) => ({ default: m.AdminLoginPage })));
const SuperAdminDashboardPage = lazy(() => import("./pages/admin/SuperAdminDashboardPage").then((m) => ({ default: m.SuperAdminDashboardPage })));

const DashboardPage = lazy(() => import("./pages/dashboard/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const CasesPage = lazy(() => import("./pages/cases/CasesPage").then((m) => ({ default: m.CasesPage })));
const CaseFormPage = lazy(() => import("./pages/cases/CaseFormPage").then((m) => ({ default: m.CaseFormPage })));
const CaseDetailPage = lazy(() => import("./pages/cases/CaseDetailPage").then((m) => ({ default: m.CaseDetailPage })));
const ClientsPage = lazy(() => import("./pages/clients/ClientsPage").then((m) => ({ default: m.ClientsPage })));
const ClientDetailPage = lazy(() => import("./pages/clients/ClientDetailPage").then((m) => ({ default: m.ClientDetailPage })));
const ClientFormPage = lazy(() => import("./pages/clients/ClientFormPage").then((m) => ({ default: m.ClientFormPage })));
const SessionsPage = lazy(() => import("./pages/sessions/SessionsPage").then((m) => ({ default: m.SessionsPage })));
const CalendarPage = lazy(() => import("./pages/calendar/CalendarPage").then((m) => ({ default: m.CalendarPage })));
const DeadlinesPage = lazy(() => import("./pages/deadlines/DeadlinesPage").then((m) => ({ default: m.DeadlinesPage })));
const TasksPage = lazy(() => import("./pages/tasks/TasksPage").then((m) => ({ default: m.TasksPage })));
const PoliceReportsPage = lazy(() => import("./pages/police-reports/PoliceReportsPage").then((m) => ({ default: m.PoliceReportsPage })));
const PoliceReportFormPage = lazy(() => import("./pages/police-reports/PoliceReportFormPage").then((m) => ({ default: m.PoliceReportFormPage })));
const PoliceReportDetailPage = lazy(() => import("./pages/police-reports/PoliceReportDetailPage").then((m) => ({ default: m.PoliceReportDetailPage })));
const BillingReportPage = lazy(() => import("./pages/billing/BillingReportPage").then((m) => ({ default: m.BillingReportPage })));
const FirmSettingsPage = lazy(() => import("./pages/settings/FirmSettingsPage").then((m) => ({ default: m.FirmSettingsPage })));
const SubscriptionPage = lazy(() => import("./pages/settings/SubscriptionPage").then((m) => ({ default: m.SubscriptionPage })));
const FirmAuditLogPage = lazy(() => import("./pages/settings/FirmAuditLogPage").then((m) => ({ default: m.FirmAuditLogPage })));
const ProfilePage = lazy(() => import("./pages/profile/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const DocumentScannerPage = lazy(() => import("./pages/scanner/DocumentScannerPage").then((m) => ({ default: m.DocumentScannerPage })));
const ContractBuilderPage = lazy(() => import("./pages/contracts/ContractBuilderPage").then((m) => ({ default: m.ContractBuilderPage })));

const RouteFallback = () => (
  <div className="p-6 max-w-6xl mx-auto space-y-4">
    <div className="h-7 w-44 bg-slate-200/80 rounded-lg animate-pulse" />
    <div className="h-36 bg-slate-200/60 rounded-xl animate-pulse" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: 1,
    },
  },
});

export const App: React.FC = () => {
  useEffect(() => {
    if (supabaseService.isConfigured()) {
      supabaseService.syncSessionToStore();
      const sub = supabaseService.onAuthStateChange(() => {
        supabaseService.syncSessionToStore();
      });
      return () => {
        if (sub && typeof (sub as any).unsubscribe === "function") {
          (sub as any).unsubscribe();
        }
      };
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <ToastProvider>
          <OfflineProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {/* Landing Page */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/landing" element={<LandingPage />} />
                  <Route path="/app" element={<Navigate to="/firm/dashboard" replace />} />

                  {/* Public Auth & Client Portal */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<LoginPage />} />
                  <Route path="/portal" element={<ClientPortalPage />} />
                  <Route path="/portal/:code" element={<ClientPortalPage />} />

                  {/* Super Admin Auth & Platform Control */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />
                  <Route path="/super-admin/login" element={<AdminLoginPage />} />
                  <Route
                    path="/super-admin"
                    element={
                      <SuperAdminRoute>
                        <SuperAdminDashboardPage />
                      </SuperAdminRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <SuperAdminRoute>
                        <SuperAdminDashboardPage />
                      </SuperAdminRoute>
                    }
                  />

                  {/* Protected Firm SaaS Application */}
                  <Route path="/firm" element={<AppLayout />}>
                    <Route index element={<Navigate to="/firm/dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="cases" element={<CasesPage />} />
                    <Route path="cases/new" element={<CaseFormPage />} />
                    <Route path="cases/:id" element={<CaseDetailPage />} />
                    <Route path="cases/:id/edit" element={<CaseFormPage />} />
                    <Route path="clients" element={<ClientsPage />} />
                    <Route path="clients/new" element={<ClientFormPage />} />
                    <Route path="clients/:id" element={<ClientDetailPage />} />
                    <Route path="clients/:id/edit" element={<ClientFormPage />} />
                    <Route path="sessions" element={<SessionsPage />} />
                    <Route path="calendar" element={<CalendarPage />} />
                    <Route path="deadlines" element={<DeadlinesPage />} />
                    <Route path="tasks" element={<TasksPage />} />
                    <Route path="police-reports" element={<PoliceReportsPage />} />
                    <Route path="police-reports/new" element={<PoliceReportFormPage />} />
                    <Route path="police-reports/:id" element={<PoliceReportDetailPage />} />
                    <Route path="police-reports/:id/edit" element={<PoliceReportFormPage />} />
                    <Route path="billing" element={<BillingReportPage />} />
                    <Route path="scanner" element={<DocumentScannerPage />} />
                    <Route path="contracts" element={<ContractBuilderPage />} />
                    <Route path="settings" element={<FirmSettingsPage />} />
                    <Route path="settings/subscription" element={<SubscriptionPage />} />
                    <Route path="settings/audit-log" element={<FirmAuditLogPage />} />
                  </Route>

                  {/* Profile Route */}
                  <Route path="/profile" element={<AppLayout />}>
                    <Route index element={<ProfilePage />} />
                  </Route>

                  {/* Fallback Redirect */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </OfflineProvider>
        </ToastProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
};
export default App;
