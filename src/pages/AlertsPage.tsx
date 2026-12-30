import React, { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  Database,
  FileJson,
  GitBranch,
  Send,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import { vendorService, VendorServiceError, type AlertImportSummary } from '../services/vendorService.ts';
import { formatDisplayDate } from '../utils/dateParser.ts';
import {
  DemoBadge,
  EmptyState,
  ErrorBanner,
  PageHeader,
  ReadAloudButton,
  VerdictBadge,
} from '../components/ui/index.tsx';

type Tab = 'matches' | 'notifications' | 'database';

export const AlertsPage: React.FC = () => {
  const {
    db,
    importAlertsFromJson,
    quarantineBatch,
    notifySuppliersForAlert,
    markNotificationRead,
    markAllNotificationsRead,
    pushToast,
  } = useVendor();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) || 'matches';

  const [tab, setTab] = useState<Tab>(
    initialTab === 'notifications' || initialTab === 'database' ? initialTab : 'matches'
  );
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [notifTypeFilter, setNotifTypeFilter] = useState('ALL');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<AlertImportSummary | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const matches = useMemo(() => vendorService.getAlertMatches(db), [db]);

  const filteredNotifications = useMemo(() => {
    return db.notifications
      .filter((n) => (unreadOnly ? !n.read : true))
      .filter((n) => (notifTypeFilter === 'ALL' ? true : n.type === notifTypeFilter))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [db.notifications, unreadOnly, notifTypeFilter]);

  const handleTab = (next: Tab) => {
    setTab(next);
    setSearchParams(next === 'matches' ? {} : { tab: next }, { replace: true });
  };

  const processImportedObject = (json: unknown) => {
    setImportError(null);
    try {
      const summary = importAlertsFromJson(json);
      setImportSummary(summary);
      pushToast(
        summary.exactMatches.length > 0 ? 'error' : 'info',
        `Imported ${summary.importedCount} alert(s). Found ${summary.exactMatches.length} MATCH and ${summary.nearMatches.length} NEAR MATCH.`
      );
      setTab('matches');
    } catch (err) {
      setImportError(err instanceof VendorServiceError ? err.message : 'Invalid JSON alert file.');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      processImportedObject(parsed);
    } catch {
      setImportError('Could not parse JSON file. Ensure the file is valid JSON.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleLoadDemoImport = async () => {
    setImportError(null);
    try {
      const res = await fetch('/demo-cdsco-alert-import.json');
      const json = (await res.json()) as unknown;
      processImportedObject(json);
    } catch {
      setImportError('Could not load /demo-cdsco-alert-import.json.');
    }
  };

  const handleQuarantine = (batchId: string, alertId: string, batchNumber: string) => {
    try {
      quarantineBatch(batchId, undefined, `Quarantined due to CDSCO alert match`, alertId);
      pushToast('warning', `All remaining vendor stock for ${batchNumber} moved to quarantine.`);
    } catch (err) {
      pushToast('error', err instanceof VendorServiceError ? err.message : 'Quarantine failed.');
    }
  };

  const handleNotify = (alertId: string, batchId: string, batchNumber: string) => {
    try {
      const count = notifySuppliersForAlert(alertId, batchId);
      pushToast('info', `Marked ${count} supplier(s) notified for ${batchNumber} (DEMO DATA — simulated).`);
    } catch (err) {
      pushToast('error', err instanceof VendorServiceError ? err.message : 'Notify failed.');
    }
  };

  const unreadCount = db.notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-5">
      <PageHeader title={t.alerts.title} subtitle={t.alerts.subtitle} />

      {/* Import CDSCO JSON Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileJson className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
              <span>{t.alerts.importTitle}</span>
              <DemoBadge />
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Re-checks all {db.batches.length} batches and all {db.sales.length} past sales automatically.
              Sample file flags <code>MTF-2607C</code> and <code>PNT-2605A</code>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileUpload}
              className="hidden"
              id="cdsco-json-upload"
            />
            <label
              htmlFor="cdsco-json-upload"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D5F59]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.alerts.importBtn}</span>
            </label>
            <button
              type="button"
              onClick={handleLoadDemoImport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.alerts.loadDemoImport}</span>
            </button>
          </div>
        </div>

        {importError && (
          <div className="mt-3">
            <ErrorBanner message={importError} onDismiss={() => setImportError(null)} />
          </div>
        )}

        {importSummary && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
            Imported <strong>{importSummary.importedCount}</strong> new alert(s) (skipped {importSummary.skippedCount} duplicate/invalid). Re-check result:{' '}
            <strong className="text-red-700">{importSummary.exactMatches.length} MATCH</strong>,{' '}
            <strong className="text-amber-800">{importSummary.nearMatches.length} NEAR MATCH</strong>.
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'matches' as const, label: `${t.alerts.matchesTab} (${matches.length})` },
          { id: 'notifications' as const, label: `${t.alerts.notificationsTab} (${unreadCount})` },
          { id: 'database' as const, label: `${t.alerts.alertListTab} (${db.alerts.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleTab(item.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === item.id
                ? 'bg-[#0F766E] text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab: Alert Matches */}
      {tab === 'matches' && (
        <div className="space-y-4">
          {matches.length === 0 ? (
            <EmptyState
              icon={<ShieldAlert className="h-6 w-6" />}
              title="No MATCH or NEAR MATCH batches found in current inventory"
              description="Import a CDSCO JSON alert list above to re-check all stock and past sales."
            />
          ) : (
            matches.map((m) => {
              const allNotified =
                m.affectedSuppliers.length > 0 && m.affectedSuppliers.every((s) => s.notified);
              const readText = `${m.verdict}: ${m.batch.medicineName}, batch ${m.batch.batchNumber}. ${m.alert.alertCode}. ${m.unitsWithVendor} units with vendor, ${m.unitsSold} units sold to ${m.affectedSuppliers.length} suppliers.`;

              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-4 shadow-xs sm:p-5 ${
                    m.verdict === 'MATCH'
                      ? 'border-red-200 bg-red-50/40'
                      : 'border-amber-200 bg-amber-50/40'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <VerdictBadge verdict={m.verdict} />
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {m.batch.batchNumber}
                        </span>
                        <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 border border-slate-200">
                          {m.alert.alertCode}
                        </span>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-slate-900">
                        {m.batch.medicineName}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          ({m.batch.manufacturer})
                        </span>
                      </h3>
                      <p className="mt-1 text-xs text-slate-700">{m.reason}</p>
                      {m.verdict === 'NEAR MATCH' && (
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>{t.alerts.nearMatchNotice}</span>
                        </p>
                      )}
                    </div>
                    <ReadAloudButton text={readText} />
                  </div>

                  {/* Counters */}
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
                      <div className="text-[11px] text-slate-500">{t.alerts.unitsWithVendor}</div>
                      <div className="text-lg font-extrabold text-slate-900">{m.unitsWithVendor}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
                      <div className="text-[11px] text-slate-500">{t.alerts.unitsQuarantined}</div>
                      <div className="text-lg font-extrabold text-red-700">{m.unitsQuarantined}</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
                      <div className="text-[11px] text-slate-500">{t.alerts.unitsSold}</div>
                      <div className="text-lg font-extrabold text-slate-900">{m.unitsSold}</div>
                    </div>
                  </div>

                  {/* Affected Suppliers */}
                  <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="mb-2 text-xs font-bold text-slate-800">
                      {t.alerts.affectedSuppliers} ({m.affectedSuppliers.length})
                    </div>
                    {m.affectedSuppliers.length === 0 ? (
                      <p className="text-xs text-slate-500">No units dispatched to suppliers yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {m.affectedSuppliers.map((sup) => (
                          <div
                            key={sup.supplierId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-slate-900">{sup.supplierName}</span>{' '}
                              <span className="text-slate-500">({sup.city})</span>
                              <div className="text-[11px] text-slate-500">
                                {sup.phone} • Invoices: {sup.invoices.join(', ')}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900">{sup.quantitySent} units</span>
                              {sup.notified && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                  <CheckCircle2 className="h-3 w-3" /> {t.alerts.notified}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={m.unitsWithVendor <= 0}
                      onClick={() => handleQuarantine(m.batchId, m.alertId, m.batch.batchNumber)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white ${
                        m.unitsWithVendor <= 0
                          ? 'cursor-not-allowed bg-slate-300'
                          : 'bg-red-700 hover:bg-red-800'
                      }`}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {m.unitsWithVendor <= 0
                          ? 'All vendor stock quarantined'
                          : `${t.alerts.quarantineBtn} (${m.unitsWithVendor})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={m.affectedSuppliers.length === 0}
                      onClick={() => handleNotify(m.alertId, m.batchId, m.batch.batchNumber)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                        m.affectedSuppliers.length === 0
                          ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                          : allNotified
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'bg-[#3B82F6] text-white hover:bg-blue-700'
                      }`}
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{allNotified ? 'Re-notify suppliers' : t.alerts.notifyBtn}</span>
                    </button>
                    <Link
                      to={`/trace?batch=${encodeURIComponent(m.batch.batchNumber)}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                      <span>Trace</span>
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab: Notifications */}
      {tab === 'notifications' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={unreadOnly}
                  onChange={(e) => setUnreadOnly(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F766E]"
                />
                <span>{t.alerts.unreadOnly}</span>
              </label>
              <select
                value={notifTypeFilter}
                onChange={(e) => setNotifTypeFilter(e.target.value)}
                aria-label="Notification type"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
              >
                <option value="ALL">{t.common.all}</option>
                <option value="CDSCO_MATCH">CDSCO Match</option>
                <option value="NEAR_MATCH">Near Match</option>
                <option value="EXPIRED">Expired</option>
                <option value="EXPIRY">Expiry Warning</option>
                <option value="NEW_REQUEST">Supplier Request</option>
                <option value="LOW_STOCK">Low Stock</option>
                <option value="SUPPLIER_NOTIFIED">Supplier Notified</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                markAllNotificationsRead();
                pushToast('info', 'All notifications marked read.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>{t.alerts.markAllRead}</span>
            </button>
          </div>

          {filteredNotifications.length === 0 ? (
            <EmptyState icon={<Bell className="h-6 w-6" />} title={t.common.noResults} />
          ) : (
            <div className="space-y-2">
              {filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex flex-col gap-2 rounded-2xl border p-3.5 sm:flex-row sm:items-start sm:justify-between ${
                    n.read
                      ? 'border-slate-200 bg-white'
                      : n.severity === 'danger'
                        ? 'border-red-200 bg-red-50/50'
                        : n.severity === 'warning'
                          ? 'border-amber-200 bg-amber-50/50'
                          : 'border-blue-200 bg-blue-50/50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read && <span className="h-2 w-2 rounded-full bg-[#3B82F6]" />}
                      <span className="text-xs font-bold text-slate-900">{n.title}</span>
                      <span className="text-[10px] text-slate-400">
                        {formatDisplayDate(n.createdAt.slice(0, 10))}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <ReadAloudButton text={`${n.title}. ${n.message}`} />
                      {n.actionPath && (
                        <Link
                          to={n.actionPath}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-teal-50"
                        >
                          {t.common.viewDetails}
                        </Link>
                      )}
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {t.alerts.markRead}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Alert Database */}
      {tab === 'database' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Alert Code</th>
                  <th className="px-3 py-3">{t.common.batch}</th>
                  <th className="px-3 py-3">{t.common.medicine}</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Reason</th>
                  <th className="px-4 py-3">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.alerts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {a.alertCode}
                    </td>
                    <td className="px-3 py-3 font-mono font-bold text-red-700">{a.batchNumber}</td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-800">{a.medicineName}</div>
                      <div className="text-[11px] text-slate-500">{a.manufacturer}</div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        {a.category}
                      </span>
                    </td>
                    <td className="max-w-xs px-3 py-3 text-slate-600">{a.reason}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                      {formatDisplayDate(a.issuedDate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
