import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Contact,
  DatabaseZap,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  ReceiptText,
  Repeat,
  Sun,
  Users,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { HealthResponse } from '../../types/api'

export type RouteKey =
  | 'overview'
  | 'rfm'
  | 'products'
  | 'retention'
  | 'orders'
  | 'customers'
  | 'sql'

export interface NavItem {
  key: RouteKey
  label: string
  group: 'Analytics' | 'Administration' | 'Database'
  icon: typeof LayoutDashboard
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'overview', label: 'Overview', group: 'Analytics', icon: LayoutDashboard },
  { key: 'rfm', label: 'Customers · RFM', group: 'Analytics', icon: Users },
  { key: 'products', label: 'Products & Sellers', group: 'Analytics', icon: Package },
  { key: 'retention', label: 'Retention', group: 'Analytics', icon: Repeat },
  { key: 'orders', label: 'Orders', group: 'Administration', icon: ReceiptText },
  { key: 'customers', label: 'Customers', group: 'Administration', icon: Contact },
  { key: 'sql', label: 'SQL & Schema', group: 'Database', icon: DatabaseZap },
]

interface AppShellProps {
  activeRoute: RouteKey
  onNavigate: (route: RouteKey) => void
  health: HealthResponse | null
  dateRange: { start: string; end: string }
  dateBounds: { min: string; max: string }
  onDateRangeChange: (next: { start: string; end: string }) => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  children: ReactNode
}

export function AppShell({
  activeRoute,
  onNavigate,
  health,
  dateRange,
  dateBounds,
  onDateRangeChange,
  theme,
  onToggleTheme,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const currentNav = NAV_ITEMS.find((n) => n.key === activeRoute) ?? NAV_ITEMS[0]
  const groups: Array<NavItem['group']> = ['Analytics', 'Administration', 'Database']

  const renderNavContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-4 flex items-center justify-between border-b border-[#2A3A32]">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="w-3 h-3 rounded-[3px] bg-[#C4573A] shrink-0" />
          {!isCompact && (
            <span className="text-[#F6F1E7] text-base tracking-tight">
              <span className="font-sans font-semibold">Olist </span>
              <span className="font-display italic font-medium">Ledger</span>
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden md:inline-flex items-center justify-center w-7 h-7 rounded text-[#C9D3CB] hover:bg-[#2A3A32] hover:text-[#F6F1E7] transition-colors"
          aria-label={isCompact ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCompact ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden inline-flex items-center justify-center w-7 h-7 rounded text-[#C9D3CB] hover:bg-[#2A3A32]"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Primary Navigation">
        {groups.map((group) => (
          <div key={group}>
            {!isCompact && (
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#7F8D84]">
                {group}
              </div>
            )}
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon
                const isActive = activeRoute === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      onNavigate(item.key)
                      setMobileOpen(false)
                    }}
                    title={isCompact ? item.label : undefined}
                    className={`relative w-full h-9 px-3 rounded-md flex items-center gap-3 text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#2A3A32] text-[#F6F1E7] font-medium'
                        : 'text-[#C9D3CB] hover:bg-[#2A3A32]/70 hover:text-[#F6F1E7]'
                    }`}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#C4573A]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#2A3A32]">
        <div
          className={`rounded-md bg-[#16201B] px-3 py-2 flex items-center gap-2 text-xs font-mono text-[#C9D3CB] ${
            isCompact ? 'justify-center px-1' : ''
          }`}
          title={health ? `SQLite · ${health.db_path} (${health.tables_count} tables)` : 'Checking database...'}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              health?.database === 'connected' ? 'bg-[#4ADE80]' : 'bg-[#D49A2A]'
            }`}
          />
          {!isCompact && (
            <span className="truncate">
              {health?.database === 'connected'
                ? `olist.db · ${health.tables_count} tables`
                : 'Connecting…'}
            </span>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block shrink-0 bg-sidebar transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[rgba(30,27,22,0.5)]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[248px] bg-sidebar h-full shadow-overlay">
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-canvas/85 backdrop-blur-sm border-b border-subtle px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden btn-ghost h-8 w-8 p-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-body-sm truncate">
              <span className="text-ink-tertiary">{currentNav.group}</span>
              <span className="text-ink-tertiary">/</span>
              <span className="text-ink font-medium truncate">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {(activeRoute === 'overview' || activeRoute === 'retention') && (
              <div className="hidden sm:flex items-center gap-1.5 bg-surface border border-subtle rounded-sm px-2.5 h-8 text-xs">
                <Calendar className="w-3.5 h-3.5 text-ink-tertiary" strokeWidth={1.75} />
                <input
                  type="date"
                  value={dateRange.start}
                  min={dateBounds.min || undefined}
                  max={dateRange.end || dateBounds.max || undefined}
                  onChange={(e) => onDateRangeChange({ ...dateRange, start: e.target.value })}
                  className="bg-transparent text-ink font-mono text-xs focus:outline-none w-[112px]"
                  aria-label="Start date"
                />
                <span className="text-ink-tertiary">→</span>
                <input
                  type="date"
                  value={dateRange.end}
                  min={dateRange.start || dateBounds.min || undefined}
                  max={dateBounds.max || undefined}
                  onChange={(e) => onDateRangeChange({ ...dateRange, end: e.target.value })}
                  className="bg-transparent text-ink font-mono text-xs focus:outline-none w-[112px]"
                  aria-label="End date"
                />
                {(dateRange.start || dateRange.end) && (
                  <button
                    type="button"
                    onClick={() => onDateRangeChange({ start: '', end: '' })}
                    className="text-ink-tertiary hover:text-primary ml-1 text-[11px] font-medium cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              className="btn-secondary h-8 w-8 p-0"
              title={theme === 'light' ? 'Switch to Night Ledger' : 'Switch to Warm Paper'}
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4 text-ink-secondary" strokeWidth={1.75} />
              ) : (
                <Sun className="w-4 h-4 text-ochre" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-8 py-7">{children}</main>
      </div>
    </div>
  )
}
