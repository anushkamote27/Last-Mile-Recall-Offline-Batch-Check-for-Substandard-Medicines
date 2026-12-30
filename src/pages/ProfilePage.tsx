import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, FileText, LogOut, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import { DemoBadge, PageHeader } from '../components/ui/index.tsx';

export const ProfilePage: React.FC = () => {
  const { db, logout } = useVendor();
  const { t } = useI18n();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const fields = [
    { label: t.profile.company, value: db.company.name, icon: Building2 },
    { label: t.profile.region, value: db.vendor.region, icon: MapPin },
    { label: t.profile.depot, value: db.vendor.depotAddress, icon: MapPin },
    { label: t.profile.dlNumber, value: db.vendor.dlNumber, icon: FileText },
    { label: t.profile.gstNumber, value: db.vendor.gstNumber, icon: ShieldCheck },
    { label: t.profile.email, value: db.vendor.email, icon: Mail },
    { label: t.profile.phone, value: db.vendor.phone, icon: Phone },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title={t.profile.title} subtitle={t.profile.subtitle} />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0F766E] text-lg font-extrabold text-white shadow-sm">
              {db.vendor.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">{db.vendor.name}</h2>
                <DemoBadge />
              </div>
              <p className="text-xs font-medium text-[#0F766E]">{t.portalLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t.nav.logout}</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {fields.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.label} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <Icon className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  <span>{f.label}</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 break-words">{f.value}</div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-900">
          {t.login.regionNotice} ({db.suppliers.length} demo suppliers mapped in {db.vendor.region}.)
        </div>
      </div>
    </div>
  );
};
