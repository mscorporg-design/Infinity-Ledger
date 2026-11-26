import type { AppModuleId } from '../types/ledger';
import {
  CashbookWalletSvgIcon,
  CashflowWaveSvgIcon,
  CloudBackupSvgIcon,
  CurrencyGlobeSvgIcon,
  ExpenseReceiptSvgIcon,
  HomeDashboardSvgIcon,
  InventoryBoxSvgIcon,
  InvoiceDocSvgIcon,
  LedgerBookSvgIcon,
  MasterCrownSvgIcon,
  PurchaseOrderSvgIcon,
  QuotationSvgIcon,
  RecurringSyncSvgIcon,
  RemindersBellSvgIcon,
  ReportsChartSvgIcon,
  SidebarToggleSvgIcon,
  TaxPercentSvgIcon,
  TeamUsersSvgIcon,
} from './FinanceSvgIcons';

interface DesktopSidebarProps {
  activeModule: AppModuleId;
  collapsed: boolean;
  isCloudSignedIn: boolean;
  isMasterAdmin?: boolean;
  overBudgetCount?: number;
  lowStockCount?: number;
  pendingPoCount?: number;
  onToggleCollapse: () => void;
  onSelectModule: (mod: AppModuleId) => void;
  onOpenBusinessTeam: () => void;
}

interface SidebarNavItem {
  id: string;
  label: string;
  icon: typeof HomeDashboardSvgIcon;
  badge?: number;
  active: boolean;
  onClick: () => void;
}

export function DesktopSidebar({
  activeModule,
  collapsed,
  isCloudSignedIn,
  isMasterAdmin = false,
  overBudgetCount = 0,
  lowStockCount = 0,
  pendingPoCount = 0,
  onToggleCollapse,
  onSelectModule,
  onOpenBusinessTeam,
}: DesktopSidebarProps) {
  const workspaceItems: SidebarNavItem[] = [
    {
      id: 'home',
      label: 'Dashboard Home',
      icon: HomeDashboardSvgIcon,
      active: activeModule === 'home',
      onClick: () => onSelectModule('home'),
    },
    {
      id: 'ledger',
      label: 'Parties / Ledger',
      icon: LedgerBookSvgIcon,
      active: activeModule === 'ledger',
      onClick: () => onSelectModule('ledger'),
    },
    {
      id: 'analytics',
      label: 'Analytics & Graphs',
      icon: CashflowWaveSvgIcon,
      active: activeModule === 'analytics',
      onClick: () => onSelectModule('analytics'),
    },
  ];

  const accountingItems: SidebarNavItem[] = [
    {
      id: 'invoices',
      label: 'Invoices',
      icon: InvoiceDocSvgIcon,
      active: activeModule === 'invoices',
      onClick: () => onSelectModule('invoices'),
    },
    {
      id: 'quotations',
      label: 'Quotations',
      icon: QuotationSvgIcon,
      active: activeModule === 'quotations',
      onClick: () => onSelectModule('quotations'),
    },
    {
      id: 'purchaseOrders',
      label: 'Purchase Orders',
      icon: PurchaseOrderSvgIcon,
      badge: pendingPoCount > 0 ? pendingPoCount : undefined,
      active: activeModule === 'purchaseOrders',
      onClick: () => onSelectModule('purchaseOrders'),
    },
    {
      id: 'cashbook',
      label: 'Cashbook',
      icon: CashbookWalletSvgIcon,
      active: activeModule === 'cashbook',
      onClick: () => onSelectModule('cashbook'),
    },
    {
      id: 'expenses',
      label: 'Expenses & Budgets',
      icon: ExpenseReceiptSvgIcon,
      badge: overBudgetCount > 0 ? overBudgetCount : undefined,
      active: activeModule === 'expenses',
      onClick: () => onSelectModule('expenses'),
    },
    {
      id: 'inventory',
      label: 'Inventory',
      icon: InventoryBoxSvgIcon,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
      active: activeModule === 'inventory',
      onClick: () => onSelectModule('inventory'),
    },
    {
      id: 'recurring',
      label: 'Recurring',
      icon: RecurringSyncSvgIcon,
      active: activeModule === 'recurring',
      onClick: () => onSelectModule('recurring'),
    },
    {
      id: 'reports',
      label: 'Financial Reports',
      icon: ReportsChartSvgIcon,
      active: activeModule === 'reports',
      onClick: () => onSelectModule('reports'),
    },
    {
      id: 'reminders',
      label: 'Reminders',
      icon: RemindersBellSvgIcon,
      active: activeModule === 'reminders',
      onClick: () => onSelectModule('reminders'),
    },
  ];

  const systemItems: SidebarNavItem[] = [
    {
      id: 'currency',
      label: 'Multi-Currency',
      icon: CurrencyGlobeSvgIcon,
      active: activeModule === 'currency',
      onClick: () => onSelectModule('currency'),
    },
    {
      id: 'tax',
      label: 'Tax Settings',
      icon: TaxPercentSvgIcon,
      active: activeModule === 'tax',
      onClick: () => onSelectModule('tax'),
    },
    {
      id: 'staff',
      label: 'Staff & Businesses',
      icon: TeamUsersSvgIcon,
      active: false,
      onClick: onOpenBusinessTeam,
    },
    {
      id: 'backup',
      label: 'Cloud Backup',
      icon: CloudBackupSvgIcon,
      active: activeModule === 'backup',
      onClick: () => onSelectModule('backup'),
    },
    ...(isCloudSignedIn && isMasterAdmin
      ? [
          {
            id: 'masterAdmin',
            label: 'Master Admin',
            icon: MasterCrownSvgIcon,
            active: activeModule === 'masterAdmin',
            onClick: () => onSelectModule('masterAdmin'),
          },
        ]
      : []),
  ];

  const renderGroup = (title: string, items: SidebarNavItem[]) => (
    <div className="space-y-1">
      {!collapsed && (
        <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {title}
        </div>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            title={collapsed ? item.label : undefined}
            aria-label={item.label}
            aria-current={item.active ? 'page' : undefined}
            className={`group relative flex min-h-[42px] w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-xs font-semibold transition-all cursor-pointer ${
              collapsed ? 'justify-center' : ''
            } ${
              item.active
                ? 'bg-emerald-50 text-[#15803d] ring-1 ring-emerald-200/80 dark:bg-emerald-950/55 dark:text-[#4ade80] dark:ring-emerald-800/60'
                : 'text-slate-600 hover:bg-slate-100/85 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${
                item.active
                  ? 'bg-white shadow-xs dark:bg-slate-900'
                  : 'bg-slate-100/70 dark:bg-slate-800/60'
              }`}
            >
              <Icon className="h-5 w-5" />
            </span>

            {!collapsed && (
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
            )}

            {item.badge !== undefined && (
              <span
                className={`font-mono text-[10px] font-bold tabular-nums text-red-600 dark:text-red-400 ${
                  collapsed ? 'absolute top-1.5 right-1.5' : ''
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <aside
      aria-label="Desktop navigation sidebar"
      className={`no-print hidden md:flex shrink-0 flex-col justify-between border-r border-slate-200/80 bg-white/85 backdrop-blur-md transition-[width] duration-200 dark:border-slate-800 dark:bg-slate-950/85 sticky top-[69px] h-[calc(100vh-69px)] overflow-y-auto ${
        collapsed ? 'w-[74px] px-2 py-4' : 'w-60 px-3 py-4'
      }`}
    >
      <div className="space-y-5">
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between px-2'}`}>
          {!collapsed && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#16a34a] dark:text-[#4ade80]">
              Navigation
            </span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SidebarToggleSvgIcon collapsed={collapsed} className="h-4 w-4" />
          </button>
        </div>

        {renderGroup('Workspace', workspaceItems)}
        {renderGroup('Accounting', accountingItems)}
        {renderGroup('Settings & Cloud', systemItems)}
      </div>
    </aside>
  );
}
