import React, { useState } from 'react';
import { Bell, Download, Globe, RotateCcw, Save } from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { LANGUAGE_LABELS, useI18n } from '../i18n/index.ts';
import type { Language } from '../types/index.ts';
import { downloadCsv } from '../utils/csv.ts';
import { formatDisplayDate } from '../utils/dateParser.ts';
import { PageHeader, RequestStatusBadge } from '../components/ui/index.tsx';

export const HistorySettingsPage: React.FC = () => {
  const { db, updateSettings, resetDemoData, pushToast } = useVendor();
  const { t, language, setLanguage } = useI18n();

  const [days90, setDays90] = useState(String(db.settings.expiryThresholds.days90));
  const [days60, setDays60] = useState(String(db.settings.expiryThresholds.days60));
  const [days30, setDays30] = useState(String(db.settings.expiryThresholds.days30));
  const [days7, setDays7] = useState(String(db.settings.expiryThresholds.days7));
  const [lowStock, setLowStock] = useState(String(db.settings.lowStockThreshold));
  const [historyTab, setHistoryTab] = useState<'sales' | 'requests' | 'quarantine'>('sales');
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const d90 = Math.max(1, Number(days90) || 90);
    const d60 = Math.max(1, Math.min(d90, Number(days60) || 60));
    const d30 = Math.max(1, Math.min(d60, Number(days30) || 30));
    const d7 = Math.max(1, Math.min(d30, Number(days7) || 7));
    const ls = Math.max(1, Number(lowStock) || 50);

    setDays90(String(d90));
    setDays60(String(d60));
    setDays30(String(d30));
    setDays7(String(d7));
    setLowStock(String(ls));

    updateSettings({
      expiryThresholds: { days90: d90, days60: d60, days30: d30, days7: d7 },
      lowStockThreshold: ls,
    });
    pushToast('success', 'Alert thresholds updated.');
  };

  const handleBrowserNotifToggle = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifStatus('unsupported');
      pushToast('warning', 'Browser notifications are not supported on this device.');
      return;
    }
    if (!db.settings.browserNotificationsEnabled) {
      let perm = window.Notification.permission;
      if (perm === 'default') {
        perm = await window.Notification.requestPermission();
      }
      setNotifStatus(perm);
      if (perm === 'granted') {
        updateSettings({ browserNotificationsEnabled: true });
        pushToast('success', 'Browser notifications enabled.');
      } else {
        updateSettings({ browserNotificationsEnabled: false });
        pushToast('warning', 'Browser notification permission was denied.');
      }
    } else {
      updateSettings({ browserNotificationsEnabled: false });
      pushToast('info', 'Browser notifications paused.');
    }
  };

  const exportSales = () => {
    downloadCsv(
      'vendor-sales-demo.csv',
      ['Invoice', 'Date', 'Supplier', 'Medicine', 'Manufacturer', 'Batch', 'Quantity', 'Request ID'],
      db.sales.map((s) => [
        s.invoiceNumber,
        s.saleDate,
        s.supplierName,
        s.medicineName,
        s.manufacturer,
        s.batchNumber,
        s.quantity,
        s.requestId ?? '',
      ])
    );
    pushToast('success', 'Exported sales CSV.');
  };

  const exportRequests = () => {
    downloadCsv(
      'vendor-requests-demo.csv',
      ['Request Code', 'Supplier', 'Medicine', 'Requested Qty', 'Fulfilled Qty', 'Status', 'Urgency', 'Reply', 'Updated'],
      db.requests.map((r) => [
        r.requestCode,
        r.supplierName,
        r.medicineName,
        r.requestedQty,
        r.fulfilledQty,
        r.status,
        r.urgency,
        r.vendorReply ?? '',
        r.updatedAt,
      ])
    );
    pushToast('success', 'Exported requests CSV.');
  };

  const exportQuarantine = () => {
    downloadCsv(
      'vendor-quarantine-log-demo.csv',
      ['Date', 'Batch', 'Medicine', 'Manufacturer', 'Quantity', 'Alert Code', 'Reason', 'Performed By'],
      db.quarantineLog.map((q) => [
        q.quarantinedAt,
        q.batchNumber,
        q.medicineName,
        q.manufacturer,
        q.quantity,
        q.alertCode ?? '',
        q.reason,
        q.performedBy,
      ])
    );
    pushToast('success', 'Exported quarantine log CSV.');
  };

  const handleReset = () => {
    if (window.confirm(t.history.resetConfirm)) {
      resetDemoData();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t.history.title} subtitle={t.history.subtitle} />

      {/* CSV Exports */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Download className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
          <span>{t.history.exportsTitle}</span>
        </h2>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={exportSales}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D5F59]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.history.exportSales}</span>
          </button>
          <button
            type="button"
            onClick={exportRequests}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.history.exportRequests}</span>
          </button>
          <button
            type="button"
            onClick={exportQuarantine}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.history.exportQuarantine}</span>
          </button>
        </div>
      </div>

      {/* Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 space-y-5"
      >
        <h2 className="text-sm font-bold text-slate-900">{t.history.settingsTitle}</h2>

        {/* Language */}
        <div>
          <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Globe className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            <span>{t.history.languageLabel}</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {(['en', 'hi', 'mr'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                  language === code
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300'
                }`}
              >
                {LANGUAGE_LABELS[code]}
              </button>
            ))}
          </div>
        </div>

        {/* Expiry Thresholds */}
        <div>
          <div className="mb-2 text-xs font-semibold text-slate-700">{t.history.expiryThresholds}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { id: 'th-7', label: 'Critical (d)', val: days7, set: setDays7 },
              { id: 'th-30', label: 'Urgent (d)', val: days30, set: setDays30 },
              { id: 'th-60', label: 'Warning (d)', val: days60, set: setDays60 },
              { id: 'th-90', label: 'Notice (d)', val: days90, set: setDays90 },
            ].map((f) => (
              <div key={f.id}>
                <label htmlFor={f.id} className="mb-1 block text-[11px] text-slate-500">
                  {f.label}
                </label>
                <input
                  id={f.id}
                  type="number"
                  min={1}
                  max={365}
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock Threshold */}
        <div className="max-w-xs">
          <label htmlFor="th-lowstock" className="mb-1 block text-xs font-semibold text-slate-700">
            {t.history.lowStockThreshold}
          </label>
          <input
            id="th-lowstock"
            type="number"
            min={1}
            value={lowStock}
            onChange={(e) => setLowStock(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900"
          />
        </div>

        {/* Browser Notifications */}
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Bell className="h-4 w-4 text-[#0F766E]" />
              <span>{t.history.browserNotifLabel}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {t.history.browserNotifHint} (Permission: <strong>{notifStatus}</strong>)
            </p>
          </div>
          <button
            type="button"
            onClick={handleBrowserNotifToggle}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              db.settings.browserNotificationsEnabled
                ? 'bg-[#0F766E] text-white'
                : 'border border-slate-300 bg-white text-slate-700'
            }`}
          >
            {db.settings.browserNotificationsEnabled ? 'Enabled' : 'Enable'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D5F59]"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{t.common.save}</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.history.resetDemo}</span>
          </button>
        </div>
      </form>

      {/* History Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap gap-2">
          {[
            { id: 'sales' as const, label: `${t.history.pastSales} (${db.sales.length})` },
            { id: 'requests' as const, label: `${t.history.pastRequests} (${db.requests.length})` },
            { id: 'quarantine' as const, label: `${t.history.quarantineLog} (${db.quarantineLog.length})` },
          ].map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setHistoryTab(tabItem.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                historyTab === tabItem.id
                  ? 'bg-[#0F766E] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          {historyTab === 'sales' && (
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Invoice</th>
                  <th className="px-3 py-2">{t.common.date}</th>
                  <th className="px-3 py-2">{t.common.supplier}</th>
                  <th className="px-3 py-2">{t.common.medicine}</th>
                  <th className="px-3 py-2">{t.common.batch}</th>
                  <th className="px-3 py-2 text-right">{t.common.quantity}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.sales.map((s) => (
                  <tr key={s.id}>
                    <td className="px-3 py-2 font-mono font-semibold">{s.invoiceNumber}</td>
                    <td className="px-3 py-2">{formatDisplayDate(s.saleDate)}</td>
                    <td className="px-3 py-2">{s.supplierName}</td>
                    <td className="px-3 py-2">{s.medicineName}</td>
                    <td className="px-3 py-2 font-mono font-semibold">{s.batchNumber}</td>
                    <td className="px-3 py-2 text-right font-bold">{s.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {historyTab === 'requests' && (
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">{t.common.supplier}</th>
                  <th className="px-3 py-2">{t.common.medicine}</th>
                  <th className="px-3 py-2 text-right">Fulfilled / Req</th>
                  <th className="px-3 py-2">{t.common.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.requests.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-mono font-semibold">{r.requestCode}</td>
                    <td className="px-3 py-2">{r.supplierName}</td>
                    <td className="px-3 py-2">{r.medicineName}</td>
                    <td className="px-3 py-2 text-right font-bold">
                      {r.fulfilledQty} / {r.requestedQty}
                    </td>
                    <td className="px-3 py-2">
                      <RequestStatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {historyTab === 'quarantine' && (
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">{t.common.date}</th>
                  <th className="px-3 py-2">{t.common.batch}</th>
                  <th className="px-3 py-2">{t.common.medicine}</th>
                  <th className="px-3 py-2 text-right">{t.common.quantity}</th>
                  <th className="px-3 py-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.quarantineLog.map((q) => (
                  <tr key={q.id}>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {formatDisplayDate(q.quarantinedAt.slice(0, 10))}
                    </td>
                    <td className="px-3 py-2 font-mono font-bold text-red-700">{q.batchNumber}</td>
                    <td className="px-3 py-2">{q.medicineName}</td>
                    <td className="px-3 py-2 text-right font-bold">{q.quantity}</td>
                    <td className="px-3 py-2 text-slate-600">{q.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
