import { useId } from 'react';

export interface SvgIconProps {
  className?: string;
}

export function LedgerBookSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-bg`} x1="4" y1="3" x2="24" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16A34A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#2563EB" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect x="4" y="3.5" width="19" height="21" rx="4" fill={`url(#${id}-bg)`} stroke="#1D4ED8" strokeWidth="1.75" />
      <path d="M8.5 3.5V24.5" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" />
      <path d="M12.5 9.5H19" stroke="#1D4ED8" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M12.5 14H19" stroke="#1D4ED8" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M12.5 18.5H16.5" stroke="#16A34A" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="21" cy="20" r="3.5" fill="#16A34A" />
      <path d="M19.5 20L20.5 21L22.5 19" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function InvoiceDocSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-inv`} x1="5" y1="3" x2="22" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16A34A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#059669" stopOpacity="0.08" />
        </linearGradient>
      </defs>
      <path
        d="M6.5 4.5C6.5 3.67 7.17 3 8 3H17L21.5 7.5V23.5C21.5 24.33 20.83 25 20 25H8C7.17 25 6.5 24.33 6.5 23.5V4.5Z"
        fill={`url(#${id}-inv)`}
        stroke="#15803D"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M17 3V7.5H21.5" stroke="#15803D" strokeWidth="1.65" strokeLinejoin="round" />
      <path d="M10 12.5H17.5" stroke="#16A34A" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10 16.5H14.5" stroke="#15803D" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="18.5" cy="20" r="4" fill="#16A34A" />
      <path d="M16.9 20L18 21.1L20.2 18.9" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function QuotationSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="5" y="4.5" width="18" height="20" rx="3.5" fill="#0284C7" fillOpacity="0.14" stroke="#0284C7" strokeWidth="1.75" />
      <rect x="10" y="2.5" width="8" height="3.5" rx="1.5" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1.6" />
      <path d="M9.5 11.5H18.5" stroke="#0369A1" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M9.5 15.5H15.5" stroke="#0369A1" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M9.5 19.5H13.5" stroke="#0284C7" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="19" cy="19.5" r="2.7" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.4" />
    </svg>
  );
}

export function CashbookWalletSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="6.5" width="21" height="16" rx="4" fill="#4F46E5" fillOpacity="0.16" stroke="#4338CA" strokeWidth="1.75" />
      <path d="M4.5 9.5C4.5 7.84 5.84 6.5 7.5 6.5H19.5C20.6 6.5 21.5 7.4 21.5 8.5V10.5H7.5C5.84 10.5 4.5 9.8 4.5 9.5Z" fill="#6366F1" fillOpacity="0.3" />
      <rect x="16.5" y="13" width="8" height="5.5" rx="2" fill="#4F46E5" />
      <circle cx="19.5" cy="15.75" r="1.25" fill="#FFFFFF" />
      <path d="M7.5 15.75H13" stroke="#4338CA" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function ExpenseReceiptSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 4.5C6.5 3.67 7.17 3 8 3H20C20.83 3 21.5 3.67 21.5 4.5V24.2L18.5 22L15.5 24.2L12.5 22L9.5 24.2L6.5 22V4.5Z"
        fill="#EF4444"
        fillOpacity="0.14"
        stroke="#DC2626"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M10 9H18" stroke="#DC2626" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10 13H16" stroke="#DC2626" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10 17H13.5" stroke="#EF4444" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="18.2" cy="17.2" r="2.8" fill="#DC2626" />
      <path d="M18.2 15.8V18.6M16.8 17.2H19.6" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function InventoryBoxSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 3.5L23 8.2V19.8L14 24.5L5 19.8V8.2L14 3.5Z"
        fill="#F59E0B"
        fillOpacity="0.18"
        stroke="#D97706"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M5 8.2L14 13L23 8.2" stroke="#D97706" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M14 13V24.5" stroke="#D97706" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M9.5 5.8L18.5 10.6" stroke="#B45309" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function RecurringSyncSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle cx="14" cy="14" r="10.5" fill="#7C3AED" fillOpacity="0.13" />
      <path
        d="M7.5 12.5A6.7 6.7 0 0 1 19.5 9.2"
        stroke="#7C3AED"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path d="M17.2 6.8L20.2 9.4L17 10.6" stroke="#7C3AED" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M20.5 15.5A6.7 6.7 0 0 1 8.5 18.8"
        stroke="#6D28D9"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path d="M10.8 21.2L7.8 18.6L11 17.4" stroke="#6D28D9" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="14" cy="14" r="2.2" fill="#7C3AED" />
    </svg>
  );
}

export function ReportsChartSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="20" height="20" rx="4.5" fill="#0D9488" fillOpacity="0.15" stroke="#0F766E" strokeWidth="1.75" />
      <rect x="8.5" y="14.5" width="2.8" height="5.5" rx="1" fill="#0F766E" />
      <rect x="12.6" y="11" width="2.8" height="9" rx="1" fill="#14B8A6" />
      <rect x="16.7" y="8" width="2.8" height="12" rx="1" fill="#0D9488" />
    </svg>
  );
}

export function RemindersBellSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 4.5C10.4 4.5 7.8 7.2 7.8 10.8V15.2L6 18.2H22L20.2 15.2V10.8C20.2 7.2 17.6 4.5 14 4.5Z"
        fill="#16A34A"
        fillOpacity="0.18"
        stroke="#15803D"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M11.8 21C12.2 22.2 13 22.8 14 22.8C15 22.8 15.8 22.2 16.2 21" stroke="#15803D" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="20.2" cy="7.2" r="2.7" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1.3" />
    </svg>
  );
}

export function CurrencyGlobeSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="15.5" r="7.5" fill="#2563EB" fillOpacity="0.16" stroke="#1D4ED8" strokeWidth="1.75" />
      <circle cx="17.5" cy="11" r="6" fill="#16A34A" fillOpacity="0.22" stroke="#16A34A" strokeWidth="1.75" />
      <path d="M17.5 8V14M15.4 9.7C15.4 9.1 16.3 8.7 17.5 8.7C18.7 8.7 19.6 9.1 19.6 9.7C19.6 10.9 15.4 10.9 15.4 12.1C15.4 12.7 16.3 13.1 17.5 13.1C18.7 13.1 19.6 12.7 19.6 12.1" stroke="#15803D" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function TaxPercentSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 3.5L22.5 6.8V13.4C22.5 18.6 18.9 22.7 14 24.5C9.1 22.7 5.5 18.6 5.5 13.4V6.8L14 3.5Z"
        fill="#475569"
        fillOpacity="0.14"
        stroke="#334155"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M10.5 17.5L17.5 10.5" stroke="#16A34A" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="10.8" cy="10.8" r="1.6" fill="#334155" />
      <circle cx="17.2" cy="17.2" r="1.6" fill="#16A34A" />
    </svg>
  );
}

export function TeamUsersSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle cx="11.5" cy="10" r="3.6" fill="#4F46E5" fillOpacity="0.2" stroke="#4338CA" strokeWidth="1.75" />
      <path d="M4.8 22.2C5.2 18.4 7.8 16.4 11.5 16.4C15.2 16.4 17.8 18.4 18.2 22.2" fill="#4F46E5" fillOpacity="0.16" stroke="#4338CA" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="19.5" cy="11.2" r="2.6" stroke="#6366F1" strokeWidth="1.65" />
      <path d="M19.8 16.8C22 17.2 23.4 18.9 23.8 21.8" stroke="#6366F1" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function CloudBackupSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.5 21H20C22.4 21 24.2 19.2 24.2 16.9C24.2 14.8 22.6 13.1 20.6 12.9C19.9 9.5 16.9 7 13.4 7C9.4 7 6.2 10.1 6.2 14C4.7 14.5 3.8 15.8 3.8 17.4C3.8 19.4 5.9 21 8.5 21Z"
        fill="#0EA5E9"
        fillOpacity="0.18"
        stroke="#0284C7"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M14 18.2V12.2M14 12.2L11.5 14.6M14 12.2L16.5 14.6" stroke="#16A34A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MasterCrownSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 9.5L9.5 14.2L14 7L18.5 14.2L23.5 9.5L21.5 20.5H6.5L4.5 9.5Z"
        fill="#F59E0B"
        fillOpacity="0.22"
        stroke="#D97706"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M7 23H21" stroke="#D97706" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Analytics & Graph UI Custom SVG Icons ---------- */

export function CashflowWaveSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  const id = useId();
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-wave`} x1="4" y1="6" x2="24" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16A34A" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      <rect x="3" y="3.5" width="22" height="21" rx="5.5" fill={`url(#${id}-wave)`} />
      <path
        d="M6 18.5C8.5 18.5 9.2 12.5 12 12.5C14.8 12.5 15.2 16 17.5 16C19.8 16 20.5 9.5 22.5 9.5"
        stroke="#16A34A"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12.5" r="2.1" fill="#FFFFFF" stroke="#16A34A" strokeWidth="1.6" />
      <circle cx="22" cy="9.7" r="2.1" fill="#4F46E5" stroke="#FFFFFF" strokeWidth="1.3" />
    </svg>
  );
}

export function DonutSliceSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle cx="14" cy="14" r="9.5" fill="#4F46E5" fillOpacity="0.14" stroke="#4F46E5" strokeWidth="3.2" strokeDasharray="36 26" />
      <circle cx="14" cy="14" r="9.5" stroke="#FB7185" strokeWidth="3.2" strokeDasharray="16 46" strokeDashoffset="-39" strokeLinecap="round" />
      <circle cx="14" cy="14" r="3.4" fill="#FFFFFF" stroke="#16A34A" strokeWidth="1.8" />
    </svg>
  );
}

export function RadarHealthSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <polygon points="14,3.5 23.5,10.5 19.8,22 8.2,22 4.5,10.5" fill="#4F46E5" fillOpacity="0.09" stroke="#94A3B8" strokeWidth="1.3" />
      <polygon points="14,7.5 19.5,11.7 17.3,18.5 10.7,18.5 8.5,11.7" fill="#16A34A" fillOpacity="0.22" stroke="#16A34A" strokeWidth="1.75" strokeLinejoin="round" />
      <circle cx="14" cy="7.5" r="1.6" fill="#16A34A" />
      <circle cx="19.5" cy="11.7" r="1.6" fill="#4F46E5" />
      <circle cx="10.7" cy="18.5" r="1.6" fill="#FB7185" />
    </svg>
  );
}

export function ActivityGridSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="4.5" width="5.5" height="5.5" rx="1.6" fill="#4F46E5" fillOpacity="0.35" />
      <rect x="11.25" y="4.5" width="5.5" height="5.5" rx="1.6" fill="#16A34A" />
      <rect x="18" y="4.5" width="5.5" height="5.5" rx="1.6" fill="#FB7185" fillOpacity="0.6" />
      <rect x="4.5" y="11.25" width="5.5" height="5.5" rx="1.6" fill="#16A34A" fillOpacity="0.45" />
      <rect x="11.25" y="11.25" width="5.5" height="5.5" rx="1.6" fill="#4F46E5" />
      <rect x="18" y="11.25" width="5.5" height="5.5" rx="1.6" fill="#16A34A" fillOpacity="0.7" />
      <rect x="4.5" y="18" width="5.5" height="5.5" rx="1.6" fill="#FB7185" fillOpacity="0.4" />
      <rect x="11.25" y="18" width="5.5" height="5.5" rx="1.6" fill="#4F46E5" fillOpacity="0.6" />
      <rect x="18" y="18" width="5.5" height="5.5" rx="1.6" fill="#16A34A" />
    </svg>
  );
}

export function RadialRingSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <circle cx="14" cy="14" r="10" stroke="#E2E8F0" strokeWidth="2.4" />
      <circle cx="14" cy="14" r="10" stroke="#4F46E5" strokeWidth="2.4" strokeDasharray="44 20" strokeLinecap="round" />
      <circle cx="14" cy="14" r="6.5" stroke="#16A34A" strokeWidth="2.4" strokeDasharray="28 15" strokeDashoffset="-6" strokeLinecap="round" />
      <circle cx="14" cy="14" r="2.6" fill="#FB7185" />
    </svg>
  );
}

export function ForecastTrendSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="4" width="21" height="20" rx="5" fill="#7C3AED" fillOpacity="0.12" />
      <path d="M6.5 19L11.5 14L15 16L21.5 9" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2.5 2.5" />
      <path d="M17.5 9H21.5V13" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="11.5" cy="14" r="1.8" fill="#16A34A" />
    </svg>
  );
}

export function HomeNavSvgIcon({
  active = false,
  glowGradient = false,
  className = 'h-5 w-5',
}: SvgIconProps & { active?: boolean; glowGradient?: boolean }) {
  const id = useId();
  const gradUrl = `url(#${id}-home-grad)`;
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {glowGradient && (
        <defs>
          <linearGradient id={`${id}-home-grad`} x1="3.5" y1="3.8" x2="20.5" y2="20.7" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C084FC" />
            <stop offset="55%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M3.5 10.5L12 3.8L20.5 10.5V19.2C20.5 20.03 19.83 20.7 19 20.7H5C4.17 20.7 3.5 20.03 3.5 19.2V10.5Z"
        fill={glowGradient ? gradUrl : active ? 'currentColor' : 'none'}
        fillOpacity={glowGradient ? '1' : active ? '0.18' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 20.7V14.2H14.5V20.7"
        fill={glowGradient ? '#16181E' : 'none'}
        stroke={glowGradient ? '#16181E' : 'currentColor'}
        strokeWidth={glowGradient ? '1.2' : '1.9'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LedgerNavSvgIcon({
  active = false,
  glowGradient = false,
  className = 'h-5 w-5',
}: SvgIconProps & { active?: boolean; glowGradient?: boolean }) {
  const id = useId();
  const gradUrl = `url(#${id}-ledger-grad)`;
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {glowGradient && (
        <defs>
          <linearGradient id={`${id}-ledger-grad`} x1="4.5" y1="4" x2="19.5" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4ADE80" />
            <stop offset="55%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>
      )}
      <path
        d="M4.5 5.5C4.5 4.67 5.17 4 6 4H11C11.55 4 12 4.45 12 5V19.5C12 19.5 10.5 18.5 8.2 18.5C6 18.5 4.5 19.5 4.5 19.5V5.5Z"
        fill={glowGradient ? gradUrl : active ? 'currentColor' : 'none'}
        fillOpacity={glowGradient ? '0.92' : active ? '0.18' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 5.5C19.5 4.67 18.83 4 18 4H13C12.45 4 12 4.45 12 5V19.5C12 19.5 13.5 18.5 15.8 18.5C18 18.5 19.5 19.5 19.5 19.5V5.5Z"
        fill={glowGradient ? gradUrl : active ? 'currentColor' : 'none'}
        fillOpacity={glowGradient ? '0.68' : active ? '0.18' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AnalyticsNavSvgIcon({
  active = false,
  glowGradient = false,
  className = 'h-5 w-5',
}: SvgIconProps & { active?: boolean; glowGradient?: boolean }) {
  const id = useId();
  const gradUrl = `url(#${id}-ana-grad)`;
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {glowGradient && (
        <defs>
          <linearGradient id={`${id}-ana-grad`} x1="3.5" y1="4" x2="20.5" y2="20.5" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22C55E" />
            <stop offset="50%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#A855F7" />
          </linearGradient>
        </defs>
      )}
      <rect
        x="3.5"
        y="13"
        width="4"
        height="7.5"
        rx="1.3"
        fill={glowGradient ? gradUrl : active ? 'currentColor' : 'none'}
        fillOpacity={glowGradient ? '0.95' : active ? '0.24' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.85"
      />
      <rect
        x="10"
        y="8"
        width="4"
        height="12.5"
        rx="1.3"
        fill={glowGradient ? gradUrl : active ? '#16A34A' : 'none'}
        fillOpacity={glowGradient ? '0.95' : active ? '0.32' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.85"
      />
      <rect
        x="16.5"
        y="4"
        width="4"
        height="16.5"
        rx="1.3"
        fill={glowGradient ? gradUrl : active ? 'currentColor' : 'none'}
        fillOpacity={glowGradient ? '0.95' : active ? '0.24' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.85"
      />
    </svg>
  );
}

export function MoreGridSvgIcon({
  active = false,
  glowGradient = false,
  className = 'h-5 w-5',
}: SvgIconProps & { active?: boolean; glowGradient?: boolean }) {
  const id = useId();
  const gradUrl = `url(#${id}-more-grad)`;
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {glowGradient && (
        <defs>
          <linearGradient id={`${id}-more-grad`} x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C084FC" />
            <stop offset="50%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#22C55E" />
          </linearGradient>
        </defs>
      )}
      <rect
        x="4"
        y="4"
        width="6.5"
        height="6.5"
        rx="2"
        fill={glowGradient ? gradUrl : active ? 'currentColor' : 'none'}
        fillOpacity={glowGradient ? '1' : active ? '0.2' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.85"
      />
      <rect
        x="13.5"
        y="4"
        width="6.5"
        height="6.5"
        rx="2"
        fill={glowGradient ? gradUrl : 'none'}
        fillOpacity={glowGradient ? '0.7' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.85"
      />
      <rect
        x="4"
        y="13.5"
        width="6.5"
        height="6.5"
        rx="2"
        fill={glowGradient ? gradUrl : 'none'}
        fillOpacity={glowGradient ? '0.7' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.85"
      />
      <rect
        x="13.5"
        y="13.5"
        width="6.5"
        height="6.5"
        rx="2"
        fill={glowGradient ? gradUrl : active ? '#16A34A' : 'none'}
        fillOpacity={glowGradient ? '1' : active ? '0.26' : '0'}
        stroke={glowGradient ? gradUrl : 'currentColor'}
        strokeWidth="1.85"
      />
    </svg>
  );
}

export function HomeDashboardSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 12L14 4.2L23.5 12V22.2C23.5 23.2 22.7 24 21.7 24H6.3C5.3 24 4.5 23.2 4.5 22.2V12Z"
        fill="#16A34A"
        fillOpacity="0.16"
        stroke="#15803D"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <rect x="11" y="15" width="6" height="9" rx="1.5" fill="#16A34A" fillOpacity="0.28" stroke="#15803D" strokeWidth="1.65" />
    </svg>
  );
}

export function IncomeGotSvgIcon({ className = 'h-5 w-5' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#16A34A" fillOpacity="0.22" stroke="#4ADE80" strokeWidth="1.5" />
      <path d="M15.2 8.8L8.8 15.2M8.8 15.2H14M8.8 15.2V10" stroke="#86EFAC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ExpenseGaveSvgIcon({ className = 'h-5 w-5' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#FB7185" fillOpacity="0.22" stroke="#FDA4AF" strokeWidth="1.5" />
      <path d="M8.8 15.2L15.2 8.8M15.2 8.8H10M15.2 8.8V14" stroke="#FECDD3" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function NetCashflowSvgIcon({ className = 'h-5 w-5' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#38BDF8" fillOpacity="0.2" stroke="#7DD3FC" strokeWidth="1.5" />
      <path d="M6.8 14.5L10.3 11L13.1 13.4L17.2 9.2" stroke="#BAE6FD" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.2 9.2H17.2V12.2" stroke="#BAE6FD" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BudgetMeterSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path d="M5.2 19A9.5 9.5 0 1 1 22.8 19" stroke="#E2E8F0" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M5.2 19A9.5 9.5 0 0 1 19 7.2" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M14 16.5L18.8 10.8" stroke="#4F46E5" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="14" cy="17" r="2.3" fill="#4F46E5" />
    </svg>
  );
}

export function CalendarRangeSvgIcon({ className = 'h-4 w-4' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.2" fill="#16A34A" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.75" />
      <path d="M7.5 3V6.5M16.5 3V6.5M3.5 9.5H20.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <rect x="7.5" y="12.5" width="3" height="3" rx="0.8" fill="#4ADE80" />
      <rect x="13.5" y="12.5" width="3" height="3" rx="0.8" fill="currentColor" />
    </svg>
  );
}

export function SidebarToggleSvgIcon({
  collapsed = false,
  className = 'h-4 w-4',
}: SvgIconProps & { collapsed?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="4" width="17" height="16" rx="3.2" stroke="currentColor" strokeWidth="1.75" />
      <path d="M9.5 4V20" stroke="currentColor" strokeWidth="1.75" />
      <path
        d={collapsed ? 'M13.5 9.5L16 12L13.5 14.5' : 'M15.8 9.5L13.3 12L15.8 14.5'}
        stroke="#16A34A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowRightSvgIcon({ className = 'h-4 w-4' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <path d="M4.5 10H15.5M15.5 10L11 5.5M15.5 10L11 14.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PurchaseOrderSvgIcon({ className = 'h-6 w-6' }: SvgIconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect
        x="4.5"
        y="5"
        width="13.5"
        height="18"
        rx="2.6"
        fill="#4F46E5"
        fillOpacity="0.14"
        stroke="#4338CA"
        strokeWidth="1.7"
      />
      <path d="M8 9.5H14.5M8 13H12.5" stroke="#4338CA" strokeWidth="1.65" strokeLinecap="round" />
      <rect
        x="13.5"
        y="12.5"
        width="10.5"
        height="10.5"
        rx="2.4"
        fill="#16A34A"
        fillOpacity="0.22"
        stroke="#15803D"
        strokeWidth="1.7"
      />
      <path
        d="M18.75 15V19.6M18.75 19.6L16.7 17.6M18.75 19.6L20.8 17.6"
        stroke="#15803D"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

