import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Clock,
  GitBranch,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useVendor } from '../../context/VendorContext.tsx';
import { useI18n } from '../../i18n/index.ts';
import type { Language } from '../../types/index.ts';
import { DemoBadge, ToastContainer } from '../ui/index.tsx';

export const AppShell: React.FC = () => {
  const { db, unreadNotificationsCount, pendingRequestsCount, cdscoMatchCount, logout } =
    useVendor();
  const { t, language, setLanguage } = useI18n();
  const [moreOpen, setMoreOpen] = useState(false);
  const navigate = useNavigate();

  const navItems = [
    { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/inventory', label: t.nav.inventory, icon: Package },
    { to: '/scan', label: t.nav.scan, icon: ScanLine },
    { to: '/sales', label: t.nav.sales, icon: ShoppingBag },
    { to: '/trace', label: t.nav.trace, icon: GitBranch },
    {
      to: '/requests',
      label: t.nav.requests,
      icon: Inbox,
      badge: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
      badgeTone: 'blue' as const,
    },
    {
      to: '/alerts',
      label: t.nav.alerts,
      icon: Bell,
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : cdscoMatchCount > 0 ? cdscoMatchCount : undefined,
      badgeTone: 'red' as const,
    },
    { to: '/expiry', label: t.nav.expiry, icon: Clock },
    { to: '/settings', label: t.nav.historySettings, icon: History },
    { to: '/profile', label: t.nav.profile, icon: User },
  ];

  const mobilePrimary = navItems.slice(0, 4);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const langOptions: Array<{ code: Language; short: string }> = [
    { code: 'en', short: 'EN' },
    { code: 'hi', short: 'हिं' },
    { code: 'mr', short: 'मरा' },
  ];

  return (
    <div className="flex min-h-screen w-full bg-[#F7F9FC] text-[#1E293B]">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-5 py-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">{t.portalLabel}</div>
            <div className="truncate text-[11px] text-slate-500">{db.company.name}</div>
          </div>
        </div>

        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-medium text-slate-600">{db.vendor.region}</span>
            <DemoBadge />
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-teal-50 hover:text-[#0F766E]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? 'bg-white/25 text-white'
                            : item.badgeTone === 'red'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-800">
              {db.vendor.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-slate-900">{db.vendor.name}</div>
              <div className="truncate text-[10px] text-slate-500">{db.vendor.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.nav.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2.5 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0F766E] text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-slate-900">{t.portalLabel}</div>
              <div className="truncate text-[10px] text-slate-500">{db.company.name}</div>
            </div>
          </div>

          <div className="hidden min-w-0 items-center gap-2 text-xs text-slate-500 lg:flex">
            <span className="font-semibold text-slate-800">{t.appName}</span>
            <span>•</span>
            <span className="truncate">{t.demoBanner}</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Language Switcher */}
            <div
              className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
              role="group"
              aria-label={t.history.languageLabel}
            >
              {langOptions.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition sm:px-2 ${
                    language === opt.code
                      ? 'bg-[#0F766E] text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.short}
                </button>
              ))}
            </div>

            <NavLink
              to="/alerts?tab=notifications"
              className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
              aria-label={t.nav.alerts}
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="no-print pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white px-1 pt-1.5 shadow-[0_-2px_10px_rgba(15,23,42,0.06)] lg:hidden"
        aria-label="Mobile navigation"
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-medium transition ${
                  isActive ? 'text-[#0F766E]' : 'text-slate-500 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-medium transition ${
            moreOpen ? 'text-[#0F766E]' : 'text-slate-500 hover:text-slate-900'
          }`}
          aria-label={t.nav.more}
        >
          <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="max-w-full truncate">{t.nav.more}</span>
          {(unreadNotificationsCount > 0 || pendingRequestsCount > 0) && (
            <span className="absolute right-3 top-1 h-2 w-2 rounded-full bg-red-600" />
          )}
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/40 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="pb-safe w-full rounded-t-2xl bg-white p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">{t.nav.more}</span>
                <DemoBadge />
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {navItems.slice(4).map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        isActive
                          ? 'border-teal-600 bg-teal-50 text-[#0F766E]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          item.badgeTone === 'red'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                handleLogout();
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.nav.logout}</span>
            </button>
          </div>
        </div>
      )}

      <ToastContainer />
    </div>
  );
};
