import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { useVendor } from '../context/VendorContext.tsx';
import { useI18n } from '../i18n/index.ts';
import type { Language } from '../types/index.ts';
import { VendorServiceError } from '../services/vendorService.ts';
import { DemoBadge, ErrorBanner } from '../components/ui/index.tsx';

export const LoginPage: React.FC = () => {
  const { db, login } = useVendor();
  const { t, language, setLanguage } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from ?? '/dashboard';

  const [email, setEmail] = useState(db.vendor.email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (db.isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      login(email, password);
      navigate(fromPath, { replace: true });
    } catch (err) {
      setError(err instanceof VendorServiceError ? err.message : 'Login failed.');
    }
  };

  const fillDemo = () => {
    setEmail(db.vendor.email);
    setPassword(db.vendor.passwordDemo);
    setError(null);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F9FC] px-4 py-8">
      <div className="mb-4 flex items-center gap-2">
        {(['en', 'hi', 'mr'] as Language[]).map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              language === code
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {code === 'en' ? 'English' : code === 'hi' ? 'हिन्दी' : 'मराठी'}
          </button>
        ))}
      </div>

      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-sm">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900">{t.login.title}</h1>
              <DemoBadge />
            </div>
            <p className="text-xs font-medium text-slate-500">{t.appName}</p>
          </div>
        </div>

        <p className="mb-5 text-xs text-slate-600">{t.login.subtitle}</p>

        {error && (
          <div className="mb-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-slate-700">
              {t.login.email}
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-slate-700">
              {t.login.password}
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Demo@1234"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#0F766E] py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0D5F59]"
          >
            {t.login.signIn}
          </button>
        </form>

        <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-blue-900">{t.login.demoCredentials}</span>
            <button
              type="button"
              onClick={fillDemo}
              className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3B82F6] border border-blue-200 hover:bg-blue-100"
            >
              {t.login.useDemo}
            </button>
          </div>
          <div className="mt-2 space-y-0.5 font-mono text-[11px] text-slate-700">
            <div>Email: {db.vendor.email}</div>
            <div>Password: {db.vendor.passwordDemo}</div>
            <div className="pt-1 font-sans text-slate-600">
              {db.company.name} • {db.vendor.region}
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-slate-500">{t.login.regionNotice}</p>
      </div>
      <p className="mt-4 max-w-md text-center text-[11px] text-slate-400">{t.login.footerNote}</p>
    </div>
  );
};
