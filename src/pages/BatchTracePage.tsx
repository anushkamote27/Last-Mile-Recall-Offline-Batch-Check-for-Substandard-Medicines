import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  GitBranch,
  Package,
  Search,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import { vendorService } from '../services/vendorService.ts';
import { formatDisplayDate } from '../utils/dateParser.ts';
import {
  EmptyState,
  PageHeader,
  ReadAloudButton,
  VerdictBadge,
} from '../components/ui/index.tsx';

export const BatchTracePage: React.FC = () => {
  const { db } = useVendor();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('batch') ?? '';

  const [input, setInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);

  const results = useMemo(
    () => (activeQuery.trim() ? vendorService.traceBatch(db, activeQuery) : []),
    [db, activeQuery]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(input.trim());
    if (input.trim()) setSearchParams({ batch: input.trim() }, { replace: true });
    else setSearchParams({}, { replace: true });
  };

  const quickExamples = ['AMX-2601Q', 'FVN-2508X', 'AZT-2604M', 'MTF-2607C', 'PNT-2605A'];

  return (
    <div className="space-y-5">
      <PageHeader title={t.trace.title} subtitle={t.trace.subtitle} />

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.trace.placeholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0D5F59]"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            <span>{t.trace.traceBtn}</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-medium text-slate-500">Quick trace:</span>
          {quickExamples.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setInput(code);
                setActiveQuery(code);
                setSearchParams({ batch: code }, { replace: true });
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-[#0F766E]"
            >
              {code}
            </button>
          ))}
        </div>
      </form>

      {!activeQuery ? (
        <EmptyState
          icon={<GitBranch className="h-6 w-6" />}
          title="Enter a batch number above to trace its full journey"
          description="See receipt date, every supplier who received units, invoice numbers, quarantine log, and stock remaining with the vendor."
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title={`No batch matched "${activeQuery}"`}
          description="Try a partial batch code or medicine name."
        />
      ) : (
        <div className="space-y-5">
          {results.map((trace) => {
            const { batch, receipts, supplierBreakdown, checkResult, quarantineEntries, stockLeft } = trace;
            return (
              <div
                key={batch.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                {/* Header */}
                <div className="border-b border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-sm font-bold text-white">
                          {batch.batchNumber}
                        </span>
                        <VerdictBadge verdict={checkResult.verdict} />
                      </div>
                      <h2 className="mt-2 text-lg font-bold text-slate-900">{batch.medicineName}</h2>
                      <p className="text-xs text-slate-600">
                        {batch.composition} • {batch.manufacturer}
                      </p>
                    </div>
                    <ReadAloudButton
                      text={`Batch ${batch.batchNumber}, ${batch.medicineName}. Verdict: ${checkResult.verdict}. Received ${batch.quantityReceived}, sold ${batch.quantitySold} to ${supplierBreakdown.length} suppliers, quarantined ${batch.quantityQuarantined}, still in stock ${stockLeft}.`}
                    />
                  </div>

                  {/* Verdict disclaimer line */}
                  <div
                    className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                      checkResult.verdict === 'MATCH'
                        ? 'border-red-200 bg-red-50 text-red-900'
                        : checkResult.verdict === 'NEAR MATCH'
                          ? 'border-amber-200 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {checkResult.verdict === 'NOT LISTED'
                      ? t.notListedDisclaimer
                      : checkResult.summaryMessage}
                  </div>
                </div>

                {/* Summary numbers */}
                <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-5">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-[11px] text-slate-500">{t.common.received}</div>
                    <div className="text-xl font-bold text-slate-900">{batch.quantityReceived}</div>
                    <div className="text-[10px] text-slate-400">
                      {formatDisplayDate(batch.receivedDate)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-[11px] text-slate-500">{t.common.sold}</div>
                    <div className="text-xl font-bold text-slate-900">{batch.quantitySold}</div>
                    <div className="text-[10px] text-slate-400">
                      {supplierBreakdown.length} supplier(s)
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-[11px] text-slate-500">{t.common.quarantined}</div>
                    <div className="text-xl font-bold text-red-700">{batch.quantityQuarantined}</div>
                    <div className="text-[10px] text-slate-400">
                      {quarantineEntries.length} event(s)
                    </div>
                  </div>
                  <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
                    <div className="text-[11px] text-teal-800">{t.trace.vendorStockLeft}</div>
                    <div className="text-xl font-extrabold text-[#0F766E]">{stockLeft}</div>
                    <div className="text-[10px] text-teal-700">
                      Exp {formatDisplayDate(batch.expiryDate)}
                    </div>
                  </div>
                </div>

                {/* Suppliers Breakdown */}
                <div className="border-t border-slate-100 p-4 sm:p-5">
                  <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                    <Truck className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                    <span>{t.trace.suppliersReceived}</span>
                  </h3>
                  {supplierBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-500">{t.trace.noSuppliersYet}</p>
                  ) : (
                    <div className="space-y-2">
                      {supplierBreakdown.map((sup) => (
                        <div
                          key={sup.supplierId}
                          className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {sup.supplierName}
                              </span>
                              {sup.notified && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3 w-3" /> {t.alerts.notified}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {sup.city} • {sup.phone} • Invoices:{' '}
                              <span className="font-mono text-slate-700">
                                {sup.invoices.join(', ')}
                              </span>
                            </div>
                          </div>
                          <div className="text-left sm:text-right">
                            <div className="text-base font-extrabold text-slate-900">
                              {sup.quantitySent} {t.common.units}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Last: {formatDisplayDate(sup.lastSaleDate)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Receipts & Quarantine */}
                <div className="grid grid-cols-1 gap-4 border-t border-slate-100 p-4 sm:grid-cols-2 sm:p-5">
                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                      Receipts ({receipts.length})
                    </h3>
                    <div className="space-y-1.5 text-xs">
                      {receipts.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2"
                        >
                          <span className="text-slate-700">
                            {formatDisplayDate(r.receivedDate)} ({r.method})
                          </span>
                          <span className="font-bold text-slate-900">+{r.quantityReceived}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                      <ShieldAlert className="h-3.5 w-3.5 text-red-600" />
                      <span>
                        {t.trace.quarantineHistory} ({quarantineEntries.length})
                      </span>
                    </h3>
                    {quarantineEntries.length === 0 ? (
                      <p className="text-xs text-slate-500">No quarantine events logged.</p>
                    ) : (
                      <div className="space-y-1.5 text-xs">
                        {quarantineEntries.map((qe) => (
                          <div
                            key={qe.id}
                            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-900"
                          >
                            <div className="flex justify-between font-semibold">
                              <span>{qe.quantity} units quarantined</span>
                              <span>{formatDisplayDate(qe.quarantinedAt.slice(0, 10))}</span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-red-800">{qe.reason}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
