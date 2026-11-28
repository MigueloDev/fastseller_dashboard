import type { LayawayRowStatus, LayawaySchedule, Payment, SaleLayaway } from '@/types'
import { round2 } from '@/lib/ventas/money'

// Copia de backend/src/sales/layaway.js (layawaySchedule) para la vista previa del
// diálogo de pago. El backend es la fuente de verdad: mantener ambas en sync.
// El monto de cada cuota es el pactado (no se redistribuye al vencer). Los pagos
// caen en cascada sobre la cuota impaga más antigua, sin mirar paidAt.

const TZ = 'America/Caracas'
const DAY_MS = 86_400_000
const TOLERANCE = 0.1

const dayKey = (d: string | number | Date) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ })
const addDays = (d: string | Date, n: number) => new Date(new Date(d).getTime() + n * DAY_MS)

type PaymentLike = Pick<Payment, 'amountUsd' | 'paidAt'> & Partial<Payment>

/** Misma regla que backend layaway.js: un solo pago partido no duplica `amount`. */
function paymentPortions(p: PaymentLike, usds: number[]): PaymentLike[] {
  const fullUsd = round2(p.amountUsd)
  if (usds.length === 1 && round2(usds[0]) === fullUsd) return [p]
  const fullAmt = p.amount != null ? round2(p.amount) : null
  let amtLeft = fullAmt
  return usds.map((usd, i) => {
    const copy: PaymentLike = { ...p, amountUsd: usd }
    if (fullAmt != null && amtLeft != null && fullUsd > 0) {
      copy.amount = i === usds.length - 1 ? amtLeft : round2((fullAmt * usd) / fullUsd)
      amtLeft = round2(amtLeft - copy.amount)
    }
    return copy
  })
}

type Row = {
  label: string
  dueAt: string
  dueDay: string
  expectedUsd: number
  paidUsd: number
  status: LayawayRowStatus
  overdue: boolean
  payments: PaymentLike[]
}

export function layawaySchedule({
  totalUsd,
  layaway,
  payments = [],
  now = new Date(),
}: {
  totalUsd: number
  layaway: Pick<SaleLayaway, 'startAt' | 'downPaymentUsd' | 'installments' | 'everyDays' | 'deadlineDays' | 'penaltyPct'>
  payments?: PaymentLike[]
  now?: Date
}): LayawaySchedule {
  const total = round2(totalUsd)
  const down = round2(layaway.downPaymentUsd)
  const n = Math.max(1, Math.trunc(layaway.installments))

  const rows: Row[] = Array.from({ length: n + 1 }, (_, i) => {
    const dueAt = addDays(layaway.startAt, i * layaway.everyDays)
    return {
      label: i === 0 ? 'Inicial' : `Cuota ${i}`,
      dueAt: dueAt.toISOString(),
      dueDay: dayKey(dueAt),
      expectedUsd: 0,
      paidUsd: 0,
      status: 'PENDIENTE' as const,
      overdue: false,
      payments: [],
    }
  })

  // Montos pactados. La última cuota absorbe el resto de centavos.
  let pool = total
  for (let i = 0; i <= n; i++) {
    const share = i === n ? pool : i === 0 ? down : Math.floor(Math.round(pool * 100) / (n - i + 1)) / 100
    rows[i].expectedUsd = round2(Math.max(share, 0))
    pool = round2(pool - rows[i].expectedUsd)
  }

  // Cascada (backend layaway.js). Un excedente <= TOLERANCE se queda en la cuota
  // que se está pagando. Lo que supera el total se queda en la última.
  // ponytail: tope TOLERANCE ($0.10). Para imputar centavo a centavo, quitar el if del spill.
  const sorted = [...payments].sort((a, b) => +new Date(a.paidAt) - +new Date(b.paidAt))
  let cursor = 0
  for (const p of sorted) {
    let left = round2(p.amountUsd)
    if (!(left > 0)) continue
    const slices: { row: Row; usd: number }[] = []
    while (left > 0 && cursor < rows.length) {
      const row = rows[cursor]
      const room = round2(row.expectedUsd - row.paidUsd)
      if (room <= TOLERANCE) {
        cursor++
        continue
      }
      let applied = round2(Math.min(left, room))
      const spill = round2(left - applied)
      if (spill > 0 && spill <= TOLERANCE) applied = left
      slices.push({ row, usd: applied })
      row.paidUsd = round2(row.paidUsd + applied)
      left = round2(left - applied)
      if (round2(row.expectedUsd - row.paidUsd) <= TOLERANCE) cursor++
    }
    if (left > 0) {
      const last = rows[n]
      slices.push({ row: last, usd: left })
      last.paidUsd = round2(last.paidUsd + left)
      cursor = rows.length
    }
    const merged: { row: Row; usd: number }[] = []
    for (const s of slices) {
      const prev = merged[merged.length - 1]
      if (prev && prev.row === s.row) prev.usd = round2(prev.usd + s.usd)
      else merged.push({ ...s })
    }
    const parts = paymentPortions(p, merged.map((s) => s.usd))
    merged.forEach((s, i) => s.row.payments.push(parts[i]))
  }

  const paidUsd = round2(rows.reduce((s, r) => s + r.paidUsd, 0))
  const remainingUsd = round2(Math.max(0, total - paidUsd))
  const deadlineAt = addDays(layaway.startAt, layaway.deadlineDays)
  const today = dayKey(now)
  const settled = remainingUsd <= TOLERANCE

  for (const r of rows) {
    const owed = round2(r.expectedUsd - r.paidUsd)
    const late = today > r.dueDay
    r.overdue = !settled && late && owed > TOLERANCE
    r.status =
      owed <= TOLERANCE || settled ? 'PAGADA'
      : r.paidUsd > 0 ? 'PARCIAL'
      : late ? 'VENCIDA'
      : 'PENDIENTE'
  }

  const nextIdx = settled ? -1 : rows.findIndex((r) => r.expectedUsd - r.paidUsd > TOLERANCE)

  return {
    rows: rows.map((r) => ({
      label: r.label,
      dueAt: r.dueAt,
      expectedUsd: r.expectedUsd,
      paidUsd: r.paidUsd,
      status: r.status,
      overdue: r.overdue,
      payments: r.payments as Payment[],
    })),
    totalUsd: total,
    paidUsd,
    remainingUsd,
    deadlineAt: deadlineAt.toISOString(),
    overdue: !settled && today > dayKey(deadlineAt),
    penaltyUsd: round2((down * layaway.penaltyPct) / 100),
    next: nextIdx === -1 ? null : {
      index: nextIdx,
      label: rows[nextIdx].label,
      dueAt: rows[nextIdx].dueAt,
      amountUsd: round2(rows[nextIdx].expectedUsd - rows[nextIdx].paidUsd),
    },
  }
}
