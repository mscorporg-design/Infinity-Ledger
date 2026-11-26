interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-9 w-9 rounded-xl',
  md: 'h-11 w-11 rounded-2xl',
  lg: 'h-16 w-16 rounded-[20px]',
  xl: 'h-24 w-24 rounded-[28px]',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-[#16a34a] shadow-sm ring-1 ring-[#15803d]/40 ${SIZE_CLASSES[size]} ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        className="h-full w-full p-2"
        aria-label="INFINITY LEDGER logo"
      >
        <defs>
          <linearGradient id="infGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DCFCE7" />
          </linearGradient>
        </defs>
        <rect
          x="6"
          y="6"
          width="52"
          height="52"
          rx="14"
          fill="#15803d"
          fillOpacity="0.45"
        />
        <path
          d="M21 38c-4.4 0-8-3.6-8-8s3.6-8 8-8c6.2 0 11 16 22 16 4.4 0 8-3.6 8-8s-3.6-8-8-8c-6.2 0-11 16-22 16Z"
          fill="none"
          stroke="url(#infGrad)"
          strokeWidth="5.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20 47h24"
          stroke="#BBF7D0"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
