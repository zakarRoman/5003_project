import { AlertCircle, Inbox, RefreshCw } from 'lucide-react'

export function SkeletonKpi() {
  return (
    <div className="card card-pad flex flex-col gap-3 animate-pulse">
      <div className="h-3 w-2/5 bg-surface-2 rounded" />
      <div className="h-8 w-3/5 bg-surface-2 rounded" />
      <div className="h-4 w-1/2 bg-surface-2 rounded" />
    </div>
  )
}

export function SkeletonChart({ height = 280 }: { height?: number }) {
  return (
    <div className="flex items-end gap-3 px-2 animate-pulse" style={{ height }}>
      {[42, 68, 54, 82, 61, 90, 74, 48, 86, 65, 78, 58].map((pct, i) => (
        <div
          key={i}
          className="flex-1 bg-surface-2 rounded-t-sm"
          style={{ height: `${pct}%` }}
        />
      ))}
    </div>
  )
}

export function SkeletonTable({ rows = 8, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="p-4 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <div key={c} className="h-5 bg-surface-2 rounded" />
          ))}
        </div>
      ))}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <Inbox className="w-10 h-10 text-ink-tertiary mb-3" strokeWidth={1.5} />
      <h4 className="text-title text-ink">{title}</h4>
      {description && <p className="text-body-sm text-ink-secondary mt-1 max-w-md">{description}</p>}
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="btn-ghost mt-4 text-primary">
          {actionLabel}
        </button>
      )}
    </div>
  )
}

export function ErrorState({
  title = 'Failed to load data',
  message,
  onRetry,
}: {
  title?: string
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="rounded-md bg-danger-soft border border-danger/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" strokeWidth={1.75} />
        <div>
          <div className="text-body font-medium text-danger">{title}</div>
          <div className="font-mono text-xs text-ink-secondary mt-0.5">{message}</div>
        </div>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary h-8 px-3 text-xs shrink-0">
          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
          Retry
        </button>
      )}
    </div>
  )
}
