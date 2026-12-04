// src/App.tsx
import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { lolwapaApi } from '../packages/core/api-client/lolwapa';
import { ToastProvider } from '../packages/ui';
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
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          {/* Award-winning Marketing Landing Page */}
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
  );
}
