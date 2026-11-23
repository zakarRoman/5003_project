import { useEffect, useState } from 'react'
import { api } from './api/client'
import { AppShell, type RouteKey } from './components/layout/AppShell'
import { SqlDrawer, type SqlInspection } from './components/ui/SqlDrawer'
import { ToastProvider } from './components/ui/Toast'
import { CustomersAdminPage } from './pages/CustomersAdminPage'
import { OrdersAdminPage } from './pages/OrdersAdminPage'
import { OverviewPage } from './pages/OverviewPage'
import { ProductsSellersPage } from './pages/ProductsSellersPage'
import { RetentionPage } from './pages/RetentionPage'
import { RfmPage } from './pages/RfmPage'
import { SqlExplorerPage } from './pages/SqlExplorerPage'
import type { HealthResponse, MetaFiltersResponse } from './types/api'

function AppContent() {
  const [route, setRoute] = useState<RouteKey>('overview')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [filtersMeta, setFiltersMeta] = useState<MetaFiltersResponse | null>(null)
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({ start: '', end: '' })
  const [sqlInspection, setSqlInspection] = useState<SqlInspection | null>(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    let active = true
    const loadBoot = async () => {
      try {
        const [h, f] = await Promise.all([api.health(), api.metaFilters()])
        if (!active) return
        setHealth(h)
        setFiltersMeta(f)
      } catch {
        // Health / filters may retry on next navigation if backend is still starting
      }
    }
    loadBoot()
    return () => {
      active = false
    }
  }, [])

  return (
    <AppShell
      activeRoute={route}
      onNavigate={setRoute}
      health={health}
      dateRange={dateRange}
      dateBounds={{
        min: filtersMeta?.date_range.min_date ?? '',
        max: filtersMeta?.date_range.max_date ?? '',
      }}
      onDateRangeChange={setDateRange}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
    >
      {route === 'overview' && (
        <OverviewPage
          dateRange={dateRange}
          filtersMeta={filtersMeta}
          onInspectSql={setSqlInspection}
        />
      )}
      {route === 'rfm' && <RfmPage onInspectSql={setSqlInspection} />}
      {route === 'products' && (
        <ProductsSellersPage filtersMeta={filtersMeta} onInspectSql={setSqlInspection} />
      )}
      {route === 'retention' && (
        <RetentionPage dateRange={dateRange} onInspectSql={setSqlInspection} />
      )}
      {route === 'orders' && <OrdersAdminPage filtersMeta={filtersMeta} />}
      {route === 'customers' && <CustomersAdminPage filtersMeta={filtersMeta} />}
      {route === 'sql' && <SqlExplorerPage />}

      <SqlDrawer inspection={sqlInspection} onClose={() => setSqlInspection(null)} />
    </AppShell>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  )
}
