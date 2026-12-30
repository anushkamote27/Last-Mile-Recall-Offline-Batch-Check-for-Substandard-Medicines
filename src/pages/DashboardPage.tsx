import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Clock,
  GitBranch,
  Inbox,
  Package,
  ScanLine,
  ShieldAlert,
  ShoppingBag,
} from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import { getStockLeft } from '../types/index.ts';
import { daysUntilDate, formatDisplayDate } from '../utils/dateParser.ts';
import { PageHeader, ReadAloudButton } from '../components/ui/index.tsx';

export const DashboardPage: React.FC = () => {
  const { db } = useVendor();
  const { t } = useI18n();

  const stats = useMemo(() => {
    const totalBatches = db.batches.length;
    const unitsInStock = db.batches.reduce((sum, b) => sum + getStockLeft(b), 0);
    const expiringThreshold = db.settings.expiryThresholds.days90;
    const expiringSoon = db.batches.filter((b) => {
      if (getStockLeft(b) <= 0) return false;
      const d = daysUntilDate(b.expiryDate);
      return d >= 0 && d <= expiringThreshold;
    }).length;
    const expiredCount = db.batches.filter(
      (b) => getStockLeft(b) > 0 && daysUntilDate(b.expiryDate) < 0
    ).length;
    const cdscoMatches = db.batches.filter((b) => b.checkStatus === 'MATCH').length;
    const nearMatches = db.batches.filter((b) => b.checkStatus === 'NEAR MATCH').length;
    const pendingRequests = db.requests.filter((r) => r.status === 'PENDING').length;

    return {
      totalBatches,
      unitsInStock,
      expiringSoon,
      expiredCount,
      cdscoMatches,
      nearMatches,
      pendingRequests,
    };
  }, [db]);

  const cards = [
    {
      label: t.dashboard.cards.totalBatches,
      value: stats.totalBatches,
      sub: `${db.medicines.length} medicines`,
      icon: Package,
      to: '/inventory',
      tone: 'border-slate-200 bg-white hover:border-teal-300',
      iconCls: 'bg-teal-50 text-[#0F766E]',
    },
    {
      label: t.dashboard.cards.unitsInStock,
      value: stats.unitsInStock.toLocaleString('en-IN'),
      sub: 'received − sold − quarantined',
      icon: ShoppingBag,
      to: '/inventory?filter=in_stock',
      tone: 'border-slate-200 bg-white hover:border-blue-300',
      iconCls: 'bg-blue-50 text-[#3B82F6]',
    },
    {
      label: t.dashboard.cards.expiringSoon,
      value: stats.expiringSoon,
      sub: `≤ ${db.settings.expiryThresholds.days90}d • ${stats.expiredCount} expired`,
      icon: Clock,
      to: '/expiry',
      tone: stats.expiringSoon > 0 ? 'border-amber-200 bg-amber-50/40 hover:border-amber-400' : 'border-slate-200 bg-white',
      iconCls: 'bg-amber-100 text-amber-800',
    },
    {
      label: t.dashboard.cards.cdscoAlerts,
      value: stats.cdscoMatches,
      sub: `${stats.nearMatches} near match`,
      icon: ShieldAlert,
      to: '/inventory?filter=MATCH',
      tone: stats.cdscoMatches > 0 ? 'border-red-200 bg-red-50/40 hover:border-red-400' : 'border-slate-200 bg-white',
      iconCls: 'bg-red-100 text-red-700',
    },
    {
      label: t.dashboard.cards.pendingRequests,
      value: stats.pendingRequests,
      sub: db.vendor.region,
      icon: Inbox,
      to: '/requests?status=PENDING',
      tone: 'border-slate-200 bg-white hover:border-blue-300',
      iconCls: 'bg-blue-50 text-blue-700',
    },
  ];

  const alertSummarySpeech = `${stats.cdscoMatches} ${t.dashboard.alertBannerTitle}. ${t.dashboard.alertBannerText}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.dashboard.title}
        subtitle={`${db.company.name} • ${db.vendor.region} • ${t.dashboard.subtitle}`}
        actions={
          <Link
            to="/scan"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0D5F59] sm:text-sm"
          >
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            <span>{t.nav.scan}</span>
          </Link>
        }
      />

      {/* Top CDSCO Alert Banner */}
      {stats.cdscoMatches > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-red-900">
                  {t.dashboard.alertBannerTitle} ({stats.cdscoMatches})
                </h2>
                <p className="mt-0.5 text-xs text-red-800">{t.dashboard.alertBannerText}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <ReadAloudButton text={alertSummarySpeech} />
              <Link
                to="/alerts"
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-red-800"
              >
                <span>{t.dashboard.reviewAlerts}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Near Match Advisory Banner */}
      {stats.nearMatches > 0 && (
        <Link
          to="/inventory?filter=NEAR MATCH"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 transition hover:border-amber-300"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span className="font-medium">
              <strong>{stats.nearMatches}</strong> {t.dashboard.nearMatchBanner}
            </span>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        </Link>
      )}

      {/* KPI Cards — Every card opens matching filtered list */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className={`group flex flex-col justify-between rounded-2xl border p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md ${card.tone}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">{card.label}</span>
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconCls}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-extrabold tracking-tight text-slate-900">{card.value}</div>
                <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-slate-500">
                  <span className="truncate">{card.sub}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0F766E]"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions + Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <h2 className="mb-3 text-sm font-bold text-slate-900">{t.dashboard.quickActions}</h2>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1">
            {[
              { to: '/scan', label: t.nav.scan, icon: ScanLine, desc: 'GS1 / QR / OCR / manual' },
              { to: '/sales', label: t.nav.sales, icon: ShoppingBag, desc: 'Dispatch to suppliers' },
              { to: '/trace', label: t.nav.trace, icon: GitBranch, desc: 'See where batches went' },
              { to: '/alerts', label: t.alerts.importTitle, icon: Bell, desc: 'Re-check stock & sales' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 transition hover:border-teal-300 hover:bg-teal-50/60"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#0F766E] shadow-2xs">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-slate-900">{item.label}</div>
                    <div className="truncate text-[11px] text-slate-500">{item.desc}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t.dashboard.recentActivity}</h2>
            <Link to="/settings" className="text-xs font-semibold text-[#0F766E] hover:underline">
              {t.nav.historySettings}
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {db.activities.slice(0, 7).map((act) => {
              const dotCls =
                act.severity === 'danger'
                  ? 'bg-red-500'
                  : act.severity === 'warning'
                    ? 'bg-amber-500'
                    : act.severity === 'done'
                      ? 'bg-emerald-500'
                      : 'bg-blue-500';
              return (
                <Link
                  key={act.id}
                  to={act.path ?? '/dashboard'}
                  className="flex items-start gap-3 py-3 transition hover:bg-slate-50/80 -mx-2 px-2 rounded-lg"
                >
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dotCls}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 sm:text-sm">{act.title}</div>
                    <div className="mt-0.5 text-xs text-slate-600">{act.subtitle}</div>
                  </div>
                  <div className="shrink-0 text-[11px] text-slate-400">
                    {formatDisplayDate(act.timestamp.slice(0, 10))}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
