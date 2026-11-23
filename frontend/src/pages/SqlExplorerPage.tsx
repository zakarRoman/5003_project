import { Check, ChevronDown, ChevronRight, Copy, Key, Link2, Play } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import { SqlCodeBlock, TimingBadge } from '../components/ui/SqlDrawer'
import { ErrorState, SkeletonTable } from '../components/ui/States'
import { useToast } from '../components/ui/Toast'
import { fmt } from '../theme/chartTheme'
import type { SchemaResponse } from '../types/api'

interface QueryModule {
  key: string
  label: string
  description: string
  run: () => Promise<{ sql: string; execution_ms: number; previewRows: Record<string, unknown>[] }>
}

const QUERY_MODULES: QueryModule[] = [
  {
    key: 'overview',
    label: 'Executive KPIs & Status',
    description: 'Aggregates GMV, order counts, AOV, review score, and status distribution.',
    run: async () => {
      const r = await api.overview()
      return {
        sql: r.sql,
        execution_ms: r.execution_ms,
        previewRows: r.data.order_status_breakdown as unknown as Record<string, unknown>[],
      }
    },
  },
  {
    key: 'sales-trends',
    label: 'Monthly Sales Trends (MoM)',
    description: 'Uses LAG() window functions to compute month-over-month revenue & order growth.',
    run: async () => {
      const r = await api.salesTrends()
      return {
        sql: r.sql,
        execution_ms: r.execution_ms,
        previewRows: r.data.series.slice(0, 20) as unknown as Record<string, unknown>[],
      }
    },
  },
  {
    key: 'rfm',
    label: 'RFM Customer Segmentation',
    description: 'Scores unique customers 1–5 on R/F/M via NTILE(5) window functions.',
    run: async () => {
      const r = await api.rfm({ sample_limit: 20 })
      return {
        sql: r.sql,
        execution_ms: r.execution_ms,
        previewRows: r.data.segments as unknown as Record<string, unknown>[],
      }
    },
  },
  {
    key: 'top-products',
    label: 'Top Products & Categories',
    description: 'Joins order_items, products, translations, and reviews for SKU & category rankings.',
    run: async () => {
      const r = await api.topProducts({ limit: 15 })
      return {
        sql: r.sql,
        execution_ms: r.execution_ms,
        previewRows: r.data.top_categories.slice(0, 20) as unknown as Record<string, unknown>[],
      }
    },
  },
  {
    key: 'sellers',
    label: 'Seller Performance Leaderboard',
    description: 'Computes on-time delivery rate, freight ratio, and average review score per seller.',
    run: async () => {
      const r = await api.sellers({ page: 1, page_size: 15 })
      return {
        sql: r.sql,
        execution_ms: r.execution_ms,
        previewRows: r.data.leaderboard.items as unknown as Record<string, unknown>[],
      }
    },
  },
  {
    key: 'repeat-purchase',
    label: 'Repeat Purchase & Retention',
    description: 'Tracks customer order-frequency buckets and monthly new vs returning buyers.',
    run: async () => {
      const r = await api.repeatPurchase()
      return {
        sql: r.sql,
        execution_ms: r.execution_ms,
        previewRows: r.data.monthly_new_vs_returning.slice(0, 20) as unknown as Record<string, unknown>[],
      }
    },
  },
]

const ER_LAYOUT: Record<string, { x: number; y: number }> = {
  geolocation: { x: 20, y: 180 },
  customers: { x: 230, y: 180 },
  orders: { x: 470, y: 160 },
  order_payments: { x: 340, y: 390 },
  order_reviews: { x: 580, y: 390 },
  order_items: { x: 720, y: 160 },
  products: { x: 960, y: 60 },
  sellers: { x: 960, y: 280 },
  product_category_name_translation: { x: 960, y: 450 },
}

export function SqlExplorerPage() {
  const { showToast } = useToast()
  const [schema, setSchema] = useState<SchemaResponse | null>(null)
  const [loadingSchema, setLoadingSchema] = useState(true)
  const [errorSchema, setErrorSchema] = useState<string | null>(null)
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({ orders: true })
  const [hoveredTable, setHoveredTable] = useState<string | null>(null)
  const [rightTab, setRightTab] = useState<'er' | 'queries'>('er')

  const [selectedQueryKey, setSelectedQueryKey] = useState<string>('overview')
  const [queryResult, setQueryResult] = useState<{
    sql: string
    execution_ms: number
    previewRows: Record<string, unknown>[]
  } | null>(null)
  const [runningQuery, setRunningQuery] = useState(false)
  const [copied, setCopied] = useState(false)

  const loadSchema = useCallback(async () => {
    setLoadingSchema(true)
    setErrorSchema(null)
    try {
      const data = await api.metaSchema()
      setSchema(data)
    } catch (err) {
      setErrorSchema(err instanceof Error ? err.message : 'Failed to load schema')
    } finally {
      setLoadingSchema(false)
    }
  }, [])

  useEffect(() => {
    loadSchema()
  }, [loadSchema])

  const runModule = useCallback(async (key: string) => {
    const mod = QUERY_MODULES.find((m) => m.key === key)
    if (!mod) return
    setRunningQuery(true)
    try {
      const res = await mod.run()
      setQueryResult(res)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Query failed', 'danger')
    } finally {
      setRunningQuery(false)
    }
  }, [showToast])

  useEffect(() => {
    if (rightTab === 'queries') {
      runModule(selectedQueryKey)
    }
  }, [rightTab, runModule, selectedQueryKey])

  const toggleTable = (name: string) => {
    setExpandedTables((prev) => ({ ...prev, [name]: !prev[name] }))
  }

  const jumpToTable = (name: string) => {
    setExpandedTables((prev) => ({ ...prev, [name]: true }))
    setHoveredTable(name)
  }

  const handleCopySql = async () => {
    if (!queryResult?.sql) return
    await navigator.clipboard.writeText(queryResult.sql)
    setCopied(true)
    showToast('SQL copied to clipboard', 'success')
    setTimeout(() => setCopied(false), 1500)
  }

  const tables = schema?.tables ?? []
  const edges: Array<{ from: string; to: string; label: string }> = []
  for (const t of tables) {
    for (const fk of t.foreign_keys) {
      edges.push({ from: t.name, to: fk.to_table, label: fk.from_column })
    }
  }

  const activeModule = QUERY_MODULES.find((m) => m.key === selectedQueryKey) ?? QUERY_MODULES[0]
  const previewCols =
    queryResult && queryResult.previewRows.length > 0
      ? Object.keys(queryResult.previewRows[0])
      : []

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">DATABASE</div>
          <h1 className="font-display text-display-lg text-ink">SQL &amp; Schema Explorer</h1>
          <p className="text-body text-ink-secondary max-w-2xl mt-1">
            Inspect the normalized SQLite relational schema, foreign-key relationships, and live analytical SQL queries.
          </p>
        </div>

        <div className="flex border-b border-subtle gap-6">
          <button
            type="button"
            onClick={() => setRightTab('er')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              rightTab === 'er'
                ? 'border-primary text-primary'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            ER Diagram
          </button>
          <button
            type="button"
            onClick={() => setRightTab('queries')}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              rightTab === 'queries'
                ? 'border-primary text-primary'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            Query Library
          </button>
        </div>
      </div>

      <hr className="border-subtle" />

      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Left: Schema Browser */}
        <div className="col-span-12 xl:col-span-4 space-y-3">
          {errorSchema ? (
            <ErrorState message={errorSchema} onRetry={loadSchema} />
          ) : loadingSchema ? (
            <div className="card p-4">
              <SkeletonTable rows={6} cols={2} />
            </div>
          ) : (
            tables.map((t) => {
              const isOpen = !!expandedTables[t.name]
              return (
                <div
                  key={t.name}
                  className={`card overflow-hidden transition-colors ${
                    hoveredTable === t.name ? 'border-primary' : ''
                  }`}
                  onMouseEnter={() => setHoveredTable(t.name)}
                  onMouseLeave={() => setHoveredTable(null)}
                >
                  <button
                    type="button"
                    onClick={() => toggleTable(t.name)}
                    className="w-full px-4 py-3 flex items-center justify-between gap-2 hover:bg-surface-2/60 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-ink-tertiary shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-ink-tertiary shrink-0" />
                      )}
                      <span className="font-mono text-sm font-semibold text-ink truncate">
                        {t.name}
                      </span>
                    </div>
                    <span className="chip-state num shrink-0">{fmt.int(t.row_count)} rows</span>
                  </button>

                  {isOpen && (
                    <div className="border-t border-subtle px-4 py-2.5 space-y-1.5 bg-surface">
                      {t.columns.map((col) => {
                        const fk = t.foreign_keys.find((f) => f.from_column === col.name)
                        return (
                          <div
                            key={col.name}
                            className="flex items-center justify-between gap-2 text-xs py-0.5"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono text-ink truncate">{col.name}</span>
                              {col.primary_key && (
                                <span className="px-1.5 py-0.2 rounded bg-ochre-soft text-warning font-mono text-[10px] font-semibold">
                                  PK
                                </span>
                              )}
                              {fk && (
                                <button
                                  type="button"
                                  onClick={() => jumpToTable(fk.to_table)}
                                  className="px-1.5 py-0.2 rounded bg-info-soft text-info font-mono text-[10px] hover:underline cursor-pointer"
                                  title={`Foreign key to ${fk.to_table}.${fk.to_column}`}
                                >
                                  FK → {fk.to_table}
                                </button>
                              )}
                            </div>
                            <span className="font-mono text-[11px] text-ink-tertiary shrink-0">
                              {col.type}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Right: ER Diagram or Query Library */}
        <div className="col-span-12 xl:col-span-8">
          {rightTab === 'er' ? (
            <div className="card card-pad">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="eyebrow">RELATIONAL TOPOLOGY</div>
                  <h2 className="text-title font-semibold text-ink">Entity-Relationship Diagram</h2>
                </div>
                <span className="text-caption text-ink-tertiary">
                  Hover a table to highlight foreign-key edges
                </span>
              </div>

              <div className="overflow-x-auto border border-subtle rounded-md bg-canvas/60">
                <svg viewBox="0 0 1180 560" className="w-full min-w-[780px] h-auto">
                  {/* Edges */}
                  {edges.map((edge, idx) => {
                    const p1 = ER_LAYOUT[edge.from]
                    const p2 = ER_LAYOUT[edge.to]
                    if (!p1 || !p2) return null
                    const x1 = p1.x + 95
                    const y1 = p1.y + 45
                    const x2 = p2.x + 95
                    const y2 = p2.y + 45
                    const isHighlighted =
                      hoveredTable === edge.from || hoveredTable === edge.to
                    return (
                      <g key={`${edge.from}-${edge.to}-${idx}`}>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={isHighlighted ? '#1F5D4C' : '#CFC3AC'}
                          strokeWidth={isHighlighted ? 2.5 : 1.5}
                          strokeDasharray={isHighlighted ? undefined : '4 3'}
                        />
                      </g>
                    )
                  })}

                  {/* Table Nodes */}
                  {tables.map((t) => {
                    const pos = ER_LAYOUT[t.name]
                    if (!pos) return null
                    const isHovered = hoveredTable === t.name
                    const visibleCols = t.columns.slice(0, 4)
                    const boxHeight = 32 + visibleCols.length * 18 + 10
                    return (
                      <g
                        key={t.name}
                        transform={`translate(${pos.x}, ${pos.y})`}
                        onMouseEnter={() => setHoveredTable(t.name)}
                        onMouseLeave={() => setHoveredTable(null)}
                        onClick={() => jumpToTable(t.name)}
                        className="cursor-pointer"
                      >
                        <rect
                          width={195}
                          height={boxHeight}
                          rx={8}
                          fill="#FCFAF5"
                          stroke={isHovered ? '#1F5D4C' : '#CFC3AC'}
                          strokeWidth={isHovered ? 2 : 1}
                        />
                        <rect width={195} height={28} rx={8} fill="#1E2A24" />
                        <rect y={20} width={195} height={8} fill="#1E2A24" />
                        <text
                          x={10}
                          y={18}
                          fill="#F6F1E7"
                          fontSize={11}
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight={600}
                        >
                          {t.name.length > 22 ? `${t.name.slice(0, 20)}…` : t.name}
                        </text>

                        {visibleCols.map((c, ci) => {
                          const isFk = t.foreign_keys.some((f) => f.from_column === c.name)
                          return (
                            <g key={c.name} transform={`translate(10, ${44 + ci * 18})`}>
                              {c.primary_key && (
                                <Key x={0} y={-10} width={10} height={10} color="#D49A2A" />
                              )}
                              {!c.primary_key && isFk && (
                                <Link2 x={0} y={-10} width={10} height={10} color="#3A8C9E" />
                              )}
                              <text
                                x={c.primary_key || isFk ? 14 : 0}
                                y={0}
                                fill="#1F1B16"
                                fontSize={10.5}
                                fontFamily="JetBrains Mono, monospace"
                              >
                                {c.name.length > 21 ? `${c.name.slice(0, 19)}…` : c.name}
                              </text>
                            </g>
                          )
                        })}
                      </g>
                    )
                  })}
                </svg>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="card card-pad">
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  {QUERY_MODULES.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setSelectedQueryKey(m.key)}
                      className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-colors cursor-pointer ${
                        selectedQueryKey === m.key
                          ? 'bg-primary text-ink-inverse'
                          : 'bg-surface-2 text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <p className="text-body-sm text-ink-secondary">{activeModule.description}</p>
                  <div className="flex items-center gap-2">
                    {queryResult && <TimingBadge executionMs={queryResult.execution_ms} />}
                    <button
                      type="button"
                      onClick={handleCopySql}
                      disabled={!queryResult}
                      className="btn-secondary h-8 px-3 text-xs"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => runModule(selectedQueryKey)}
                      disabled={runningQuery}
                      className="btn-primary h-8 px-3 text-xs"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {runningQuery ? 'Running…' : 'Run'}
                    </button>
                  </div>
                </div>

                {queryResult ? (
                  <SqlCodeBlock sql={queryResult.sql} />
                ) : (
                  <SkeletonTable rows={4} cols={3} />
                )}
              </div>

              {queryResult && queryResult.previewRows.length > 0 && (
                <div className="card overflow-hidden">
                  <div className="px-5 py-3 border-b border-subtle flex items-center justify-between">
                    <span className="eyebrow">RESULT PREVIEW ({queryResult.previewRows.length} rows)</span>
                  </div>
                  <div className="overflow-x-auto max-h-80">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr>
                          {previewCols.map((col) => (
                            <th key={col} className="th">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {queryResult.previewRows.slice(0, 20).map((row, idx) => (
                          <tr key={idx} className="hover:bg-surface-2/60">
                            {previewCols.map((col) => {
                              const val = row[col]
                              return (
                                <td key={col} className="td-dense font-mono text-xs whitespace-nowrap">
                                  {val === null || val === undefined ? '—' : String(val)}
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
