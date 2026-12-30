import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpDown,
  ExternalLink,
  GitBranch,
  Package,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import { getStockLeft, NOT_LISTED_MESSAGE, type Batch } from '../types/index.ts';
import { daysUntilDate, formatDisplayDate } from '../utils/dateParser.ts';
import { getAllergyFlagsForComposition } from '../data/allergyFlags.ts';
import { vendorService, VendorServiceError } from '../services/vendorService.ts';
import {
  DemoBadge,
  EmptyState,
  ExpiryBadge,
  Modal,
  PageHeader,
  ReadAloudButton,
  VerdictBadge,
} from '../components/ui/index.tsx';

type SortKey = 'expiryAsc' | 'expiryDesc' | 'medicineAsc' | 'stockDesc' | 'stockAsc' | 'receivedDesc';

export const InventoryPage: React.FC = () => {
  const { db, quarantineBatch, pushToast } = useVendor();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialFilter = searchParams.get('filter') ?? 'ALL';
  const initialSearch = searchParams.get('search') ?? '';

  const [query, setQuery] = useState(initialSearch);
  const [filter, setFilter] = useState(initialFilter);
  const [sortBy, setSortBy] = useState<SortKey>('expiryAsc');
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);

  const filteredBatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const expWindow = db.settings.expiryThresholds.days90;
    const lowStock = db.settings.lowStockThreshold;

    let list = db.batches.filter((b) => {
      const left = getStockLeft(b);
      const daysLeft = daysUntilDate(b.expiryDate);

      if (q) {
        const hay = `${b.medicineName} ${b.composition} ${b.manufacturer} ${b.batchNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (filter === 'MATCH') return b.checkStatus === 'MATCH';
      if (filter === 'NEAR MATCH') return b.checkStatus === 'NEAR MATCH';
      if (filter === 'NOT LISTED') return b.checkStatus === 'NOT LISTED';
      if (filter === 'in_stock') return left > 0;
      if (filter === 'expiring') return left > 0 && daysLeft >= 0 && daysLeft <= expWindow;
      if (filter === 'expired') return daysLeft < 0;
      if (filter === 'low_stock') return left > 0 && left < lowStock;
      return true;
    });

    list = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'expiryAsc':
          return a.expiryDate.localeCompare(b.expiryDate);
        case 'expiryDesc':
          return b.expiryDate.localeCompare(a.expiryDate);
        case 'medicineAsc':
          return a.medicineName.localeCompare(b.medicineName);
        case 'stockDesc':
          return getStockLeft(b) - getStockLeft(a);
        case 'stockAsc':
          return getStockLeft(a) - getStockLeft(b);
        case 'receivedDesc':
          return b.receivedDate.localeCompare(a.receivedDate);
        default:
          return 0;
      }
    });

    return list;
  }, [db.batches, db.settings, query, filter, sortBy]);

  const handleFilterChange = (val: string) => {
    setFilter(val);
    const next = new URLSearchParams(searchParams);
    if (val === 'ALL') next.delete('filter');
    else next.set('filter', val);
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setQuery('');
    handleFilterChange('ALL');
    setSearchParams({}, { replace: true });
  };

  const handleQuarantineAll = (batch: Batch) => {
    try {
      quarantineBatch(batch.id, undefined, `Manual quarantine from inventory (${batch.checkStatus})`, batch.matchedAlertId);
      pushToast('warning', `Quarantined remaining stock for ${batch.batchNumber}.`);
      const updated = vendorService.getDatabase().batches.find((b) => b.id === batch.id) ?? null;
      setSelectedBatch(updated);
    } catch (err) {
      pushToast('error', err instanceof VendorServiceError ? err.message : 'Unable to quarantine stock.');
    }
  };

  const selectedAllergyFlags = useMemo(
    () => (selectedBatch ? getAllergyFlagsForComposition(selectedBatch.composition) : []),
    [selectedBatch]
  );

  const selectedAlternatives = useMemo(
    () => (selectedBatch ? vendorService.getSameCompositionBatches(db, selectedBatch) : []),
    [db, selectedBatch]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.inventory.title}
        subtitle={t.inventory.subtitle}
        actions={
          <Link
            to="/scan"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0D5F59]"
          >
            <Package className="h-4 w-4" aria-hidden="true" />
            <span>{t.nav.scan}</span>
          </Link>
        }
      />

      {/* Search / Filter / Sort Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-4">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.inventory.searchPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={filter}
              onChange={(e) => handleFilterChange(e.target.value)}
              aria-label={t.inventory.filterStatus}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="ALL">{t.inventory.filterAll}</option>
              <option value="MATCH">{t.inventory.filterMatch}</option>
              <option value="NEAR MATCH">{t.inventory.filterNearMatch}</option>
              <option value="NOT LISTED">{t.inventory.filterNotListed}</option>
              <option value="in_stock">{t.dashboard.cards.unitsInStock}</option>
              <option value="expiring">{t.inventory.filterExpiring}</option>
              <option value="expired">{t.inventory.filterExpired}</option>
              <option value="low_stock">{t.inventory.filterLowStock}</option>
            </select>
          </div>

          <div className="relative md:col-span-3">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label={t.inventory.sortBy}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="expiryAsc">Expiry (earliest first)</option>
              <option value="expiryDesc">Expiry (latest first)</option>
              <option value="medicineAsc">Medicine (A–Z)</option>
              <option value="stockDesc">Stock left (high–low)</option>
              <option value="stockAsc">Stock left (low–high)</option>
              <option value="receivedDesc">Received (newest)</option>
            </select>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-800">{filteredBatches.length}</strong> of {db.batches.length} batches
          </span>
          {(query || filter !== 'ALL') && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-semibold text-[#0F766E] hover:underline"
            >
              {t.common.resetFilters}
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {filteredBatches.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title={t.common.noResults}
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white"
            >
              {t.common.resetFilters}
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">{t.common.medicine}</th>
                    <th className="px-3 py-3">{t.common.batch}</th>
                    <th className="px-3 py-3">{t.common.mfgDate}</th>
                    <th className="px-3 py-3">{t.common.expiry}</th>
                    <th className="px-3 py-3 text-right">{t.common.received}</th>
                    <th className="px-3 py-3 text-right">{t.common.stockLeft}</th>
                    <th className="px-3 py-3">{t.common.receivedDate}</th>
                    <th className="px-4 py-3">{t.common.status}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBatches.map((batch) => {
                    const left = getStockLeft(batch);
                    const daysLeft = daysUntilDate(batch.expiryDate);
                    const isLow = left > 0 && left < db.settings.lowStockThreshold;
                    return (
                      <tr
                        key={batch.id}
                        onClick={() => setSelectedBatch(batch)}
                        className="cursor-pointer transition hover:bg-teal-50/40"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{batch.medicineName}</div>
                          <div className="max-w-[240px] truncate text-[11px] text-slate-500">
                            {batch.composition}
                          </div>
                          <div className="text-[11px] text-slate-400">{batch.manufacturer}</div>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs font-bold text-slate-800">
                          {batch.batchNumber}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                          {formatDisplayDate(batch.mfgDate)}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="text-slate-800">{formatDisplayDate(batch.expiryDate)}</div>
                          <div className="mt-0.5">
                            <ExpiryBadge daysLeft={daysLeft} />
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-medium text-slate-700">
                          {batch.quantityReceived.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="font-bold text-slate-900">{left.toLocaleString('en-IN')}</div>
                          {isLow && (
                            <span className="text-[10px] font-semibold text-amber-700">
                              {t.common.lowStock}
                            </span>
                          )}
                          {batch.quantityQuarantined > 0 && (
                            <div className="text-[10px] font-medium text-red-700">
                              {batch.quantityQuarantined} q.
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                          {formatDisplayDate(batch.receivedDate)}
                        </td>
                        <td className="px-4 py-3">
                          <VerdictBadge verdict={batch.checkStatus} compact />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards (380px safe, zero horizontal overflow) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredBatches.map((batch) => {
              const left = getStockLeft(batch);
              const daysLeft = daysUntilDate(batch.expiryDate);
              return (
                <button
                  key={batch.id}
                  type="button"
                  onClick={() => setSelectedBatch(batch)}
                  className="w-full rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition active:scale-[0.99]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900">{batch.medicineName}</div>
                      <div className="truncate text-[11px] text-slate-500">{batch.composition}</div>
                    </div>
                    <VerdictBadge verdict={batch.checkStatus} compact />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-800">
                      {batch.batchNumber}
                    </span>
                    <ExpiryBadge daysLeft={daysLeft} />
                    {left > 0 && left < db.settings.lowStockThreshold && (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                        {t.common.lowStock}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                    <div>
                      <div className="text-slate-400">{t.common.expiry}</div>
                      <div className="font-semibold text-slate-800">{formatDisplayDate(batch.expiryDate)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">{t.common.received}</div>
                      <div className="font-semibold text-slate-800">{batch.quantityReceived}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">{t.common.stockLeft}</div>
                      <div className="font-bold text-[#0F766E]">{left}</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Batch Detail Modal with Allergy Flags & Same-Composition Alternatives */}
      <Modal
        open={Boolean(selectedBatch)}
        onClose={() => setSelectedBatch(null)}
        title={selectedBatch ? `${selectedBatch.medicineName} — ${selectedBatch.batchNumber}` : ''}
        subtitle={selectedBatch ? `${selectedBatch.manufacturer} • ${selectedBatch.composition}` : ''}
      >
        {selectedBatch && (() => {
          const left = getStockLeft(selectedBatch);
          const daysLeft = daysUntilDate(selectedBatch.expiryDate);
          const verdictText =
            selectedBatch.checkStatus === 'NOT LISTED'
              ? NOT_LISTED_MESSAGE
              : selectedBatch.checkStatus === 'NEAR MATCH'
                ? selectedBatch.nearMatchReason ?? t.alerts.nearMatchNotice
                : db.alerts.find((a) => a.id === selectedBatch.matchedAlertId)?.reason ??
                  'Matched regulatory alert list.';

          return (
            <div className="space-y-4">
              {/* Verdict Box */}
              <div
                className={`rounded-xl border p-3.5 ${
                  selectedBatch.checkStatus === 'MATCH'
                    ? 'border-red-200 bg-red-50'
                    : selectedBatch.checkStatus === 'NEAR MATCH'
                      ? 'border-amber-200 bg-amber-50'
                      : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <VerdictBadge verdict={selectedBatch.checkStatus} />
                    <ExpiryBadge daysLeft={daysLeft} />
                  </div>
                  <ReadAloudButton
                    text={`${selectedBatch.medicineName}, batch ${selectedBatch.batchNumber}. Verdict: ${selectedBatch.checkStatus}. ${
                      selectedBatch.checkStatus === 'NOT LISTED' ? t.notListedDisclaimer : verdictText
                    }`}
                  />
                </div>
                <p className="mt-2 text-xs font-medium text-slate-800">
                  {selectedBatch.checkStatus === 'NOT LISTED' ? t.notListedDisclaimer : verdictText}
                </p>
              </div>

              {/* Stock Breakdown */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500">{t.common.received}</div>
                  <div className="mt-0.5 text-lg font-bold text-slate-900">
                    {selectedBatch.quantityReceived}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500">{t.common.sold}</div>
                  <div className="mt-0.5 text-lg font-bold text-slate-900">
                    {selectedBatch.quantitySold}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500">{t.common.quarantined}</div>
                  <div className="mt-0.5 text-lg font-bold text-red-700">
                    {selectedBatch.quantityQuarantined}
                  </div>
                </div>
                <div className="rounded-xl border border-teal-200 bg-teal-50 p-3">
                  <div className="text-[11px] text-teal-800">{t.common.stockLeft}</div>
                  <div className="mt-0.5 text-lg font-extrabold text-[#0F766E]">{left}</div>
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs">
                <div>
                  <div className="text-slate-500">{t.common.mfgDate}</div>
                  <div className="font-semibold text-slate-800">{formatDisplayDate(selectedBatch.mfgDate)}</div>
                </div>
                <div>
                  <div className="text-slate-500">{t.common.expiry}</div>
                  <div className="font-semibold text-slate-800">{formatDisplayDate(selectedBatch.expiryDate)}</div>
                </div>
                <div>
                  <div className="text-slate-500">{t.common.receivedDate}</div>
                  <div className="font-semibold text-slate-800">{formatDisplayDate(selectedBatch.receivedDate)}</div>
                </div>
              </div>

              {/* Sourced Allergy & Ingredient Flags */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <span>{t.inventory.allergyFlags}</span>
                  </h3>
                  <DemoBadge />
                </div>
                {selectedAllergyFlags.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.inventory.noAllergyFlags}</p>
                ) : (
                  <div className="space-y-2">
                    {selectedAllergyFlags.map((flag) => (
                      <div key={flag.id} className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-bold text-amber-900">{flag.title}</span>
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            {flag.flagType}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700">{flag.summary}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span>
                            {t.common.source}: {flag.sourceName} ({flag.sourceRef}, {flag.sourceDate})
                          </span>
                          <a
                            href={flag.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 font-semibold text-[#3B82F6] hover:underline"
                          >
                            Ref <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Same-Composition Alternatives from Inventory */}
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Sparkles className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                    <span>{t.inventory.sameComposition}</span>
                  </h3>
                  <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                    {t.confirmPharmacist}
                  </span>
                </div>
                {selectedAlternatives.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.inventory.noAlternatives}</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedAlternatives.map((alt) => (
                      <div
                        key={alt.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{alt.medicineName}</span>{' '}
                          <span className="font-mono text-slate-600">({alt.batchNumber})</span>
                          <div className="text-[11px] text-slate-500">
                            Exp: {formatDisplayDate(alt.expiryDate)} • {getStockLeft(alt)} {t.common.units}
                          </div>
                        </div>
                        <VerdictBadge verdict={alt.checkStatus} compact />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                <Link
                  to={`/trace?batch=${encodeURIComponent(selectedBatch.batchNumber)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>{t.inventory.checkTrace}</span>
                </Link>
                {selectedBatch.checkStatus !== 'MATCH' && daysLeft >= 0 && left > 0 && (
                  <Link
                    to={`/sales?batchId=${encodeURIComponent(selectedBatch.id)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0D5F59]"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>{t.inventory.recordSale}</span>
                  </Link>
                )}
                {left > 0 && (
                  <button
                    type="button"
                    onClick={() => handleQuarantineAll(selectedBatch)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>{t.inventory.quarantineRemaining}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
