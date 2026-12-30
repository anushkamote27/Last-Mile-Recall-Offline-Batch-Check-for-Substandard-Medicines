import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { VendorDatabase, VendorSettings } from '../types/index.ts';
import {
  vendorService,
  type AlertImportSummary,
  type BatchAllocation,
  type ReceiveStockPayload,
  type RecordSalePayload,
} from '../services/vendorService.ts';

interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

interface VendorContextValue {
  db: VendorDatabase;
  unreadNotificationsCount: number;
  pendingRequestsCount: number;
  cdscoMatchCount: number;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (tone: ToastMessage['tone'], message: string) => void;
  refresh: () => void;
  login: (email: string, password: string) => void;
  logout: () => void;
  receiveStock: (payload: ReceiveStockPayload) => ReturnType<typeof vendorService.receiveStock>;
  recordSale: (payload: RecordSalePayload) => ReturnType<typeof vendorService.recordSale>;
  fulfillRequest: (requestId: string, allocations: BatchAllocation[], reply: string, invoicePrefix?: string) => void;
  declineRequest: (requestId: string, reply: string) => void;
  replyToRequest: (requestId: string, reply: string) => void;
  importAlertsFromJson: (rawJson: unknown) => AlertImportSummary;
  quarantineBatch: (batchId: string, quantity?: number, reason?: string, alertId?: string) => void;
  notifySuppliersForAlert: (alertId: string, batchId: string) => number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (partial: Partial<VendorSettings>) => void;
  resetDemoData: () => void;
}

const VendorContext = createContext<VendorContextValue | null>(null);

export const VendorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<VendorDatabase>(() => vendorService.getDatabase());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((tone: ToastMessage['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refresh = useCallback(() => {
    setDb(vendorService.getDatabase());
  }, []);

  const login = useCallback((email: string, password: string) => {
    const next = vendorService.login(email, password);
    setDb(next);
  }, []);

  const logout = useCallback(() => {
    const next = vendorService.logout();
    setDb(next);
  }, []);

  const receiveStock = useCallback((payload: ReceiveStockPayload) => {
    const res = vendorService.receiveStock(payload);
    setDb(res.db);
    return res;
  }, []);

  const recordSale = useCallback((payload: RecordSalePayload) => {
    const res = vendorService.recordSale(payload);
    setDb(res.db);
    return res;
  }, []);

  const fulfillRequest = useCallback(
    (requestId: string, allocations: BatchAllocation[], reply: string, invoicePrefix?: string) => {
      const next = vendorService.fulfillRequest(requestId, allocations, reply, invoicePrefix);
      setDb(next);
    },
    []
  );

  const declineRequest = useCallback((requestId: string, reply: string) => {
    const next = vendorService.declineRequest(requestId, reply);
    setDb(next);
  }, []);

  const replyToRequest = useCallback((requestId: string, reply: string) => {
    const next = vendorService.replyToRequest(requestId, reply);
    setDb(next);
  }, []);

  const importAlertsFromJson = useCallback((rawJson: unknown): AlertImportSummary => {
    const res = vendorService.importAlertsFromJson(rawJson);
    setDb(res.db);
    return res.summary;
  }, []);

  const quarantineBatch = useCallback(
    (batchId: string, quantity?: number, reason?: string, alertId?: string) => {
      const next = vendorService.quarantineBatch(batchId, quantity, reason, alertId);
      setDb(next);
    },
    []
  );

  const notifySuppliersForAlert = useCallback((alertId: string, batchId: string): number => {
    const res = vendorService.notifySuppliersForAlert(alertId, batchId);
    setDb(res.db);
    return res.notifiedCount;
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    const next = vendorService.markNotificationRead(id);
    setDb(next);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const next = vendorService.markAllNotificationsRead();
    setDb(next);
  }, []);

  const updateSettings = useCallback((partial: Partial<VendorSettings>) => {
    const next = vendorService.updateSettings(partial);
    setDb(next);
  }, []);

  const resetDemoData = useCallback(() => {
    const next = vendorService.resetAllDemoData();
    setDb(next);
    pushToast('info', 'Demo data reset to initial seeded state.');
  }, [pushToast]);

  const unreadNotificationsCount = useMemo(
    () => db.notifications.filter((n) => !n.read).length,
    [db.notifications]
  );

  const pendingRequestsCount = useMemo(
    () => db.requests.filter((r) => r.status === 'PENDING').length,
    [db.requests]
  );

  const cdscoMatchCount = useMemo(
    () => db.batches.filter((b) => b.checkStatus === 'MATCH').length,
    [db.batches]
  );

  const value = useMemo<VendorContextValue>(
    () => ({
      db,
      unreadNotificationsCount,
      pendingRequestsCount,
      cdscoMatchCount,
      toasts,
      dismissToast,
      pushToast,
      refresh,
      login,
      logout,
      receiveStock,
      recordSale,
      fulfillRequest,
      declineRequest,
      replyToRequest,
      importAlertsFromJson,
      quarantineBatch,
      notifySuppliersForAlert,
      markNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      resetDemoData,
    }),
    [
      db,
      unreadNotificationsCount,
      pendingRequestsCount,
      cdscoMatchCount,
      toasts,
      dismissToast,
      pushToast,
      refresh,
      login,
      logout,
      receiveStock,
      recordSale,
      fulfillRequest,
      declineRequest,
      replyToRequest,
      importAlertsFromJson,
      quarantineBatch,
      notifySuppliersForAlert,
      markNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      resetDemoData,
    ]
  );

  return <VendorContext.Provider value={value}>{children}</VendorContext.Provider>;
};

export function useVendor(): VendorContextValue {
  const ctx = useContext(VendorContext);
  if (!ctx) throw new Error('useVendor must be used inside VendorProvider');
  return ctx;
}
