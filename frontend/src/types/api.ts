export interface AnalyticsEnvelope<T> {
  data: T
  sql: string
  execution_ms: number
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

export interface HealthResponse {
  status: string
  database: string
  db_path: string
  tables_count: number
}

export interface SchemaColumn {
  name: string
  type: string
  nullable: boolean
  primary_key: boolean
  default: string | null
}

export interface SchemaForeignKey {
  from_column: string
  to_table: string
  to_column: string
}

export interface SchemaTable {
  name: string
  row_count: number
  columns: SchemaColumn[]
  foreign_keys: SchemaForeignKey[]
}

export interface SchemaResponse {
  tables: SchemaTable[]
}

export interface MetaFiltersResponse {
  order_statuses: string[]
  customer_states: string[]
  categories: string[]
  rfm_segments: string[]
  date_range: {
    min_date: string
    max_date: string
  }
}

export interface OverviewKPIs {
  total_gmv: number
  total_orders: number
  delivered_orders: number
  active_customers: number
  average_order_value: number
  repeat_purchase_rate: number
  avg_review_score: number
  on_time_delivery_rate: number
}

export interface OrderStatusBreakdown {
  status: string
  count: number
  percentage: number
  revenue: number
}

export interface OverviewData {
  kpis: OverviewKPIs
  order_status_breakdown: OrderStatusBreakdown[]
}

export interface SalesTrendPoint {
  month: string
  revenue: number
  orders: number
  aov: number
  mom_revenue_growth_pct: number | null
  mom_orders_growth_pct: number | null
}

export interface SalesTrendsData {
  series: SalesTrendPoint[]
}

export interface RfmSegmentSummary {
  segment: string
  customer_count: number
  percentage: number
  avg_recency_days: number
  avg_frequency: number
  avg_monetary: number
  total_revenue: number
  recommendation: string
}

export interface RfmScoreDistribution {
  r_score: number
  f_score: number
  customer_count: number
  avg_monetary: number
}

export interface RfmScatterPoint {
  customer_unique_id: string
  recency_days: number
  frequency: number
  monetary: number
  r_score: number
  f_score: number
  m_score: number
  segment: string
}

export interface RfmCustomerPreview {
  customer_unique_id: string
  customer_state: string
  recency_days: number
  frequency: number
  monetary: number
  rfm_score: string
  segment: string
}

export interface RfmData {
  reference_date: string
  total_customers: number
  segments: RfmSegmentSummary[]
  score_distribution: RfmScoreDistribution[]
  scatter_points: RfmScatterPoint[]
  customer_preview: RfmCustomerPreview[]
}

export interface TopProductItem {
  product_id: string
  category: string
  revenue: number
  units_sold: number
  order_count: number
  avg_price: number
  avg_review_score: number
}

export interface TopCategoryItem {
  category: string
  revenue: number
  units_sold: number
  order_count: number
  avg_price: number
  revenue_share_pct: number
}

export interface TopProductsData {
  top_products: TopProductItem[]
  top_categories: TopCategoryItem[]
}

export interface SellerLeaderboardItem {
  seller_id: string
  seller_city: string
  seller_state: string
  total_revenue: number
  total_orders: number
  units_sold: number
  avg_review_score: number
  on_time_delivery_rate: number
  freight_ratio_pct: number
}

export interface SellerStateSummary {
  state: string
  seller_count: number
  total_revenue: number
  avg_review_score: number
}

export interface SellersData {
  leaderboard: PaginatedResponse<SellerLeaderboardItem>
  state_summary: SellerStateSummary[]
}

export interface RepeatPurchaseSummary {
  total_unique_customers: number
  one_time_customers: number
  repeat_customers: number
  repeat_purchase_rate: number
  avg_orders_per_customer: number
  repeat_customer_revenue_share_pct: number
}

export interface OrderCountBucket {
  order_bucket: string
  customer_count: number
  percentage: number
}

export interface MonthlyNewVsReturning {
  month: string
  new_customers: number
  returning_customers: number
  returning_rate_pct: number
}

export interface RepeatPurchaseData {
  summary: RepeatPurchaseSummary
  order_count_distribution: OrderCountBucket[]
  monthly_new_vs_returning: MonthlyNewVsReturning[]
}

export interface OrderListItem {
  order_id: string
  customer_id: string
  customer_city: string
  customer_state: string
  order_status: string
  order_purchase_timestamp: string
  order_delivered_customer_date: string | null
  order_estimated_delivery_date: string | null
  item_count: number
  total_payment: number
  review_score: number | null
}

export interface OrderDetailResponse {
  order: {
    order_id: string
    customer_id: string
    order_status: string
    order_purchase_timestamp: string
    order_approved_at: string | null
    order_delivered_carrier_date: string | null
    order_delivered_customer_date: string | null
    order_estimated_delivery_date: string | null
  }
  customer: {
    customer_id: string
    customer_unique_id: string
    customer_zip_code_prefix: string
    customer_city: string
    customer_state: string
  } | null
  items: Array<{
    order_item_id: number
    product_id: string
    product_category_name: string | null
    seller_id: string
    seller_city: string | null
    seller_state: string | null
    shipping_limit_date: string | null
    price: number
    freight_value: number
  }>
  payments: Array<{
    payment_sequential: number
    payment_type: string
    payment_installments: number
    payment_value: number
  }>
  reviews: Array<{
    review_id: string
    review_score: number
    review_comment_title: string | null
    review_comment_message: string | null
    review_creation_date: string | null
    review_answer_timestamp: string | null
  }>
}

export interface CreateOrderPayload {
  order_id?: string
  customer_id: string
  order_status: string
  order_purchase_timestamp: string
  order_estimated_delivery_date?: string
  items?: Array<{
    product_id: string
    seller_id: string
    shipping_limit_date?: string
    price: number
    freight_value: number
  }>
  payment?: {
    payment_type: string
    payment_installments: number
    payment_value: number
  }
}

export interface UpdateOrderPayload {
  order_status?: string
  order_approved_at?: string | null
  order_delivered_carrier_date?: string | null
  order_delivered_customer_date?: string | null
  order_estimated_delivery_date?: string | null
}

export interface DeleteOrderResponse {
  deleted: boolean
  order_id: string
  deleted_counts: {
    order_items: number
    order_payments: number
    order_reviews: number
    orders: number
  }
}

export interface CustomerListItem {
  customer_id: string
  customer_unique_id: string
  customer_zip_code_prefix: string
  customer_city: string
  customer_state: string
  order_count: number
  total_spent: number
  rfm_segment: string | null
}

export interface CustomerDetailResponse {
  customer: {
    customer_id: string
    customer_unique_id: string
    customer_zip_code_prefix: string
    customer_city: string
    customer_state: string
  }
  rfm: {
    recency_days: number
    frequency: number
    monetary: number
    r_score: number
    f_score: number
    m_score: number
    segment: string
  } | null
  orders: Array<{
    order_id: string
    order_status: string
    order_purchase_timestamp: string
    total_payment: number
    item_count: number
  }>
}

export interface CreateCustomerPayload {
  customer_id?: string
  customer_unique_id?: string
  customer_zip_code_prefix: string
  customer_city: string
  customer_state: string
}

export interface UpdateCustomerPayload {
  customer_zip_code_prefix?: string
  customer_city?: string
  customer_state?: string
}

export interface DeleteCustomerResponse {
  deleted: boolean
  customer_id: string
  cascade_deleted_orders: number
}
