import {
  ArrowRight,
  BarChart3,
  Globe2,
  Landmark,
  LockKeyhole,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from './BrandLogo';

interface AuthGateScreenProps {
  authLoading: boolean;
  signingIn: boolean;
  error: string | null;
  theme: 'pastel' | 'dark';
  onToggleTheme: () => void;
  onSignInGoogle: () => Promise<void>;
}

const FEATURE_STEPS = [
  { num: 1, label: 'Private', title: 'Google Sign-In ensures zero business data is visible before login' },
  { num: 2, label: 'Global', title: 'Multi-currency (PKR, USD, EUR, AED, SAR) & VAT/GST tax rules' },
  { num: 3, label: 'PK Banks', title: '47 Pakistani banks with badges, branch codes, and receipt camera' },
  { num: 4, label: 'Analytics', title: 'Real-time Cashbook, Invoices, Reports & Cloud Team Sync' },
];

export function AuthGateScreen({
  authLoading,
  signingIn,
  error,
  theme,
  onToggleTheme,
  onSignInGoogle,
}: AuthGateScreenProps) {
  const [activeNum, setActiveNum] = useState(1);
  const [localError, setLocalError] = useState<string | null>(null);
  const isDark = theme === 'dark';

  const currentStep =
    FEATURE_STEPS.find((s) => s.num === activeNum) ?? FEATURE_STEPS[0];

  const handleSignInClick = async () => {
    setLocalError(null);
    try {
      await onSignInGoogle();
    } catch (err: unknown) {
      setLocalError(
        err instanceof Error ? err.message : 'Google Sign-In could not be completed.'
      );
    }
  };

  const displayError = error || localError;

  return (
    <div className="min-h-screen w-full bg-[#f4f7fb] text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-[460px] flex-col justify-between px-4 pt-4 pb-6 sm:py-6">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="inline-flex min-h-[42px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <BrandLogo size="sm" className="h-6 w-6 rounded-lg shadow-none ring-0" />
            <span className="text-xs font-extrabold tracking-wide text-slate-900 dark:text-white">
              INFINITY LEDGER
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="font-display text-sm font-bold text-slate-700 dark:text-slate-200">
              Sign In
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-blue-700" />
              )}
            </button>
          </div>
        </header>

        {/* Main Deep Fintech Blue Hero Card */}
        <main className="my-4 flex flex-1 flex-col justify-between gap-4">
          <div className="surface-fintech-navy relative flex min-h-[280px] flex-1 flex-col justify-between overflow-hidden rounded-3xl p-6 text-white shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-blue-100">
                <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
                Account Protected
              </span>
              <div className="flex items-center gap-2 text-blue-200/80">
                <Globe2 className="h-4 w-4" aria-hidden="true" />
                <Landmark className="h-4 w-4" aria-hidden="true" />
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>

            <div className="my-4">
              <h1 className="font-display text-2xl font-bold leading-snug text-white">
                Global Business Ledger &amp; Accounting
              </h1>
              <p className="mt-2 text-xs font-medium leading-relaxed text-blue-100/90">
                Parties, Invoices, Quotations, Cashbook, Expenses, Inventory, Analytics,
                and Cloud Team Sync — isolated securely per Google account.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-950/35 p-3 text-center">
              <div>
                <div className="text-[10px] font-medium text-blue-200/80">Currencies</div>
                <div className="font-display text-sm font-bold text-white">10+ Global</div>
              </div>
              <div className="border-x border-white/10">
                <div className="text-[10px] font-medium text-blue-200/80">PK Banks</div>
                <div className="font-display text-sm font-bold text-emerald-300">47 Listed</div>
              </div>
              <div>
                <div className="text-[10px] font-medium text-blue-200/80">Cloud DB</div>
                <div className="font-display text-sm font-bold text-sky-300">Real-Time</div>
              </div>
            </div>
          </div>

          {/* Interactive 4-Step Highlights */}
          <div className="card-elevated rounded-2xl p-4">
            <div className="flex items-center justify-between px-2">
              {FEATURE_STEPS.map((step) => {
                const isActive = step.num === activeNum;
                return (
                  <button
                    key={step.num}
                    type="button"
                    onClick={() => setActiveNum(step.num)}
                    className={`flex flex-col items-center rounded-xl px-2.5 py-1.5 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                        : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                    }`}
                  >
                    <span className="font-display text-xl font-bold tabular-nums leading-none">
                      {step.num}
                    </span>
                    <span className="mt-1 text-[10px] font-bold">{step.label}</span>
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
              {currentStep.title}
            </p>
          </div>
        </main>

        {/* Error Alert */}
        {displayError && (
          <div
            role="alert"
            className="mb-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-center text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
          >
            {displayError}
          </div>
        )}

        {/* Bottom CTA */}
        <footer className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Strict Privacy Gate</span>
            </div>
            <div className="mt-0.5 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Google Sign-In
            </div>
            <div className="mt-0.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
              No business data shown before login
            </div>
          </div>

          <button
            type="button"
            disabled={authLoading || signingIn}
            onClick={handleSignInClick}
            className="surface-fintech-navy inline-flex min-h-[58px] shrink-0 items-center justify-center gap-2 rounded-2xl px-6 text-sm font-bold text-white shadow-lg transition-transform active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            <span>
              {authLoading
                ? 'Checking...'
                : signingIn
                ? 'Signing in...'
                : 'Continue'}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </footer>
      </div>
    </div>
  );
}
