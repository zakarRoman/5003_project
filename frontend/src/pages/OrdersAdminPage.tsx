import {
  ArrowUpDown,
  Barcode,
  CheckCircle2,
  CreditCard,
  Edit3,
  Eye,
  Plus,
  Search,
  Star,
  Ticket,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError, api } from '../api/client'
import { ConfirmModal } from '../components/ui/ConfirmModal'
import { Pagination } from '../components/ui/Pagination'
import { EmptyState, ErrorState, SkeletonTable } from '../components/ui/States'
import { CopyableId, OrderStatusBadge } from '../components/ui/StatusBadge'
import { useToast } from '../components/ui/Toast'
import { BRAZILIAN_STATES, fmt } from '../theme/chartTheme'
import type {
  CreateOrderPayload,
  MetaFiltersResponse,
  OrderDetailResponse,
  OrderListItem,
  PaginatedResponse,
} from '../types/api'

interface OrdersAdminPageProps {
  filtersMeta: MetaFiltersResponse | null
}

function DeliveryDeltaChip({
  delivered,
  estimated,
}: {
  delivered?: string | null
  estimated?: string | null
}) {
  if (!delivered || !estimated) return <span className="text-ink-tertiary">—</span>
  const d1 = new Date(delivered.replace(' ', 'T')).getTime()
  const d2 = new Date(estimated.replace(' ', 'T')).getTime()
  if (Number.isNaN(d1) || Number.isNaN(d2)) return <span className="text-ink-tertiary">—</span>
  const diffDays = Math.round((d1 - d2) / (1000 * 60 * 60 * 24))
  if (diffDays > 0) {
    return <span className="badge bg-danger-soft text-danger num">+{diffDays}d late</span>
  }
  if (diffDays < 0) {
    return <span className="badge bg-success-soft text-success num">{diffDays}d early</span>
  }
  return <span className="badge bg-neutral-soft text-neutral num">On time</span>
}

export function OrdersAdminPage({ filtersMeta }: OrdersAdminPageProps) {
  const { showToast } = useToast()

  // Filters & Pagination
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [sortBy, setSortBy] = useState<'order_purchase_timestamp' | 'total_payment' | 'order_status'>(
    'order_purchase_timestamp'
  )
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')

  const [listRes, setListRes] = useState<PaginatedResponse<OrderListItem> | null>(null)
  const [loadingList, setLoadingList] = useState(true)
  const [errorList, setErrorList] = useState<string | null>(null)

  // Detail Drawer
  const [detailOrder, setDetailOrder] = useState<OrderDetailResponse | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailTab, setDetailTab] = useState<'summary' | 'items' | 'payments' | 'review'>('summary')

  // Create Drawer
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [newOrder, setNewOrder] = useState<{
    customer_id: string
    order_status: string
    order_purchase_timestamp: string
    order_estimated_delivery_date: string
    items: Array<{ product_id: string; seller_id: string; price: string; freight_value: string }>
    payment_type: string
    payment_installments: string
    payment_value: string
  }>({
    customer_id: '',
    order_status: 'created',
    order_purchase_timestamp: '2018-08-01 12:00:00',
    order_estimated_delivery_date: '2018-08-15 00:00:00',
    items: [{ product_id: '', seller_id: '', price: '99.90', freight_value: '15.00' }],
    payment_type: 'credit_card',
    payment_installments: '1',
    payment_value: '114.90',
  })

  // Edit Drawer
  const [editTarget, setEditTarget] = useState<OrderDetailResponse | null>(null)
  const [editForm, setEditForm] = useState({
    order_status: '',
    order_approved_at: '',
    order_delivered_carrier_date: '',
    order_delivered_customer_date: '',
    order_estimated_delivery_date: '',
  })
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<OrderListItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const fetchOrders = useCallback(async () => {
    setLoadingList(true)
    setErrorList(null)
    try {
      const data = await api.listOrders({
        page,
        page_size: pageSize,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        state: stateFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      })
      setListRes(data)
    } catch (err) {
      setErrorList(err instanceof Error ? err.message : 'Failed to load orders')
    } finally {
      setLoadingList(false)
    }
  }, [dateFrom, dateTo, debouncedSearch, page, pageSize, sortBy, sortDir, stateFilter, statusFilter])

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  const openDetail = async (orderId: string) => {
    setLoadingDetail(true)
    setDetailTab('summary')
    try {
      const res = await api.getOrder(orderId)
      setDetailOrder(res)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load order detail', 'danger')
    } finally {
      setLoadingDetail(false)
    }
  }

  const openEditFromDetail = (d: OrderDetailResponse) => {
    setEditTarget(d)
    setEditForm({
      order_status: d.order.order_status,
      order_approved_at: d.order.order_approved_at ?? '',
      order_delivered_carrier_date: d.order.order_delivered_carrier_date ?? '',
      order_delivered_customer_date: d.order.order_delivered_customer_date ?? '',
      order_estimated_delivery_date: d.order.order_estimated_delivery_date ?? '',
    })
    setEditError(null)
  }

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    if (!newOrder.customer_id.trim()) {
      setCreateError('Customer ID is required.')
      return
    }
    setCreating(true)
    try {
      const payload: CreateOrderPayload = {
        customer_id: newOrder.customer_id.trim(),
        order_status: newOrder.order_status,
        order_purchase_timestamp: newOrder.order_purchase_timestamp.trim(),
        order_estimated_delivery_date: newOrder.order_estimated_delivery_date.trim() || undefined,
        items: newOrder.items
          .filter((it) => it.product_id.trim() && it.seller_id.trim())
          .map((it) => ({
            product_id: it.product_id.trim(),
            seller_id: it.seller_id.trim(),
            price: Number(it.price) || 0,
            freight_value: Number(it.freight_value) || 0,
          })),
        payment: {
          payment_type: newOrder.payment_type,
          payment_installments: Number(newOrder.payment_installments) || 1,
          payment_value: Number(newOrder.payment_value) || 0,
        },
      }
      const created = await api.createOrder(payload)
      showToast(`Order ${fmt.shortId(created.order.order_id)} created`, 'success')
      setCreateOpen(false)
      setDetailTab('summary')
      setDetailOrder(created)
      fetchOrders()
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.detail : 'Failed to create order')
    } finally {
      setCreating(false)
    }
  }

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    setSavingEdit(true)
    setEditError(null)
    try {
      const updated = await api.updateOrder(editTarget.order.order_id, {
        order_status: editForm.order_status || undefined,
        order_approved_at: editForm.order_approved_at || null,
        order_delivered_carrier_date: editForm.order_delivered_carrier_date || null,
        order_delivered_customer_date: editForm.order_delivered_customer_date || null,
        order_estimated_delivery_date: editForm.order_estimated_delivery_date || null,
      })
      showToast(`Order ${fmt.shortId(updated.order.order_id)} updated`, 'success')
      setEditTarget(null)
      setDetailOrder(updated)
      fetchOrders()
    } catch (err) {
      setEditError(err instanceof ApiError ? err.detail : 'Failed to update order')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await api.deleteOrder(deleteTarget.order_id)
      showToast(`Order ${fmt.shortId(deleteTarget.order_id)} deleted`, 'success')
      if (detailOrder?.order.order_id === deleteTarget.order_id) {
        setDetailOrder(null)
      }
      setDeleteTarget(null)
      fetchOrders()
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.detail : 'Failed to delete order')
    } finally {
      setDeleting(false)
    }
  }

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortBy(col)
      setSortDir('desc')
    }
    setPage(1)
  }

  const clearFilters = () => {
    setSearch('')
    setDebouncedSearch('')
    setStatusFilter('')
    setStateFilter('')
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  const hasFilters = Boolean(search || statusFilter || stateFilter || dateFrom || dateTo)
  const items = listRes?.items ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">ADMINISTRATION · 01</div>
          <h1 className="font-display text-display-lg text-ink">Order Administration</h1>
          <p className="text-body text-ink-secondary max-w-2xl mt-1">
            Search, inspect relational line items &amp; payments, and create, update, or delete orders.
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          New Order
        </button>
      </div>

      <hr className="border-subtle" />

      <div className="card overflow-hidden">
        {/* Toolbar */}
        <div className="px-5 py-4 border-b border-subtle flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order or customer ID…"
              className="input pl-9"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
            className="input w-36"
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            {(filtersMeta?.order_statuses ?? []).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value)
              setPage(1)
            }}
            className="input w-28"
            aria-label="Filter by state"
          >
            <option value="">All States</option>
            {(filtersMeta?.customer_states ?? BRAZILIAN_STATES).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value)
              setPage(1)
            }}
            className="input w-36 font-mono text-xs"
            aria-label="Purchase date from"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value)
              setPage(1)
            }}
            className="input w-36 font-mono text-xs"
            aria-label="Purchase date to"
          />

          {hasFilters && (
            <button type="button" onClick={clearFilters} className="btn-ghost text-xs">
              Clear
            </button>
          )}
        </div>

        {/* Table */}
        {errorList ? (
          <div className="p-5">
            <ErrorState message={errorList} onRetry={fetchOrders} />
          </div>
        ) : loadingList ? (
          <SkeletonTable rows={10} cols={8} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No orders match these filters"
            description="Try adjusting your search query, status, or date range."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="th">Order ID</th>
                    <th className="th">Customer</th>
                    <th className="th">
                      <button
                        type="button"
                        onClick={() => toggleSort('order_purchase_timestamp')}
                        className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                      >
                        Purchased <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="th">
                      <button
                        type="button"
                        onClick={() => toggleSort('order_status')}
                        className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                      >
                        Status <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="th text-right">Items</th>
                    <th className="th text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('total_payment')}
                        className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                      >
                        Total <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="th">Delivery Delta</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((o) => (
                    <tr
                      key={o.order_id}
                      onClick={() => openDetail(o.order_id)}
                      className="hover:bg-surface-2/60 cursor-pointer transition-colors group"
                    >
                      <td className="td">
                        <CopyableId id={o.order_id} />
                      </td>
                      <td className="td">
                        <div className="flex flex-col">
                          <CopyableId id={o.customer_id} />
                          <span className="text-caption text-ink-tertiary capitalize">
                            {o.customer_city}, {o.customer_state}
                          </span>
                        </div>
                      </td>
                      <td className="td text-body-sm num">{fmt.dateTime(o.order_purchase_timestamp)}</td>
                      <td className="td">
                        <OrderStatusBadge status={o.order_status} />
                      </td>
                      <td className="td text-right num">{o.item_count}</td>
                      <td className="td text-right num font-medium">{fmt.brl(o.total_payment)}</td>
                      <td className="td">
                        <DeliveryDeltaChip
                          delivered={o.order_delivered_customer_date}
                          estimated={o.order_estimated_delivery_date}
                        />
                      </td>
                      <td className="td text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetail(o.order_id)}
                            className="btn-ghost h-8 w-8 p-0"
                            title="View detail"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(o)}
                            className="btn-ghost h-8 w-8 p-0 text-danger hover:bg-danger-soft"
                            title="Delete order"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {listRes && (
              <Pagination
                page={listRes.page}
                pageSize={listRes.page_size}
                total={listRes.total}
                totalPages={listRes.total_pages}
                onPageChange={setPage}
                onPageSizeChange={(sz) => {
                  setPageSize(sz)
                  setPage(1)
                }}
              />
            )}
          </>
        )}
      </div>

      {/* Order Detail Drawer */}
      {(detailOrder || loadingDetail) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[rgba(30,27,22,0.42)]"
            onClick={() => setDetailOrder(null)}
          />
          <aside className="relative z-10 w-full max-w-[560px] bg-surface h-full shadow-overlay border-l border-subtle flex flex-col animate-drawer-in">
            {loadingDetail || !detailOrder ? (
              <div className="p-6">
                <SkeletonTable rows={6} cols={2} />
              </div>
            ) : (
              <>
                <div className="px-6 py-5 border-b border-subtle flex items-start justify-between gap-4">
                  <div>
                    <div className="eyebrow mb-1">ORDER RECORD</div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="font-display text-display-sm text-ink">
                        <CopyableId id={detailOrder.order.order_id} />
                      </h2>
                      <OrderStatusBadge status={detailOrder.order.order_status} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailOrder(null)}
                    className="btn-ghost h-8 w-8 p-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Tabs */}
                <div className="px-6 border-b border-subtle flex gap-5">
                  {(
                    [
                      { key: 'summary', label: 'Summary' },
                      { key: 'items', label: `Items (${detailOrder.items.length})` },
                      { key: 'payments', label: `Payments (${detailOrder.payments.length})` },
                      { key: 'review', label: `Reviews (${detailOrder.reviews.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setDetailTab(t.key)}
                      className={`py-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                        detailTab === t.key
                          ? 'border-primary text-primary'
                          : 'border-transparent text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                  {detailTab === 'summary' && (
                    <>
                      <div>
                        <div className="eyebrow mb-3">Fulfillment Timeline</div>
                        <div className="space-y-3 border-l-2 border-subtle pl-4 ml-1.5">
                          {[
                            { label: 'Purchased', ts: detailOrder.order.order_purchase_timestamp },
                            { label: 'Approved', ts: detailOrder.order.order_approved_at },
                            { label: 'Shipped to Carrier', ts: detailOrder.order.order_delivered_carrier_date },
                            { label: 'Delivered to Customer', ts: detailOrder.order.order_delivered_customer_date },
                            { label: 'Estimated Delivery', ts: detailOrder.order.order_estimated_delivery_date },
                          ].map((step) => (
                            <div key={step.label} className="relative flex items-center justify-between">
                              <span
                                className={`text-body-sm flex items-center gap-2 ${
                                  step.ts ? 'text-ink font-medium' : 'text-ink-tertiary'
                                }`}
                              >
                                <CheckCircle2
                                  className={`w-3.5 h-3.5 ${
                                    step.ts ? 'text-primary' : 'text-ink-tertiary/40'
                                  }`}
                                />
                                {step.label}
                              </span>
                              <span className="font-mono text-xs text-ink-secondary">
                                {fmt.dateTime(step.ts)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {detailOrder.customer && (
                        <div className="rounded-md bg-surface-2 p-4 space-y-1.5">
                          <div className="eyebrow">Customer</div>
                          <div className="flex items-center justify-between">
                            <span className="font-medium capitalize">
                              {detailOrder.customer.customer_city}, {detailOrder.customer.customer_state}
                            </span>
                            <span className="font-mono text-xs text-ink-tertiary">
                              ZIP {detailOrder.customer.customer_zip_code_prefix}
                            </span>
                          </div>
                          <div className="text-xs text-ink-secondary">
                            ID: <CopyableId id={detailOrder.customer.customer_id} />
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {detailTab === 'items' && (
                    <div className="space-y-3">
                      {detailOrder.items.length === 0 ? (
                        <EmptyState title="No line items" />
                      ) : (
                        detailOrder.items.map((it) => (
                          <div key={it.order_item_id} className="card p-4 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-medium">
                                {fmt.category(it.product_category_name)}
                              </span>
                              <span className="num font-semibold text-ink">{fmt.brl(it.price)}</span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                              <span>
                                Product: <CopyableId id={it.product_id} />
                              </span>
                              <span>
                                Seller: <CopyableId id={it.seller_id} /> ({it.seller_state ?? '—'})
                              </span>
                            </div>
                            <div className="flex justify-between text-xs text-ink-tertiary">
                              <span>Item #{it.order_item_id}</span>
                              <span className="num">Freight: {fmt.brl(it.freight_value)}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {detailTab === 'payments' && (
                    <div className="space-y-2.5">
                      {detailOrder.payments.length === 0 ? (
                        <EmptyState title="No payment records" />
                      ) : (
                        detailOrder.payments.map((pay) => {
                          const Icon =
                            pay.payment_type === 'boleto'
                              ? Barcode
                              : pay.payment_type === 'voucher'
                                ? Ticket
                                : pay.payment_type === 'debit_card'
                                  ? Wallet
                                  : CreditCard
                          return (
                            <div
                              key={pay.payment_sequential}
                              className="card p-4 flex items-center justify-between"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-md bg-surface-2 flex items-center justify-center text-primary">
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="font-medium capitalize">
                                    {pay.payment_type.replace(/_/g, ' ')}
                                  </div>
                                  <div className="text-caption text-ink-tertiary num">
                                    {pay.payment_installments} installment(s)
                                  </div>
                                </div>
                              </div>
                              <span className="num font-semibold text-ink">
                                {fmt.brl(pay.payment_value)}
                              </span>
                            </div>
                          )
                        })
                      )}
                    </div>
                  )}

                  {detailTab === 'review' && (
                    <div className="space-y-3">
                      {detailOrder.reviews.length === 0 ? (
                        <EmptyState title="No customer review" description="This order has no review submitted." />
                      ) : (
                        detailOrder.reviews.map((rev) => (
                          <div key={rev.review_id} className="card p-4 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <Star
                                    key={n}
                                    className={`w-4 h-4 ${
                                      n <= rev.review_score
                                        ? 'fill-ochre text-ochre'
                                        : 'text-subtle'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="text-caption text-ink-tertiary">
                                {fmt.date(rev.review_creation_date)}
                              </span>
                            </div>
                            {rev.review_comment_title && (
                              <div className="font-semibold text-ink">{rev.review_comment_title}</div>
                            )}
                            {rev.review_comment_message && (
                              <p className="font-display italic text-body text-ink-secondary">
                                “{rev.review_comment_message}”
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div className="px-6 py-4 border-t border-subtle flex items-center justify-between gap-3 bg-surface">
                  <button
                    type="button"
                    onClick={() => openEditFromDetail(detailOrder)}
                    className="btn-secondary"
                  >
                    <Edit3 className="w-4 h-4" />
                    Edit Status / Dates
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        order_id: detailOrder.order.order_id,
                        customer_id: detailOrder.order.customer_id,
                        customer_city: detailOrder.customer?.customer_city ?? '',
                        customer_state: detailOrder.customer?.customer_state ?? '',
                        order_status: detailOrder.order.order_status,
                        order_purchase_timestamp: detailOrder.order.order_purchase_timestamp,
                        order_delivered_customer_date: detailOrder.order.order_delivered_customer_date,
                        order_estimated_delivery_date: detailOrder.order.order_estimated_delivery_date,
                        item_count: detailOrder.items.length,
                        total_payment: detailOrder.payments.reduce((a, b) => a + b.payment_value, 0),
                        review_score: detailOrder.reviews[0]?.review_score ?? null,
                      })
                    }
                    className="btn-danger"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Order
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* Create Order Drawer */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[rgba(30,27,22,0.42)]" onClick={() => setCreateOpen(false)} />
          <aside className="relative z-10 w-full max-w-[720px] bg-surface h-full shadow-overlay border-l border-subtle flex flex-col animate-drawer-in">
            <div className="px-6 py-5 border-b border-subtle flex items-center justify-between">
              <div>
                <div className="eyebrow mb-1">NEW RECORD</div>
                <h2 className="font-display text-display-sm text-ink">Create Order</h2>
              </div>
              <button type="button" onClick={() => setCreateOpen(false)} className="btn-ghost h-8 w-8 p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              {createError && (
                <div className="rounded-sm bg-danger-soft text-danger px-4 py-3 text-body-sm">
                  {createError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-caption text-ink-secondary block mb-1">
                    Customer ID <span className="text-accent">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newOrder.customer_id}
                    onChange={(e) => setNewOrder({ ...newOrder, customer_id: e.target.value })}
                    placeholder="Existing 32-char customer_id"
                    className="input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-caption text-ink-secondary block mb-1">Status</label>
                  <select
                    value={newOrder.order_status}
                    onChange={(e) => setNewOrder({ ...newOrder, order_status: e.target.value })}
                    className="input"
                  >
                    {(filtersMeta?.order_statuses ?? ['created', 'approved', 'processing', 'shipped', 'delivered']).map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="text-caption text-ink-secondary block mb-1">
                    Purchase Timestamp <span className="text-accent">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newOrder.order_purchase_timestamp}
                    onChange={(e) =>
                      setNewOrder({ ...newOrder, order_purchase_timestamp: e.target.value })
                    }
                    className="input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-caption text-ink-secondary block mb-1">
                    Estimated Delivery Date
                  </label>
                  <input
                    type="text"
                    value={newOrder.order_estimated_delivery_date}
                    onChange={(e) =>
                      setNewOrder({ ...newOrder, order_estimated_delivery_date: e.target.value })
                    }
                    className="input font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-subtle">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">Order Items (Optional)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewOrder({
                        ...newOrder,
                        items: [
                          ...newOrder.items,
                          { product_id: '', seller_id: '', price: '50.00', freight_value: '10.00' },
                        ],
                      })
                    }
                    className="btn-ghost h-7 px-2 text-xs text-primary"
                  >
                    + Add Item
                  </button>
                </div>
                {newOrder.items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 rounded-md bg-surface-2">
                    <input
                      type="text"
                      placeholder="Product ID"
                      value={it.product_id}
                      onChange={(e) => {
                        const copy = [...newOrder.items]
                        copy[idx].product_id = e.target.value
                        setNewOrder({ ...newOrder, items: copy })
                      }}
                      className="input font-mono text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Seller ID"
                      value={it.seller_id}
                      onChange={(e) => {
                        const copy = [...newOrder.items]
                        copy[idx].seller_id = e.target.value
                        setNewOrder({ ...newOrder, items: copy })
                      }}
                      className="input font-mono text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Price"
                      value={it.price}
                      onChange={(e) => {
                        const copy = [...newOrder.items]
                        copy[idx].price = e.target.value
                        setNewOrder({ ...newOrder, items: copy })
                      }}
                      className="input num"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Freight"
                      value={it.freight_value}
                      onChange={(e) => {
                        const copy = [...newOrder.items]
                        copy[idx].freight_value = e.target.value
                        setNewOrder({ ...newOrder, items: copy })
                      }}
                      className="input num"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-3 pt-2 border-t border-subtle">
                <span className="eyebrow block">Payment</span>
                <div className="grid grid-cols-3 gap-3">
                  <select
                    value={newOrder.payment_type}
                    onChange={(e) => setNewOrder({ ...newOrder, payment_type: e.target.value })}
                    className="input"
                  >
                    <option value="credit_card">Credit Card</option>
                    <option value="boleto">Boleto</option>
                    <option value="voucher">Voucher</option>
                    <option value="debit_card">Debit Card</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={newOrder.payment_installments}
                    onChange={(e) => setNewOrder({ ...newOrder, payment_installments: e.target.value })}
                    placeholder="Installments"
                    className="input num"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={newOrder.payment_value}
                    onChange={(e) => setNewOrder({ ...newOrder, payment_value: e.target.value })}
                    placeholder="Value (R$)"
                    className="input num"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-subtle flex justify-end gap-2.5">
                <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating ? 'Creating…' : 'Create Order'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Edit Order Drawer */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[rgba(30,27,22,0.42)]" onClick={() => setEditTarget(null)} />
          <aside className="relative z-10 w-full max-w-[560px] bg-surface h-full shadow-overlay border-l border-subtle flex flex-col animate-drawer-in">
            <div className="px-6 py-5 border-b border-subtle flex items-center justify-between">
              <div>
                <div className="eyebrow mb-1">EDIT ORDER</div>
                <h2 className="font-display text-display-sm text-ink">
                  {fmt.shortId(editTarget.order.order_id)}
                </h2>
              </div>
              <button type="button" onClick={() => setEditTarget(null)} className="btn-ghost h-8 w-8 p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              {editError && (
                <div className="rounded-sm bg-danger-soft text-danger px-4 py-3 text-body-sm">
                  {editError}
                </div>
              )}

              <div>
                <label className="text-caption text-ink-secondary block mb-1">Order Status</label>
                <select
                  value={editForm.order_status}
                  onChange={(e) => setEditForm({ ...editForm, order_status: e.target.value })}
                  className="input"
                >
                  {(filtersMeta?.order_statuses ?? ['created', 'approved', 'invoiced', 'processing', 'shipped', 'delivered', 'canceled', 'unavailable']).map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    )
                  )}
                </select>
              </div>

              {(
                [
                  { key: 'order_approved_at', label: 'Approved At' },
                  { key: 'order_delivered_carrier_date', label: 'Delivered to Carrier' },
                  { key: 'order_delivered_customer_date', label: 'Delivered to Customer' },
                  { key: 'order_estimated_delivery_date', label: 'Estimated Delivery Date' },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <label className="text-caption text-ink-secondary block mb-1">{field.label}</label>
                  <input
                    type="text"
                    value={editForm[field.key]}
                    onChange={(e) => setEditForm({ ...editForm, [field.key]: e.target.value })}
                    placeholder="YYYY-MM-DD HH:MM:SS"
                    className="input font-mono text-xs"
                  />
                </div>
              ))}

              <div className="pt-4 border-t border-subtle flex justify-end gap-2.5">
                <button type="button" onClick={() => setEditTarget(null)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={savingEdit} className="btn-primary">
                  {savingEdit ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Delete Confirm Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete order?"
        description={
          deleteTarget && (
            <>
              This will permanently remove order{' '}
              <code className="font-mono text-xs">{fmt.shortId(deleteTarget.order_id)}</code> along with its
              dependent items, payments, and reviews.
            </>
          )
        }
        loading={deleting}
        error={deleteError}
        onConfirm={handleDeleteConfirm}
        onCancel={() => {
          setDeleteTarget(null)
          setDeleteError(null)
        }}
      />
    </div>
  )
}
