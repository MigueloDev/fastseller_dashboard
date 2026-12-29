import type {
  Conversation,
  CreateCustomerPayload,
  CreateMovementPayload,
  CreatePaymentPayload,
  CreateSalePayload,
  SaleChargeInput,
  SaleDeliveryInput,
  CreateDeliveryNotePayload,
  CreateCurrencyPurchasePayload,
  CurrencyPurchasesPage,
  EligibleSaleForFx,
  Customer,
  Lead,
  LeadPayload,
  DeliveryNote,
  DeliveryNotesPage,
  ExchangeRates,
  RatesHistoryResponse,
  Message,
  MovementResult,
  MovementsPage,
  Product,
  ProductStockDetail,
  ProductWritePayload,
  ReceivablesResponse,
  LayawayDueResponse,
  Tag,
  Sale,
  SalesPage,
  SalesReport,
  PaymentsReport,
  FxReport,
  KardexReport,
  ProductMovementsReport,
  StockSummaryItem,
  MetricsSummary,
  WhatsAppState,
  CurrencyPurchase,
  CashAccount,
  CashAccountDetail,
  CreateCashAccountPayload,
  PatchCashAccountPayload,
  CreateCashMovementPayload,
  CashMovement,
  CashTransfer,
  CreateCashTransferPayload,
  Me,
  StaffMember,
  StaffRole,
} from '@/types'

const BASE_URL = process.env.NEXT_PUBLIC_BOT_URL

async function request<T>(
  path: string,
  token: string,
  options?: RequestInit
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...(options?.headers as Record<string, string> | undefined),
  }
  // Fastify rejects empty body + application/json (DELETE/GET)
  if (options?.body) {
    headers['Content-Type'] = 'application/json'
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  })
  if (!res.ok) {
    let message = `API error: ${res.status}`
    try {
      const body = await res.json()
      if (body?.error) message = body.error
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  return res.json()
}

async function requestBlob(path: string, token: string): Promise<Blob> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) {
    let message = `API error: ${res.status}`
    try {
      const body = await res.json()
      if (body?.error) message = body.error
    } catch {
      // ignore
    }
    throw new Error(message)
  }
  return res.blob()
}

export const api = {
  getConversations: (token: string) =>
    request<Conversation[]>('/conversations', token),

  getMessages: (token: string, jid: string) =>
    request<Message[]>(
      `/conversations/${encodeURIComponent(jid)}/messages`,
      token
    ),

  updateStatus: (token: string, jid: string, status: string) =>
    request(`/conversations/${encodeURIComponent(jid)}/status`, token, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  sendMessage: (token: string, jid: string, text: string) =>
    request('/send', token, {
      method: 'POST',
      body: JSON.stringify({ jid, text }),
    }),

  getProducts: (token: string, includeInactive = false) =>
    request<Product[]>(
      `/products${includeInactive ? '?includeInactive=true' : ''}`,
      token
    ),

  getProduct: (token: string, id: string) =>
    request<Product>(`/products/${id}`, token),

  createProduct: (token: string, data: ProductWritePayload) =>
    request<Product>('/products', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateProduct: (token: string, id: string, data: ProductWritePayload) =>
    request<Product>(`/products/${id}`, token, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  deleteProduct: (token: string, id: string) =>
    request<Product>(`/products/${id}`, token, {
      method: 'DELETE',
    }),

  getRates: (token: string) => request<ExchangeRates>('/rates', token),

  /** Sin `rate` refresca desde upstream; con `rate` guarda manual (solo ADMIN). */
  updateRate: (token: string, body: { source: 'BCV' | 'BINANCE'; rate?: number }) =>
    request<ExchangeRates & { stored: boolean }>('/rates', token, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getRatesHistory: (token: string, limit = 24) =>
    request<RatesHistoryResponse>(
      `/rates/history?source=BCV&limit=${limit}`,
      token,
    ),

  getWhatsAppStatus: (token: string) =>
    request<WhatsAppState>('/whatsapp/status', token),

  logoutWhatsApp: (token: string) =>
    request<{ ok: boolean }>('/whatsapp/logout', token, { method: 'POST' }),

  getStock: (token: string) => request<StockSummaryItem[]>('/stock', token),

  getProductStock: (token: string, id: string, movementsLimit = 20) =>
    request<ProductStockDetail>(
      `/products/${id}/stock?movementsLimit=${movementsLimit}`,
      token
    ),

  createMovements: (token: string, movements: CreateMovementPayload[]) =>
    request<MovementResult[]>('/stock/movements', token, {
      method: 'POST',
      body: JSON.stringify({ movements }),
    }),

  getMovements: (
    token: string,
    params: {
      productId?: string
      variantId?: string
      type?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    } = {}
  ) => {
    const qs = new URLSearchParams()
    if (params.productId) qs.set('productId', params.productId)
    if (params.variantId) qs.set('variantId', params.variantId)
    if (params.type) qs.set('type', params.type)
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    const query = qs.toString()
    return request<MovementsPage>(
      `/stock/movements${query ? `?${query}` : ''}`,
      token
    )
  },

  getCustomers: (token: string, q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''
    return request<Customer[]>(`/customers${qs}`, token)
  },

  createCustomer: (token: string, data: CreateCustomerPayload) =>
    request<Customer>('/customers', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateCustomer: (
    token: string,
    id: string,
    data: Partial<{
      cedula: string
      firstName: string
      lastName: string
      phone: string | null
      jid: string | null
      note: string | null
      active: boolean
    }>
  ) =>
    request<Customer>(`/customers/${id}`, token, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  getLeads: (token: string, q?: string) => {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''
    return request<Lead[]>(`/leads${qs}`, token)
  },

  createLead: (token: string, data: LeadPayload) =>
    request<Lead>('/leads', token, { method: 'POST', body: JSON.stringify(data) }),

  updateLead: (token: string, id: string, data: Partial<LeadPayload>) =>
    request<Lead>(`/leads/${id}`, token, { method: 'PATCH', body: JSON.stringify(data) }),

  deleteLead: (token: string, id: string) =>
    request<Lead>(`/leads/${id}`, token, { method: 'DELETE' }),

  getSales: (
    token: string,
    params: {
      status?: string
      delivery?: string
      deliveryType?: string
      customerId?: string
      tagId?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    } = {}
  ) => {
    const qs = new URLSearchParams()
    if (params.status) qs.set('status', params.status)
    if (params.delivery) qs.set('delivery', params.delivery)
    if (params.deliveryType) qs.set('deliveryType', params.deliveryType)
    if (params.customerId) qs.set('customerId', params.customerId)
    if (params.tagId) qs.set('tagId', params.tagId)
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    const query = qs.toString()
    return request<SalesPage>(`/sales${query ? `?${query}` : ''}`, token)
  },

  getSale: (token: string, id: string) => request<Sale>(`/sales/${id}`, token),

  createSale: (token: string, data: CreateSalePayload) =>
    request<Sale>('/sales', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateSale: (token: string, saleId: string, data: CreateSalePayload) =>
    request<Sale>(`/sales/${saleId}`, token, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  addPayment: (token: string, saleId: string, data: CreatePaymentPayload) =>
    request<Sale>(`/sales/${saleId}/payments`, token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getPaymentReceiptUrl: (token: string, paymentId: string) =>
    request<{ url: string; expiresIn: number }>(
      `/payments/${paymentId}/receipt-url`,
      token,
    ),

  putPaymentReceipt: (
    token: string,
    paymentId: string,
    data: { receiptBase64: string },
  ) =>
    request<Sale>(`/payments/${paymentId}/receipt`, token, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deletePaymentReceipt: (token: string, paymentId: string) =>
    request<Sale>(`/payments/${paymentId}/receipt`, token, {
      method: 'DELETE',
    }),

  getSaleContractPdf: (token: string, saleId: string) =>
    requestBlob(`/sales/${saleId}/contract.pdf`, token),

  getSaleReceiptPdf: (token: string, saleId: string) =>
    requestBlob(`/sales/${saleId}/receipt.pdf`, token),

  getSaleReceiptLink: (token: string, saleId: string) =>
    request<{ url: string }>(`/sales/${saleId}/receipt-link`, token),

  getLayawayDue: (token: string, withinDays: number) =>
    request<LayawayDueResponse>(`/sales/layaway-due?withinDays=${withinDays}`, token),

  setSaleTags: (token: string, saleId: string, tagIds: string[]) =>
    request<Sale>(`/sales/${saleId}/tags`, token, {
      method: 'PUT',
      body: JSON.stringify({ tagIds }),
    }),

  getTags: (token: string) => request<Tag[]>('/tags', token),

  createTag: (token: string, data: { name: string; color?: string }) =>
    request<Tag>('/tags', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateTag: (
    token: string,
    id: string,
    data: Partial<{ name: string; color: string | null; active: boolean }>,
  ) =>
    request<Tag>(`/tags/${id}`, token, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  createContractLink: (token: string, saleId: string) =>
    request<{ url: string; expiresAt: string }>(`/sales/${saleId}/contract-link`, token, {
      method: 'POST',
    }),

  voidSale: (token: string, saleId: string) =>
    request<Sale>(`/sales/${saleId}/void`, token, { method: 'POST' }),

  deliverSale: (token: string, saleId: string) =>
    request<Sale>(`/sales/${saleId}/deliver`, token, { method: 'POST' }),

  undeliverSale: (token: string, saleId: string) =>
    request<Sale>(`/sales/${saleId}/undeliver`, token, { method: 'POST' }),

  setSaleDelivery: (token: string, saleId: string, data: SaleDeliveryInput) =>
    request<Sale>(`/sales/${saleId}/delivery`, token, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  addSaleCharge: (token: string, saleId: string, data: SaleChargeInput) =>
    request<Sale>(`/sales/${saleId}/charges`, token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteSaleCharge: (token: string, saleId: string, chargeId: string) =>
    request<Sale>(`/sales/${saleId}/charges/${chargeId}`, token, { method: 'DELETE' }),

  getDeliveryNotes: (
    token: string,
    params: {
      status?: string
      customerId?: string
      from?: string
      to?: string
      limit?: number
      offset?: number
    } = {},
  ) => {
    const qs = new URLSearchParams()
    if (params.status) qs.set('status', params.status)
    if (params.customerId) qs.set('customerId', params.customerId)
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    const query = qs.toString()
    return request<DeliveryNotesPage>(
      `/delivery-notes${query ? `?${query}` : ''}`,
      token,
    )
  },

  getDeliveryNote: (token: string, id: string) =>
    request<DeliveryNote>(`/delivery-notes/${id}`, token),

  createDeliveryNote: (token: string, data: CreateDeliveryNotePayload) =>
    request<DeliveryNote>('/delivery-notes', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  voidDeliveryNote: (token: string, id: string) =>
    request<DeliveryNote>(`/delivery-notes/${id}/void`, token, {
      method: 'POST',
    }),

  getReceivables: (token: string) =>
    request<ReceivablesResponse>('/receivables', token),

  getMetricsSummary: (
    token: string,
    params: { from?: string; to?: string } = {}
  ) => {
    const qs = new URLSearchParams()
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    const query = qs.toString()
    return request<MetricsSummary>(
      `/metrics/summary${query ? `?${query}` : ''}`,
      token
    )
  },

  getSalesReport: (
    token: string,
    params: {
      from?: string
      to?: string
      status?: string
      delivery?: string
      customerId?: string
      paymentState?: string
      method?: string
      accountId?: string
      productId?: string
      variantId?: string
    } = {}
  ) => {
    const qs = new URLSearchParams()
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    if (params.status) qs.set('status', params.status)
    if (params.delivery) qs.set('delivery', params.delivery)
    if (params.customerId) qs.set('customerId', params.customerId)
    if (params.paymentState) qs.set('paymentState', params.paymentState)
    if (params.method) qs.set('method', params.method)
    if (params.accountId) qs.set('accountId', params.accountId)
    if (params.productId) qs.set('productId', params.productId)
    if (params.variantId) qs.set('variantId', params.variantId)
    const query = qs.toString()
    return request<SalesReport>(
      `/reports/sales${query ? `?${query}` : ''}`,
      token
    )
  },

  getPaymentsReport: (
    token: string,
    params: { from?: string; to?: string; method?: string } = {}
  ) => {
    const qs = new URLSearchParams()
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    if (params.method) qs.set('method', params.method)
    const query = qs.toString()
    return request<PaymentsReport>(
      `/reports/payments${query ? `?${query}` : ''}`,
      token
    )
  },

  getFxReport: (
    token: string,
    params: { from?: string; to?: string } = {}
  ) => {
    const qs = new URLSearchParams()
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    const query = qs.toString()
    return request<FxReport>(
      `/reports/fx${query ? `?${query}` : ''}`,
      token
    )
  },

  getFxReportCsv: (
    token: string,
    params: {
      from?: string
      to?: string
      mode?: 'detail' | 'summary'
    } = {}
  ) => {
    const qs = new URLSearchParams()
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    if (params.mode) qs.set('mode', params.mode)
    const query = qs.toString()
    return requestBlob(`/reports/fx/csv${query ? `?${query}` : ''}`, token)
  },

  getKardex: (
    token: string,
    params: {
      productId: string
      variantId?: string | null
      from?: string
      to?: string
    }
  ) => {
    const qs = new URLSearchParams()
    qs.set('productId', params.productId)
    if (params.variantId) qs.set('variantId', params.variantId)
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    return request<KardexReport>(`/reports/kardex?${qs.toString()}`, token)
  },

  getProductMovementsReport: (
    token: string,
    params: {
      productId: string
      from?: string
      to?: string
    }
  ) => {
    const qs = new URLSearchParams()
    qs.set('productId', params.productId)
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    return request<ProductMovementsReport>(
      `/reports/movements?${qs.toString()}`,
      token
    )
  },

  getCurrencyPurchases: (
    token: string,
    params: { limit?: number; offset?: number } = {}
  ) => {
    const qs = new URLSearchParams()
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    const query = qs.toString()
    return request<CurrencyPurchasesPage>(
      `/currency-purchases${query ? `?${query}` : ''}`,
      token
    )
  },

  getEligibleSalesForFx: (token: string, limit = 50) =>
    request<{ items: EligibleSaleForFx[] }>(
      `/currency-purchases/eligible-sales?limit=${limit}`,
      token
    ),

  createCurrencyPurchase: (
    token: string,
    data: CreateCurrencyPurchasePayload
  ) =>
    request<CurrencyPurchase>('/currency-purchases', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getCurrencyPurchaseReceiptUrl: (token: string, purchaseId: string) =>
    request<{ url: string; expiresIn: number }>(
      `/currency-purchases/${purchaseId}/receipt-url`,
      token,
    ),

  getCashAccounts: (token: string) =>
    request<CashAccount[]>('/cash-accounts', token),

  getCashAccount: (
    token: string,
    id: string,
    params: { from?: string; to?: string; limit?: number; offset?: number } = {},
  ) => {
    const qs = new URLSearchParams()
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    const query = qs.toString()
    return request<CashAccountDetail>(
      `/cash-accounts/${id}${query ? `?${query}` : ''}`,
      token,
    )
  },

  createCashAccount: (token: string, data: CreateCashAccountPayload) =>
    request<CashAccount>('/cash-accounts', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateCashAccount: (token: string, id: string, data: PatchCashAccountPayload) =>
    request<CashAccount>(`/cash-accounts/${id}`, token, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  createCashMovement: (
    token: string,
    accountId: string,
    data: CreateCashMovementPayload,
  ) =>
    request<{ account: CashAccount; movement: CashMovement }>(
      `/cash-accounts/${accountId}/movements`,
      token,
      { method: 'POST', body: JSON.stringify(data) },
    ),

  createCashTransfer: (token: string, data: CreateCashTransferPayload) =>
    request<{ transfer: CashTransfer; from: CashAccount; to: CashAccount }>(
      '/cash-transfers',
      token,
      { method: 'POST', body: JSON.stringify(data) },
    ),

  getMe:(token: string) => request<Me>('/me', token),

  getStaff: (token: string) => request<StaffMember[]>('/staff', token),

  updateStaffRole: (token: string, id: string, role: StaffRole) =>
    request<StaffMember>(`/staff/${id}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
}
