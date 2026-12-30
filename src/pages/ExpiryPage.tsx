import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, GitBranch, ShieldAlert, Settings } from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import { vendorService } from '../services/vendorService.ts';
import { formatDisplayDate } from '../utils/dateParser.ts';
import { ExpiryBadge, PageHeader, VerdictBadge } from '../components/ui/index.tsx';

export const ExpiryPage: React.FC = () => {
  const { db } = useVendor();
  const { t } = useI18n();
  const [includeZero, setIncludeZero] = useState(false);

  const groups = useMemo(
    () => vendorService.getExpiryGroups(db, includeZero),
    [db, includeZero]
  );

  const th = db.settings.expiryThresholds;

  const sections = [
    {
      key: 'expired',
      title: t.expiry.expired,
      items: groups.expired,
      borderCls: 'border-red-200 bg-red-50/40',
      headerCls: 'text-red-800',
    },
    {
      key: 'within7',
      title: `${t.expiry.within7} (≤ ${th.days7}d)`,
      items: groups.within7,
      borderCls: 'border-red-200 bg-red-50/20',
      headerCls: 'text-red-700',
    },
    {
      key: 'within30',
      title: `${t.expiry.within30} (${th.days7 + 1}–${th.days30}d)`,
      items: groups.within30,
      borderCls: 'border-amber-200 bg-amber-50/40',
      headerCls: 'text-amber-900',
    },
    {
      key: 'within60',
      title: `${t.expiry.within60} (${th.days30 + 1}–${th.days60}d)`,
      items: groups.within60,
      borderCls: 'border-amber-200 bg-amber-50/20',
      headerCls: 'text-amber-800',
    },
    {
      key: 'within90',
      title: `${t.expiry.within90} (${th.days60 + 1}–${th.days90}d)`,
      items: groups.within90,
      borderCls: 'border-slate-200 bg-white',
      headerCls: 'text-slate-800',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.expiry.title}
        subtitle={t.expiry.subtitle}
        actions={
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit thresholds ({th.days7}/{th.days30}/{th.days60}/{th.days90}d)</span>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={includeZero}
            onChange={(e) => setIncludeZero(e.target.checked)}
            className="rounded border-slate-300 text-[#0F766E]"
          />
          <span>{t.expiry.includeZero}</span>
        </label>
        <span className="text-slate-500">
          Total flagged:{' '}
          <strong className="text-slate-900">
            {sections.reduce((acc, s) => acc + s.items.length, 0)}
          </strong>{' '}
          batches
        </span>
      </div>

      <div className="space-y-4">
        {sections.map((section) => (
          <section
            key={section.key}
            className={`rounded-2xl border p-4 shadow-xs ${section.borderCls}`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className={`flex items-center gap-2 text-sm font-bold ${section.headerCls}`}>
                {section.key === 'expired' ? (
                  <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{section.title}</span>
              </h2>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-800 border border-slate-200">
                {section.items.length}
              </span>
            </div>

            {section.items.length === 0 ? (
              <p className="text-xs text-slate-500">{t.expiry.emptyWindow}</p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {section.items.map(({ batch, daysLeft, stockLeft }) => (
                  <div
                    key={batch.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">
                          {batch.medicineName}
                        </div>
                        <div className="font-mono text-[11px] font-semibold text-slate-600">
                          {batch.batchNumber}
                        </div>
                      </div>
                      <VerdictBadge verdict={batch.checkStatus} compact />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <ExpiryBadge daysLeft={daysLeft} />
                        <span className="text-slate-600">
                          Exp: <strong>{formatDisplayDate(batch.expiryDate)}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{stockLeft} left</span>
                        <Link
                          to={`/trace?batch=${encodeURIComponent(batch.batchNumber)}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline"
                        >
                          <GitBranch className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
