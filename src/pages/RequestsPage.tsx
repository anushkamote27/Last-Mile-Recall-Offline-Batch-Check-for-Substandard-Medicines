import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Inbox,
  MessageSquare,
  XCircle,
} from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import { getStockLeft, type SupplierRequest } from '../types/index.ts';
import { formatDisplayDate, isExpired } from '../utils/dateParser.ts';
import { VendorServiceError } from '../services/vendorService.ts';
import {
  EmptyState,
  ErrorBanner,
  Modal,
  PageHeader,
  RequestStatusBadge,
  VerdictBadge,
} from '../components/ui/index.tsx';

export const RequestsPage: React.FC = () => {
  const { db, fulfillRequest, declineRequest, replyToRequest, pushToast } = useVendor();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? 'ALL');
  const [activeRequest, setActiveRequest] = useState<SupplierRequest | null>(null);
  const [modalMode, setModalMode] = useState<'accept' | 'decline' | 'reply' | null>(null);
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [replyNote, setReplyNote] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const regionalRequests = useMemo(() => {
    return db.requests
      .filter((r) => r.companyId === db.company.id && r.region === db.vendor.region)
      .filter((r) => (statusFilter === 'ALL' ? true : r.status === statusFilter))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [db.requests, db.company.id, db.vendor.region, statusFilter]);

  // Eligible batches for active request — strictly FEFO (earliest expiry first), excluding MATCH & expired
  const eligibleBatches = useMemo(() => {
    if (!activeRequest) return [];
    return db.batches
      .filter(
        (b) =>
          (b.medicineId === activeRequest.medicineId ||
            b.composition.toLowerCase() === activeRequest.composition.toLowerCase()) &&
          getStockLeft(b) > 0 &&
          b.checkStatus !== 'MATCH' &&
          !isExpired(b.expiryDate)
      )
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }, [db.batches, activeRequest]);

  const openAcceptModal = (req: SupplierRequest) => {
    setActiveRequest(req);
    setModalMode('accept');
    setModalError(null);
    setReplyNote('');

    // Pre-allocate FEFO (earliest expiry first) to save vendor clicks
    const remainingNeeded = Math.max(0, req.requestedQty - req.fulfilledQty);
    const matching = db.batches
      .filter(
        (b) =>
          (b.medicineId === req.medicineId ||
            b.composition.toLowerCase() === req.composition.toLowerCase()) &&
          getStockLeft(b) > 0 &&
          b.checkStatus !== 'MATCH' &&
          !isExpired(b.expiryDate)
      )
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    const pre: Record<string, string> = {};
    let leftToFill = remainingNeeded;
    for (const b of matching) {
      if (leftToFill <= 0) break;
      const take = Math.min(leftToFill, getStockLeft(b));
      pre[b.id] = String(take);
      leftToFill -= take;
    }
    setAllocations(pre);
  };

  const openSimpleModal = (req: SupplierRequest, mode: 'decline' | 'reply') => {
    setActiveRequest(req);
    setModalMode(mode);
    setModalError(null);
    setReplyNote('');
  };

  const handleFilterChange = (val: string) => {
    setStatusFilter(val);
    if (val === 'ALL') setSearchParams({}, { replace: true });
    else setSearchParams({ status: val }, { replace: true });
  };

  const totalAllocated = Object.values(allocations).reduce(
    (sum, v) => sum + (Number(v) > 0 ? Math.round(Number(v)) : 0),
    0
  );

  const handleConfirmAccept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest) return;
    setModalError(null);
    const list = Object.entries(allocations)
      .map(([batchId, val]) => ({ batchId, quantity: Math.round(Number(val) || 0) }))
      .filter((a) => a.quantity > 0);
    try {
      fulfillRequest(activeRequest.id, list, replyNote);
      pushToast('success', `Allocated ${totalAllocated} units for ${activeRequest.requestCode} and created sale.`);
      setModalMode(null);
      setActiveRequest(null);
    } catch (err) {
      setModalError(err instanceof VendorServiceError ? err.message : 'Unable to fulfill request.');
    }
  };

  const handleConfirmSimple = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRequest) return;
    setModalError(null);
    try {
      if (modalMode === 'decline') {
        declineRequest(activeRequest.id, replyNote);
        pushToast('info', `Declined ${activeRequest.requestCode}`);
      } else {
        replyToRequest(activeRequest.id, replyNote);
        pushToast('success', `Sent reply on ${activeRequest.requestCode}`);
      }
      setModalMode(null);
      setActiveRequest(null);
    } catch (err) {
      setModalError(err instanceof VendorServiceError ? err.message : 'Action failed.');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.requests.title}
        subtitle={`${db.company.name} • ${db.vendor.region} — ${t.requests.subtitle}`}
      />

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['ALL', 'PENDING', 'PARTIAL', 'ACCEPTED', 'DECLINED'] as const).map((st) => {
          const active = statusFilter === st;
          const count =
            st === 'ALL'
              ? db.requests.length
              : db.requests.filter((r) => r.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => handleFilterChange(st)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300'
              }`}
            >
              {st === 'ALL'
                ? t.common.all
                : st === 'PENDING'
                  ? t.requests.pending
                  : st === 'ACCEPTED'
                    ? t.requests.accepted
                    : st === 'PARTIAL'
                      ? t.requests.partial
                      : t.requests.declined}{' '}
              ({count})
            </button>
          );
        })}
      </div>

      {regionalRequests.length === 0 ? (
        <EmptyState icon={<Inbox className="h-6 w-6" />} title={t.common.noResults} />
      ) : (
        <div className="space-y-3">
          {regionalRequests.map((req) => {
            const remaining = Math.max(0, req.requestedQty - req.fulfilledQty);
            const canAct = req.status === 'PENDING' || req.status === 'PARTIAL';
            return (
              <div
                key={req.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {req.requestCode}
                      </span>
                      <RequestStatusBadge status={req.status} />
                      {req.urgency === 'URGENT' && (
                        <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          URGENT
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-base font-bold text-slate-900">{req.supplierName}</h2>
                    <p className="text-xs text-slate-600">
                      Requests <strong className="text-slate-900">{req.requestedQty}</strong> units of{' '}
                      <strong className="text-slate-900">{req.medicineName}</strong> ({req.composition})
                    </p>
                    {req.notes && (
                      <p className="mt-1 text-xs italic text-slate-500">“{req.notes}”</p>
                    )}
                    {req.vendorReply && (
                      <p className="mt-1.5 rounded-lg bg-teal-50/70 px-2.5 py-1.5 text-xs text-teal-900">
                        <strong>Reply:</strong> {req.vendorReply}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 text-left sm:text-right">
                    <div className="text-xs text-slate-500">Fulfilled</div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {req.fulfilledQty} / {req.requestedQty}
                    </div>
                    {remaining > 0 && req.status !== 'DECLINED' && (
                      <div className="text-[11px] font-semibold text-amber-700">
                        {remaining} remaining
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  {canAct && (
                    <button
                      type="button"
                      onClick={() => openAcceptModal(req)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D5F59]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.requests.acceptBtn}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openSimpleModal(req, 'reply')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.requests.replyBtn}</span>
                  </button>
                  {canAct && (
                    <button
                      type="button"
                      onClick={() => openSimpleModal(req, 'decline')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.requests.declineBtn}</span>
                    </button>
                  )}
                </div>

                {/* Status History */}
                <details className="mt-3 text-xs">
                  <summary className="cursor-pointer font-semibold text-slate-600 hover:text-slate-900">
                    {t.requests.statusHistory} ({req.history.length})
                  </summary>
                  <ul className="mt-2 space-y-1.5 border-l-2 border-slate-200 pl-3">
                    {req.history.map((h) => (
                      <li key={h.id} className="text-slate-600">
                        <span className="font-semibold text-slate-900">{h.status}</span> — {h.note}{' '}
                        <span className="text-[11px] text-slate-400">
                          ({formatDisplayDate(h.timestamp.slice(0, 10))} • {h.actor})
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            );
          })}
        </div>
      )}

      {/* FEFO Accept / Allocate Modal */}
      <Modal
        open={modalMode === 'accept' && Boolean(activeRequest)}
        onClose={() => setModalMode(null)}
        title={t.requests.allocateTitle}
        subtitle={
          activeRequest
            ? `${activeRequest.requestCode} • ${activeRequest.supplierName} • ${activeRequest.medicineName} (need ${Math.max(0, activeRequest.requestedQty - activeRequest.fulfilledQty)} more)`
            : ''
        }
      >
        {activeRequest && (
          <form onSubmit={handleConfirmAccept} className="space-y-4">
            <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]" aria-hidden="true" />
              <span>{t.requests.fefoNote}</span>
            </div>

            {modalError && <ErrorBanner message={modalError} />}

            {eligibleBatches.length === 0 ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                No eligible unexpired, non-MATCH batches with remaining stock found for this medicine/composition.
              </p>
            ) : (
              <div className="space-y-2.5">
                {eligibleBatches.map((batch, idx) => {
                  const left = getStockLeft(batch);
                  return (
                    <div
                      key={batch.id}
                      className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {idx === 0 && (
                            <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                              FEFO #1
                            </span>
                          )}
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {batch.batchNumber}
                          </span>
                          <VerdictBadge verdict={batch.checkStatus} compact />
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          {batch.medicineName} • Exp: <strong>{formatDisplayDate(batch.expiryDate)}</strong> •{' '}
                          <strong>{left}</strong> {t.common.units} left
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <label htmlFor={`alloc-${batch.id}`} className="text-[11px] text-slate-500">
                          Qty:
                        </label>
                        <input
                          id={`alloc-${batch.id}`}
                          type="number"
                          min={0}
                          max={left}
                          value={allocations[batch.id] ?? ''}
                          onChange={(e) =>
                            setAllocations((prev) => ({ ...prev, [batch.id]: e.target.value }))
                          }
                          placeholder="0"
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-900"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="req-accept-reply">
                Reply note to supplier
              </label>
              <textarea
                id="req-accept-reply"
                rows={2}
                value={replyNote}
                onChange={(e) => setReplyNote(e.target.value)}
                placeholder={t.requests.replyPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <div className="text-xs text-slate-700">
                Total allocating: <strong className="text-base text-[#0F766E]">{totalAllocated}</strong>{' '}
                {t.common.units}{' '}
                {totalAllocated > 0 &&
                  totalAllocated < activeRequest.requestedQty - activeRequest.fulfilledQty && (
                    <span className="text-blue-700">(Partial)</span>
                  )}
              </div>
              <button
                type="submit"
                disabled={totalAllocated <= 0}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white sm:text-sm ${
                  totalAllocated <= 0
                    ? 'cursor-not-allowed bg-slate-300'
                    : 'bg-[#0F766E] hover:bg-[#0D5F59]'
                }`}
              >
                {t.requests.confirmDispatch}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Decline / Reply Modal */}
      <Modal
        open={(modalMode === 'decline' || modalMode === 'reply') && Boolean(activeRequest)}
        onClose={() => setModalMode(null)}
        title={modalMode === 'decline' ? t.requests.declineBtn : t.requests.replyBtn}
        subtitle={activeRequest ? `${activeRequest.requestCode} • ${activeRequest.supplierName}` : ''}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleConfirmSimple} className="space-y-4">
          {modalError && <ErrorBanner message={modalError} />}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="req-simple-reply">
              {modalMode === 'decline' ? 'Reason for declining' : 'Message'}
            </label>
            <textarea
              id="req-simple-reply"
              rows={3}
              required
              value={replyNote}
              onChange={(e) => setReplyNote(e.target.value)}
              placeholder={t.requests.replyPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                modalMode === 'decline' ? 'bg-red-700 hover:bg-red-800' : 'bg-[#0F766E] hover:bg-[#0D5F59]'
              }`}
            >
              {t.common.confirm}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
