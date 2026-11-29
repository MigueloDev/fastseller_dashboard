import { describe, expect, it } from 'vitest'
import { layawayDueLabel } from '@/lib/ventas/layawayDue'

describe('layawayDueLabel', () => {
  it('usa Vencida cuando la cuota no tiene abonos y ya pasó', () => {
    expect(layawayDueLabel({ status: 'VENCIDA', overdue: true, daysUntilDue: -3 }))
      .toEqual({ status: 'VENCIDA', label: 'Vencida' })
  })

  it('usa Atrasada cuando hay abono pero la cuota ya venció', () => {
    expect(layawayDueLabel({ status: 'PARCIAL', overdue: true, daysUntilDue: -1 }))
      .toEqual({ status: 'PARCIAL', label: 'Atrasada' })
  })

  it('el día del vencimiento dice Vence hoy', () => {
    expect(layawayDueLabel({ status: 'PENDIENTE', overdue: false, daysUntilDue: 0 }))
      .toEqual({ status: 'PENDIENTE', label: 'Vence hoy' })
    expect(layawayDueLabel({ status: 'PARCIAL', overdue: false, daysUntilDue: 0 }).label)
      .toBe('Vence hoy')
  })

  it('cuenta los días que faltan, en singular y plural', () => {
    expect(layawayDueLabel({ status: 'PENDIENTE', overdue: false, daysUntilDue: 1 }).label)
      .toBe('En 1 día')
    expect(layawayDueLabel({ status: 'PARCIAL', overdue: false, daysUntilDue: 7 }))
      .toEqual({ status: 'PENDIENTE', label: 'En 7 días' })
  })

  it('un día ya pasado sin flag overdue igual se marca vencida o atrasada', () => {
    expect(layawayDueLabel({ status: 'PENDIENTE', overdue: false, daysUntilDue: -2 }))
      .toEqual({ status: 'VENCIDA', label: 'Vencida' })
    expect(layawayDueLabel({ status: 'PARCIAL', overdue: false, daysUntilDue: -2 }).label)
      .toBe('Atrasada')
  })

  it('una cuota pagada no se anuncia como próxima', () => {
    expect(layawayDueLabel({ status: 'PAGADA', overdue: false, daysUntilDue: 2 }))
      .toEqual({ status: 'PAGADA', label: 'Pagada' })
  })
})
