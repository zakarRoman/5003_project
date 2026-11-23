import { AlertTriangle, X } from 'lucide-react'
import type { ReactNode } from 'react'

interface ConfirmModalProps {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel?: string
  loading?: boolean
  error?: string | null
  extraContent?: ReactNode
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  loading = false,
  error,
  extraContent,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[rgba(30,27,22,0.42)]"
        onClick={onCancel}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md bg-surface border border-subtle rounded-lg shadow-overlay p-6 animate-modal-in"
      >
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-danger-soft text-danger flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div className="flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-display-sm text-ink">{title}</h3>
              <button
                type="button"
                onClick={onCancel}
                className="btn-ghost h-7 w-7 p-0 -mt-1 -mr-1"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="text-body-sm text-ink-secondary mt-2">{description}</div>
            {extraContent && <div className="mt-3">{extraContent}</div>}
            {error && (
              <div className="mt-3 rounded-sm bg-danger-soft text-danger text-body-sm px-3 py-2">
                {error}
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button type="button" onClick={onCancel} className="btn-secondary" disabled={loading}>
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="btn-danger" disabled={loading}>
            {loading ? 'Deleting…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
