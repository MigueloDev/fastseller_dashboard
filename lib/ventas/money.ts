import type { BsRateQuote, PaymentMethod, PriceRef } from '@/types'

export const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  { label: string; currency: 'USD' | 'BS'; priceRef: PriceRef }
> = {
  EFECTIVO_USD: { label: 'Efectivo USD', currency: 'USD', priceRef: 'REF_USD' },
  ZELLE: { label: 'Zelle', currency: 'USD', priceRef: 'REF_USD' },
  USDT: { label: 'USDT', currency: 'USD', priceRef: 'REF_USD' },
  PAGO_MOVIL: { label: 'Pago móvil', currency: 'BS', priceRef: 'REF_BS' },
  TRANSFERENCIA: { label: 'Transferencia', currency: 'BS', priceRef: 'REF_BS' },
  PUNTO: { label: 'Punto de venta', currency: 'BS', priceRef: 'REF_BS' },
  EFECTIVO_BS: { label: 'Efectivo Bs', currency: 'BS', priceRef: 'REF_BS' },
}

export const PAYMENT_METHODS = Object.keys(PAYMENT_METHOD_META) as PaymentMethod[]

/** Mismo criterio que backend/src/sales/balance.js — tasa y montos a 2 dp. */
export function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100
}

// Formato venezolano: punto de miles, coma decimal (convención CLAUDE.md)
const veMoney = new Intl.NumberFormat('es-VE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatUsd(n: number): string {
  return `$ ${veMoney.format(n)}`
}

export function formatBs(n: number): string {
  return `Bs. ${veMoney.format(n)}`
}

export function rateAgeLabel(fetchedAt: string | undefined | null): string {

  if (!fetchedAt) return 'sin tasa'
  const ms = Date.now() - new Date(fetchedAt).getTime()
  if (!Number.isFinite(ms) || ms < 0) return 'ahora'
  const mins = Math.floor(ms / 60_000)
  if (mins < 1) return 'hace segundos'
  if (mins < 60) return `hace ${mins} min`
  const hours = Math.floor(mins / 60)
  if (hours < 48) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  return `hace ${days} d`
}

export function balanceLabel(
  balanceUsd: number,
  balanceBs: number | null,
  bsRate: BsRateQuote | null,
  debtInBs = false,
): string {
  if (debtInBs && balanceBs != null) {
    const usd =
      bsRate && bsRate.rate > 0 ? formatUsd(round2(balanceBs / bsRate.rate)) : formatUsd(balanceUsd)
    return `${formatBs(balanceBs)} ≈ ${usd}`
  }
  const usd = formatUsd(balanceUsd)
  if (balanceBs == null || !bsRate) return usd
  return `${usd} ≈ ${formatBs(balanceBs)} · tasa ${bsRate.rate.toFixed(2)}`
}

export function priceOf(
  prices: Array<{ ref: PriceRef; amount: number; active: boolean; minQty: number }>,
  ref: PriceRef,
  qty = 1,
): number | null {
  if (!Number.isFinite(qty) || qty < 1) return null
  const candidates = prices
    .filter((x) => x.ref === ref && x.active !== false)
    .filter((x) => (x.minQty ?? 1) <= qty)
  if (candidates.length === 0) {
    // fallback legado: primer precio del ref sin mirar qty
    const legacy =
      prices.find((x) => x.ref === ref && x.active) ??
      prices.find((x) => x.ref === ref)
    return legacy ? Number(legacy.amount) : null
  }
  let best = candidates[0]
  for (let i = 1; i < candidates.length; i++) {
    const cur = candidates[i]
    if ((cur.minQty ?? 1) > (best.minQty ?? 1)) best = cur
  }
  return Number(best.amount)
}

/** Suma cantidades por productId (mismas reglas que backend/src/sales/pricing.js). */
export function qtyByProduct(
  items: Array<{ productId: string; quantity: number | string }>,
): Map<string, number> {
  const map = new Map<string, number>()
  for (const it of items) {
    if (!it.productId) continue
    const q = Number(it.quantity) || 0
    map.set(it.productId, (map.get(it.productId) ?? 0) + q)
  }
  return map
}
