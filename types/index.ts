export type StaffRole = 'ADMIN' | 'VENDEDOR'

export interface Me {
  id: string
  name: string | null
  email: string | null
  role: StaffRole
}

export interface StaffMember extends Me {
  createdAt: string
}

export type ConversationStatus = 'bot' | 'human' | 'closed'
export type MessageDirection = 'inbound' | 'outbound'
export type MessageOrigin = 'bot' | 'manual' | 'client'
export type IntentType = 'consulta' | 'intencion' | 'saludo' | 'off_topic' | null

export type PriceRef = 'REF_USD' | 'REF_BS'

export interface ProductVariant {
  id: string
  productId: string
  name: string
  sku: string | null
  active: boolean
  createdAt: string
}

export interface ProductPrice {
  id: string
  productId: string
  ref: PriceRef
  amount: number
  minQty: number
  active: boolean
  createdAt: string
}

export interface Product {
  id: string
  sku: string | null
  name: string
  description: string | null
  brand: string | null
  active: boolean
  minStock?: number | null
  /** Costo de compra USD; null en productos legacy sin costo. */
  purchasePriceUsd?: number | null
  variants: ProductVariant[]
  prices: ProductPrice[]
  createdAt: string
  updatedAt: string
}

export interface ProductWritePayload {
  name: string
  sku?: string | null
  brand?: string | null
  description?: string | null
  active?: boolean
  minStock?: number | null
  purchasePriceUsd?: number | null
  variants?: Array<{
    id?: string
    name: string
    sku?: string | null
    active?: boolean
  }>
  prices?: Array<{
    id?: string
    ref: PriceRef
    amount: number
    minQty?: number
    active?: boolean
  }>
}

export type MovementType = 'ENTRADA' | 'SALIDA' | 'AJUSTE'

export interface StockMovement {
  id: string
  productId: string
  variantId: string | null
  saleId?: string | null
  deliveryNoteId?: string | null
  type: MovementType
  quantity: number
  delta: number
  unitCost: number | null
  note: string | null
  agentName: string | null
  createdAt: string
}

export interface StockLevel {
  id: string
  productId: string
  variantId: string | null
  quantity: number
  updatedAt: string
}

/** Nivel de stock: `quantity` es físico, `committed` lo reservado por ventas sin entregar. */
export interface StockLevelRow {
  productId: string
  variantId: string | null
  variantName: string | null
  minStock: number | null
  quantity: number
  committed: number
  available: number
  lowStock: boolean
  levelId: string | null
  updatedAt: string | null
}

export interface StockSummaryItem extends StockLevelRow {
  productName: string
}

export interface ProductStockDetail {
  productId: string
  productName: string
  minStock: number | null
  levels: StockLevelRow[]
  movements: StockMovement[]
}

export type CreateMovementPayload =
  | {
      productId: string
      variantId?: string | null
      type: 'ENTRADA' | 'SALIDA'
      quantity: number
      unitCost?: number | null
      note?: string | null
    }
  | {
      productId: string
      variantId?: string | null
      type: 'AJUSTE'
      delta: number
      note: string
    }

export interface MovementResult {
  movement: StockMovement
  level: StockLevel
}

export interface MovementsPage {
  items: StockMovement[]
  total: number
  limit: number
  offset: number
}

export interface RateQuote {
  rate: number
  fetchedAt: string
}

export interface ExchangeRates {
  bcv: RateQuote | null
  binance: RateQuote | null
  gap: number | null
}

/** Fila histórica de exchange_rates (GET /rates/history). */
export interface ExchangeRateRow {
  id: string
  source: 'BCV' | 'BINANCE'
  rate: number
  fetchedAt: string
}

export interface RatesHistoryResponse {
  items: ExchangeRateRow[]
}

export interface Message {
  id: string
  conversationId: string
  direction: MessageDirection
  text: string
  intent: IntentType
  origin: MessageOrigin | null
  agentName?: string | null
  createdAt: string
  sending?: boolean
  failed?: boolean
}

export interface Conversation {
  id: string
  jid: string
  status: ConversationStatus
  lastMessageAt: string | null
  contactName: string | null
  createdAt: string
  messages?: Message[]
}

export interface NewMessageEvent extends Message {
  jid: string
}

export interface ConversationUpdatedEvent {
  jid: string
  lastMessage: string | null
  lastMessageAt: string
  status: ConversationStatus | null
  intent: IntentType
  updatedBy: string
}

export interface ConversationStatusChangedEvent {
  jid: string
  status: ConversationStatus
  updatedBy: string
}

export interface IntentDetectedEvent {
  jid: string
  text: string
  confidence: number
  reason: string
  timestamp: string
}

export type WhatsAppConnectionStatus =
  | 'connecting'
  | 'waiting_qr'
  | 'connected'
  | 'disconnected'
  | 'logged_out'

export interface WhatsAppState {
  status: WhatsAppConnectionStatus
  qr: string | null
  user: { id: string | null; name: string | null } | null
  updatedAt: string
}

export type SaleStatus = 'PENDIENTE' | 'PAGADA' | 'ANULADA'

/** POR_ENTREGAR reserva stock; ENTREGADA ya descontó el físico (SALIDA en el ledger). */
export type DeliveryStatus = 'POR_ENTREGAR' | 'ENTREGADA'

/** Derivado: PAGADA=status; ABONADA=PENDIENTE con pagos; CREDITO=PENDIENTE sin pagos. */
export type PaymentState = 'PAGADA' | 'ABONADA' | 'CREDITO'

export type PaymentMethod =
  | 'EFECTIVO_USD'
  | 'ZELLE'
  | 'USDT'
  | 'PAGO_MOVIL'
  | 'TRANSFERENCIA'
  | 'PUNTO'
  | 'EFECTIVO_BS'

export type PaymentCurrency = 'USD' | 'BS'

export interface Customer {
  id: string
  cedula: string | null
  firstName: string
  lastName: string
  name: string
  phone: string | null
  jid: string | null
  note: string | null
  /** Última dirección de entrega usada (se precarga en ventas). lat/lng llegan como string (Decimal). */
  address?: string | null
  addressReference?: string | null
  lat?: number | string | null
  lng?: number | string | null
  active: boolean
  createdAt: string
  updatedAt: string
}

export type LeadSource = 'TIKTOK' | 'INSTAGRAM' | 'FACEBOOK' | 'WHATSAPP' | 'OTRO'

export interface Lead {
  id: string
  name: string
  phone: string | null
  source: LeadSource
  lastRemindedAt: string | null
  /** Fecha de registro. */
  createdAt: string
  updatedAt: string
}

export type LeadPayload = {
  name: string
  phone?: string | null
  source: LeadSource
  lastRemindedAt?: string | null
}

export type CreateCustomerPayload = {
  cedula: string
  firstName: string
  lastName: string
  phone?: string | null
  jid?: string | null
  note?: string | null
}

export interface SaleItem {
  id: string
  saleId: string
  productId: string
  variantId: string | null
  quantity: number
  unitPriceUsd: number
  /** Precio promo en Bs; null si la línea no se vendió con ese override. */
  unitPriceBs?: number | null
  /** Snapshot de costo; null en ventas legacy. */
  unitCostUsd?: number | null
  subtotalUsd: number
  product?: { id: string; name: string; sku: string | null; active: boolean }
  variant?: { id: string; name: string; sku: string | null; active: boolean } | null
}

export interface Payment {
  id: string
  saleId: string
  accountId?: string | null
  method: PaymentMethod
  currency: PaymentCurrency
  amount: number
  amountUsd: number
  rateUsed: number | null
  rateSource: 'BCV' | 'BINANCE' | null
  note: string | null
  agentName: string | null
  paidAt: string
  hasReceipt: boolean
}

export interface BsRateQuote {
  rate: number
  fetchedAt: string
}

export type DeliveryType = 'RETIRO' | 'DELIVERY' | 'FORANEA'
export type SaleChargeKind = 'DELIVERY' | 'ENVIO' | 'COMISION' | 'OTRO'

export interface SaleCharge {
  id: string
  saleId: string
  kind: SaleChargeKind
  description: string | null
  amountUsd: number
  /** true → suma al total del cliente; false → gasto interno (resta ganancia) */
  billedToCustomer: boolean
  agentName: string | null
  createdAt: string
}

export interface SaleChargeInput {
  kind: SaleChargeKind
  description?: string | null
  amountUsd: number
  billedToCustomer: boolean
}

export interface SaleDeliveryInput {
  type: DeliveryType
  address?: string | null
  reference?: string | null
  lat?: number | null
  lng?: number | null
}

export interface SaleTag {
  id: string
  name: string
  color: string | null
}

export interface Tag extends SaleTag {
  active: boolean
}

/** Cuota de apartado por vencer o vencida (GET /sales/layaway-due). */
export interface LayawayDueItem {
  saleId: string
  saleCode: string | null
  customer: { id: string; name: string; phone: string | null }
  seller: { id: string; name: string } | null
  rowIndex: number
  label: string
  dueAt: string
  expectedUsd: number
  paidUsd: number
  balanceUsd: number
  status: 'PAGADA' | 'PARCIAL' | 'VENCIDA' | 'PENDIENTE'
  overdue: boolean
  daysUntilDue: number
}

export interface LayawayDueResponse {
  withinDays: number
  items: LayawayDueItem[]
}

/** Términos del contrato de venta por apartado (condición de pago "Apartado"). */
export interface SaleLayaway {
  id: string
  saleId: string
  /** N° de contrato */
  number: number
  /** Fecha de firma */
  startAt: string
  downPaymentUsd: number
  installments: number
  everyDays: number
  deadlineDays: number
  /** % de la inicial que se retiene si no completa el pago */
  penaltyPct: number
  serial: string | null
}

/** SIN_PAGO ya no se deriva: queda para cronogramas viejos. VENCIDA = venció y no tiene abonos. */
export type LayawayRowStatus = 'PAGADA' | 'PARCIAL' | 'SIN_PAGO' | 'PENDIENTE' | 'VENCIDA'

/** Cronograma recalculado con los pagos reales (backend: src/sales/layaway.js). */
export interface LayawaySchedule {
  rows: Array<{
    label: string
    dueAt: string
    expectedUsd: number
    paidUsd: number
    status: LayawayRowStatus
    /** La fecha límite de esta cuota ya pasó y no está saldada. */
    overdue: boolean
    payments: Payment[]
  }>
  totalUsd: number
  paidUsd: number
  remainingUsd: number
  deadlineAt: string
  overdue: boolean
  penaltyUsd: number
  next: { index: number; label: string; dueAt: string; amountUsd: number } | null
}

export interface LayawayInput {
  downPaymentUsd: number
  installments?: number
  everyDays?: number
  deadlineDays?: number
  penaltyPct?: number
  serial?: string | null
}

export interface Sale {
  id: string
  customerId: string
  status: SaleStatus
  deliveryStatus: DeliveryStatus
  deliveredAt: string | null
  deliveredBy: string | null
  deliveryType: DeliveryType
  deliveryAddress: string | null
  deliveryReference: string | null
  deliveryLat: number | null
  deliveryLng: number | null
  priceRef: PriceRef
  totalUsd: number
  note: string | null
  agentName: string | null
  createdAt: string
  updatedAt: string
  customer: Customer
  items: SaleItem[]
  charges: SaleCharge[]
  payments: Payment[]
  balanceUsd: number
  balanceBs: number | null
  bsRate: BsRateQuote | null
  /** true si todas las líneas tienen precio promo en Bs: el restante en bolívares es fijo. */
  debtInBs?: boolean
  paymentMismatch: boolean
  /** null = venta normal (contado/crédito según pagos) */
  layaway: SaleLayaway | null
  /** Puede faltar si el backend todavía no las manda. */
  tags?: SaleTag[]
  schedule: LayawaySchedule | null
  /** null si falta snapshot de costo en algún ítem */
  costUsd?: number | null
  /** Gastos internos (charges no cobrados al cliente) */
  expensesUsd?: number
  profitUsd?: number | null
  marginPct?: number | null
}

export interface SalesPage {
  items: Sale[]
  total: number
  limit: number
  offset: number
}

export interface CreateSalePayload {
  customerId: string
  priceRef: PriceRef
  items: Array<{
    productId: string
    variantId?: string | null
    quantity: number
    /** Override manual; si falta, el backend elige el nivel por qty agregada. */
    unitPriceUsd?: number
    /** Precio promo en Bs (solo REF_BS). No se manda junto con unitPriceUsd. */
    unitPriceBs?: number
  }>
  note?: string | null
  delivery?: SaleDeliveryInput
  charges?: SaleChargeInput[]
  /** null = venta normal; en edición, omitido = no tocar */
  layaway?: LayawayInput | null
}

export type DeliveryNoteStatus = 'ACTIVA' | 'ANULADA'

export interface DeliveryNoteItem {
  id: string
  deliveryNoteId: string
  productId: string
  variantId: string | null
  quantity: number
  unitPriceUsd: number
  subtotalUsd: number
  product?: { id: string; name: string; sku: string | null; active: boolean }
  variant?: { id: string; name: string; sku: string | null; active: boolean } | null
}

export interface DeliveryNote {
  id: string
  number: number
  customerId: string
  showValue: boolean
  status: DeliveryNoteStatus
  note: string | null
  agentName: string | null
  totalUsd: number
  createdAt: string
  updatedAt: string
  voidedAt: string | null
  voidedBy: string | null
  customer: Customer
  items: DeliveryNoteItem[]
}

export interface DeliveryNotesPage {
  items: DeliveryNote[]
  total: number
  limit: number
  offset: number
}

export interface CreateDeliveryNotePayload {
  customerId: string
  showValue?: boolean
  items: Array<{
    productId: string
    variantId?: string | null
    quantity: number
    unitPriceUsd?: number
  }>
  note?: string | null
}

export interface CreatePaymentPayload {
  method: PaymentMethod
  amount: number
  accountId: string
  note?: string | null
  /** data URL or raw base64 WebP produced by the client */
  receiptBase64?: string | null
  /** Fila BCV histórica elegida; si falta, el backend usa la tasa live. */
  rateId?: string | null
}

export interface ReceivablesResponse {
  totalOwedUsd: number
  totalOwedBs: number | null
  bsRate: BsRateQuote | null
  customers: Array<{
    customer: Customer
    sales: Sale[]
    totalOwedUsd: number
    totalOwedBs: number | null
    oldestAt: string
  }>
}

export interface MetricsBucket {
  count: number
  totalUsd: number
}

export interface PaymentStateBucket {
  count: number
  unitsSold: number
  totalUsd: number
  collectedUsd: number
  balanceUsd: number
}

export interface MetricsTopProduct {
  productId: string
  productName: string
  variantId: string | null
  variantName: string | null
  unitsSold: number
  revenueUsd: number
  /** Precio − costo de la línea. null si alguna venta del grupo no tiene costo. */
  profitUsd?: number | null
}

export interface SalesReportProduct extends MetricsTopProduct {
  remainingQty: number
  profitUsd: number | null
}

export interface MetricsProfit {
  totalUsd: number | null
  marginPct: number | null
  knownCount: number
  unknownCount: number
}

export interface MetricsPrevious {
  soldUsd: number
  profitUsd: number | null
}

export interface MetricsDayPoint {
  date: string
  totalUsd: number
}

export interface MetricsLowStock {
  productName: string
  variantName: string | null
  quantity: number
  committed: number
  available: number
  minStock: number | null
}

export interface SalesReportItem {
  id: string
  createdAt: string
  status: SaleStatus
  deliveryStatus: DeliveryStatus
  deliveredAt: string | null
  priceRef: PriceRef
  customerId: string
  customerName: string
  customerCedula: string | null
  items: Array<{
    productId: string
    productName: string
    variantId: string | null
    variantName: string | null
    quantity: number
    unitPriceUsd: number
    unitCostUsd?: number | null
    subtotalUsd: number
  }>
  payments: Array<{
    id: string
    paidAt: string
    method: PaymentMethod
    currency: PaymentCurrency
    amount: number
    amountUsd: number
  }>
  totalUsd: number
  collectedUsd: number
  /** Solo pagos que cumplen filtro método/cuenta; null sin ese filtro. */
  collectedFilteredUsd: number | null
  usdCollected: number
  bsCollected: number
  usdtReceived: number
  bsConverted: number
  bsPending: number
  fxProfitUsd: number | null
  costUsd: number | null
  profitUsd: number | null
  marginPct: number | null
  balanceUsd: number
  paymentsCount: number
  paymentState: PaymentState | null
  note: string | null
  agentName: string | null
}

export interface SalesReport {
  period: { from: string | null; to: string | null }
  filters: {
    status: SaleStatus | null
    delivery: DeliveryStatus | null
    customerId: string | null
    paymentState: PaymentState | null
    method: string | null
    accountId: string | null
    productId: string | null
    variantId: string | null
  }
  totals: {
    count: number
    voidedCount: number
    unitsSold: number
    totalUsd: number
    collectedUsd: number
    collectedCount: number
    collectedFilteredUsd: number | null
    collectedUsdCash: number
    collectedBsCash: number
    usdCollected: number
    bsCollected: number
    usdtReceived: number
    profitUsd: number | null
    profitUnknownCount: number
    balanceUsd: number
    totalBs: number | null
    collectedBs: number | null
    balanceBs: number | null
    bsRate: BsRateQuote | null
  }
  byPriceRef: { REF_USD: MetricsBucket; REF_BS: MetricsBucket }
  byDelivery: { POR_ENTREGAR: MetricsBucket; ENTREGADA: MetricsBucket }
  byPaymentState: {
    PAGADA: PaymentStateBucket
    ABONADA: PaymentStateBucket
    CREDITO: PaymentStateBucket
  }
  byProduct: SalesReportProduct[]
  sales: SalesReportItem[]
}

export interface PaymentsReportRow {
  id: string
  paidAt: string
  saleId: string
  customerName: string
  customerCedula: string | null
  method: PaymentMethod
  currency: PaymentCurrency
  /** En la moneda del pago (Bs o USD). */
  amount: number
  amountUsd: number
  rateUsed: number | null
  accountAlias: string | null
  agentName: string | null
}

export interface PaymentsReport {
  period: { from: string | null; to: string | null }
  filters: { method: string | null }
  totals: { count: number; amountUsd: number }
  byMethod: Array<{
    method: PaymentMethod
    currency: PaymentCurrency
    count: number
    amount: number
    amountUsd: number
  }>
  payments: PaymentsReportRow[]
  purchases: Array<{
    id: string
    purchasedAt: string
    binanceRate: number
    bsSpent: number
    usdtReceived: number
    allocations: Array<{ saleId: string; bsSpent: number; usdtReceived: number }>
  }>
}

export interface FxReportSale {
  id: string
  createdAt: string
  customer: { id: string; name: string; cedula: string | null } | null
  status: SaleStatus
  paymentState: PaymentState | null
  totalUsd: number
  bsCollected: number
  bsConverted: number
  bsPending: number
  usdtReceived: number
  usdCollected: number
  profitUsd: number | null
  paymentsCount: number
  purchasesCount: number
}

export interface FxReportPurchase {
  id: string
  purchasedAt: string
  binanceRate: number
  bsSpent: number
  usdtReceived: number
  expectedUsdt: number | null
  diffUsdt: number | null
  salesCount: number
  saleIds: string[]
  note: string | null
  agentName: string | null
}

export interface FxReport {
  period: { from: string | null; to: string | null }
  totals: {
    count: number
    bsCollected: number
    bsConverted: number
    bsPending: number
    usdtReceived: number
    usdCollected: number
    profitUsd: number | null
    purchasesCount: number
    purchasesBsSpent: number
    purchasesUsdt: number
  }
  sales: FxReportSale[]
  purchases: FxReportPurchase[]
}

export interface KardexMovement {
  id: string
  createdAt: string
  type: MovementType
  quantity: number
  delta: number
  entrada: number
  salida: number
  balance: number
  unitCost: number | null
  saleId: string | null
  note: string | null
  agentName: string | null
}

export interface KardexSection {
  variantId: string | null
  variantName: string | null
  opening: number
  closing: number
  totalIn: number
  totalOut: number
  onHand: number
  truncated: boolean
  movements: KardexMovement[]
}

export interface KardexReport {
  product: { id: string; name: string; sku: string | null }
  period: { from: string | null; to: string | null }
  sections: KardexSection[]
}

export interface ProductMovementsReportItem {
  id: string
  createdAt: string
  type: MovementType
  quantity: number
  delta: number
  entrada: number
  salida: number
  variantId: string | null
  variantName: string | null
  saleId: string | null
  note: string | null
  agentName: string | null
}

export interface ProductMovementsReport {
  product: { id: string; name: string; sku: string | null }
  period: { from: string | null; to: string | null }
  totals: { totalIn: number; totalOut: number; count: number }
  truncated: boolean
  movements: ProductMovementsReportItem[]
}

export interface MetricsSummary {
  period: { from: string | null; to: string | null }
  sold: MetricsBucket
  collected: MetricsBucket
  receivables: {
    totalUsd: number
    totalBs: number | null
    bsRate: BsRateQuote | null
  }
  byPriceRef: {
    REF_USD: MetricsBucket
    REF_BS: MetricsBucket
  }
  profit: MetricsProfit
  previous: MetricsPrevious | null
  topProducts: MetricsTopProduct[]
  salesByDay: MetricsDayPoint[]
  lowStock: MetricsLowStock[]
}

export interface CurrencyPurchaseAllocation {
  id: string
  purchaseId: string
  saleId: string
  bsSpent: number
  usdCollected: number
  usdtReceived: number
  costUsd: number | null
  profitUsd: number | null
  sale?: {
    id: string
    status: SaleStatus
    totalUsd: number
    priceRef: PriceRef
    createdAt: string
    customer: { id: string; name: string; cedula: string | null } | null
  } | null
}

export interface CurrencyPurchase {
  id: string
  /** Primera venta (compat); preferir allocations */
  saleId: string | null
  binanceRate: number
  bsSpent: number
  usdtReceived: number
  usdCollected: number
  costUsd: number | null
  profitUsd: number | null
  expectedUsdt: number | null
  note: string | null
  agentName: string | null
  hasReceipt: boolean
  purchasedAt: string
  createdAt: string
  fromAccountId?: string | null
  toAccountId?: string | null
  allocations?: CurrencyPurchaseAllocation[]
  sale?: {
    id: string
    status: SaleStatus
    totalUsd: number
    priceRef: PriceRef
    createdAt: string
    customer: { id: string; name: string; cedula: string | null } | null
  }
}

export interface CurrencyPurchaseSummary {
  count: number
  bsSpent: number
  usdtAcquired: number
  usdCollected: number
  profitUsd: number | null
}

export interface CurrencyPurchasesPage {
  items: CurrencyPurchase[]
  total: number
  limit: number
  offset: number
  summary: CurrencyPurchaseSummary
}

export interface EligibleSaleForFx {
  id: string
  status: SaleStatus
  priceRef: PriceRef
  totalUsd: number
  createdAt: string
  customer: { id: string; name: string; cedula: string | null } | null
  /** Bs pendientes de convertir en esta compra */
  bsSpent: number
  bsConverted?: number
  /** USD aún no atribuidos a compras previas */
  usdCollected: number
  usdAttributed?: number
  usdtConverted?: number
  costUsd: number | null
  paymentsCount: number
  purchasesCount?: number
}

export interface CreateCurrencyPurchasePayload {
  saleIds: string[]
  binanceRate: number
  usdtReceived: number
  fromAccountId: string
  toAccountId: string
  note?: string | null
  receiptBase64?: string | null
}

export type CashMovementType = MovementType

export type CashMovementReason = 'MANUAL' | 'GASTO' | 'PRESTAMO'

export interface CashAccount {
  id: string
  alias: string
  institution: string
  holder: string
  currency: PaymentCurrency
  balance: number
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface CashMovement {
  id: string
  accountId: string
  type: CashMovementType
  reason: CashMovementReason
  amount: number
  delta: number
  note: string | null
  agentName: string | null
  paymentId: string | null
  currencyPurchaseId: string | null
  transferId: string | null
  createdAt: string
  /** Saldo corrido después de este movimiento (detalle). */
  balance?: number
}

export interface CashAccountDetail extends CashAccount {
  opening: number
  closing: number
  movements: CashMovement[]
  totals: {
    entradas: number
    salidas: number
    gastos: number
    prestamosOtorgados: number
    prestamosCobrados: number
  }
  total: number
  limit: number
  offset: number
}

export interface CreateCashAccountPayload {
  alias: string
  institution: string
  holder: string
  currency: PaymentCurrency
}

export interface PatchCashAccountPayload {
  alias?: string
  institution?: string
  holder?: string
  active?: boolean
  currency?: PaymentCurrency
}

export interface CreateCashMovementPayload {
  type: CashMovementType
  reason?: CashMovementReason
  amount?: number
  delta?: number
  note?: string | null
}

export interface CashTransfer {
  id: string
  fromAccountId: string
  toAccountId: string
  amountSent: number
  feePercent: number
  amountReceived: number
  note: string | null
  agentName: string | null
  createdAt: string
}

export interface CreateCashTransferPayload {
  fromAccountId: string
  toAccountId: string
  amountSent: number
  feePercent?: number
  note?: string | null
}
