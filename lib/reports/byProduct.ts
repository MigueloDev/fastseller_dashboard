import type { SalesReportProduct } from '@/types'

/** Agrupa filas por producto cuando el reporte no separa variantes. */
export function rollupByProduct(
  rows: SalesReportProduct[],
  splitVariants: boolean,
): SalesReportProduct[] {
  if (splitVariants) return rows
  const map = new Map<string, SalesReportProduct>()
  for (const row of rows) {
    const prev = map.get(row.productId)
    if (!prev) {
      map.set(row.productId, {
        ...row,
        variantId: null,
        variantName: null,
      })
      continue
    }
    prev.unitsSold += row.unitsSold
    prev.revenueUsd = round2(prev.revenueUsd + row.revenueUsd)
    prev.remainingQty += row.remainingQty
    if (prev.profitUsd == null || row.profitUsd == null) prev.profitUsd = null
    else prev.profitUsd = round2(prev.profitUsd + row.profitUsd)
  }
  return [...map.values()].sort((a, b) => b.revenueUsd - a.revenueUsd)
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
