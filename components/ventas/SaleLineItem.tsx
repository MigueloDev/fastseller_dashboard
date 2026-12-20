'use client'

import { Trash2 } from 'lucide-react'
import type { Product } from '@/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SelectCombobox } from '@/components/ui/select-combobox'
import { formatBs, formatUsd, priceOf, round2 } from '@/lib/ventas/money'
import type { PriceRef } from '@/types'

export type LineDraft = {
  key: string
  productId: string
  variantId: string
  quantity: string
  /** Precio unitario efectivo (string del input). Vacío = usar sugerido. */
  unitPriceUsd: string
  /** true si el usuario editó el precio a mano (no resetea al cambiar qty). */
  priceLocked: boolean
  /** Precio promo unitario en Bs. Vacío = usar el precio USD. */
  unitPriceBs: string
}

type Props = {
  line: LineDraft
  products: Product[]
  priceRef: PriceRef
  /** Cantidad agregada del producto (todas las líneas) para elegir el nivel. */
  tierQty: number
  /** BCV live redondeada; convierte el precio promo a USD en el preview. */
  liveRate: number | null
  onChange: (patch: Partial<LineDraft>) => void
  onRemove: () => void
  canRemove: boolean
}

export function SaleLineItem({
  line,
  products,
  priceRef,
  tierQty,
  liveRate,
  onChange,
  onRemove,
  canRemove,
}: Props) {
  const product = products.find((p) => p.id === line.productId)
  const variants = (product?.variants ?? []).filter((v) => v.active)
  const suggested =
    product != null ? priceOf(product.prices, priceRef, tierQty || 1) : null
  const qty = Number(line.quantity) || 0
  const unit =
    line.unitPriceUsd.trim() !== ''
      ? Number(line.unitPriceUsd)
      : suggested
  const unitOk = unit != null && Number.isFinite(unit) && unit > 0
  const subtotal = unitOk && qty > 0 ? unit * qty : null
  const bsRaw = priceRef === 'REF_BS' ? line.unitPriceBs.trim() : ''
  const unitBs = bsRaw !== '' ? Number(bsRaw) : null
  const bsOk = unitBs != null && Number.isFinite(unitBs) && unitBs > 0
  const bsSubtotal = bsOk && qty > 0 ? round2(unitBs * qty) : null
  const bsUsd =
    bsSubtotal != null && liveRate != null && liveRate > 0
      ? round2(bsSubtotal / liveRate)
      : null
  const isOverride =
    line.priceLocked &&
    suggested != null &&
    unitOk &&
    Math.abs(unit - suggested) > 0.001

  return (
    <div
      className={`grid gap-2 rounded-lg border border-gray-200 bg-white p-3 sm:items-end ${
        priceRef === 'REF_BS'
          ? 'sm:grid-cols-[1fr_1fr_72px_96px_110px_auto_auto]'
          : 'sm:grid-cols-[1fr_1fr_72px_96px_auto_auto]'
      }`}
    >
      <div>
        <label className="mb-1 block text-xs text-gray-500">Producto</label>
        {/* Reemplazado por Combobox (búsqueda por nombre/SKU).
        <select
          className="h-9 w-full rounded-md border border-gray-200 bg-white px-2 text-sm"
          value={line.productId}
          onChange={(e) =>
            onChange({
              productId: e.target.value,
              variantId: '',
              unitPriceUsd: '',
              unitPriceBs: '',
              priceLocked: false,
            })
          }
        >
          <option value="">Seleccionar…</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.sku ? `${p.name} (${p.sku})` : p.name}
            </option>
          ))}
        </select>
        */}
        <SelectCombobox
          items={products.map((p) => ({
            value: p.id,
            label: p.sku ? `${p.name} (${p.sku})` : p.name,
          }))}
          value={line.productId}
          onChange={(productId) =>
            onChange({
              productId,
              variantId: '',
              unitPriceUsd: '',
              unitPriceBs: '',
              priceLocked: false,
            })
          }
          placeholder="Seleccionar…"
          aria-label="Producto"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs text-gray-500">Variante</label>
        {/* Reemplazado por Combobox.
        <select
          className="h-9 w-full rounded-md border border-gray-200 bg-white px-2 text-sm disabled:bg-gray-50"
          value={line.variantId}
          disabled={variants.length === 0}
          onChange={(e) => onChange({ variantId: e.target.value })}
        >
          <option value="">
            {variants.length === 0 ? 'Sin variantes' : 'Seleccionar…'}
          </option>
          {variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        */}
        <SelectCombobox
          items={variants.map((v) => ({ value: v.id, label: v.name }))}
          value={line.variantId}
          disabled={variants.length === 0}
          onChange={(variantId) => onChange({ variantId })}
          placeholder={variants.length === 0 ? 'Sin variantes' : 'Seleccionar…'}
          aria-label="Variante"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs text-gray-500">Cant.</label>
        <Input
          type="number"
          min={1}
          step={1}
          value={line.quantity}
          onChange={(e) => onChange({ quantity: e.target.value })}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs text-gray-500">
          Precio u.{isOverride ? ' *' : ''}
        </label>
        <Input
          type="number"
          min={0.01}
          step={0.01}
          inputMode="decimal"
          value={
            line.priceLocked
              ? line.unitPriceUsd
              : suggested != null
                ? String(suggested)
                : line.unitPriceUsd
          }
          placeholder={suggested != null ? String(suggested) : '0.00'}
          onChange={(e) =>
            onChange({ unitPriceUsd: e.target.value, unitPriceBs: '', priceLocked: true })
          }
        />
        {suggested != null && line.priceLocked && (
          <button
            type="button"
            className="mt-0.5 text-[11px] text-violet-600 hover:underline"
            onClick={() =>
              onChange({
                unitPriceUsd: String(suggested),
                unitPriceBs: '',
                priceLocked: false,
              })
            }
          >
            Usar sugerido ({formatUsd(suggested)})
          </button>
        )}
      </div>
      {priceRef === 'REF_BS' && (
        <div>
          <label className="mb-1 block text-xs text-gray-500">Precio Bs</label>
          <Input
            type="number"
            min={0.01}
            step={0.01}
            inputMode="decimal"
            value={line.unitPriceBs}
            placeholder="opcional"
            onChange={(e) => onChange({ unitPriceBs: e.target.value })}
          />
        </div>
      )}
      <div className="min-w-[72px] pb-1 text-right text-sm font-medium text-gray-900">
        {bsSubtotal != null ? (
          <>
            <div>{formatBs(bsSubtotal)}</div>
            <div className="text-xs font-normal text-gray-500">
              {bsUsd != null ? formatUsd(bsUsd) : 'sin tasa'}
            </div>
          </>
        ) : subtotal != null ? (
          formatUsd(subtotal)
        ) : (
          '—'
        )}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={!canRemove}
        onClick={onRemove}
        className="text-gray-400 hover:text-red-600"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  )
}
