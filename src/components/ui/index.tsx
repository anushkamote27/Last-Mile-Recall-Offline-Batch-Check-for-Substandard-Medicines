import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  HelpCircle,
  Loader2,
  ShieldAlert,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { BatchCheckVerdict, SupplierRequestStatus } from '../../types/index.ts';
import { useI18n } from '../../i18n/index.ts';
import { speakText, stopSpeaking } from '../../utils/speech.ts';
import { useVendor } from '../../context/VendorContext.tsx';

export const DemoBadge: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-blue-700 ${className}`}
    >
      <Database className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t.demoData}</span>
    </span>
  );
};

/**
 * STRICT VERDICT BADGE
 * Always pairs colour + icon + text label.
 * Red = MATCH, Amber = NEAR MATCH, Slate = NOT LISTED (NEVER green!).
 */
export const VerdictBadge: React.FC<{ verdict: BatchCheckVerdict; compact?: boolean }> = ({
  verdict,
  compact = false,
}) => {
  const { t } = useI18n();
  if (verdict === 'MATCH') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 font-semibold text-red-700 whitespace-nowrap ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.verdictMatch}</span>
      </span>
    );
  }
  if (verdict === 'NEAR MATCH') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 font-semibold text-amber-800 whitespace-nowrap ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.verdictNearMatch}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 font-semibold text-slate-700 whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t.verdictNotListed}</span>
    </span>
  );
};

export const ExpiryBadge: React.FC<{ daysLeft: number }> = ({ daysLeft }) => {
  const { t } = useI18n();
  if (daysLeft < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 whitespace-nowrap">
        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{t.common.expiredLabel}</span>
      </span>
    );
  }
  if (daysLeft <= 30) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>
          {daysLeft} {t.common.daysLeft}
        </span>
      </span>
    );
  }
  if (daysLeft <= 90) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50/70 px-2 py-0.5 text-[11px] font-medium text-amber-700 whitespace-nowrap">
        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>
          {daysLeft} {t.common.daysLeft}
        </span>
      </span>
    );
  }
  return null;
};

/**
 * Completed action badge — green is ONLY used for completed workflow actions, never safety verdicts.
 */
export const RequestStatusBadge: React.FC<{ status: SupplierRequestStatus }> = ({ status }) => {
  const { t } = useI18n();
  if (status === 'ACCEPTED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.requests.accepted}</span>
      </span>
    );
  }
  if (status === 'PARTIAL') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.requests.partial}</span>
      </span>
    );
  }
  if (status === 'DECLINED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
        <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.requests.declined}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t.requests.pending}</span>
    </span>
  );
};

export const ReadAloudButton: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  const { t, language } = useI18n();
  const [speaking, setSpeaking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const handleToggle = () => {
    setStatusMsg(null);
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const res = speakText(text, language, () => setSpeaking(false));
    if (!res.ok) {
      setSpeaking(false);
      setStatusMsg(res.reason === 'UNSUPPORTED' ? t.common.speechUnsupported : t.common.noVoiceError);
    } else {
      setSpeaking(true);
    }
  };

  return (
    <div className={`inline-flex flex-col items-start gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleToggle}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
        aria-label={speaking ? t.common.stopReading : t.common.readAloud}
      >
        {speaking ? (
          <>
            <Square className="h-3.5 w-3.5 fill-current text-teal-700" aria-hidden="true" />
            <span>{t.common.stopReading}</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>{t.common.readAloud}</span>
          </>
        )}
      </button>
      {statusMsg && (
        <span className="max-w-xs text-[11px] font-medium text-amber-800" role="alert">
          {statusMsg}
        </span>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    {icon && <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-500">{icon}</div>}
    <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
    {description && <p className="mt-1 max-w-md text-xs text-slate-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
      <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
      <span>{label ?? t.common.loading}</span>
    </div>
  );
};

export const ErrorBanner: React.FC<{ message: string; onDismiss?: () => void }> = ({
  message,
  onDismiss,
}) => (
  <div
    className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    role="alert"
  >
    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
    <span className="flex-1">{message}</span>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        className="rounded p-0.5 text-red-600 hover:bg-red-100"
        aria-label="Dismiss error"
      >
        <X className="h-4 w-4" />
      </button>
    )}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidth = 'max-w-2xl' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${maxWidth}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-4 sm:px-6">{children}</div>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useVendor();
  if (!toasts.length) return null;
  return (
    <div className="fixed right-3 bottom-20 z-50 flex max-w-sm flex-col gap-2 lg:bottom-4 lg:right-4">
      {toasts.map((toast) => {
        const cls =
          toast.tone === 'success'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : toast.tone === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-blue-200 bg-blue-50 text-blue-900';
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
              ? ShieldAlert
              : toast.tone === 'warning'
                ? AlertTriangle
                : Database;
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-md ${cls}`}
            role="status"
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        <DemoBadge />
      </div>
      {subtitle && <p className="mt-1 text-xs text-slate-600 sm:text-sm">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);
