import { describe, expect, it } from 'vitest'
import { rollupByProduct } from './byProduct'

const rows = [
  {
    productId: 'p1',
    productName: 'Teipe',
    variantId: 'v1',
    variantName: 'Negro',
    unitsSold: 2,
    revenueUsd: 20,
    profitUsd: 8,
    remainingQty: 5,
  },
  {
    productId: 'p1',
    productName: 'Teipe',
    variantId: 'v2',
    variantName: 'Rojo',
    unitsSold: 3,
    revenueUsd: 30,
    profitUsd: 12,
    remainingQty: 1,
  },
]

describe('rollupByProduct', () => {
  it('deja las variantes si el switch está activo', () => {
    expect(rollupByProduct(rows, true)).toHaveLength(2)
  })

  it('suma unidades, stock y ganancia al agrupar', () => {
    const [row] = rollupByProduct(rows, false)
    expect(row.variantId).toBeNull()
    expect(row.unitsSold).toBe(5)
    expect(row.revenueUsd).toBe(50)
    expect(row.profitUsd).toBe(20)
    expect(row.remainingQty).toBe(6)
  })
})
