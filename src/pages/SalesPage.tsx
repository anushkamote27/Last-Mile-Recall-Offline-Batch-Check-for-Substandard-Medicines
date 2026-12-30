import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, GitBranch, ShieldAlert, ShoppingBag } from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import { getStockLeft } from '../types/index.ts';
import { formatDisplayDate, isExpired, todayIso } from '../utils/dateParser.ts';
import { VendorServiceError } from '../services/vendorService.ts';
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  VerdictBadge,
} from '../components/ui/index.tsx';

export const SalesPage: React.FC = () => {
  const { db, recordSale, pushToast } = useVendor();
  const { t } = useI18n();
  const [searchParams] = useSearchParams();

  const [supplierId, setSupplierId] = useState(db.suppliers[0]?.id ?? '');
  const [batchId, setBatchId] = useState(searchParams.get('batchId') ?? '');
  const [quantity, setQuantity] = useState('50');
  const [saleDate, setSaleDate] = useState(todayIso());
  const [invoiceNumber, setInvoiceNumber] = useState(
    `INV-${new Date().getFullYear()}-${String(db.sales.length + 501)}`
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedBatch = useMemo(
    () => db.batches.find((b) => b.id === batchId) ?? null,
    [db.batches, batchId]
  );

  const batchBlockReason = useMemo(() => {
    if (!selectedBatch) return null;
    if (selectedBatch.checkStatus === 'MATCH') return t.sales.blockedMatch;
    if (isExpired(selectedBatch.expiryDate)) return t.sales.blockedExpired;
    const left = getStockLeft(selectedBatch);
    if (left <= 0) return 'Blocked: No remaining stock left for this batch.';
    const qtyNum = Number(quantity);
    if (Number.isFinite(qtyNum) && qtyNum > left) {
      return `${t.sales.blockedStock} (${left} ${t.common.units} left).`;
    }
    return null;
  }, [selectedBatch, quantity, t]);

  const sortedBatches = useMemo(
    () => [...db.batches].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)),
    [db.batches]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!batchId) {
      setError('Select a batch before recording a sale.');
      return;
    }
    try {
      const res = recordSale({
        supplierId,
        batchId,
        quantity: Number(quantity),
        saleDate,
        invoiceNumber,
        notes,
      });
      setSuccessMsg(
        `Sale recorded: ${res.sale.quantity} units of ${res.sale.medicineName} (${res.sale.batchNumber}) to ${res.sale.supplierName} — ${res.sale.invoiceNumber}.`
      );
      pushToast('success', `Recorded sale ${res.sale.invoiceNumber}`);
      setInvoiceNumber(`INV-${new Date().getFullYear()}-${String(res.db.sales.length + 501)}`);
      setNotes('');
    } catch (err) {
      setError(err instanceof VendorServiceError ? err.message : 'Unable to record sale.');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader title={t.sales.title} subtitle={t.sales.subtitle} />

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
      >
        <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
          <ShoppingBag className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
          <span>{t.sales.newSale}</span>
        </h2>

        {error && (
          <div className="mb-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="sale-supplier">
              {t.sales.selectSupplier} *
            </label>
            <select
              id="sale-supplier"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              {db.suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name} ({sup.city})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="sale-batch">
              {t.sales.selectBatch} *
            </label>
            <select
              id="sale-batch"
              value={batchId}
              onChange={(e) => {
                setBatchId(e.target.value);
                setError(null);
              }}
              required
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="">Choose batch (sorted earliest expiry first)...</option>
              {sortedBatches.map((b) => {
                const left = getStockLeft(b);
                const exp = isExpired(b.expiryDate);
                const tag =
                  b.checkStatus === 'MATCH'
                    ? ' [BLOCKED: CDSCO MATCH]'
                    : exp
                      ? ' [BLOCKED: EXPIRED]'
                      : b.checkStatus === 'NEAR MATCH'
                        ? ' [NEAR MATCH]'
                        : '';
                return (
                  <option key={b.id} value={b.id}>
                    {b.medicineName} — {b.batchNumber} | Exp {formatDisplayDate(b.expiryDate)} | {left} left{tag}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="sale-qty">
              {t.common.quantity} *
            </label>
            <input
              id="sale-qty"
              type="number"
              min={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
            {selectedBatch && (
              <p className="mt-1 text-[11px] text-slate-500">
                {t.common.stockLeft}: <strong>{getStockLeft(selectedBatch)}</strong> {t.common.units}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="sale-date">
              {t.sales.saleDate} *
            </label>
            <input
              id="sale-date"
              type="date"
              required
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="sale-invoice">
              {t.sales.invoiceNumber} *
            </label>
            <input
              id="sale-invoice"
              type="text"
              required
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Live block or near-match feedback */}
        {selectedBatch && (
          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span>{t.common.status}:</span>
              <VerdictBadge verdict={selectedBatch.checkStatus} compact />
              <span>• Exp: {formatDisplayDate(selectedBatch.expiryDate)}</span>
              <span>• {getStockLeft(selectedBatch)} left</span>
            </div>

            {batchBlockReason && (
              <div
                className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800"
                role="alert"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <span>{batchBlockReason}</span>
              </div>
            )}

            {!batchBlockReason && selectedBatch.checkStatus === 'NEAR MATCH' && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{t.sales.nearMatchWarning}</span>
              </div>
            )}
          </div>
        )}

        <div className="mt-3">
          <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="sale-notes">
            Notes (optional)
          </label>
          <input
            id="sale-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Dispatch vehicle, transport ref..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-4">
          <button
            type="submit"
            disabled={Boolean(batchBlockReason)}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition ${
              batchBlockReason
                ? 'cursor-not-allowed bg-slate-300'
                : 'bg-[#0F766E] shadow-xs hover:bg-[#0D5F59]'
            }`}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>{t.sales.submitSale}</span>
          </button>
        </div>
      </form>

      {/* Sales List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <h2 className="mb-3 text-sm font-bold text-slate-900">
          {t.sales.salesList} ({db.sales.length})
        </h2>

        {db.sales.length === 0 ? (
          <EmptyState title={t.sales.noSales} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">{t.sales.invoiceNumber}</th>
                  <th className="px-3 py-2.5">{t.common.date}</th>
                  <th className="px-3 py-2.5">{t.common.supplier}</th>
                  <th className="px-3 py-2.5">{t.common.medicine}</th>
                  <th className="px-3 py-2.5">{t.common.batch}</th>
                  <th className="px-3 py-2.5 text-right">{t.common.quantity}</th>
                  <th className="px-3 py-2.5">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                      {sale.invoiceNumber}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">
                      {formatDisplayDate(sale.saleDate)}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-800">{sale.supplierName}</td>
                    <td className="px-3 py-2.5 text-slate-700">{sale.medicineName}</td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                      {sale.batchNumber}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                      {sale.quantity.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5">
                      <Link
                        to={`/trace?batch=${encodeURIComponent(sale.batchNumber)}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        <span>Trace</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
