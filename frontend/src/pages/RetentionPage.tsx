import { useCallback, useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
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
  MUTED,
  axisProps,
  barCursor,
  fmt,
  gridProps,
  lineCursor,
} from '../theme/chartTheme'
import type { AnalyticsEnvelope, RepeatPurchaseData } from '../types/api'

interface RetentionPageProps {
  dateRange: { start: string; end: string }
  onInspectSql: (inspection: SqlInspection) => void
}

export function RetentionPage({ dateRange, onInspectSql }: RetentionPageProps) {
  const [scaleMode, setScaleMode] = useState<'linear' | 'log'>('linear')
  const [res, setRes] = useState<AnalyticsEnvelope<RepeatPurchaseData> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.repeatPurchase({
        start_date: dateRange.start || undefined,
        end_date: dateRange.end || undefined,
      })
      setRes(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load retention analytics')
    } finally {
      setLoading(false)
    }
  }, [dateRange.end, dateRange.start])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const summary = res?.data.summary
  const distribution = res?.data.order_count_distribution ?? []
  const monthly = res?.data.monthly_new_vs_returning ?? []

  return (
    <div className="space-y-6">
      <div>
        <div className="eyebrow mb-1">ANALYTICS · 04</div>
        <h1 className="font-display text-display-lg text-ink">Repeat Purchase &amp; Cohorts</h1>
        <p className="text-body text-ink-secondary max-w-2xl mt-1">
          Customer retention depth, order-frequency distribution, and monthly new versus returning buyer composition.
        </p>
      </div>

      <hr className="border-subtle" />

      {error ? (
        <ErrorState title="Couldn't load retention data" message={error} onRetry={fetchData} />
      ) : loading || !summary ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonKpi key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
          <div className="card card-pad flex flex-col gap-1.5">
            <span className="eyebrow">Repeat Purchase Rate</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.pct(summary.repeat_purchase_rate, 2)}
            </span>
            <span className="text-caption text-ink-tertiary">
              {fmt.int(summary.one_time_customers)} one-time buyers
            </span>
          </div>

          <div className="card card-pad flex flex-col gap-1.5">
            <span className="eyebrow">Repeat Customers</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.int(summary.repeat_customers)}
            </span>
            <span className="text-caption text-ink-tertiary">
              Out of {fmt.int(summary.total_unique_customers)} unique
            </span>
          </div>

          <div className="card card-pad flex flex-col gap-1.5">
            <span className="eyebrow">Avg Orders / Customer</span>
            <span className="font-display text-display-md num text-ink">
              {summary.avg_orders_per_customer.toFixed(3)}
            </span>
            <span className="text-caption text-ink-tertiary">Delivered &amp; valid orders</span>
          </div>

          <div className="card card-pad flex flex-col gap-1.5">
            <span className="eyebrow">Repeat Revenue Share</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.pct(summary.repeat_customer_revenue_share_pct, 2)}
            </span>
            <span className="text-caption text-ink-tertiary">Share of total GMV</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-5">
          <AnalyticsCard
            eyebrow="FREQUENCY"
            title="Order Count Distribution"
            deck="Share of unique customers by lifetime order bucket."
            sources="customers ⨝ orders"
            executionMs={res?.execution_ms}
            sql={res?.sql}
            onInspectSql={
              res
                ? () =>
                    onInspectSql({
                      title: 'Repeat Purchase & Order Frequency Query',
                      sources: 'customers ⨝ orders ⨝ order_payments',
                      sql: res.sql,
                      executionMs: res.execution_ms,
                    })
                : undefined
            }
            actions={
              <div className="inline-flex rounded-sm border border-subtle bg-surface-2 p-0.5 text-xs">
                {(['linear', 'log'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setScaleMode(m)}
                    className={`px-2.5 py-1 rounded-[4px] font-medium capitalize cursor-pointer ${
                      scaleMode === m
                        ? 'bg-surface text-ink shadow-card'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            }
          >
            {loading ? (
              <SkeletonChart height={280} />
            ) : (
              <div className="h-[280px] w-full" aria-label="Order frequency distribution chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={distribution} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis
                      dataKey="order_bucket"
                      {...axisProps}
                      tickFormatter={(b) => (b === '1' ? '1 order' : `${b} orders`)}
                    />
                    <YAxis
                      {...axisProps}
                      scale={scaleMode}
                      domain={scaleMode === 'log' ? [1, 'auto'] : [0, 'auto']}
                      width={58}
                      tickFormatter={(v) => fmt.int(v)}
                    />
                    <Tooltip
                      cursor={barCursor}
                      content={
                        <ChartTooltip
                          labelFormatter={(l) => (l === '1' ? '1 Order' : `${l} Orders`)}
                          valueFormatter={(v) => fmt.int(Number(v))}
                        />
                      }
                    />
                    <Bar
                      dataKey="customer_count"
                      name="Customers"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={48}
                    >
                      {distribution.map((entry, idx) => (
                        <Cell
                          key={entry.order_bucket}
                          fill={
                            idx === 0 ? MUTED : idx === 1 ? CHART_COLORS[0] : CHART_COLORS[1]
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

        <div className="col-span-12 xl:col-span-7">
          <AnalyticsCard
            eyebrow="ACQUISITION VS RETENTION"
            title="Monthly New vs Returning Buyers"
            deck="Stacked buyer counts with returning buyer share (%) overlaid."
            sources="customers ⨝ orders"
            executionMs={res?.execution_ms}
            sql={res?.sql}
            onInspectSql={
              res
                ? () =>
                    onInspectSql({
                      title: 'Monthly New vs Returning Buyers',
                      sources: 'customers ⨝ orders',
                      sql: res.sql,
                      executionMs: res.execution_ms,
                    })
                : undefined
            }
          >
            {loading ? (
              <SkeletonChart height={280} />
            ) : (
              <div className="h-[280px] w-full" aria-label="Monthly new vs returning buyers chart">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={monthly} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="month" {...axisProps} tickFormatter={fmt.month} minTickGap={24} />
                    <YAxis yAxisId="left" {...axisProps} width={54} tickFormatter={(v) => fmt.int(v)} />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      {...axisProps}
                      width={44}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      cursor={barCursor}
                      content={
                        <ChartTooltip
                          labelFormatter={(l) => fmt.monthLong(String(l))}
                          valueFormatter={(v, key) =>
                            key === 'returning_rate_pct' ? fmt.pct(Number(v)) : fmt.int(Number(v))
                          }
                        />
                      }
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="new_customers"
                      name="New Buyers"
                      stackId="buyers"
                      fill={CHART_COLORS[5]}
                      maxBarSize={24}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="returning_customers"
                      name="Returning Buyers"
                      stackId="buyers"
                      fill={CHART_COLORS[0]}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="returning_rate_pct"
                      name="Returning Rate %"
                      stroke={CHART_COLORS[1]}
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </AnalyticsCard>
        </div>
      </div>

      {/* Returning Rate Trend */}
      <AnalyticsCard
        eyebrow="COHORT MATURITY"
        title="Monthly Repeat Buyer Share Trend"
        deck="Percentage of monthly active buyers who had previously completed an order."
        sources="customers ⨝ orders"
        executionMs={res?.execution_ms}
        sql={res?.sql}
        onInspectSql={
          res
            ? () =>
                onInspectSql({
                  title: 'Monthly Repeat Buyer Share Trend',
                  sources: 'customers ⨝ orders',
                  sql: res.sql,
                  executionMs: res.execution_ms,
                })
            : undefined
        }
      >
        {loading ? (
          <SkeletonChart height={220} />
        ) : (
          <div className="h-[220px] w-full" aria-label="Monthly repeat buyer share trend">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="retGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART_COLORS[1]} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={CHART_COLORS[1]} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="month" {...axisProps} tickFormatter={fmt.month} minTickGap={24} />
                <YAxis {...axisProps} width={48} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  cursor={lineCursor}
                  content={
                    <ChartTooltip
                      labelFormatter={(l) => fmt.monthLong(String(l))}
                      valueFormatter={(v) => fmt.pct(Number(v), 2)}
                    />
                  }
                />
                <Area
                  type="monotone"
                  dataKey="returning_rate_pct"
                  name="Returning Buyer Share"
                  stroke={CHART_COLORS[1]}
                  strokeWidth={2}
                  fill="url(#retGrad)"
                  activeDot={{ r: 4, strokeWidth: 2, stroke: '#FCFAF5' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </AnalyticsCard>
    </div>
  )
}
