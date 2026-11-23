import { ArrowUpDown, Search, Star } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import { api } from '../api/client'
import { AnalyticsCard } from '../components/ui/AnalyticsCard'
import { ChartTooltip } from '../components/ui/ChartTooltip'
import { Pagination } from '../components/ui/Pagination'
import type { SqlInspection } from '../components/ui/SqlDrawer'
import { EmptyState, ErrorState, SkeletonChart, SkeletonTable } from '../components/ui/States'
import { CopyableId } from '../components/ui/StatusBadge'
import {
  CHART_COLORS,
  SEQUENTIAL,
  axisProps,
  barCursor,
  fmt,
} from '../theme/chartTheme'
import type {
  AnalyticsEnvelope,
  MetaFiltersResponse,
  SellersData,
  TopProductsData,
} from '../types/api'

interface ProductsSellersPageProps {
  filtersMeta: MetaFiltersResponse | null
  onInspectSql: (inspection: SqlInspection) => void
}

export function ProductsSellersPage({ filtersMeta, onInspectSql }: ProductsSellersPageProps) {
  const [tab, setTab] = useState<'categories' | 'products' | 'sellers'>('categories')

  // Products / Categories state
  const [prodSort, setProdSort] = useState<'revenue' | 'units' | 'orders' | 'avg_price'>('revenue')
  const [prodLimit, setProdLimit] = useState(15)
  const [prodCategory, setProdCategory] = useState('')
  const [prodRes, setProdRes] = useState<AnalyticsEnvelope<TopProductsData> | null>(null)
  const [loadingProd, setLoadingProd] = useState(true)
  const [errorProd, setErrorProd] = useState<string | null>(null)

  // Sellers state
  const [sellerPage, setSellerPage] = useState(1)
  const [sellerPageSize, setSellerPageSize] = useState(20)
  const [sellerSort, setSellerSort] = useState<
    'revenue' | 'orders' | 'avg_review_score' | 'on_time_rate' | 'freight_ratio'
  >('revenue')
  const [sellerDir, setSellerDir] = useState<'desc' | 'asc'>('desc')
  const [sellerState, setSellerState] = useState('')
  const [sellerSearch, setSellerSearch] = useState('')
  const [debouncedSellerSearch, setDebouncedSellerSearch] = useState('')
  const [sellerRes, setSellerRes] = useState<AnalyticsEnvelope<SellersData> | null>(null)
  const [loadingSellers, setLoadingSellers] = useState(true)
  const [errorSellers, setErrorSellers] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSellerSearch(sellerSearch.trim())
      setSellerPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [sellerSearch])

  const fetchProducts = useCallback(async () => {
    setLoadingProd(true)
    setErrorProd(null)
    try {
      const data = await api.topProducts({
        limit: prodLimit,
        sort_by: prodSort,
        category: prodCategory || undefined,
      })
      setProdRes(data)
    } catch (err) {
      setErrorProd(err instanceof Error ? err.message : 'Failed to load products')
    } finally {
      setLoadingProd(false)
    }
  }, [prodCategory, prodLimit, prodSort])

  const fetchSellers = useCallback(async () => {
    setLoadingSellers(true)
    setErrorSellers(null)
    try {
      const data = await api.sellers({
        page: sellerPage,
        page_size: sellerPageSize,
        sort_by: sellerSort,
        sort_dir: sellerDir,
        state: sellerState || undefined,
        search: debouncedSellerSearch || undefined,
      })
      setSellerRes(data)
    } catch (err) {
      setErrorSellers(err instanceof Error ? err.message : 'Failed to load sellers')
    } finally {
      setLoadingSellers(false)
    }
  }, [debouncedSellerSearch, sellerDir, sellerPage, sellerPageSize, sellerSort, sellerState])

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  useEffect(() => {
    fetchSellers()
  }, [fetchSellers])

  const categories = prodRes?.data.top_categories ?? []
  const products = prodRes?.data.top_products ?? []
  const maxProdRev = Math.max(1, ...products.map((p) => p.revenue))

  const leaderboard = sellerRes?.data.leaderboard
  const sellerItems = leaderboard?.items ?? []
  const maxSellerRev = Math.max(1, ...sellerItems.map((s) => s.total_revenue))
  const stateSummary = useMemo(
    () => [...(sellerRes?.data.state_summary ?? [])].slice(0, 12),
    [sellerRes]
  )

  const toggleSellerSort = (col: typeof sellerSort) => {
    if (sellerSort === col) {
      setSellerDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSellerSort(col)
      setSellerDir('desc')
    }
    setSellerPage(1)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">ANALYTICS · 03</div>
          <h1 className="font-display text-display-lg text-ink">Products &amp; Sellers</h1>
          <p className="text-body text-ink-secondary max-w-2xl mt-1">
            Category revenue concentration, top-selling SKUs, and seller fulfillment &amp; review benchmarks.
          </p>
        </div>

        <div className="flex border-b border-subtle gap-6">
          {(
            [
              { key: 'categories', label: 'Categories' },
              { key: 'products', label: 'Products' },
              { key: 'sellers', label: 'Sellers' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                tab === t.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-ink-secondary hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <hr className="border-subtle" />

      {/* CATEGORIES TAB */}
      {tab === 'categories' && (
        <div className="space-y-6">
          {errorProd && <ErrorState message={errorProd} onRetry={fetchProducts} />}

          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-12 xl:col-span-7">
              <AnalyticsCard
                eyebrow="MERCHANDISING"
                title="Top Categories by Revenue"
                deck="English-translated Olist categories ranked by total item GMV."
                sources="order_items ⨝ products ⨝ product_category_name_translation"
                executionMs={prodRes?.execution_ms}
                sql={prodRes?.sql}
                onInspectSql={
                  prodRes
                    ? () =>
                        onInspectSql({
                          title: 'Top Products & Categories Query',
                          sources: 'order_items ⨝ products ⨝ order_reviews',
                          sql: prodRes.sql,
                          executionMs: prodRes.execution_ms,
                        })
                    : undefined
                }
              >
                {loadingProd ? (
                  <SkeletonChart height={360} />
                ) : (
                  <div className="h-[360px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={categories.slice(0, 15)}
                        layout="vertical"
                        margin={{ top: 4, right: 20, left: 16, bottom: 0 }}
                      >
                        <CartesianGrid stroke="#E6DDCC" strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" {...axisProps} tickFormatter={(v) => fmt.brlCompact(v)} />
                        <YAxis
                          type="category"
                          dataKey="category"
                          {...axisProps}
                          width={150}
                          tickFormatter={(c) => fmt.category(c)}
                        />
                        <Tooltip
                          cursor={barCursor}
                          content={
                            <ChartTooltip
                              labelFormatter={(l) => fmt.category(String(l))}
                              valueFormatter={(v) => fmt.brl(Number(v))}
                            />
                          }
                        />
                        <Bar
                          dataKey="revenue"
                          name="Revenue"
                          fill={CHART_COLORS[0]}
                          radius={[0, 4, 4, 0]}
                          maxBarSize={20}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </AnalyticsCard>
            </div>

            <div className="col-span-12 xl:col-span-5">
              <AnalyticsCard
                eyebrow="POSITIONING"
                title="Avg Price vs Units Sold"
                deck="Bubble size represents total category revenue."
                sources="order_items ⨝ products"
                executionMs={prodRes?.execution_ms}
                sql={prodRes?.sql}
                onInspectSql={
                  prodRes
                    ? () =>
                        onInspectSql({
                          title: 'Category Price vs Volume',
                          sources: 'order_items ⨝ products',
                          sql: prodRes.sql,
                          executionMs: prodRes.execution_ms,
                        })
                    : undefined
                }
              >
                {loadingProd ? (
                  <SkeletonChart height={360} />
                ) : (
                  <div className="h-[360px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
                        <CartesianGrid stroke="#E6DDCC" strokeDasharray="3 3" />
                        <XAxis
                          type="number"
                          dataKey="avg_price"
                          name="Avg Price"
                          {...axisProps}
                          tickFormatter={(v) => fmt.brlCompact(v)}
                        />
                        <YAxis
                          type="number"
                          dataKey="units_sold"
                          name="Units Sold"
                          {...axisProps}
                          width={54}
                          tickFormatter={(v) => fmt.int(v)}
                        />
                        <ZAxis type="number" dataKey="revenue" range={[50, 420]} name="Revenue" />
                        <Tooltip
                          cursor={{ strokeDasharray: '3 3', stroke: '#CFC3AC' }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null
                            const c = payload[0].payload as TopProductsData['top_categories'][number]
                            return (
                              <div className="bg-surface border border-subtle rounded-md shadow-raised px-3 py-2 text-body-sm space-y-1">
                                <div className="eyebrow">{fmt.category(c.category)}</div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-ink-secondary">Revenue</span>
                                  <span className="num font-medium">{fmt.brl(c.revenue)}</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-ink-secondary">Avg Price</span>
                                  <span className="num font-medium">{fmt.brl(c.avg_price)}</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-ink-secondary">Units</span>
                                  <span className="num font-medium">{fmt.int(c.units_sold)}</span>
                                </div>
                              </div>
                            )
                          }}
                        />
                        <Scatter data={categories} fill={CHART_COLORS[1]} fillOpacity={0.72} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </AnalyticsCard>
            </div>
          </div>

          <AnalyticsCard eyebrow="BREAKDOWN" title="Category Performance Table" noPadding>
            {loadingProd ? (
              <SkeletonTable rows={8} cols={6} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="th">Category</th>
                      <th className="th text-right">Revenue</th>
                      <th className="th text-right">Share</th>
                      <th className="th text-right">Units Sold</th>
                      <th className="th text-right">Orders</th>
                      <th className="th text-right">Avg Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => (
                      <tr key={cat.category} className="hover:bg-surface-2/60 transition-colors">
                        <td className="td font-medium">{fmt.category(cat.category)}</td>
                        <td className="td text-right num font-medium">{fmt.brl(cat.revenue)}</td>
                        <td className="td text-right num">{fmt.pct(cat.revenue_share_pct)}</td>
                        <td className="td text-right num">{fmt.int(cat.units_sold)}</td>
                        <td className="td text-right num">{fmt.int(cat.order_count)}</td>
                        <td className="td text-right num">{fmt.brl(cat.avg_price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AnalyticsCard>
        </div>
      )}

      {/* PRODUCTS TAB */}
      {tab === 'products' && (
        <AnalyticsCard
          eyebrow="SKU LEADERBOARD"
          title="Top-Selling Products"
          deck="Ranked individual SKUs across Olist marketplace."
          sources="order_items ⨝ products ⨝ order_reviews"
          executionMs={prodRes?.execution_ms}
          sql={prodRes?.sql}
          onInspectSql={
            prodRes
              ? () =>
                  onInspectSql({
                    title: 'Top Products Leaderboard Query',
                    sources: 'order_items ⨝ products ⨝ order_reviews',
                    sql: prodRes.sql,
                    executionMs: prodRes.execution_ms,
                  })
              : undefined
          }
          noPadding
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                className="input h-8 w-44 text-xs"
              >
                <option value="">All Categories</option>
                {(filtersMeta?.categories ?? []).map((c) => (
                  <option key={c} value={c}>
                    {fmt.category(c)}
                  </option>
                ))}
              </select>
              <select
                value={prodSort}
                onChange={(e) => setProdSort(e.target.value as typeof prodSort)}
                className="input h-8 w-32 text-xs"
              >
                <option value="revenue">By Revenue</option>
                <option value="units">By Units</option>
                <option value="orders">By Orders</option>
                <option value="avg_price">By Avg Price</option>
              </select>
              <select
                value={prodLimit}
                onChange={(e) => setProdLimit(Number(e.target.value))}
                className="input h-8 w-24 text-xs num"
              >
                {[15, 30, 50].map((l) => (
                  <option key={l} value={l}>
                    Top {l}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          {errorProd ? (
            <div className="p-5">
              <ErrorState message={errorProd} onRetry={fetchProducts} />
            </div>
          ) : loadingProd ? (
            <SkeletonTable rows={10} cols={7} />
          ) : products.length === 0 ? (
            <EmptyState
              title="No products found"
              description="Try clearing the category filter."
              actionLabel="Clear filter"
              onAction={() => setProdCategory('')}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="th w-16">Rank</th>
                    <th className="th">Product ID</th>
                    <th className="th">Category</th>
                    <th className="th text-right">Units</th>
                    <th className="th text-right">Orders</th>
                    <th className="th text-right">Revenue</th>
                    <th className="th text-right">Avg Price</th>
                    <th className="th text-right">Review</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p, idx) => (
                    <tr key={p.product_id} className="hover:bg-surface-2/60 transition-colors">
                      <td className="td-dense font-display text-title num">
                        <span className={idx < 3 ? 'text-accent font-semibold' : 'text-ink-tertiary'}>
                          #{idx + 1}
                        </span>
                      </td>
                      <td className="td-dense">
                        <CopyableId id={p.product_id} />
                      </td>
                      <td className="td-dense">{fmt.category(p.category)}</td>
                      <td className="td-dense text-right num">{fmt.int(p.units_sold)}</td>
                      <td className="td-dense text-right num">{fmt.int(p.order_count)}</td>
                      <td className="td-dense text-right num">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <div className="w-16 h-1.5 rounded-full bg-primary-soft overflow-hidden hidden sm:block">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${(p.revenue / maxProdRev) * 100}%` }}
                            />
                          </div>
                          <span className="font-medium">{fmt.brl(p.revenue)}</span>
                        </div>
                      </td>
                      <td className="td-dense text-right num">{fmt.brl(p.avg_price)}</td>
                      <td className="td-dense text-right num">
                        <span className="inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-ochre text-ochre" />
                          {fmt.rating(p.avg_review_score)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AnalyticsCard>
      )}

      {/* SELLERS TAB */}
      {tab === 'sellers' && (
        <div className="space-y-6">
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-12 lg:col-span-6">
              <AnalyticsCard
                eyebrow="QUALITY QUADRANT"
                title="On-Time Delivery vs Review Score"
                deck="Top sellers plotted by fulfillment reliability and customer satisfaction."
                sources="sellers ⨝ order_items ⨝ orders ⨝ order_reviews"
                executionMs={sellerRes?.execution_ms}
                sql={sellerRes?.sql}
                onInspectSql={
                  sellerRes
                    ? () =>
                        onInspectSql({
                          title: 'Seller Performance & State Summary',
                          sources: 'sellers ⨝ order_items ⨝ orders ⨝ order_reviews',
                          sql: sellerRes.sql,
                          executionMs: sellerRes.execution_ms,
                        })
                    : undefined
                }
              >
                {loadingSellers ? (
                  <SkeletonChart height={260} />
                ) : (
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ScatterChart margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
                        <CartesianGrid stroke="#E6DDCC" strokeDasharray="3 3" />
                        <XAxis
                          type="number"
                          dataKey="on_time_delivery_rate"
                          name="On-Time %"
                          domain={[50, 100]}
                          {...axisProps}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <YAxis
                          type="number"
                          dataKey="avg_review_score"
                          name="Avg Review"
                          domain={[1, 5]}
                          {...axisProps}
                          width={40}
                        />
                        <ZAxis type="number" dataKey="total_revenue" range={[40, 300]} name="Revenue" />
                        <ReferenceLine x={90} stroke="#CFC3AC" strokeDasharray="3 3" />
                        <ReferenceLine y={4.0} stroke="#CFC3AC" strokeDasharray="3 3" />
                        <Tooltip
                          cursor={{ strokeDasharray: '3 3', stroke: '#CFC3AC' }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null
                            const s = payload[0].payload as SellersData['leaderboard']['items'][number]
                            return (
                              <div className="bg-surface border border-subtle rounded-md shadow-raised px-3 py-2 text-body-sm space-y-1">
                                <div className="eyebrow">
                                  {s.seller_city} · {s.seller_state}
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-ink-secondary">On-time</span>
                                  <span className="num font-medium">{fmt.pct(s.on_time_delivery_rate)}</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-ink-secondary">Review</span>
                                  <span className="num font-medium">{fmt.rating(s.avg_review_score)} ★</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-ink-secondary">Revenue</span>
                                  <span className="num font-medium">{fmt.brl(s.total_revenue)}</span>
                                </div>
                              </div>
                            )
                          }}
                        />
                        <Scatter data={sellerItems} fill={CHART_COLORS[0]} fillOpacity={0.7} />
                      </ScatterChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </AnalyticsCard>
            </div>

            <div className="col-span-12 lg:col-span-6">
              <AnalyticsCard
                eyebrow="GEOGRAPHY"
                title="Revenue by Seller State"
                deck="Top Brazilian states by seller-originated GMV."
                sources="sellers ⨝ order_items"
                executionMs={sellerRes?.execution_ms}
                sql={sellerRes?.sql}
                onInspectSql={
                  sellerRes
                    ? () =>
                        onInspectSql({
                          title: 'Seller State Revenue Summary',
                          sources: 'sellers ⨝ order_items',
                          sql: sellerRes.sql,
                          executionMs: sellerRes.execution_ms,
                        })
                    : undefined
                }
              >
                {loadingSellers ? (
                  <SkeletonChart height={260} />
                ) : (
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stateSummary}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid stroke="#E6DDCC" strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" {...axisProps} tickFormatter={(v) => fmt.brlCompact(v)} />
                        <YAxis type="category" dataKey="state" {...axisProps} width={38} />
                        <Tooltip
                          cursor={barCursor}
                          content={
                            <ChartTooltip valueFormatter={(v) => fmt.brl(Number(v))} />
                          }
                        />
                        <Bar dataKey="total_revenue" name="Revenue" radius={[0, 4, 4, 0]} maxBarSize={18}>
                          {stateSummary.map((st, idx) => (
                            <Cell
                              key={st.state}
                              fill={SEQUENTIAL[Math.max(2, SEQUENTIAL.length - 1 - (idx % 4))]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </AnalyticsCard>
            </div>
          </div>

          <AnalyticsCard
            eyebrow="LEADERBOARD"
            title="Seller Performance"
            deck="Sortable, searchable directory of active marketplace sellers."
            noPadding
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-52">
                  <Search className="w-3.5 h-3.5 text-ink-tertiary absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={sellerSearch}
                    onChange={(e) => setSellerSearch(e.target.value)}
                    placeholder="Search ID or city…"
                    className="input h-8 pl-8 text-xs"
                  />
                </div>
                <select
                  value={sellerState}
                  onChange={(e) => {
                    setSellerState(e.target.value)
                    setSellerPage(1)
                  }}
                  className="input h-8 w-28 text-xs"
                >
                  <option value="">All States</option>
                  {(filtersMeta?.customer_states ?? []).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            }
          >
            {errorSellers ? (
              <div className="p-5">
                <ErrorState message={errorSellers} onRetry={fetchSellers} />
              </div>
            ) : loadingSellers ? (
              <SkeletonTable rows={8} cols={8} />
            ) : sellerItems.length === 0 ? (
              <EmptyState
                title="No sellers match these filters"
                actionLabel="Clear filters"
                onAction={() => {
                  setSellerSearch('')
                  setSellerState('')
                }}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr>
                        <th className="th">Seller ID</th>
                        <th className="th">Location</th>
                        <th className="th text-right">
                          <button
                            type="button"
                            onClick={() => toggleSellerSort('revenue')}
                            className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                          >
                            Revenue <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="th text-right">
                          <button
                            type="button"
                            onClick={() => toggleSellerSort('orders')}
                            className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                          >
                            Orders <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="th text-right">Units</th>
                        <th className="th text-right">
                          <button
                            type="button"
                            onClick={() => toggleSellerSort('avg_review_score')}
                            className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                          >
                            Review <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="th text-right">
                          <button
                            type="button"
                            onClick={() => toggleSellerSort('on_time_rate')}
                            className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                          >
                            On-Time <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="th text-right">
                          <button
                            type="button"
                            onClick={() => toggleSellerSort('freight_ratio')}
                            className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                          >
                            Freight % <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sellerItems.map((s) => {
                        const onTimeCls =
                          s.on_time_delivery_rate >= 95
                            ? 'bg-success-soft text-success'
                            : s.on_time_delivery_rate >= 85
                              ? 'bg-warning-soft text-warning'
                              : 'bg-danger-soft text-danger'
                        return (
                          <tr key={s.seller_id} className="hover:bg-surface-2/60 transition-colors">
                            <td className="td-dense">
                              <CopyableId id={s.seller_id} />
                            </td>
                            <td className="td-dense">
                              <span className="capitalize">{s.seller_city}</span>{' '}
                              <span className="chip-state ml-1">{s.seller_state}</span>
                            </td>
                            <td className="td-dense text-right num">
                              <div className="inline-flex items-center gap-2 justify-end">
                                <div className="w-14 h-1.5 rounded-full bg-primary-soft overflow-hidden hidden sm:block">
                                  <div
                                    className="h-full rounded-full bg-primary"
                                    style={{ width: `${(s.total_revenue / maxSellerRev) * 100}%` }}
                                  />
                                </div>
                                <span className="font-medium">{fmt.brl(s.total_revenue)}</span>
                              </div>
                            </td>
                            <td className="td-dense text-right num">{fmt.int(s.total_orders)}</td>
                            <td className="td-dense text-right num">{fmt.int(s.units_sold)}</td>
                            <td className="td-dense text-right num">
                              <span className="inline-flex items-center gap-1">
                                <Star className="w-3.5 h-3.5 fill-ochre text-ochre" />
                                {fmt.rating(s.avg_review_score)}
                              </span>
                            </td>
                            <td className="td-dense text-right num">
                              <span className={`badge ${onTimeCls}`}>
                                {fmt.pct(s.on_time_delivery_rate)}
                              </span>
                            </td>
                            <td
                              className={`td-dense text-right num ${
                                s.freight_ratio_pct > 25 ? 'text-warning font-medium' : ''
                              }`}
                            >
                              {fmt.pct(s.freight_ratio_pct)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {leaderboard && (
                  <Pagination
                    page={leaderboard.page}
                    pageSize={leaderboard.page_size}
                    total={leaderboard.total}
                    totalPages={leaderboard.total_pages}
                    onPageChange={setSellerPage}
                    onPageSizeChange={(sz) => {
                      setSellerPageSize(sz)
                      setSellerPage(1)
                    }}
                  />
                )}
              </>
            )}
          </AnalyticsCard>
        </div>
      )}
    </div>
  )
}
