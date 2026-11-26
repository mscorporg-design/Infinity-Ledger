import { Plus } from 'lucide-react';
import type { MobileTab } from './MobileAppView';
import {
  AnalyticsNavSvgIcon,
  HomeNavSvgIcon,
  LedgerNavSvgIcon,
  MoreGridSvgIcon,
} from './FinanceSvgIcons';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  readOnly?: boolean;
  onTabChange: (tab: MobileTab) => void;
  onAddRow: () => void;
}

export function MobileBottomNav({
  activeTab,
  readOnly = false,
  onTabChange,
  onAddRow,
}: MobileBottomNavProps) {
  const isHome = activeTab === 'home';
  const isLedger = activeTab === 'entries' || activeTab === 'parties';
  const isAnalytics = activeTab === 'analytics';
  const isMore = activeTab === 'more';

  // Position of the active tab center inside the 5-column track (ratios: 0.1, 0.3, 0.7, 0.9)
  const activeRatio = isHome ? 0.1 : isLedger ? 0.3 : isAnalytics ? 0.7 : 0.9;

  const ActiveBubbleIcon = isHome
    ? HomeNavSvgIcon
    : isLedger
      ? LedgerNavSvgIcon
      : isAnalytics
        ? AnalyticsNavSvgIcon
        : MoreGridSvgIcon;

  return (
    <nav
      aria-label="Mobile app navigation"
      className="no-print fixed bottom-2.5 left-2.5 right-2.5 z-40 mx-auto max-w-md pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="relative h-[64px] w-full rounded-[16px]">
        {/* Animated Concave Liquid-Notch Dark Capsule */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex overflow-hidden rounded-[16px] shadow-[0_14px_32px_-8px_rgba(15,23,42,0.58)]"
        >
          <div
            className="h-full shrink-0 bg-[#16181e] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#0f172a]"
            style={{
              width: `calc(16px + ${activeRatio} * (100% - 32px) - 30px)`,
            }}
          />
          <svg
            width="60"
            height="64"
            viewBox="0 0 60 64"
            fill="none"
            className="h-[64px] w-[60px] shrink-0 text-[#16181e] dark:text-[#0f172a]"
          >
            <path
              d="M 0 0 C 12 0, 13 36, 30 36 C 47 36, 48 0, 60 0 L 60 64 L 0 64 Z"
              fill="currentColor"
            />
          </svg>
          <div className="h-full flex-1 bg-[#16181e] dark:bg-[#0f172a]" />
        </div>

        {/* Floating Dark Circular Bubble with Vibrant Gradient Active Icon */}
        <div
          aria-hidden="true"
          style={{
            left: `calc(16px + ${activeRatio} * (100% - 32px))`,
          }}
          className="pointer-events-none absolute -top-[18px] z-20 flex h-[44px] w-[44px] -translate-x-1/2 items-center justify-center rounded-full bg-[#16181e] shadow-[0_10px_24px_rgba(0,0,0,0.48)] ring-1 ring-white/10 transition-[left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:bg-[#0f172a]"
        >
          <ActiveBubbleIcon glowGradient className="h-5 w-5" />
        </div>

        {/* 5-Column Interactive Tabs */}
        <div className="relative z-10 grid h-full grid-cols-5 items-center px-4">
          <button
            type="button"
            onClick={() => onTabChange('home')}
            aria-label="Home"
            aria-current={isHome ? 'page' : undefined}
            className="flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer"
          >
            <span
              className={`transition-all duration-200 ${
                isHome ? 'h-5 opacity-0 scale-50' : 'text-white/90 hover:text-white'
              }`}
            >
              <HomeNavSvgIcon className="h-5 w-5" />
            </span>
            <span
              className={`leading-none transition-colors ${
                isHome ? 'mt-0.5 text-emerald-400 font-bold' : 'text-slate-400'
              }`}
            >
              Home
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('entries')}
            aria-label="Parties and Ledger"
            aria-current={isLedger ? 'page' : undefined}
            className="flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer"
          >
            <span
              className={`transition-all duration-200 ${
                isLedger ? 'h-5 opacity-0 scale-50' : 'text-white/90 hover:text-white'
              }`}
            >
              <LedgerNavSvgIcon className="h-5 w-5" />
            </span>
            <span
              className={`leading-none transition-colors ${
                isLedger ? 'mt-0.5 text-emerald-400 font-bold' : 'text-slate-400'
              }`}
            >
              Ledger
            </span>
          </button>

          {/* Center Quick Add Button */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              disabled={readOnly}
              onClick={onAddRow}
              aria-label="Add new transaction"
              title="Add Entry"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-[#16a34a] via-emerald-500 to-indigo-500 text-white shadow-[0_6px_18px_rgba(22,163,74,0.45)] ring-2 ring-white/15 transition-transform active:scale-90 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onTabChange('analytics')}
            aria-label="Analytics"
            aria-current={isAnalytics ? 'page' : undefined}
            className="flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer"
          >
            <span
              className={`transition-all duration-200 ${
                isAnalytics ? 'h-5 opacity-0 scale-50' : 'text-white/90 hover:text-white'
              }`}
            >
              <AnalyticsNavSvgIcon className="h-5 w-5" />
            </span>
            <span
              className={`leading-none transition-colors ${
                isAnalytics ? 'mt-0.5 text-emerald-400 font-bold' : 'text-slate-400'
              }`}
            >
              Analytics
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('more')}
            aria-label="More tools and settings"
            aria-current={isMore ? 'page' : undefined}
            className="flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer"
          >
            <span
              className={`transition-all duration-200 ${
                isMore ? 'h-5 opacity-0 scale-50' : 'text-white/90 hover:text-white'
              }`}
            >
              <MoreGridSvgIcon className="h-5 w-5" />
            </span>
            <span
              className={`leading-none transition-colors ${
                isMore ? 'mt-0.5 text-emerald-400 font-bold' : 'text-slate-400'
              }`}
            >
              More
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
}
