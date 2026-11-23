import { Star } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api/client'
import { AnalyticsCard } from '../components/ui/AnalyticsCard'
import { ChartTooltip } from '../components/ui/ChartTooltip'
import type { SqlInspection } from '../components/ui/SqlDrawer'
import { ErrorState, SkeletonChart, SkeletonKpi } from '../components/ui/States'
import {
  CHART_COLORS,
  DIVERGING,
  STATUS_STYLES,
  axisProps,
  barCursor,
  fmt,
  gridProps,
  lineCursor,
} from '../theme/chartTheme'
import type {
  AnalyticsEnvelope,
  MetaFiltersResponse,
  OverviewData,
  SalesTrendsData,
} from '../types/api'

interface OverviewPageProps {
  dateRange: { start: string; end: string }
  filtersMeta: MetaFiltersResponse | null
  onInspectSql: (inspection: SqlInspection) => void
}

type TrendMetric = 'revenue' | 'orders' | 'aov'

export function OverviewPage({ dateRange, filtersMeta, onInspectSql }: OverviewPageProps) {
  const [stateFilter, setStateFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('revenue')

  const [overviewRes, setOverviewRes] = useState<AnalyticsEnvelope<OverviewData> | null>(null)
  const [trendsRes, setTrendsRes] = useState<AnalyticsEnvelope<SalesTrendsData> | null>(null)
  const [loadingOverview, setLoadingOverview] = useState(true)
  const [loadingTrends, setLoadingTrends] = useState(true)
  const [errorOverview, setErrorOverview] = useState<string | null>(null)
  const [errorTrends, setErrorTrends] = useState<string | null>(null)

  const fetchOverview = useCallback(async () => {
    setLoadingOverview(true)
    setErrorOverview(null)
    try {
      const res = await api.overview({
        start_date: dateRange.start || undefined,
        end_date: dateRange.end || undefined,
      })
      setOverviewRes(res)
    } catch (err) {
      setErrorOverview(err instanceof Error ? err.message : 'Failed to load overview')
    } finally {
      setLoadingOverview(false)
    }
  }, [dateRange.end, dateRange.start])

  const fetchTrends = useCallback(async () => {
    setLoadingTrends(true)
    setErrorTrends(null)
    try {
      const res = await api.salesTrends({
        start_date: dateRange.start || undefined,
        end_date: dateRange.end || undefined,
        state: stateFilter || undefined,
        category: categoryFilter || undefined,
      })
      setTrendsRes(res)
    } catch (err) {
      setErrorTrends(err instanceof Error ? err.message : 'Failed to load sales trends')
    } finally {
      setLoadingTrends(false)
    }
  }, [categoryFilter, dateRange.end, dateRange.start, stateFilter])

  useEffect(() => {
    fetchOverview()
  }, [fetchOverview])

  useEffect(() => {
    fetchTrends()
  }, [fetchTrends])

  const kpis = overviewRes?.data.kpis
  const statusBreakdown = useMemo(
    () =>
      [...(overviewRes?.data.order_status_breakdown ?? [])].sort((a, b) => b.count - a.count),
    [overviewRes]
  )

  const series = trendsRes?.data.series ?? []
  const latestTrend = series.length > 0 ? series[series.length - 1] : null
  const avgAov = useMemo(() => {
    if (!series.length) return 0
    return series.reduce((acc, s) => acc + s.aov, 0) / series.length
  }, [series])

  const hasBlackFriday = useMemo(() => series.some((s) => s.month === '2017-11'), [series])

  const deliveredShare = statusBreakdown.find((s) => s.status === 'delivered')?.percentage ?? 0
  const canceledShare = statusBreakdown.find((s) => s.status === 'canceled')?.percentage ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">ANALYTICS · 01</div>
          <h1 className="font-display text-display-lg text-ink">Executive Overview</h1>
          <p className="text-body text-ink-secondary max-w-2xl mt-1">
            Marketplace health, monthly revenue trajectory, and fulfillment status across the Olist ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="input w-36 text-xs"
            aria-label="Filter trends by state"
          >
            <option value="">All States</option>
            {(filtersMeta?.customer_states ?? []).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input w-52 text-xs"
            aria-label="Filter trends by category"
          >
            <option value="">All Categories</option>
            {(filtersMeta?.categories ?? []).map((cat) => (
              <option key={cat} value={cat}>
                {fmt.category(cat)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <hr className="border-subtle" />

      {/* KPI Strip */}
      {errorOverview ? (
        <ErrorState title="Couldn't load executive KPIs" message={errorOverview} onRetry={fetchOverview} />
      ) : loadingOverview || !kpis ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 lg:gap-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonKpi key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4 lg:gap-6">
          <div className="card card-pad flex flex-col justify-between gap-2" title={fmt.brl(kpis.total_gmv)}>
            <span className="eyebrow">Gross Merchandise Value</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.brlCompact(kpis.total_gmv)}
            </span>
            <div className="flex items-center gap-2">
              {latestTrend?.mom_revenue_growth_pct != null ? (
                <span
                  className={`badge num ${
                    latestTrend.mom_revenue_growth_pct >= 0
                      ? 'bg-success-soft text-success'
                      : 'bg-danger-soft text-danger'
                  }`}
                >
                  {latestTrend.mom_revenue_growth_pct >= 0 ? '▲' : '▼'}{' '}
                  {Math.abs(latestTrend.mom_revenue_growth_pct).toFixed(1)}%
                </span>
              ) : (
                <span className="badge bg-primary-soft text-primary num">
                  {fmt.int(kpis.delivered_orders)} delivered
                </span>
              )}
              <span className="text-caption text-ink-tertiary">latest MoM</span>
            </div>
          </div>

          <div className="card card-pad flex flex-col justify-between gap-2">
            <span className="eyebrow">Total Orders</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.int(kpis.total_orders)}
            </span>
            <div className="flex items-center gap-2">
              <span className="badge bg-success-soft text-success num">
                {fmt.pct(kpis.on_time_delivery_rate)} on-time
              </span>
            </div>
          </div>

          <div className="card card-pad flex flex-col justify-between gap-2">
            <span className="eyebrow">Active Customers</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.int(kpis.active_customers)}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-caption text-ink-tertiary">Unique buyer accounts</span>
            </div>
          </div>

          <div className="card card-pad flex flex-col justify-between gap-2">
            <span className="eyebrow">Average Order Value</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.brl(kpis.average_order_value)}
            </span>
            <div className="flex items-center gap-2">
              <span className="badge bg-ochre-soft text-warning num">
                <Star className="w-3 h-3 fill-ochre text-ochre" />
                {fmt.rating(kpis.avg_review_score)} avg score
              </span>
            </div>
          </div>

          <div className="card card-pad flex flex-col justify-between gap-2 col-span-2 md:col-span-1">
            <span className="eyebrow">Repeat Purchase Rate</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.pct(kpis.repeat_purchase_rate, 2)}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-caption text-ink-tertiary">2+ orders per buyer</span>
            </div>
          </div>
        </div>
      )}

      {/* Row 2: Sales Trends (8 cols) + Order Status Breakdown (4 cols) */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-8">
          <AnalyticsCard
            eyebrow="TIME SERIES"
            title="Revenue & Order Volume"
            deck={
              stateFilter || categoryFilter
                ? `Filtered by ${[stateFilter, categoryFilter ? fmt.category(categoryFilter) : ''].filter(Boolean).join(' · ')}`
                : 'Monthly marketplace performance with Black Friday 2017 peak annotation.'
            }
            sources="orders ⨝ order_payments ⨝ order_items"
            executionMs={trendsRes?.execution_ms}
            sql={trendsRes?.sql}
            onInspectSql={
              trendsRes
                ? () =>
                    onInspectSql({
                      title: 'Sales Trends (Monthly GMV, Orders, MoM)',
                      sources: 'orders ⨝ order_payments ⨝ order_items',
                      sql: trendsRes.sql,
                      executionMs: trendsRes.execution_ms,
                    })
                : undefined
            }
            actions={
              <div className="inline-flex rounded-sm border border-subtle bg-surface-2 p-0.5 text-xs">
                {(['revenue', 'orders', 'aov'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTrendMetric(m)}
                    className={`px-2.5 py-1 rounded-[4px] font-medium capitalize transition-colors cursor-pointer ${
                      trendMetric === m
                        ? 'bg-surface text-ink shadow-card'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {m === 'aov' ? 'AOV' : m}
                  </button>
                ))}
              </div>
            }
          >
            {errorTrends ? (
              <ErrorState title="Couldn't load sales trends" message={errorTrends} onRetry={fetchTrends} />
            ) : loadingTrends ? (
              <SkeletonChart height={320} />
            ) : (
              <div aria-label="Monthly Revenue and Order Volume chart" className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={series} margin={{ top: 34, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={CHART_COLORS[0]} stopOpacity={0.22} />
                        <stop offset="100%" stopColor={CHART_COLORS[0]} stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid {...gridProps} />
                    <XAxis
                      dataKey="month"
                      {...axisProps}
                      tickFormatter={fmt.month}
                      minTickGap={24}
                    />
                    <YAxis
                      yAxisId="left"
                      {...axisProps}
                      width={68}
                      domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.18)]}
                      tickFormatter={(v) =>
                        trendMetric === 'orders' ? fmt.int(v) : fmt.brlCompact(v)
                      }
                    />
                    {trendMetric === 'revenue' && (
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        {...axisProps}
                        width={52}
                        domain={[0, (dataMax: number) => Math.ceil(dataMax * 1.18)]}
                        tickFormatter={(v) => fmt.int(v)}
                      />
                    )}
                    <Tooltip
                      cursor={lineCursor}
                      content={
                        <ChartTooltip
                          labelFormatter={(l) => fmt.monthLong(String(l))}
                          valueFormatter={(val, key) =>
                            key === 'orders' ? fmt.int(Number(val)) : fmt.brl(Number(val))
                          }
                        />
                      }
                    />
                    {hasBlackFriday && (
                      <>
                        <ReferenceArea
                          yAxisId="left"
                          x1="2017-11"
                          x2="2017-11"
                          fill="#F5DFD5"
                          fillOpacity={0.55}
                        />
                        <ReferenceLine
                          yAxisId="left"
                          x="2017-11"
                          stroke="#C4573A"
                          strokeDasharray="3 3"
                          strokeOpacity={0.7}
                          label={{
                            value: 'Black Friday',
                            position: 'top',
                            dy: -10,
                            fill: '#C4573A',
                            fontSize: 11,
                            fontWeight: 600,
                            fontFamily: 'Instrument Sans',
                          }}
                        />
                      </>
                    )}
                    {trendMetric === 'aov' && avgAov > 0 && (
                      <ReferenceLine
                        yAxisId="left"
                        y={avgAov}
                        stroke="#8C8270"
                        strokeDasharray="4 4"
                        label={{
                          value: `avg ${fmt.brl(avgAov)}`,
                          position: 'right',
                          fill: '#8C8270',
                          fontSize: 11,
                        }}
                      />
                    )}
                    {trendMetric === 'revenue' && (
                      <>
                        <Area
                          yAxisId="left"
                          type="monotone"
                          dataKey="revenue"
                          name="Revenue"
                          stroke={CHART_COLORS[0]}
                          strokeWidth={2}
                          fill="url(#revGrad)"
                          activeDot={{ r: 4, strokeWidth: 2, stroke: '#FCFAF5' }}
                        />
                        <Line
                          yAxisId="right"
                          type="monotone"
                          dataKey="orders"
                          name="Orders"
                          stroke={CHART_COLORS[1]}
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 4, strokeWidth: 2, stroke: '#FCFAF5' }}
                        />
                      </>
                    )}
                    {trendMetric === 'orders' && (
                      <Bar
                        yAxisId="left"
                        dataKey="orders"
                        name="Orders"
                        fill={CHART_COLORS[0]}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={32}
                      />
                    )}
                    {trendMetric === 'aov' && (
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="aov"
                        name="Average Order Value"
                        stroke={CHART_COLORS[2]}
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4, strokeWidth: 2, stroke: '#FCFAF5' }}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </AnalyticsCard>
        </div>

        <div className="col-span-12 xl:col-span-4">
          <AnalyticsCard
            eyebrow="FULFILLMENT"
            title="Order Status Breakdown"
            deck={`${fmt.pct(deliveredShare)} delivered · ${fmt.pct(canceledShare)} canceled`}
            sources="orders ⨝ order_payments"
            executionMs={overviewRes?.execution_ms}
            sql={overviewRes?.sql}
            onInspectSql={
              overviewRes
                ? () =>
                    onInspectSql({
                      title: 'Executive Overview & Status Breakdown',
                      sources: 'orders ⨝ order_payments ⨝ order_reviews',
                      sql: overviewRes.sql,
                      executionMs: overviewRes.execution_ms,
                    })
                : undefined
            }
          >
            {errorOverview ? (
              <ErrorState message={errorOverview} onRetry={fetchOverview} />
            ) : loadingOverview ? (
              <SkeletonChart height={320} />
            ) : (
              <div className="space-y-3">
                <div className="h-[220px] w-full" aria-label="Order status horizontal bar chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={statusBreakdown}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#E6DDCC" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" {...axisProps} tickFormatter={(v) => fmt.int(v)} />
                      <YAxis
                        type="category"
                        dataKey="status"
                        {...axisProps}
                        width={84}
                        tickFormatter={(s) => STATUS_STYLES[s]?.label ?? s}
                      />
                      <Tooltip
                        cursor={barCursor}
                        content={
                          <ChartTooltip
                            labelFormatter={(l) => STATUS_STYLES[String(l)]?.label ?? String(l)}
                            valueFormatter={(v) => fmt.int(Number(v))}
                          />
                        }
                      />
                      <Bar dataKey="count" name="Orders" radius={[0, 4, 4, 0]} maxBarSize={20}>
                        {statusBreakdown.map((entry) => (
                          <Cell
                            key={entry.status}
                            fill={STATUS_STYLES[entry.status]?.fg ?? '#6B6355'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-subtle">
                  {statusBreakdown.slice(0, 5).map((st) => (
                    <div key={st.status} className="flex items-center justify-between text-body-sm">
                      <span className="flex items-center gap-2 text-ink-secondary">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: STATUS_STYLES[st.status]?.fg ?? '#6B6355' }}
                        />
                        {STATUS_STYLES[st.status]?.label ?? st.status}
                      </span>
                      <span className="num text-ink font-medium">
                        {fmt.int(st.count)}{' '}
                        <span className="text-ink-tertiary font-normal">({fmt.pct(st.percentage)})</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </AnalyticsCard>
        </div>
      </div>

      {/* Row 3: Month-over-Month Growth */}
      <AnalyticsCard
        eyebrow="MOMENTUM"
        title="Month-over-Month Revenue Growth"
        deck="Percentage change in monthly GMV compared with the preceding calendar month."
        sources="orders ⨝ order_payments"
        executionMs={trendsRes?.execution_ms}
        sql={trendsRes?.sql}
        onInspectSql={
          trendsRes
            ? () =>
                onInspectSql({
                  title: 'Month-over-Month Growth Query',
                  sources: 'orders ⨝ order_payments',
                  sql: trendsRes.sql,
                  executionMs: trendsRes.execution_ms,
                })
            : undefined
        }
      >
        {errorTrends ? (
          <ErrorState message={errorTrends} onRetry={fetchTrends} />
        ) : loadingTrends ? (
          <SkeletonChart height={220} />
        ) : (
          <div className="h-[220px] w-full" aria-label="Month-over-Month revenue growth chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={series.filter((s) => s.mom_revenue_growth_pct !== null)}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="month" {...axisProps} tickFormatter={fmt.month} minTickGap={24} />
                <YAxis
                  {...axisProps}
                  width={56}
                  tickFormatter={(v) => `${v > 0 ? '+' : ''}${v}%`}
                />
                <ReferenceLine y={0} stroke="#CFC3AC" />
                <Tooltip
                  cursor={barCursor}
                  content={
                    <ChartTooltip
                      labelFormatter={(l) => fmt.monthLong(String(l))}
                      valueFormatter={(v) => fmt.pctSigned(Number(v))}
                    />
                  }
                />
                <Bar
                  dataKey="mom_revenue_growth_pct"
                  name="MoM Revenue Growth"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                >
                  {series
                    .filter((s) => s.mom_revenue_growth_pct !== null)
                    .map((entry) => (
                      <Cell
                        key={entry.month}
                        fill={
                          (entry.mom_revenue_growth_pct ?? 0) >= 0
                            ? DIVERGING.pos
                            : DIVERGING.neg
                        }
                      />
                    ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </AnalyticsCard>
    </div>
  )
}
