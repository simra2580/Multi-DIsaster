import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { AppDataProvider, useAppData } from '@/context/AppDataContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { LandingPage } from '@/pages/Landing/LandingPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '@/pages/Authentication/AuthPages';
import { DashboardPage } from '@/pages/Dashboard/DashboardPage';
import { MonitoringPage } from '@/pages/Monitoring/MonitoringPage';
import { RiskAssessmentPage } from '@/pages/RiskAssessment/RiskAssessmentPage';
import { ExplainableAIPage } from '@/pages/ExplainableAI/ExplainableAIPage';
import { EmergencyResponsePage } from '@/pages/EmergencyResponse/EmergencyResponsePage';
import { HospitalsPage } from '@/pages/Hospitals/HospitalsPage';
import { RoutesPage } from '@/pages/Routes/RoutesPage';
import { IncidentsPage } from '@/pages/Incidents/IncidentsPage';
import { AlertsPage } from '@/pages/Alerts/AlertsPage';
import { AnalyticsPage } from '@/pages/Analytics/AnalyticsPage';
import { AdministrationPage } from '@/pages/Administration/AdministrationPage';
import { ProfilePage } from '@/pages/Profile/ProfilePage';
import { SettingsPage } from '@/pages/Settings/SettingsPage';
import type { UserRole } from '@/types';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, authLoading } = useAppData();
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-slate-400">
        Verifying authentication session...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const RoleGuard: React.FC<{ allowed: UserRole[]; children: React.ReactNode }> = ({
  allowed,
  children,
}) => {
  const { user } = useAppData();
  if (!user || !allowed.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AppDataProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                <Route
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/monitoring" element={<MonitoringPage />} />
                  <Route path="/risk-assessment" element={<RiskAssessmentPage />} />
                  <Route path="/explainable-ai" element={<ExplainableAIPage />} />
                  <Route path="/emergency-response" element={<EmergencyResponsePage />} />
                  <Route path="/hospitals" element={<HospitalsPage />} />
                  <Route path="/routes" element={<RoutesPage />} />
                  <Route path="/incidents" element={<IncidentsPage />} />
                  <Route path="/alerts" element={<AlertsPage />} />
                  <Route
                    path="/analytics"
                    element={
                      <RoleGuard allowed={['admin', 'operator', 'environmental_officer']}>
                        <AnalyticsPage />
                      </RoleGuard>
                    }
                  />
                  <Route
                    path="/administration"
                    element={
                      <RoleGuard allowed={['admin']}>
                        <AdministrationPage />
                      </RoleGuard>
                    }
                  />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AppDataProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
