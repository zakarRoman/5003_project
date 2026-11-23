import { Check, Copy } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { STATUS_STYLES, fmt, segmentColor, segmentSoftBg } from '../../theme/chartTheme'

export function OrderStatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status?.toLowerCase()] ?? {
    fg: '#6B6355',
    bg: '#ECE5D7',
    label: status || 'Unknown',
  }
  return (
    <span className="badge" style={{ backgroundColor: style.bg, color: style.fg }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: style.fg }} />
      {style.label}
    </span>
  )
}

export function RfmSegmentBadge({ segment }: { segment?: string | null }) {
  if (!segment) {
    return (
      <span className="badge bg-neutral-soft text-neutral">
        <span className="w-1.5 h-1.5 rounded-full bg-neutral shrink-0" />
        Unscored
      </span>
    )
  }
  const fg = segmentColor(segment)
  const bg = segmentSoftBg(segment)
  return (
    <span className="badge" style={{ backgroundColor: bg, color: fg }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: fg }} />
      {segment}
    </span>
  )
}

export function CopyableId({ id, className = '' }: { id?: string | null; className?: string }) {
  const [copied, setCopied] = useState(false)
  if (!id) return <span className="font-mono text-xs text-ink-tertiary">—</span>

  const handleCopy = async (e: MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(id)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // ignore
    }
  }

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono text-xs ${className}`} title={id}>
      <span>{fmt.shortId(id)}</span>
      <button
        type="button"
        onClick={handleCopy}
        className="text-ink-tertiary hover:text-primary transition-colors p-0.5 rounded"
        aria-label={`Copy ${id}`}
      >
        {copied ? (
          <Check className="w-3 h-3 text-success" strokeWidth={2} />
        ) : (
          <Copy className="w-3 h-3" strokeWidth={1.75} />
        )}
      </button>
    </span>
  )
}
