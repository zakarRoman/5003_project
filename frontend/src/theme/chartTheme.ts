export const CHART_COLORS = [
  '#1F5D4C',
  '#C4573A',
  '#D49A2A',
  '#3A8C9E',
  '#8A4F7D',
  '#8FA876',
  '#4F6D8F',
  '#B9A27A',
]

export const SEQUENTIAL = [
  '#F3EEDF',
  '#D7E5D9',
  '#9CC3AE',
  '#5C9A80',
  '#2F7360',
  '#1F5D4C',
  '#143C31',
]

export const DIVERGING = {
  neg: '#B3392F',
  negSoft: '#E7A99B',
  zero: '#EFE8DA',
  posSoft: '#9CC3AE',
  pos: '#2E7D4F',
}

export const MUTED = '#CFC3AC'

export const SEGMENT_COLORS: Record<string, { fg: string; bg: string; action: string }> = {
  Champions: {
    fg: '#1F5D4C',
    bg: '#DCE9E2',
    action: 'Reward: early access, loyalty perks, ask for reviews/referrals',
  },
  'Loyal Customers': {
    fg: '#3A8C9E',
    bg: '#DAECEF',
    action: 'Upsell higher-value categories; membership program',
  },
  Loyal: {
    fg: '#3A8C9E',
    bg: '#DAECEF',
    action: 'Upsell higher-value categories; membership program',
  },
  'Potential Loyalists': {
    fg: '#8FA876',
    bg: '#E7EEDD',
    action: 'Onboarding sequence, 2nd-purchase coupon, recommendations',
  },
  'New Customers': {
    fg: '#4F6D8F',
    bg: '#DFE6EE',
    action: 'Welcome series, delivery-experience follow-up',
  },
  'Recent Customers': {
    fg: '#4F6D8F',
    bg: '#DFE6EE',
    action: 'Welcome series, delivery-experience follow-up',
  },
  Promising: {
    fg: '#B9A27A',
    bg: '#F0E9DA',
    action: 'Free-shipping threshold nudges, category discovery',
  },
  'Need Attention': {
    fg: '#D49A2A',
    bg: '#F6E8C8',
    action: 'Limited-time offers based on past category',
  },
  'At Risk': {
    fg: '#C4573A',
    bg: '#F5DFD5',
    action: 'Win-back email, personalized discount, survey',
  },
  'Cannot Lose Them': {
    fg: '#8A4F7D',
    bg: '#EEDFEA',
    action: 'High-touch win-back, best-offer, CS outreach',
  },
  'Cant Lose Them': {
    fg: '#8A4F7D',
    bg: '#EEDFEA',
    action: 'High-touch win-back, best-offer, CS outreach',
  },
  Hibernating: {
    fg: '#8C8270',
    bg: '#ECE5D7',
    action: 'Low-cost reactivation; suppress from paid channels',
  },
  Lost: {
    fg: '#B3392F',
    bg: '#F7DCD8',
    action: 'Exclude or one final reactivation campaign',
  },
}

export function segmentColor(name: string, index = 0): string {
  return SEGMENT_COLORS[name]?.fg ?? CHART_COLORS[index % CHART_COLORS.length]
}

export function segmentSoftBg(name: string): string {
  return SEGMENT_COLORS[name]?.bg ?? '#ECE5D7'
}

export const STATUS_STYLES: Record<string, { fg: string; bg: string; label: string }> = {
  delivered: { fg: '#2E7D4F', bg: '#DFF0E4', label: 'Delivered' },
  shipped: { fg: '#2F6690', bg: '#DCE8F2', label: 'Shipped' },
  invoiced: { fg: '#2F6690', bg: '#DCE8F2', label: 'Invoiced' },
  approved: { fg: '#2F6690', bg: '#DCE8F2', label: 'Approved' },
  processing: { fg: '#B7791F', bg: '#FBEBCB', label: 'Processing' },
  created: { fg: '#6B6355', bg: '#ECE5D7', label: 'Created' },
  unavailable: { fg: '#B3392F', bg: '#F7DCD8', label: 'Unavailable' },
  canceled: { fg: '#B3392F', bg: '#F7DCD8', label: 'Canceled' },
}

export const axisProps = {
  axisLine: false,
  tickLine: false,
  tick: { fill: '#8C8270', fontSize: 12, fontFamily: 'Instrument Sans' },
}

export const gridProps = {
  stroke: '#E6DDCC',
  strokeDasharray: '3 3',
  vertical: false,
}

export const barCursor = { fill: '#EFE8DA', opacity: 0.5 }
export const lineCursor = { stroke: '#CFC3AC', strokeDasharray: '3 3' }

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const brl = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const int = new Intl.NumberFormat('en-US')

export const fmt = {
  brlCompact: (n?: number | null) => `R$ ${compact.format(n ?? 0)}`,
  brl: (n?: number | null) => `R$ ${brl.format(n ?? 0)}`,
  int: (n?: number | null) => int.format(n ?? 0),
  pct: (n?: number | null, d = 1) => `${(n ?? 0).toFixed(d)}%`,
  pctSigned: (n?: number | null, d = 1) => {
    const val = n ?? 0
    return `${val > 0 ? '+' : ''}${val.toFixed(d)}%`
  },
  days: (n?: number | null) => `${(n ?? 0).toFixed(1)} d`,
  rating: (n?: number | null) => (n ?? 0).toFixed(2),
  month: (s: string) => {
    if (!s || s.length < 7) return s
    return new Date(`${s.slice(0, 7)}-01T00:00:00`)
      .toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
      .replace(' ', " '")
  },
  monthLong: (s: string) => {
    if (!s || s.length < 7) return s
    return new Date(`${s.slice(0, 7)}-01T00:00:00`).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    })
  },
  date: (s?: string | null) =>
    s
      ? new Date(s.replace(' ', 'T')).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '—',
  dateTime: (s?: string | null) =>
    s
      ? new Date(s.replace(' ', 'T')).toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—',
  shortId: (id?: string | null) => (id && id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id ?? '—'),
  category: (cat?: string | null) =>
    cat
      ? cat
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
      : 'Uncategorized',
}

export const BRAZILIAN_STATES = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR',
  'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
]
