import type { LayawayDueItem } from '@/types'

export type DueLabel = { status: string; label: string }

/** Texto del badge de una cuota próxima o vencida. El tono lo pone StatusBadge. */
export function layawayDueLabel(
  item: Pick<LayawayDueItem, 'status' | 'overdue' | 'daysUntilDue'>,
): DueLabel {
  if (item.status === 'PAGADA') return { status: 'PAGADA', label: 'Pagada' }
  if (item.status === 'VENCIDA' || (item.overdue && item.status !== 'PARCIAL')) {
    return { status: 'VENCIDA', label: 'Vencida' }
  }
  if (item.status === 'PARCIAL' && (item.overdue || item.daysUntilDue < 0)) {
    return { status: 'PARCIAL', label: 'Atrasada' }
  }
  if (item.daysUntilDue < 0) return { status: 'VENCIDA', label: 'Vencida' }
  if (item.daysUntilDue === 0) return { status: 'PENDIENTE', label: 'Vence hoy' }
  const n = item.daysUntilDue
  return { status: 'PENDIENTE', label: n === 1 ? 'En 1 día' : `En ${n} días` }
}
