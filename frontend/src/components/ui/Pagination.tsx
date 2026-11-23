import { ChevronLeft, ChevronRight } from 'lucide-react'
import { fmt } from '../../theme/chartTheme'

interface PaginationProps {
  page: number
  pageSize: number
  total: number
  totalPages: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (size: number) => void
}

export function Pagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1
  const end = Math.min(page * pageSize, total)

  const pageNumbers: number[] = []
  const maxShown = 5
  let pStart = Math.max(1, page - 2)
  const pEnd = Math.min(totalPages, pStart + maxShown - 1)
  pStart = Math.max(1, pEnd - maxShown + 1)
  for (let i = pStart; i <= pEnd; i++) {
    pageNumbers.push(i)
  }

  return (
    <div className="px-5 py-3 border-t border-subtle flex flex-wrap items-center justify-between gap-3 bg-surface">
      <div className="text-body-sm text-ink-secondary num">
        Showing <span className="font-medium text-ink">{fmt.int(start)}</span>–
        <span className="font-medium text-ink">{fmt.int(end)}</span> of{' '}
        <span className="font-medium text-ink">{fmt.int(total)}</span>
      </div>

      <div className="flex items-center gap-3">
        {onPageSizeChange && (
          <label className="flex items-center gap-2 text-body-sm text-ink-secondary">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="input h-8 w-20 px-2 text-xs num"
            >
              {[10, 20, 50, 100].map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="btn-secondary h-8 w-8 p-0"
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>

          {pageNumbers.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange(num)}
              className={`h-8 min-w-8 px-2 rounded-sm text-xs font-medium num transition-colors cursor-pointer ${
                num === page
                  ? 'bg-primary text-ink-inverse'
                  : 'text-ink-secondary hover:bg-surface-2 hover:text-ink'
              }`}
            >
              {num}
            </button>
          ))}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="btn-secondary h-8 w-8 p-0"
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  )
}
