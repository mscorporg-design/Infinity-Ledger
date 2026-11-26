import {
  Building2,
  ChevronDown,
  CloudOff,
  Download,
  HelpCircle,
  LogOut,
  Moon,
  Printer,
  ShieldCheck,
  Sun,
  Undo2,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AppModuleId } from '../types/ledger';
import { BrandLogo } from './BrandLogo';
import {
  AnalyticsNavSvgIcon,
  CashflowWaveSvgIcon,
  CloudBackupSvgIcon,
  HomeNavSvgIcon,
  LedgerNavSvgIcon,
  MasterCrownSvgIcon,
  TeamUsersSvgIcon,
} from './FinanceSvgIcons';

interface TopBarProps {
  company: string;
  businessName: string;
  greetingName: string;
  userEmail?: string | null;
  userPhotoUrl?: string | null;
  isCloudSignedIn: boolean;
  isMasterAdmin?: boolean;
  pendingInvitesCount: number;
  saveLabel: string;
  isOnline: boolean;
  theme: 'pastel' | 'dark';
  activeModule: AppModuleId;
  canUndo: boolean;
  onUndo: () => void;
  onSelectModule: (mod: AppModuleId) => void;
  onToggleTheme: () => void;
  onOpenBusinessTeam: () => void;
  onSwitchGoogleAccount: () => void;
  onSignOut: () => void;
  onOpenGuide: () => void;
  onPrint: () => void;
  onExportCsv: () => void;
}

const MODULE_LABELS: Record<AppModuleId, string> = {
  home: 'Home',
  ledger: 'Parties / Ledger',
  analytics: 'Analytics',
  invoices: 'Invoices',
  quotations: 'Quotations',
  purchaseOrders: 'Purchase Orders',
  cashbook: 'Cashbook',
  expenses: 'Expenses',
  inventory: 'Inventory',
  recurring: 'Recurring',
  reports: 'Reports',
  reminders: 'Reminders',
  currency: 'Multi-Currency',
  tax: 'Tax Settings',
  backup: 'Cloud Backup',
  masterAdmin: 'Master Admin',
};

export function TopBar({
  company,
  businessName,
  greetingName,
  userEmail,
  userPhotoUrl,
  isCloudSignedIn,
  isMasterAdmin = false,
  pendingInvitesCount,
  saveLabel,
  isOnline,
  theme,
  activeModule,
  canUndo,
  onUndo,
  onSelectModule,
  onToggleTheme,
  onOpenBusinessTeam,
  onSwitchGoogleAccount,
  onSignOut,
  onOpenGuide,
  onPrint,
  onExportCsv,
}: TopBarProps) {
  const isDark = theme === 'dark';
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen]);

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-1.5 px-3 py-2.5 sm:gap-3.5 sm:px-6 sm:py-3">
        {/* Left: Profile Picture Account Menu + INFINITY LEDGER Brand */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <div className="relative shrink-0" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
              aria-label="Account and sign up options"
              title="Account, Sign Up & Profile Options"
              className="group relative flex items-center gap-1 rounded-full p-0.5 transition-transform hover:scale-[1.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16a34a] cursor-pointer"
            >
              {userPhotoUrl ? (
                <img
                  src={userPhotoUrl}
                  alt={greetingName}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-[#16a34a]/50 dark:ring-[#22c55e]/50 sm:h-10 sm:w-10"
                />
              ) : (
                <BrandLogo size="sm" className="h-9 w-9 rounded-full sm:h-10 sm:w-10" />
              )}
              <span className="absolute -right-0.5 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white bg-[#16a34a] text-white shadow-xs dark:border-slate-950 sm:h-4 sm:w-4">
                <ChevronDown className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                aria-label="Profile and Account Menu"
                className="absolute left-0 top-12 z-50 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center gap-3">
                    {userPhotoUrl ? (
                      <img
                        src={userPhotoUrl}
                        alt={greetingName}
                        referrerPolicy="no-referrer"
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-[#16a34a]/40"
                      />
                    ) : (
                      <BrandLogo size="sm" className="rounded-full" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                        {greetingName}
                      </div>
                      {userEmail && (
                        <div className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {userEmail}
                        </div>
                      )}
                      {isMasterAdmin && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          <span>Master Admin</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 py-1 dark:divide-slate-800">
                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenBusinessTeam();
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <TeamUsersSvgIcon className="h-4 w-4 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div>Account &amp; Business Workspaces</div>
                        <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {businessName}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onSwitchGoogleAccount();
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-[#15803d] hover:bg-emerald-50 dark:text-[#4ade80] dark:hover:bg-emerald-950/30 cursor-pointer"
                    >
                      <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <div>Sign Up / Switch Google Account</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          Connect or create another account
                        </div>
                      </div>
                    </button>

                    {isCloudSignedIn && isMasterAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onSelectModule('masterAdmin');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <MasterCrownSvgIcon className="h-4 w-4 shrink-0" />
                        <span>Master Admin Console</span>
                      </button>
                    )}
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap sm:text-xs">
              <span className="font-extrabold tracking-tight text-[#16a34a] dark:text-[#4ade80]">
                INFINITY LEDGER
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden truncate font-semibold text-slate-700 dark:text-slate-300 sm:inline">
                {businessName}
              </span>
              {!isOnline && (
                <span
                  role="status"
                  className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                >
                  <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Offline</span>
                </span>
              )}
            </div>
            <h1 className="truncate font-display text-[15px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-xl">
              <span className="md:hidden">
                {activeModule === 'home' ? `Hello, ${greetingName}` : MODULE_LABELS[activeModule]}
              </span>
              <span className="hidden md:inline">
                {activeModule === 'ledger'
                  ? company || businessName || 'INFINITY LEDGER'
                  : MODULE_LABELS[activeModule]}
              </span>
            </h1>
          </div>
        </div>

        {/* Center Desktop Quick Navigation (Home | Parties / Ledger | Analytics) */}
        <nav
          aria-label="Primary workspace navigation"
          className="hidden lg:flex items-center gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900"
        >
          <button
            type="button"
            onClick={() => onSelectModule('home')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModule === 'home'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <HomeNavSvgIcon active={activeModule === 'home'} className="h-4 w-4" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectModule('ledger')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModule === 'ledger'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <LedgerNavSvgIcon active={activeModule === 'ledger'} className="h-4 w-4" />
            <span>Parties / Ledger</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectModule('analytics')}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeModule === 'analytics'
                ? 'bg-blue-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            <AnalyticsNavSvgIcon active={activeModule === 'analytics'} className="h-4 w-4" />
            <span>Analytics</span>
          </button>
          {activeModule !== 'home' &&
            activeModule !== 'ledger' &&
            activeModule !== 'analytics' && (
              <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-blue-100 px-3 text-xs font-bold text-blue-900 dark:bg-blue-950/70 dark:text-blue-200 whitespace-nowrap shrink-0">
                <CashflowWaveSvgIcon className="h-3.5 w-3.5" />
                {MODULE_LABELS[activeModule]}
              </span>
            )}
        </nav>

        {/* Right: Sync Status + Dedicated Undo + Cloud Team + Theme + Print PDF */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <span className="hidden xl:inline text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 pr-1">
            {isOnline ? saveLabel : 'Saved locally (Offline)'}
          </span>

          {/* Dedicated Top Toolbar Undo UI Button */}
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title={canUndo ? 'Undo last ledger change (Ctrl+Z)' : 'Nothing to undo'}
            aria-label="Undo last change"
            className="inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:h-10 sm:w-auto sm:px-3 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Undo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          {isCloudSignedIn && isMasterAdmin && (
            <button
              type="button"
              onClick={() => onSelectModule('masterAdmin')}
              title="Master Admin Console — All Users, Companies & Charts"
              aria-label="Master Admin Console"
              className={`hidden md:inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeModule === 'masterAdmin'
                  ? 'border-amber-500 bg-amber-500 text-white'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950'
              }`}
            >
              <MasterCrownSvgIcon className="h-4 w-4 shrink-0" />
              <span className="hidden xl:inline">Master Admin</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenBusinessTeam}
            title="Business Workspaces, Cloud DB & Team Users"
            aria-label="Business Workspaces and Team Users"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 sm:h-10 sm:w-10 md:w-auto md:gap-1.5 md:px-3 md:text-xs md:font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isCloudSignedIn ? (
              <CloudBackupSvgIcon className="h-4 w-4 shrink-0" />
            ) : (
              <Building2 className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            )}
            <span className="hidden md:inline">
              {isCloudSignedIn ? 'Cloud & Team' : 'Business / Sync'}
            </span>
            {!isCloudSignedIn && (
              <CloudOff className="h-3 w-3 opacity-55 hidden lg:inline" aria-hidden="true" />
            )}
            {pendingInvitesCount > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold text-white md:static md:ml-0.5">
                {pendingInvitesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            title="How to Add — 4-Step Guide"
            aria-label="Open 4-step How to Add guide"
            className="hidden lg:inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <HelpCircle className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:h-10 sm:w-10 md:w-auto md:gap-1.5 md:px-3 md:text-xs md:font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-blue-700" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">{isDark ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            title="Download CSV"
            aria-label="Download CSV"
            className="hidden md:inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onPrint}
            title="Save or Print A4 PDF Statement"
            aria-label="Save or Print PDF"
            className="inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-xl bg-[#16a34a] text-xs font-semibold text-white transition-colors hover:bg-[#15803d] sm:h-10 sm:w-auto sm:px-3.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Print PDF</span>
          </button>
        </div>
      </div>

      {/* Tablet Sub-Nav Row (md only where lg nav is hidden) */}
      <div className="hidden md:flex lg:hidden items-center gap-2 border-t border-slate-100 px-6 py-2 dark:border-slate-800">
        {(['home', 'ledger', 'analytics'] as const).map((mod) => {
          const NavIcon =
            mod === 'home'
              ? HomeNavSvgIcon
              : mod === 'ledger'
                ? LedgerNavSvgIcon
                : AnalyticsNavSvgIcon;
          return (
            <button
              key={mod}
              type="button"
              onClick={() => onSelectModule(mod)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                activeModule === mod
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <NavIcon active={activeModule === mod} className="h-3.5 w-3.5" />
              <span>{MODULE_LABELS[mod]}</span>
            </button>
          );
        })}
        {activeModule !== 'home' &&
          activeModule !== 'ledger' &&
          activeModule !== 'analytics' && (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
              <CashflowWaveSvgIcon className="h-3.5 w-3.5" />
              <span>{MODULE_LABELS[activeModule]}</span>
            </span>
          )}
      </div>
    </header>
  );
}
