import { ArrowUpDown, Edit3, Eye, Plus, Search, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError, api } from '../api/client'
import { ConfirmModal } from '../components/ui/ConfirmModal'
import { Pagination } from '../components/ui/Pagination'
import { EmptyState, ErrorState, SkeletonTable } from '../components/ui/States'
import { CopyableId, OrderStatusBadge, RfmSegmentBadge } from '../components/ui/StatusBadge'
import { useToast } from '../components/ui/Toast'
import { BRAZILIAN_STATES, fmt } from '../theme/chartTheme'
import type {
  CustomerDetailResponse,
  CustomerListItem,
  MetaFiltersResponse,
  PaginatedResponse,
} from '../types/api'

interface CustomersAdminPageProps {
  filtersMeta: MetaFiltersResponse | null
}

function randomHex32(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function ScoreSquares({ label, score }: { label: string; score: number }) {
  return (
    <div className="rounded-md bg-surface-2 p-3">
      <div className="eyebrow mb-1.5">{label}</div>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`h-2.5 flex-1 rounded-[2px] ${
              n <= score ? 'bg-primary' : 'bg-strong/40'
            }`}
          />
        ))}
      </div>
      <div className="text-caption num text-ink-secondary mt-1">{score} / 5</div>
    </div>
  )
}

export function CustomersAdminPage({ filtersMeta }: CustomersAdminPageProps) {
  const { showToast } = useToast()

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [segmentFilter, setSegmentFilter] = useState('')
  const [sortBy, setSortBy] = useState<'total_spent' | 'order_count' | 'customer_city' | 'customer_state'>(
    'total_spent'
  )
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')

  const [listRes, setListRes] = useState<PaginatedResponse<CustomerListItem> | null>(null)
  const [loadingList, setLoadingList] = useState(true)
  const [errorList, setErrorList] = useState<string | null>(null)

  // Detail Drawer
  const [detail, setDetail] = useState<CustomerDetailResponse | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Create / Edit Drawer
  const [formMode, setFormMode] = useState<'create' | 'edit' | null>(null)
  const [formState, setFormState] = useState({
    customer_id: '',
    customer_unique_id: '',
    customer_zip_code_prefix: '',
    customer_city: '',
    customer_state: 'SP',
  })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<CustomerListItem | null>(null)
  const [cascadeDelete, setCascadeDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const fetchCustomers = useCallback(async () => {
    setLoadingList(true)
    setErrorList(null)
    try {
      const data = await api.listCustomers({
        page,
        page_size: pageSize,
        search: debouncedSearch || undefined,
        state: stateFilter || undefined,
        rfm_segment: segmentFilter || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      })
      setListRes(data)
    } catch (err) {
      setErrorList(err instanceof Error ? err.message : 'Failed to load customers')
    } finally {
      setLoadingList(false)
    }
  }, [debouncedSearch, page, pageSize, segmentFilter, sortBy, sortDir, stateFilter])

  useEffect(() => {
    fetchCustomers()
  }, [fetchCustomers])

  const openDetail = async (customerId: string) => {
    setLoadingDetail(true)
    try {
      const res = await api.getCustomer(customerId)
      setDetail(res)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load customer', 'danger')
    } finally {
      setLoadingDetail(false)
    }
  }

  const openCreate = () => {
    setFormMode('create')
    setFormState({
      customer_id: randomHex32(),
      customer_unique_id: randomHex32(),
      customer_zip_code_prefix: '01310',
      customer_city: 'sao paulo',
      customer_state: 'SP',
    })
    setFormError(null)
  }

  const openEdit = (c: CustomerDetailResponse['customer']) => {
    setFormMode('edit')
    setFormState({
      customer_id: c.customer_id,
      customer_unique_id: c.customer_unique_id,
      customer_zip_code_prefix: c.customer_zip_code_prefix,
      customer_city: c.customer_city,
      customer_state: c.customer_state,
    })
    setFormError(null)
  }

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!/^\d{5}$/.test(formState.customer_zip_code_prefix.trim())) {
      setFormError('Zip code prefix must be exactly 5 digits (e.g. 01310).')
      return
    }
    if (!formState.customer_city.trim()) {
      setFormError('City is required.')
      return
    }

    setSaving(true)
    try {
      if (formMode === 'create') {
        const res = await api.createCustomer({
          customer_id: formState.customer_id.trim() || undefined,
          customer_unique_id: formState.customer_unique_id.trim() || undefined,
          customer_zip_code_prefix: formState.customer_zip_code_prefix.trim(),
          customer_city: formState.customer_city.trim().toLowerCase(),
          customer_state: formState.customer_state,
        })
        showToast(`Customer ${fmt.shortId(res.customer.customer_id)} created`, 'success')
      } else if (formMode === 'edit') {
        const res = await api.updateCustomer(formState.customer_id, {
          customer_zip_code_prefix: formState.customer_zip_code_prefix.trim(),
          customer_city: formState.customer_city.trim().toLowerCase(),
          customer_state: formState.customer_state,
        })
        showToast(`Customer ${fmt.shortId(res.customer.customer_id)} updated`, 'success')
        if (detail?.customer.customer_id === res.customer.customer_id) {
          openDetail(res.customer.customer_id)
        }
      }
      setFormMode(null)
      fetchCustomers()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.detail : 'Failed to save customer')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await api.deleteCustomer(deleteTarget.customer_id, cascadeDelete)
      showToast(`Customer ${fmt.shortId(deleteTarget.customer_id)} deleted`, 'success')
      if (detail?.customer.customer_id === deleteTarget.customer_id) {
        setDetail(null)
      }
      setDeleteTarget(null)
      setCascadeDelete(false)
      fetchCustomers()
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.detail : 'Failed to delete customer')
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
    setStateFilter('')
    setSegmentFilter('')
    setPage(1)
  }

  const hasFilters = Boolean(search || stateFilter || segmentFilter)
  const items = listRes?.items ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">ADMINISTRATION · 02</div>
          <h1 className="font-display text-display-lg text-ink">Customer Administration</h1>
          <p className="text-body text-ink-secondary max-w-2xl mt-1">
            Manage customer profiles, inspect RFM scores &amp; order history, and maintain address records.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary self-start sm:self-auto">
          <Plus className="w-4 h-4" />
          New Customer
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
              placeholder="Search ID, unique ID, or city…"
              className="input pl-9"
            />
          </div>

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

          <select
            value={segmentFilter}
            onChange={(e) => {
              setSegmentFilter(e.target.value)
              setPage(1)
            }}
            className="input w-44"
            aria-label="Filter by RFM segment"
          >
            <option value="">All RFM Segments</option>
            {(filtersMeta?.rfm_segments ?? []).map((seg) => (
              <option key={seg} value={seg}>
                {seg}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button type="button" onClick={clearFilters} className="btn-ghost text-xs">
              Clear
            </button>
          )}
        </div>

        {/* Table */}
        {errorList ? (
          <div className="p-5">
            <ErrorState message={errorList} onRetry={fetchCustomers} />
          </div>
        ) : loadingList ? (
          <SkeletonTable rows={10} cols={8} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No customers match these filters"
            description="Try adjusting your search or segment filter."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="th">Customer ID</th>
                    <th className="th">Unique ID</th>
                    <th className="th">
                      <button
                        type="button"
                        onClick={() => toggleSort('customer_city')}
                        className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                      >
                        City <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="th">
                      <button
                        type="button"
                        onClick={() => toggleSort('customer_state')}
                        className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                      >
                        State <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="th">ZIP</th>
                    <th className="th text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('order_count')}
                        className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                      >
                        Orders <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="th text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('total_spent')}
                        className="inline-flex items-center gap-1 cursor-pointer hover:text-primary"
                      >
                        Total Spent <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="th">RFM Segment</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((c) => (
                    <tr
                      key={c.customer_id}
                      onClick={() => openDetail(c.customer_id)}
                      className="hover:bg-surface-2/60 cursor-pointer transition-colors"
                    >
                      <td className="td">
                        <CopyableId id={c.customer_id} />
                      </td>
                      <td className="td text-ink-tertiary">
                        <CopyableId id={c.customer_unique_id} />
                      </td>
                      <td className="td capitalize">{c.customer_city}</td>
                      <td className="td">
                        <span className="chip-state">{c.customer_state}</span>
                      </td>
                      <td className="td font-mono text-xs">{c.customer_zip_code_prefix}</td>
                      <td className="td text-right num">{fmt.int(c.order_count)}</td>
                      <td className="td text-right num font-medium">{fmt.brl(c.total_spent)}</td>
                      <td className="td">
                        <RfmSegmentBadge segment={c.rfm_segment} />
                      </td>
                      <td className="td text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetail(c.customer_id)}
                            className="btn-ghost h-8 w-8 p-0"
                            title="View profile"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(c)
                              setCascadeDelete(false)
                              setDeleteError(null)
                            }}
                            className="btn-ghost h-8 w-8 p-0 text-danger hover:bg-danger-soft"
                            title="Delete customer"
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

      {/* Customer Detail Drawer */}
      {(detail || loadingDetail) && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[rgba(30,27,22,0.42)]" onClick={() => setDetail(null)} />
          <aside className="relative z-10 w-full max-w-[560px] bg-surface h-full shadow-overlay border-l border-subtle flex flex-col animate-drawer-in">
            {loadingDetail || !detail ? (
              <div className="p-6">
                <SkeletonTable rows={6} cols={2} />
              </div>
            ) : (
              <>
                <div className="px-6 py-5 border-b border-subtle flex items-start justify-between gap-4">
                  <div>
                    <div className="eyebrow mb-1">CUSTOMER PROFILE</div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="font-display text-display-sm text-ink capitalize">
                        {detail.customer.customer_city}, {detail.customer.customer_state}
                      </h2>
                      <RfmSegmentBadge segment={detail.rfm?.segment} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-ink-secondary">
                      <span>
                        ID: <CopyableId id={detail.customer.customer_id} />
                      </span>
                      <span className="font-mono">ZIP {detail.customer.customer_zip_code_prefix}</span>
                    </div>
                  </div>
                  <button type="button" onClick={() => setDetail(null)} className="btn-ghost h-8 w-8 p-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {detail.rfm && (
                    <div>
                      <div className="eyebrow mb-2.5">RFM Profile</div>
                      <div className="grid grid-cols-3 gap-3 mb-3">
                        <ScoreSquares label="Recency" score={detail.rfm.r_score} />
                        <ScoreSquares label="Frequency" score={detail.rfm.f_score} />
                        <ScoreSquares label="Monetary" score={detail.rfm.m_score} />
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-body-sm">
                        <div className="card p-3">
                          <div className="text-caption text-ink-tertiary">Recency</div>
                          <div className="num font-semibold">{fmt.days(detail.rfm.recency_days)}</div>
                        </div>
                        <div className="card p-3">
                          <div className="text-caption text-ink-tertiary">Orders</div>
                          <div className="num font-semibold">{detail.rfm.frequency}</div>
                        </div>
                        <div className="card p-3">
                          <div className="text-caption text-ink-tertiary">Spend</div>
                          <div className="num font-semibold">{fmt.brl(detail.rfm.monetary)}</div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="eyebrow mb-2.5">Order History ({detail.orders.length})</div>
                    {detail.orders.length === 0 ? (
                      <EmptyState title="No orders yet" />
                    ) : (
                      <div className="border border-subtle rounded-md overflow-hidden">
                        <table className="w-full border-collapse">
                          <thead>
                            <tr>
                              <th className="th">Order ID</th>
                              <th className="th">Date</th>
                              <th className="th">Status</th>
                              <th className="th text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.orders.map((ord) => (
                              <tr key={ord.order_id} className="hover:bg-surface-2/60">
                                <td className="td-dense">
                                  <CopyableId id={ord.order_id} />
                                </td>
                                <td className="td-dense text-xs num">
                                  {fmt.date(ord.order_purchase_timestamp)}
                                </td>
                                <td className="td-dense">
                                  <OrderStatusBadge status={ord.order_status} />
                                </td>
                                <td className="td-dense text-right num font-medium">
                                  {fmt.brl(ord.total_payment)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-6 py-4 border-t border-subtle flex items-center justify-between bg-surface">
                  <button
                    type="button"
                    onClick={() => openEdit(detail.customer)}
                    className="btn-secondary"
                  >
                    <Edit3 className="w-4 h-4" />
                    Edit Location
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget({
                        ...detail.customer,
                        order_count: detail.orders.length,
                        total_spent: detail.orders.reduce((a, b) => a + b.total_payment, 0),
                        rfm_segment: detail.rfm?.segment ?? null,
                      })
                      setCascadeDelete(false)
                      setDeleteError(null)
                    }}
                    className="btn-danger"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* Create / Edit Customer Drawer */}
      {formMode && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[rgba(30,27,22,0.42)]" onClick={() => setFormMode(null)} />
          <aside className="relative z-10 w-full max-w-[560px] bg-surface h-full shadow-overlay border-l border-subtle flex flex-col animate-drawer-in">
            <div className="px-6 py-5 border-b border-subtle flex items-center justify-between">
              <div>
                <div className="eyebrow mb-1">{formMode === 'create' ? 'NEW RECORD' : 'EDIT RECORD'}</div>
                <h2 className="font-display text-display-sm text-ink">
                  {formMode === 'create' ? 'Create Customer' : 'Edit Customer Location'}
                </h2>
              </div>
              <button type="button" onClick={() => setFormMode(null)} className="btn-ghost h-8 w-8 p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              {formError && (
                <div className="rounded-sm bg-danger-soft text-danger px-4 py-3 text-body-sm">
                  {formError}
                </div>
              )}

              {formMode === 'create' && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-caption text-ink-secondary">Customer ID</label>
                      <button
                        type="button"
                        onClick={() => setFormState({ ...formState, customer_id: randomHex32() })}
                        className="text-xs text-primary hover:underline cursor-pointer"
                      >
                        Generate
                      </button>
                    </div>
                    <input
                      type="text"
                      value={formState.customer_id}
                      onChange={(e) => setFormState({ ...formState, customer_id: e.target.value })}
                      className="input font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-caption text-ink-secondary block mb-1">Unique ID</label>
                    <input
                      type="text"
                      value={formState.customer_unique_id}
                      onChange={(e) =>
                        setFormState({ ...formState, customer_unique_id: e.target.value })
                      }
                      className="input font-mono text-xs"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="text-caption text-ink-secondary block mb-1">
                  Zip Code Prefix (5 digits) <span className="text-accent">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={5}
                  value={formState.customer_zip_code_prefix}
                  onChange={(e) =>
                    setFormState({ ...formState, customer_zip_code_prefix: e.target.value })
                  }
                  className="input font-mono"
                />
              </div>

              <div>
                <label className="text-caption text-ink-secondary block mb-1">
                  City <span className="text-accent">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formState.customer_city}
                  onChange={(e) => setFormState({ ...formState, customer_city: e.target.value })}
                  className="input"
                />
              </div>

              <div>
                <label className="text-caption text-ink-secondary block mb-1">
                  State (UF) <span className="text-accent">*</span>
                </label>
                <select
                  value={formState.customer_state}
                  onChange={(e) => setFormState({ ...formState, customer_state: e.target.value })}
                  className="input"
                >
                  {BRAZILIAN_STATES.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-4 border-t border-subtle flex justify-end gap-2.5">
                <button type="button" onClick={() => setFormMode(null)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving…' : formMode === 'create' ? 'Create Customer' : 'Save Changes'}
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* Delete Customer Confirm Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete customer?"
        description={
          deleteTarget && (
            <>
              Customer <code className="font-mono text-xs">{fmt.shortId(deleteTarget.customer_id)}</code>{' '}
              currently has <strong className="num">{deleteTarget.order_count}</strong> order(s).
            </>
          )
        }
        extraContent={
          <label className="flex items-center gap-2 text-body-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={cascadeDelete}
              onChange={(e) => setCascadeDelete(e.target.checked)}
              className="rounded border-strong"
            />
            <span>Cascade delete all associated orders (?cascade=true)</span>
          </label>
        }
        loading={deleting}
        error={deleteError}
        onConfirm={handleDeleteConfirm}
        onCancel={() => {
          setDeleteTarget(null)
          setDeleteError(null)
          setCascadeDelete(false)
        }}
      />
    </div>
  )
}
