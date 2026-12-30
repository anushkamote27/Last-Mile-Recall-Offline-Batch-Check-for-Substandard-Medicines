import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { VendorProvider } from './context/VendorContext.tsx';
import { AppShell } from './components/layout/AppShell.tsx';
import { ProtectedRoute } from './components/layout/ProtectedRoute.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { InventoryPage } from './pages/InventoryPage.tsx';
import { ScanAddStockPage } from './pages/ScanAddStockPage.tsx';
import { SalesPage } from './pages/SalesPage.tsx';
import { BatchTracePage } from './pages/BatchTracePage.tsx';
import { RequestsPage } from './pages/RequestsPage.tsx';
import { AlertsPage } from './pages/AlertsPage.tsx';
import { ExpiryPage } from './pages/ExpiryPage.tsx';
import { HistorySettingsPage } from './pages/HistorySettingsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';

export const App: React.FC = () => {
  return (
    <VendorProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="scan" element={<ScanAddStockPage />} />
            <Route path="sales" element={<SalesPage />} />
            <Route path="trace" element={<BatchTracePage />} />
            <Route path="requests" element={<RequestsPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="expiry" element={<ExpiryPage />} />
            <Route path="settings" element={<HistorySettingsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </VendorProvider>
  );
};

export default App;
