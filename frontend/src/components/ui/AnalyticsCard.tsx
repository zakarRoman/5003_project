import { Code2 } from 'lucide-react'
import type { ReactNode } from 'react'

interface AnalyticsCardProps {
  eyebrow?: string
  title: string
  deck?: string
  actions?: ReactNode
  children: ReactNode
  sources?: string
  executionMs?: number
  sql?: string
  onInspectSql?: () => void
  className?: string
  noPadding?: boolean
}

export function AnalyticsCard({
  eyebrow,
  title,
  deck,
  actions,
  children,
  sources,
  executionMs,
  sql,
  onInspectSql,
  className = '',
  noPadding = false,
}: AnalyticsCardProps) {
  const hasFooter = Boolean(sources || executionMs !== undefined || sql)

  return (
    <section className={`card flex flex-col ${className}`}>
      <div className="px-5 pt-5 pb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
          <h3 className="text-title text-ink font-semibold">{title}</h3>
          {deck && <p className="text-body-sm text-ink-tertiary mt-0.5">{deck}</p>}
        </div>
        <div className="flex items-center gap-2">
          {actions}
          {sql && onInspectSql && (
            <button
              type="button"
              onClick={onInspectSql}
              className="btn-ghost h-8 px-2.5 text-xs font-mono border border-subtle rounded-sm"
              title="Inspect SQL query"
            >
              <Code2 className="w-3.5 h-3.5 text-primary" strokeWidth={1.75} />
              SQL
            </button>
          )}
        </div>
      </div>

      <div className={noPadding ? 'flex-1' : 'px-5 pb-5 flex-1'}>{children}</div>

      {hasFooter && (
        <div className="px-5 py-3 border-t border-subtle flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-tertiary">
          <span>{sources ? `Source: ${sources}` : 'SQLite Query'}</span>
          <div className="flex items-center gap-3">
            {executionMs !== undefined && <span className="num">⏱ {executionMs.toFixed(1)} ms</span>}
            {sql && onInspectSql && (
              <button
                type="button"
                onClick={onInspectSql}
                className="text-primary hover:underline font-medium cursor-pointer"
              >
                View SQL →
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
