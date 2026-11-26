import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calculator,
  Check,
  CloudUpload,
  PlusCircle,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from './BrandLogo';

export const ONBOARDING_SEEN_KEY = 'lalaLockOnboardingSeen.v1';

interface OnboardingStep {
  stepNumber: number;
  tag: string;
  roleLabel: string;
  title: string;
  subtitle: string;
  metaLeft: string;
  metaRight: string;
  accent: 'peach' | 'lavender';
  icon: typeof Building2;
}

const STEPS: OnboardingStep[] = [
  {
    stepNumber: 1,
    tag: 'Multi-Business & Team',
    roleLabel: 'Business Setup',
    title: 'Apna Business aur Team User chunein',
    subtitle:
      'Har Business (Main Trading, Branch 2, etc.) ka alag hisab rakhein aur team users ko Editor ya Viewer role ke sath invite karein.',
    metaLeft: 'Step 01 of 04',
    metaRight: 'Multi-User Sync',
    accent: 'lavender',
    icon: Building2,
  },
  {
    stepNumber: 2,
    tag: 'How to Add Entry',
    roleLabel: 'Quick Transaction',
    title: 'Nayi Entry add karne ke liye + dabayein',
    subtitle:
      'Debit ya Credit select karein, Debit/Credit amount likhein, Pakistan Bank chunein aur Save dabayein. Date range khud adjust hogi.',
    metaLeft: 'Step 02 of 04',
    metaRight: 'Zero Disappear',
    accent: 'peach',
    icon: PlusCircle,
  },
  {
    stepNumber: 3,
    tag: 'Pakistan Banks & Hisab',
    roleLabel: 'Auto Ledger Math',
    title: 'Opening Balance aur Bank Remarks khud bane',
    subtitle:
      'HBL, Meezan, BAHL, UBL, EasyPaisa, JazzCash samait sab Pakistani banks select karein. Running balance aur totals khud calculate hote hain.',
    metaLeft: 'Step 03 of 04',
    metaRight: 'All PK Banks',
    accent: 'lavender',
    icon: Calculator,
  },
  {
    stepNumber: 4,
    tag: 'Cloud DB & A4 PDF',
    roleLabel: 'Save & Print',
    title: 'Cloud Database mein Save, CSV aur PDF Print',
    subtitle:
      'Aapka hisab Google Cloud DB aur device dono mein mehfooz rehta hai. CSV import/export, QR share, ya classic A4 PDF print nikalen.',
    metaLeft: 'Step 04 of 04',
    metaRight: 'Cloud & PDF Ready',
    accent: 'peach',
    icon: CloudUpload,
  },
];

interface OnboardingGuideCardProps {
  onComplete: () => void;
  onOpenBusinessTeam: () => void;
}

export function OnboardingGuideCard({
  onComplete,
  onOpenBusinessTeam,
}: OnboardingGuideCardProps) {
  const [stepIdx, setStepIdx] = useState(0);

  const step = STEPS[stepIdx];
  const Icon = step.icon;
  const isLast = stepIdx === STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-step-title"
      className="surface-screen2-peach fixed inset-0 z-50 flex flex-col items-center justify-between overflow-x-hidden overflow-y-auto px-4 pt-5 pb-6"
    >
      {/* Screen 2 Top Pill Bar: White Skip Pill + White Circle Settings/Business Button */}
      <div className="flex w-full max-w-md items-center justify-between gap-3">
        <button
          type="button"
          onClick={onComplete}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-[#2E202B] shadow-[0_10px_24px_-10px_rgba(46,32,43,0.22)] transition-transform active:scale-95 dark:bg-[#1E192A] dark:text-[#F8F3FC] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Skip</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onComplete();
            onOpenBusinessTeam();
          }}
          aria-label="Open Business and Team Switcher"
          title="Multi-Business & Team Users"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#2E202B] shadow-[0_10px_24px_-10px_rgba(46,32,43,0.22)] transition-transform active:scale-95 dark:bg-[#1E192A] dark:text-[#F8F3FC] cursor-pointer"
        >
          <Users className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </div>

      {/* Screen 2 Centered Header Typography over Warm Apricot Backdrop */}
      <div className="my-4 w-full max-w-md text-center">
        <h1 className="font-display text-3xl font-bold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(180,78,24,0.25)]">
          How to Add
        </h1>
        <p className="mt-1 text-xs font-medium text-white/95">
          Ledger date-wise accounting in 4 easy steps.
        </p>

        {/* Screen 2 Stacked Tilted Floating Card Deck */}
        <div className="relative mx-auto mt-6 w-full max-w-[360px] py-3">
          {/* Ghost rotated stack layers matching Screen 2 */}
          <div
            aria-hidden="true"
            className="absolute inset-x-3 top-2 bottom-2 -rotate-3 rounded-[34px] bg-white/55 shadow-lg dark:bg-white/8"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-2 top-3 bottom-1 rotate-2 rounded-[34px] bg-white/75 shadow-lg dark:bg-white/12"
          />

          {/* Main Active Screen 2 Card */}
          <div className="relative rounded-[34px] bg-white px-6 py-6 text-left shadow-[0_28px_68px_-22px_rgba(46,32,43,0.28)] dark:border dark:border-white/12 dark:bg-[#191522]">
            {/* Top Author/Step Header inside card */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <BrandLogo size="sm" className="rounded-full" />
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#2E202B] dark:text-[#F8F3FC]">
                    {step.tag}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-[#8A7C84] dark:text-[#A99CB5]">
                    <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{step.roleLabel}</span>
                  </div>
                </div>
              </div>

              <span className="font-mono text-[11px] font-bold tabular-nums text-[#8A7C84] dark:text-[#A99CB5]">
                0{step.stepNumber}/04
              </span>
            </div>

            {/* Bold Centered Headline (Screen 2 style) */}
            <div className="mt-6 text-center">
              <h2
                id="onboarding-step-title"
                className="font-display text-xl font-bold leading-snug tracking-tight text-[#2E202B] dark:text-[#F8F3FC]"
              >
                {step.title}
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-[#6C5E66] dark:text-[#C4B8CF]">
                {step.subtitle}
              </p>
            </div>

            {/* Screen 2 Horizontal Rule Metadata Split */}
            <div className="mt-6 flex items-center justify-center gap-3 text-[11px] font-medium text-[#7C6D76] dark:text-[#A99CB5]">
              <span>{step.metaLeft}</span>
              <span className="h-px w-8 bg-[#DDD4CC] dark:bg-white/20" aria-hidden="true" />
              <span>{step.metaRight}</span>
            </div>

            {/* Step 1 quick-open Business & Team button */}
            {stepIdx === 0 && (
              <button
                type="button"
                onClick={() => {
                  onComplete();
                  onOpenBusinessTeam();
                }}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F5F2FC] px-4 text-xs font-semibold text-[#4B3A75] transition-colors hover:bg-[#ECE7FA] dark:bg-[#251E38] dark:text-[#D9CEFA] cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Business &amp; Team Switcher</span>
              </button>
            )}

            {/* Screen 2 Bottom Circular Action Pair + Step Dots */}
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                disabled={stepIdx === 0}
                aria-label="Previous step"
                className="flex h-12 w-12 items-center justify-center rounded-full border border-[#EAE3DC] bg-[#FAF7F4] text-[#2E202B] transition-transform active:scale-95 disabled:opacity-35 dark:border-white/12 dark:bg-[#221C2D] dark:text-[#F6F1FA] cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              {!isLast ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1))}
                  aria-label="Next step"
                  className="surface-peach-glow flex h-12 items-center gap-2 rounded-full px-6 text-xs font-bold text-white shadow-[0_10px_24px_-8px_rgba(236,127,57,0.65)] transition-transform active:scale-95 cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onComplete}
                  className="surface-peach-glow flex h-12 items-center gap-2 rounded-full px-6 text-xs font-bold text-white shadow-[0_10px_24px_-8px_rgba(236,127,57,0.65)] transition-transform active:scale-95 cursor-pointer"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Start Ledger</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Step progress dots at bottom */}
      <div className="flex items-center justify-center gap-2 pb-1" aria-label="Guide progress">
        {STEPS.map((s, idx) => (
          <button
            key={s.stepNumber}
            type="button"
            onClick={() => setStepIdx(idx)}
            aria-label={`Go to step ${idx + 1}`}
            className={`h-2 rounded-full transition-all cursor-pointer ${
              idx === stepIdx
                ? 'w-7 bg-[#EE8942] dark:bg-[#F6A463]'
                : 'w-2 bg-[#DED5CE] dark:bg-white/25'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
