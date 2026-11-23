import { Info, Megaphone, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import type { SqlInspection } from '../components/ui/SqlDrawer'
import { ErrorState, SkeletonChart, SkeletonKpi, SkeletonTable } from '../components/ui/States'
import { CopyableId, RfmSegmentBadge } from '../components/ui/StatusBadge'
import {
  SEGMENT_COLORS,
  SEQUENTIAL,
  axisProps,
  barCursor,
  fmt,
  segmentColor,
} from '../theme/chartTheme'
import type { AnalyticsEnvelope, RfmData, RfmSegmentSummary } from '../types/api'

interface RfmPageProps {
  onInspectSql: (inspection: SqlInspection) => void
}

export function RfmPage({ onInspectSql }: RfmPageProps) {
  const [selectedSegment, setSelectedSegment] = useState<string>('')
  const [matrixMode, setMatrixMode] = useState<'heatmap' | 'scatter'>('heatmap')
  const [drawerSegment, setDrawerSegment] = useState<RfmSegmentSummary | null>(null)

  const [res, setRes] = useState<AnalyticsEnvelope<RfmData> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchRfm = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.rfm({
        segment: selectedSegment || undefined,
        sample_limit: 400,
      })
      setRes(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load RFM segmentation')
    } finally {
      setLoading(false)
    }
  }, [selectedSegment])

  useEffect(() => {
    fetchRfm()
  }, [fetchRfm])

  const rfm = res?.data
  const segments = useMemo(
    () => [...(rfm?.segments ?? [])].sort((a, b) => b.customer_count - a.customer_count),
    [rfm]
  )

  const champions = segments.find((s) => s.segment === 'Champions')
  const atRisk = segments.find((s) => s.segment === 'At Risk')

  const weightedRecency = useMemo(() => {
    if (!segments.length || !rfm?.total_customers) return 0
    return (
      segments.reduce((acc, s) => acc + s.avg_recency_days * s.customer_count, 0) /
      rfm.total_customers
    )
  }, [rfm?.total_customers, segments])

  const weightedMonetary = useMemo(() => {
    if (!segments.length || !rfm?.total_customers) return 0
    return (
      segments.reduce((acc, s) => acc + s.avg_monetary * s.customer_count, 0) /
      rfm.total_customers
    )
  }, [rfm?.total_customers, segments])

  const maxScoreCount = useMemo(() => {
    const counts = (rfm?.score_distribution ?? []).map((d) => d.customer_count)
    return Math.max(1, ...counts)
  }, [rfm])

  const scoreCell = (r: number, f: number) =>
    rfm?.score_distribution.find((d) => d.r_score === r && d.f_score === f)

  const previewCustomers = useMemo(() => {
    if (!rfm?.customer_preview) return []
    if (!drawerSegment) return rfm.customer_preview
    const filtered = rfm.customer_preview.filter((c) => c.segment === drawerSegment.segment)
    return filtered.length > 0 ? filtered : rfm.customer_preview
  }, [drawerSegment, rfm?.customer_preview])

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">ANALYTICS · 02</div>
          <h1 className="font-display text-display-lg text-ink">RFM Segmentation</h1>
          <p className="text-body text-ink-secondary max-w-2xl mt-1">
            Customers scored 1–5 on Recency, Frequency, and Monetary value, computed in SQL using NTILE window functions.
          </p>
        </div>

        {selectedSegment && (
          <button
            type="button"
            onClick={() => setSelectedSegment('')}
            className="btn-secondary h-8 px-3 text-xs self-start lg:self-auto"
          >
            <X className="w-3.5 h-3.5" />
            Clear segment: {selectedSegment}
          </button>
        )}
      </div>

      <hr className="border-subtle" />

      {/* KPI Strip */}
      {error ? (
        <ErrorState title="Couldn't load RFM analysis" message={error} onRetry={fetchRfm} />
      ) : loading || !rfm ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonKpi key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 lg:gap-6">
          <div className="card card-pad flex flex-col gap-1.5">
            <span className="eyebrow">Champions</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.int(champions?.customer_count ?? 0)}
            </span>
            <span className="text-caption text-success font-medium num">
              {fmt.pct(champions?.percentage ?? 0)} of scored buyers
            </span>
          </div>

          <div className="card card-pad flex flex-col gap-1.5">
            <span className="eyebrow">At Risk</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.int(atRisk?.customer_count ?? 0)}
            </span>
            <span className="text-caption text-accent font-medium num">
              {fmt.pct(atRisk?.percentage ?? 0)} win-back target
            </span>
          </div>

          <div className="card card-pad flex flex-col gap-1.5">
            <span className="eyebrow">Avg Recency</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.days(weightedRecency)}
            </span>
            <span className="text-caption text-ink-tertiary">Ref. {fmt.date(rfm.reference_date)}</span>
          </div>

          <div className="card card-pad flex flex-col gap-1.5">
            <span className="eyebrow">Avg Monetary Value</span>
            <span className="font-display text-display-md num text-ink">
              {fmt.brl(weightedMonetary)}
            </span>
            <span className="text-caption text-ink-tertiary">
              Across {fmt.int(rfm.total_customers)} customers
            </span>
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 xl:col-span-5">
          <AnalyticsCard
            eyebrow="SEGMENTS"
            title="Segment Distribution"
            deck="Click any segment bar to filter the scatter plot and preview."
            sources="customers ⨝ orders ⨝ order_payments"
            executionMs={res?.execution_ms}
            sql={res?.sql}
            onInspectSql={
              res
                ? () =>
                    onInspectSql({
                      title: 'RFM Customer Segmentation (NTILE)',
                      sources: 'customers ⨝ orders ⨝ order_payments',
                      sql: res.sql,
                      executionMs: res.execution_ms,
                    })
                : undefined
            }
          >
            {loading ? (
              <SkeletonChart height={320} />
            ) : (
              <div className="h-[320px] w-full" aria-label="RFM Segment Distribution chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={segments}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#E6DDCC" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" {...axisProps} tickFormatter={(v) => fmt.int(v)} />
                    <YAxis type="category" dataKey="segment" {...axisProps} width={128} />
                    <Tooltip
                      cursor={barCursor}
                      content={
                        <ChartTooltip
                          valueFormatter={(v) => fmt.int(Number(v))}
                        />
                      }
                    />
                    <Bar
                      dataKey="customer_count"
                      name="Customers"
                      radius={[0, 4, 4, 0]}
                      maxBarSize={24}
                      onClick={(entry) => {
                        const seg = (entry as { payload?: { segment?: string } })?.payload?.segment
                        if (seg) {
                          setSelectedSegment((prev) => (prev === seg ? '' : seg))
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {segments.map((entry, idx) => (
                        <Cell
                          key={entry.segment}
                          fill={segmentColor(entry.segment, idx)}
                          fillOpacity={
                            !selectedSegment || selectedSegment === entry.segment ? 1 : 0.35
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
            eyebrow="SCORE MATRIX"
            title={matrixMode === 'heatmap' ? 'Recency × Frequency Matrix' : 'Recency vs Monetary Scatter'}
            deck={
              matrixMode === 'heatmap'
                ? 'Customer concentration across R (1–5) and F (1–5) NTILE buckets.'
                : 'Sampled buyers plotted by Recency (days) and Monetary spend.'
            }
            sources="customers ⨝ orders ⨝ order_payments"
            executionMs={res?.execution_ms}
            sql={res?.sql}
            onInspectSql={
              res
                ? () =>
                    onInspectSql({
                      title: 'RFM Score Distribution & Scatter',
                      sources: 'customers ⨝ orders ⨝ order_payments',
                      sql: res.sql,
                      executionMs: res.execution_ms,
                    })
                : undefined
            }
            actions={
              <div className="inline-flex rounded-sm border border-subtle bg-surface-2 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setMatrixMode('heatmap')}
                  className={`px-2.5 py-1 rounded-[4px] font-medium cursor-pointer ${
                    matrixMode === 'heatmap'
                      ? 'bg-surface text-ink shadow-card'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  R × F Heatmap
                </button>
                <button
                  type="button"
                  onClick={() => setMatrixMode('scatter')}
                  className={`px-2.5 py-1 rounded-[4px] font-medium cursor-pointer ${
                    matrixMode === 'scatter'
                      ? 'bg-surface text-ink shadow-card'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  Scatter
                </button>
              </div>
            }
          >
            {loading ? (
              <SkeletonChart height={320} />
            ) : matrixMode === 'heatmap' ? (
              <div className="h-[320px] flex flex-col justify-between">
                <div className="flex items-center justify-between text-caption text-ink-tertiary mb-2">
                  <span>Frequency Score (Y: 5 → 1)</span>
                  <span>Recency Score (X: 1 → 5)</span>
                </div>
                <div className="flex-1 grid grid-cols-[44px_1fr] gap-2 items-stretch">
                  <div className="grid grid-rows-5 gap-1.5 text-caption font-mono text-ink-tertiary items-center text-right pr-2">
                    {[5, 4, 3, 2, 1].map((f) => (
                      <div key={f}>F{f}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-5 grid-rows-5 gap-1.5">
                    {[5, 4, 3, 2, 1].map((f) =>
                      [1, 2, 3, 4, 5].map((r) => {
                        const cell = scoreCell(r, f)
                        const count = cell?.customer_count ?? 0
                        const ratio = count / maxScoreCount
                        const stepIdx = Math.min(
                          SEQUENTIAL.length - 1,
                          Math.floor(ratio * (SEQUENTIAL.length - 1))
                        )
                        const bg = count === 0 ? '#F3EEDF' : SEQUENTIAL[stepIdx]
                        const lightText = stepIdx >= 4
                        return (
                          <div
                            key={`${r}-${f}`}
                            className="rounded-sm border border-subtle/60 flex flex-col items-center justify-center p-1 transition-transform hover:scale-[1.02]"
                            style={{
                              backgroundColor: bg,
                              color: lightText ? '#F6F1E7' : '#1F1B16',
                            }}
                            title={`R=${r}, F=${f}: ${fmt.int(count)} customers · Avg ${fmt.brl(cell?.avg_monetary ?? 0)}`}
                          >
                            <span className="num text-xs font-semibold">{fmt.int(count)}</span>
                            {cell && (
                              <span className="num text-[10px] opacity-80">
                                {fmt.brlCompact(cell.avg_monetary)}
                              </span>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-[44px_1fr] gap-2 mt-1.5">
                  <div />
                  <div className="grid grid-cols-5 text-center text-caption font-mono text-ink-tertiary">
                    {[1, 2, 3, 4, 5].map((r) => (
                      <span key={r}>R{r}</span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-[320px] w-full" aria-label="Recency vs Monetary scatter plot">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid stroke="#E6DDCC" strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="recency_days"
                      name="Recency (days)"
                      reversed
                      {...axisProps}
                      tickFormatter={(v) => `${v}d`}
                    />
                    <YAxis
                      type="number"
                      dataKey="monetary"
                      name="Monetary"
                      {...axisProps}
                      width={64}
                      tickFormatter={(v) => fmt.brlCompact(v)}
                    />
                    <ZAxis type="number" dataKey="frequency" range={[35, 260]} name="Frequency" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3', stroke: '#CFC3AC' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null
                        const pt = payload[0].payload as RfmData['scatter_points'][number]
                        return (
                          <div className="bg-surface border border-subtle rounded-md shadow-raised px-3 py-2 text-body-sm space-y-1">
                            <div className="eyebrow">{pt.segment}</div>
                            <div className="flex justify-between gap-4">
                              <span className="text-ink-secondary">Recency</span>
                              <span className="num font-medium">{pt.recency_days} d</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-ink-secondary">Frequency</span>
                              <span className="num font-medium">{pt.frequency}</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-ink-secondary">Monetary</span>
                              <span className="num font-medium">{fmt.brl(pt.monetary)}</span>
                            </div>
                          </div>
                        )
                      }}
                    />
                    <Scatter data={rfm?.scatter_points ?? []} fillOpacity={0.68}>
                      {(rfm?.scatter_points ?? []).map((pt, idx) => (
                        <Cell key={`${pt.customer_unique_id}-${idx}`} fill={segmentColor(pt.segment, idx)} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            )}
          </AnalyticsCard>
        </div>
      </div>

      {/* Info callout */}
      <div className="rounded-md bg-info-soft border border-info/20 px-4 py-3 flex items-center gap-3 text-body-sm text-info">
        <Info className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        <span>
          Frequency is heavily skewed in Olist: ~97% of buyers placed a single order, so segment boundaries rely primarily on Recency and Monetary quintiles.
        </span>
      </div>

      {/* Segment Summary Table */}
      <AnalyticsCard
        eyebrow="ACTION PLAYBOOK"
        title="Segment Breakdown & Recommendations"
        deck="Click any segment row to preview representative customers."
        noPadding
      >
        {loading ? (
          <SkeletonTable rows={6} cols={7} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="th">Segment</th>
                  <th className="th text-right">Customers</th>
                  <th className="th text-right">Share</th>
                  <th className="th text-right">Avg Recency</th>
                  <th className="th text-right">Avg Freq.</th>
                  <th className="th text-right">Avg Monetary</th>
                  <th className="th text-right">Total Revenue</th>
                  <th className="th">Recommended Action</th>
                </tr>
              </thead>
              <tbody>
                {segments.map((seg) => (
                  <tr
                    key={seg.segment}
                    onClick={() => setDrawerSegment(seg)}
                    className="hover:bg-surface-2/60 cursor-pointer transition-colors"
                  >
                    <td className="td">
                      <RfmSegmentBadge segment={seg.segment} />
                    </td>
                    <td className="td text-right num font-medium">{fmt.int(seg.customer_count)}</td>
                    <td className="td text-right num">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <div className="w-14 h-1.5 rounded-full bg-primary-soft overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.min(100, seg.percentage)}%` }}
                          />
                        </div>
                        <span>{fmt.pct(seg.percentage)}</span>
                      </div>
                    </td>
                    <td className="td text-right num">{fmt.days(seg.avg_recency_days)}</td>
                    <td className="td text-right num">{seg.avg_frequency.toFixed(2)}</td>
                    <td className="td text-right num">{fmt.brl(seg.avg_monetary)}</td>
                    <td className="td text-right num font-medium">{fmt.brlCompact(seg.total_revenue)}</td>
                    <td className="td text-body-sm text-ink-secondary max-w-xs">
                      <span className="inline-flex items-start gap-1.5">
                        <Megaphone className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" strokeWidth={1.75} />
                        <span>{seg.recommendation || SEGMENT_COLORS[seg.segment]?.action || 'Targeted campaign'}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AnalyticsCard>

      {/* Segment Customer Preview Drawer */}
      {drawerSegment && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[rgba(30,27,22,0.42)]"
            onClick={() => setDrawerSegment(null)}
          />
          <aside className="relative z-10 w-full max-w-[560px] bg-surface h-full shadow-overlay border-l border-subtle flex flex-col animate-drawer-in">
            <div className="px-6 py-5 border-b border-subtle flex items-start justify-between gap-4">
              <div>
                <div className="eyebrow mb-1">SEGMENT PREVIEW</div>
                <h2 className="font-display text-display-sm text-ink">{drawerSegment.segment}</h2>
                <p className="text-body-sm text-ink-secondary mt-1">{drawerSegment.recommendation}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerSegment(null)}
                className="btn-ghost h-8 w-8 p-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="grid grid-cols-3 gap-3 mb-5">
                <div className="rounded-md bg-surface-2 p-3">
                  <div className="eyebrow">Customers</div>
                  <div className="font-display text-title num mt-0.5">
                    {fmt.int(drawerSegment.customer_count)}
                  </div>
                </div>
                <div className="rounded-md bg-surface-2 p-3">
                  <div className="eyebrow">Avg Monetary</div>
                  <div className="font-display text-title num mt-0.5">
                    {fmt.brl(drawerSegment.avg_monetary)}
                  </div>
                </div>
                <div className="rounded-md bg-surface-2 p-3">
                  <div className="eyebrow">Avg Recency</div>
                  <div className="font-display text-title num mt-0.5">
                    {fmt.days(drawerSegment.avg_recency_days)}
                  </div>
                </div>
              </div>

              <h3 className="text-title text-ink mb-3">Sample Customers</h3>
              <div className="border border-subtle rounded-md overflow-hidden">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="th">Unique ID</th>
                      <th className="th">State</th>
                      <th className="th text-right">Score</th>
                      <th className="th text-right">Monetary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewCustomers.slice(0, 20).map((c) => (
                      <tr key={c.customer_unique_id}>
                        <td className="td-dense">
                          <CopyableId id={c.customer_unique_id} />
                        </td>
                        <td className="td-dense">
                          <span className="chip-state">{c.customer_state}</span>
                        </td>
                        <td className="td-dense text-right font-mono text-xs">{c.rfm_score}</td>
                        <td className="td-dense text-right num font-medium">{fmt.brl(c.monetary)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
