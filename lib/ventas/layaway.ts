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

  // ponytail: O(pagos × cuotas). Un apartado tiene unas pocas cuotas; un cursor
  // solo vale la pena si esto se calcula en un listado grande.
  const sorted = [...payments].sort((a, b) => +new Date(a.paidAt) - +new Date(b.paidAt))
  for (const p of sorted) {
    let left = round2(p.amountUsd)
    if (!(left > 0)) continue
    for (let i = 0; i <= n && left > TOLERANCE; i++) {
      const room = i === n ? left : round2(rows[i].expectedUsd - rows[i].paidUsd)
      if (room <= TOLERANCE) continue
      const take = round2(Math.min(left, room))
      rows[i].paidUsd = round2(rows[i].paidUsd + take)
      rows[i].payments.push({ ...p, amountUsd: take })
      left = round2(left - take)
    }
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
