import { Check, Clock, Copy, Database, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useToast } from './Toast'

export interface SqlInspection {
  title: string
  sources: string
  sql: string
  executionMs: number
}

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'ON', 'AS',
  'WITH', 'GROUP', 'BY', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'UNION', 'ALL',
  'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL',
  'DISTINCT', 'ASC', 'DESC', 'OVER', 'PARTITION', 'BETWEEN', 'LIKE', 'CAST',
])

const SQL_FUNCTIONS = new Set([
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'COALESCE', 'NULLIF', 'NTILE',
  'LAG', 'LEAD', 'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'STRFTIME', 'JULIANDAY',
  'DATE', 'DATETIME', 'LOWER', 'UPPER', 'SUBSTR', 'LENGTH', 'ABS', 'IFNULL',
])

function highlightSqlLine(line: string): ReactNode[] {
  const commentIdx = line.indexOf('--')
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : ''

  const tokens = codePart.split(/('(?:[^']|'')*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g)
  const nodes: ReactNode[] = tokens.map((tok, i) => {
    if (!tok) return null
    if (tok.startsWith("'") && tok.endsWith("'")) {
      return (
        <span key={i} style={{ color: '#E6C27A' }}>
          {tok}
        </span>
      )
    }
    if (/^\d+(?:\.\d+)?$/.test(tok)) {
      return (
        <span key={i} style={{ color: '#A8C5D6' }}>
          {tok}
        </span>
      )
    }
    const upper = tok.toUpperCase()
    if (SQL_KEYWORDS.has(upper)) {
      return (
        <span key={i} style={{ color: '#E9A27C', fontWeight: 500 }}>
          {tok}
        </span>
      )
    }
    if (SQL_FUNCTIONS.has(upper)) {
      return (
        <span key={i} style={{ color: '#9CC3AE' }}>
          {tok}
        </span>
      )
    }
    return <span key={i}>{tok}</span>
  })

  if (commentPart) {
    nodes.push(
      <span key="comment" style={{ color: '#7F8D84', fontStyle: 'italic' }}>
        {commentPart}
      </span>
    )
  }

  return nodes
}

export function SqlCodeBlock({ sql }: { sql: string }) {
  const lines = (sql || '').trim().split('\n')
  return (
    <div className="code-panel">
      <table className="w-full border-collapse">
        <tbody>
          {lines.map((line, idx) => (
            <tr key={idx} className="align-top">
              <td
                className="select-none pr-4 text-right font-mono text-[12px] w-8"
                style={{ color: '#5F6F66' }}
              >
                {idx + 1}
              </td>
              <td className="whitespace-pre-wrap break-words font-mono text-[13px] leading-5">
                {highlightSqlLine(line)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function TimingBadge({ executionMs }: { executionMs: number }) {
  const cls =
    executionMs < 100
      ? 'bg-success-soft text-success'
      : executionMs < 500
        ? 'bg-warning-soft text-warning'
        : 'bg-danger-soft text-danger'
  return (
    <span className={`badge num font-mono ${cls}`}>
      <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
      {executionMs.toFixed(1)} ms
    </span>
  )
}

export function SqlDrawer({
  inspection,
  onClose,
}: {
  inspection: SqlInspection | null
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const { showToast } = useToast()

  if (!inspection) return null

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inspection.sql)
      setCopied(true)
      showToast('SQL query copied to clipboard', 'success')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      showToast('Could not copy SQL', 'danger')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[rgba(30,27,22,0.42)] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="relative z-10 w-full max-w-[640px] bg-surface h-full shadow-overlay border-l border-subtle flex flex-col animate-drawer-in"
        aria-label="SQL Query Inspector"
      >
        <div className="px-6 py-5 border-b border-subtle flex items-start justify-between gap-4">
          <div>
            <div className="eyebrow mb-1">SQL Query Inspector</div>
            <h2 className="font-display text-display-sm text-ink">{inspection.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-caption font-mono text-ink-secondary bg-surface-2 px-2 py-0.5 rounded">
                <Database className="w-3.5 h-3.5 text-primary" strokeWidth={1.75} />
                {inspection.sources}
              </span>
              <TimingBadge executionMs={inspection.executionMs} />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost h-8 w-8 p-0 rounded-sm"
            aria-label="Close SQL drawer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-body-sm text-ink-secondary">
              Executed directly against SQLite (<code className="font-mono text-xs">db/olist.db</code>)
            </span>
            <button type="button" onClick={handleCopy} className="btn-secondary h-8 px-3 text-xs">
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-success" strokeWidth={1.75} />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Copy SQL
                </>
              )}
            </button>
          </div>
          <SqlCodeBlock sql={inspection.sql} />
        </div>
      </aside>
    </div>
  )
}
