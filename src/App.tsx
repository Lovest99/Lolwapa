// src/App.tsx
import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import { lolwapaApi } from '../packages/core/api-client/lolwapa';
import { Button, OfflineIndicator, ToastProvider } from '../packages/ui';
import { DashboardShell } from './shells/DashboardShell';
import { DashboardPage } from './pages/app/DashboardPage';
import { PropertiesPage } from './pages/app/PropertiesPage';
import { PropertyDetailPage } from './pages/app/PropertyDetailPage';
import { TenantsPage } from './pages/app/TenantsPage';
import { RentPage } from './pages/app/RentPage';
import { TicketsPage } from './pages/app/TicketsPage';
import { VendorsPage } from './pages/app/VendorsPage';
import { StatementsPage } from './pages/app/StatementsPage';
import { SettingsPage } from './pages/app/SettingsPage';
import { TenantPortalPage } from './pages/public/TenantPortalPage';
import { TenantPaidReturnPage } from './pages/public/TenantPaidReturnPage';
import { VendorPortalPage } from './pages/public/VendorPortalPage';
import { LandingPage } from './pages/LandingPage';
import { SuperAdminPage } from './pages/SuperAdminPage';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
          <div className="surface-card max-w-md w-full p-6 sm:p-7 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display font-bold text-xl text-slate-950">
                Something interrupted this screen
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Button
                fullWidth
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.reload();
                }}
              >
                <RotateCw className="h-4 w-4" />
                Reload workspace
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.assign('/');
                }}
              >
                <Home className="h-4 w-4" />
                Go home
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useEffect(() => {
    const syncBrand = () => {
      const color = lolwapaApi.getSnapshot().settings.org.brandColor || '#0F766E';
      document.documentElement.style.setProperty('--brand-color', color);
    };
    syncBrand();
    return lolwapaApi.subscribe(syncBrand);
  }, []);

  return (
    <AppErrorBoundary>
      <ToastProvider>
        <OfflineIndicator />
        <BrowserRouter>
          <Routes>
            {/* Landing Page */}
            <Route path="/" element={<LandingPage />} />

            {/* Multi-Tenant Super Admin Console */}
            <Route path="/super-admin" element={<SuperAdminPage />} />

            {/* Authenticated Dashboard Shell (/app/*) */}
            <Route path="/app" element={<DashboardShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="properties" element={<PropertiesPage />} />
              <Route path="properties/:id" element={<PropertyDetailPage />} />
              <Route path="tenants" element={<TenantsPage />} />
              <Route path="rent" element={<RentPage />} />
              <Route path="tickets" element={<TicketsPage />} />
              <Route path="vendors" element={<VendorsPage />} />
              <Route path="statements" element={<StatementsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            {/* Public Link Portals (/t/[token] and /v/[token]) */}
            <Route path="/t/:token" element={<TenantPortalPage />} />
            <Route path="/t/:token/paid" element={<TenantPaidReturnPage />} />
            <Route path="/v/:token" element={<VendorPortalPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AppErrorBoundary>
  );
}
