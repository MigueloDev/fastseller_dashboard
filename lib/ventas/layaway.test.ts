import { describe, expect, it } from 'vitest'
import { layawaySchedule } from '@/lib/ventas/layaway'

// 2026-11-01 00:00 America/Caracas (UTC-4). Cuotas cada 7 días: 01, 08, 15 y 22.
const layaway = {
  startAt: '2026-11-01T04:00:00.000Z',
  downPaymentUsd: 40,
  installments: 3,
  everyDays: 7,
  deadlineDays: 30,
  penaltyPct: 20,
}

function schedule(
  payments: { amountUsd: number; paidAt: string }[] = [],
  now = '2026-11-10T16:00:00.000Z',
  totalUsd = 100,
) {
  return layawaySchedule({ totalUsd, layaway, payments, now: new Date(now) })
}

describe('layawaySchedule', () => {
  it('mantiene el monto pactado cuando la cuota ya venció', () => {
    const s = schedule()
    expect(s.rows.map((r) => r.expectedUsd)).toEqual([40, 20, 20, 20])
    expect(s.rows.map((r) => r.status)).toEqual(['VENCIDA', 'VENCIDA', 'PENDIENTE', 'PENDIENTE'])
    expect(s.rows.map((r) => r.overdue)).toEqual([true, true, false, false])
    expect(s.rows.some((r) => r.status === 'SIN_PAGO')).toBe(false)
    expect(s.next).toMatchObject({ index: 0, label: 'Inicial', amountUsd: 40 })
    expect(s.overdue).toBe(false)
    expect(s.penaltyUsd).toBe(8)
  })

  it('el día del vencimiento sigue pendiente; al día siguiente queda vencida', () => {
    const paid = [{ amountUsd: 40, paidAt: layaway.startAt }]
    const dueDay = schedule(paid, '2026-11-08T16:00:00.000Z')
    expect(dueDay.rows[1]).toMatchObject({ status: 'PENDIENTE', overdue: false, expectedUsd: 20, paidUsd: 0 })
    const dayAfter = schedule(paid, '2026-11-09T16:00:00.000Z')
    expect(dayAfter.rows[1]).toMatchObject({ status: 'VENCIDA', overdue: true, expectedUsd: 20, paidUsd: 0 })
    expect(dayAfter.next).toMatchObject({ index: 1, amountUsd: 20 })
  })

  it('un pago tardío cae en la cuota vencida, no en la del calendario de paidAt', () => {
    const s = schedule([
      { amountUsd: 40, paidAt: layaway.startAt },
      { amountUsd: 15, paidAt: '2026-11-20T16:00:00.000Z' },
    ])
    expect(s.rows[1]).toMatchObject({ expectedUsd: 20, paidUsd: 15, status: 'PARCIAL', overdue: true })
    expect(s.rows[2]).toMatchObject({ expectedUsd: 20, paidUsd: 0, status: 'PENDIENTE', overdue: false })
    expect(s.next).toMatchObject({ index: 1, label: 'Cuota 1', amountUsd: 5 })
  })

  it('el sobrante sigue a la cuota siguiente', () => {
    const s = schedule([{ amountUsd: 50, paidAt: '2026-11-20T16:00:00.000Z' }])
    expect(s.rows[0]).toMatchObject({ paidUsd: 40, status: 'PAGADA', overdue: false })
    expect(s.rows[1]).toMatchObject({ expectedUsd: 20, paidUsd: 10, status: 'PARCIAL', overdue: true })
    expect(s.next).toMatchObject({ index: 1, amountUsd: 10 })
    expect(s.paidUsd).toBe(50)
    expect(s.remainingUsd).toBe(50)
  })

  it('la cuota saldada no queda atrasada, y el plazo del contrato no cambia', () => {
    const open = schedule([{ amountUsd: 60, paidAt: '2026-11-10T16:00:00.000Z' }], '2026-12-01T16:00:00.000Z')
    expect(open.rows[0].status).toBe('PAGADA')
    expect(open.rows[1].status).toBe('PAGADA')
    expect(open.rows[1].overdue).toBe(false)
    expect(open.overdue).toBe(false)
    expect(open.penaltyUsd).toBe(8)

    const past = schedule([], '2026-12-02T16:00:00.000Z')
    expect(past.overdue).toBe(true)
    expect(past.penaltyUsd).toBe(8)
    expect(past.rows.map((r) => r.expectedUsd)).toEqual([40, 20, 20, 20])
    expect(past.next?.index).toBe(0)
  })

  it('saldado después del plazo no marca el contrato vencido', () => {
    const s = schedule([{ amountUsd: 100, paidAt: layaway.startAt }], '2026-12-02T16:00:00.000Z')
    expect(s.overdue).toBe(false)
    expect(s.penaltyUsd).toBe(8)
    expect(s.next).toBeNull()
    expect(s.rows.every((r) => r.status === 'PAGADA' && r.overdue === false)).toBe(true)
  })

  it('$25.05 sobre una cuota de $25 se queda en esa cuota', () => {
    const s = layawaySchedule({
      totalUsd: 100,
      layaway: { ...layaway, downPaymentUsd: 25 },
      payments: [{ amountUsd: 25.05, paidAt: layaway.startAt }],
      now: new Date('2026-11-01T16:00:00.000Z'),
    })
    expect(s.rows.map((r) => r.expectedUsd)).toEqual([25, 25, 25, 25])
    expect(s.rows[0]).toMatchObject({ paidUsd: 25.05, status: 'PAGADA' })
    expect(s.rows[1].paidUsd).toBe(0)
    expect(s.paidUsd).toBe(25.05)
    expect(s.remainingUsd).toBe(74.95)
  })

  it('un pago de $0.05 se imputa', () => {
    const s = schedule([{ amountUsd: 0.05, paidAt: layaway.startAt }], '2026-11-01T16:00:00.000Z')
    expect(s.rows[0]).toMatchObject({ paidUsd: 0.05, status: 'PARCIAL' })
    expect(s.rows[1].paidUsd).toBe(0)
    expect(s.paidUsd).toBe(0.05)
    expect(s.remainingUsd).toBe(99.95)
  })

  it('el excedente de la última cuota se queda en ella', () => {
    const s = layawaySchedule({
      totalUsd: 100,
      layaway: { ...layaway, downPaymentUsd: 25 },
      payments: [{ amountUsd: 100.05, paidAt: layaway.startAt }],
      now: new Date('2026-11-01T16:00:00.000Z'),
    })
    expect(s.rows.map((r) => r.paidUsd)).toEqual([25, 25, 25, 25.05])
    expect(s.rows[3]).toMatchObject({ expectedUsd: 25, paidUsd: 25.05, status: 'PAGADA' })
    expect(s.paidUsd).toBe(100.05)
    expect(s.remainingUsd).toBe(0)
  })

  it('la última cuota absorbe los centavos y la suma sigue siendo el total', () => {
    const s = schedule([], '2026-11-02T16:00:00.000Z', 100)
    const odd = layawaySchedule({
      totalUsd: 100,
      layaway: { ...layaway, downPaymentUsd: 30 },
      now: new Date('2026-11-02T16:00:00.000Z'),
    })
    expect(odd.rows.map((r) => r.expectedUsd)).toEqual([30, 23.33, 23.33, 23.34])
    expect(s.rows.reduce((sum, r) => sum + r.expectedUsd, 0)).toBe(100)
    expect(odd.rows.reduce((sum, r) => sum + r.expectedUsd, 0)).toBe(100)
  })
})
