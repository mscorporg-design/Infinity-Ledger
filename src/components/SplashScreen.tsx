import { ArrowRight, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo';

interface SplashScreenProps {
  onFinish: () => void;
}

export function SplashScreen({ onFinish }: SplashScreenProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 1250);
    const doneTimer = window.setTimeout(() => onFinish(), 1550);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onFinish]);

  return (
    <div
      role="status"
      aria-label="Loading INFINITY LEDGER"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#052e16] via-[#0b3b20] to-[#071912] px-6 text-white transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#16a34a]/30 blur-3xl animate-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl animate-pulse"
      />

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center text-center">
        <div
          className="animate-infinity-pulse rounded-3xl p-3 ring-2 ring-[#16a34a]/60 backdrop-blur-md"
          style={{ backgroundColor: 'rgba(22, 163, 74, 0.22)' }}
        >
          <BrandLogo
            size="xl"
            className="shadow-lg ring-1 ring-white/25 rounded-2xl bg-[#16a34a]"
          />
        </div>

        <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight text-white">
          INFINITY LEDGER
        </h1>
        <p className="mt-1.5 text-sm font-medium text-emerald-100/85">
          Global Business Accounting &amp; Multi-Currency Sync
        </p>

        <div className="mt-7 w-56">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15 p-0.5">
            <div
              className="h-full w-full origin-left rounded-full animate-pulse"
              style={{
                background: 'linear-gradient(90deg, #16a34a 0%, #22c55e 50%, #4ade80 100%)',
              }}
            />
          </div>
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-100/85">
          <ShieldCheck className="h-3.5 w-3.5 text-[#22c55e]" aria-hidden="true" />
          <span>Cloud Encrypted &amp; Offline Ready</span>
        </div>

        <button
          type="button"
          onClick={() => {
            setExiting(true);
            window.setTimeout(onFinish, 180);
          }}
          className="mt-7 inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#16a34a] px-7 py-2.5 text-sm font-bold text-white shadow-xl transition-transform hover:bg-[#15803d] active:scale-95 cursor-pointer"
        >
          <span>Open INFINITY LEDGER</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
