import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

type ToastVariant = 'success' | 'danger' | 'info' | 'warning'

interface ToastItem {
  id: number
  message: string
  variant: ToastVariant
}

interface ToastContextValue {
  showToast: (message: string, variant?: ToastVariant) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const showToast = useCallback((message: string, variant: ToastVariant = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((prev) => [...prev, { id, message, variant }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4000)
  }, [])

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }

  const barColor: Record<ToastVariant, string> = {
    success: '#2E7D4F',
    danger: '#B3392F',
    warning: '#D49A2A',
    info: '#3A8C9E',
  }

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 rounded-md bg-[#1E2A24] text-[#F6F1E7] px-4 py-3 shadow-raised border border-[#2A3A32] animate-modal-in"
            style={{ borderLeftWidth: '4px', borderLeftColor: barColor[t.variant] }}
          >
            {t.variant === 'success' && <CheckCircle2 className="w-4 h-4 text-[#9CC3AE] shrink-0" strokeWidth={1.75} />}
            {t.variant === 'danger' && <AlertCircle className="w-4 h-4 text-[#E7A99B] shrink-0" strokeWidth={1.75} />}
            {(t.variant === 'info' || t.variant === 'warning') && (
              <Info className="w-4 h-4 text-[#E6C27A] shrink-0" strokeWidth={1.75} />
            )}
            <span className="text-body-sm flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="text-[#C9D3CB] hover:text-[#F6F1E7] transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
