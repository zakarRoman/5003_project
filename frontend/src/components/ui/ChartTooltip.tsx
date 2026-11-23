interface PayloadItem {
  dataKey?: string | number
  name?: string
  value?: number | string
  color?: string
}

interface ChartTooltipProps {
  active?: boolean
  payload?: PayloadItem[]
  label?: string | number
  labelFormatter?: (label: string | number) => string
  valueFormatter?: (value: number | string, dataKey?: string | number) => string
}

export function ChartTooltip({
  active,
  payload,
  label,
  labelFormatter = (l) => String(l ?? ''),
  valueFormatter = (v) => String(v ?? ''),
}: ChartTooltipProps) {
  if (!active || !payload?.length) return null

  return (
    <div className="bg-surface border border-subtle rounded-md shadow-raised px-3 py-2 min-w-[170px]">
      {label !== undefined && label !== '' && (
        <div className="eyebrow mb-1.5">{labelFormatter(label)}</div>
      )}
      <div className="space-y-1">
        {payload.map((p, idx) => (
          <div key={`${String(p.dataKey)}-${idx}`} className="flex items-center justify-between gap-4 text-body-sm">
            <span className="flex items-center gap-2 text-ink-secondary">
              <span
                className="h-2 w-2 rounded-[2px] shrink-0"
                style={{ backgroundColor: p.color || '#1F5D4C' }}
              />
              {p.name}
            </span>
            <span className="num font-medium text-ink">
              {valueFormatter(p.value ?? '', p.dataKey)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
