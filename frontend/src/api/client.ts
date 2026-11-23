import type {
  AnalyticsEnvelope,
  CreateCustomerPayload,
  CreateOrderPayload,
  CustomerDetailResponse,
  CustomerListItem,
  DeleteCustomerResponse,
  DeleteOrderResponse,
  HealthResponse,
  MetaFiltersResponse,
  OrderDetailResponse,
  OrderListItem,
  OverviewData,
  PaginatedResponse,
  RepeatPurchaseData,
  RfmData,
  SalesTrendsData,
  SchemaResponse,
  SellersData,
  TopProductsData,
  UpdateCustomerPayload,
  UpdateOrderPayload,
} from '../types/api'

export class ApiError extends Error {
  status: number
  detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.status = status
    this.detail = detail
  }
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value))
    }
  }
  const str = qs.toString()
  return str ? `?${str}` : ''
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  })

  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const body = (await res.json()) as { detail?: unknown }
      if (typeof body.detail === 'string') {
        detail = body.detail
      } else if (Array.isArray(body.detail)) {
        detail = body.detail
          .map((item) => (typeof item === 'object' && item && 'msg' in item ? String(item.msg) : JSON.stringify(item)))
          .join('; ')
      }
    } catch {
      // ignore json parse failure
    }
    throw new ApiError(res.status, detail)
  }

  return (await res.json()) as T
}

export const api = {
  health: () => request<HealthResponse>('/api/health'),
  metaSchema: () => request<SchemaResponse>('/api/meta/schema'),
  metaFilters: () => request<MetaFiltersResponse>('/api/meta/filters'),

  overview: (params?: { start_date?: string; end_date?: string }) =>
    request<AnalyticsEnvelope<OverviewData>>(`/api/analytics/overview${buildQuery(params ?? {})}`),

  salesTrends: (params?: { start_date?: string; end_date?: string; state?: string; category?: string }) =>
    request<AnalyticsEnvelope<SalesTrendsData>>(`/api/analytics/sales-trends${buildQuery(params ?? {})}`),

  rfm: (params?: { segment?: string; sample_limit?: number }) =>
    request<AnalyticsEnvelope<RfmData>>(`/api/analytics/rfm${buildQuery(params ?? {})}`),

  topProducts: (params?: { limit?: number; sort_by?: string; category?: string }) =>
    request<AnalyticsEnvelope<TopProductsData>>(`/api/analytics/top-products${buildQuery(params ?? {})}`),

  sellers: (params?: {
    page?: number
    page_size?: number
    sort_by?: string
    sort_dir?: string
    state?: string
    search?: string
  }) => request<AnalyticsEnvelope<SellersData>>(`/api/analytics/sellers${buildQuery(params ?? {})}`),

  repeatPurchase: (params?: { start_date?: string; end_date?: string }) =>
    request<AnalyticsEnvelope<RepeatPurchaseData>>(`/api/analytics/repeat-purchase${buildQuery(params ?? {})}`),

  listOrders: (params?: {
    page?: number
    page_size?: number
    search?: string
    status?: string
    state?: string
    date_from?: string
    date_to?: string
    sort_by?: string
    sort_dir?: string
  }) => request<PaginatedResponse<OrderListItem>>(`/api/orders${buildQuery(params ?? {})}`),

  getOrder: (orderId: string) => request<OrderDetailResponse>(`/api/orders/${encodeURIComponent(orderId)}`),

  createOrder: (payload: CreateOrderPayload) =>
    request<OrderDetailResponse>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOrder: (orderId: string, payload: UpdateOrderPayload) =>
    request<OrderDetailResponse>(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteOrder: (orderId: string) =>
    request<DeleteOrderResponse>(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
    }),

  listCustomers: (params?: {
    page?: number
    page_size?: number
    search?: string
    state?: string
    rfm_segment?: string
    sort_by?: string
    sort_dir?: string
  }) => request<PaginatedResponse<CustomerListItem>>(`/api/customers${buildQuery(params ?? {})}`),

  getCustomer: (customerId: string) =>
    request<CustomerDetailResponse>(`/api/customers/${encodeURIComponent(customerId)}`),

  createCustomer: (payload: CreateCustomerPayload) =>
    request<{ customer: CustomerDetailResponse['customer'] }>('/api/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCustomer: (customerId: string, payload: UpdateCustomerPayload) =>
    request<{ customer: CustomerDetailResponse['customer'] }>(`/api/customers/${encodeURIComponent(customerId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteCustomer: (customerId: string, cascade = false) =>
    request<DeleteCustomerResponse>(
      `/api/customers/${encodeURIComponent(customerId)}${buildQuery({ cascade })}`,
      { method: 'DELETE' }
    ),
}
