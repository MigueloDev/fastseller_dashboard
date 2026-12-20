'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import type {
  Customer,
  ExchangeRateRow,
  ExchangeRates,
  PriceRef,
  Product,
  Sale,
} from '@/types'
import { useApi } from '@/hooks/useApi'
import { notify } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/page-header'
import { BcvRatePicker } from '@/components/ventas/BcvRatePicker'
import { PriceModeSelector } from '@/components/ventas/PriceModeSelector'
import { SaleLineItem, type LineDraft } from '@/components/ventas/SaleLineItem'
import { CustomerPicker } from '@/components/ventas/CustomerPicker'
import { SaleTagPicker } from '@/components/ventas/SaleTagPicker'
import {
  ChargesFields,
  DeliveryFields,
  billedTotal,
  chargeDraftsFromSale,
  chargesPayload,
  deliveryDraftFromSale,
  deliveryPayload,
  withCustomerAddress,
  type ChargeDraft,
  type DeliveryDraft,
} from '@/components/ventas/SaleExtrasFields'
import {
  LayawayFields,
  layawayDraftFromSale,
  layawayPayload,
  type LayawayDraft,
} from '@/components/ventas/LayawayFields'
import {
  formatBs,
  formatUsd,
  priceOf,
  qtyByProduct,
  rateAgeLabel,
  round2,
} from '@/lib/ventas/money'

function newKey() {
  return Math.random().toString(36).slice(2, 10)
}

function emptyLine(productId = ''): LineDraft {
  return {
    key: newKey(),
    productId,
    variantId: '',
    quantity: '1',
    unitPriceUsd: '',
    unitPriceBs: '',
    priceLocked: false,
  }
}

function linesFromSale(sale: Sale): LineDraft[] {
  if (sale.items.length === 0) return [emptyLine()]
  // Al editar, congelamos el snapshot: no re-aplicar tiers silenciosamente.
  return sale.items.map((it) => ({
    key: newKey(),
    productId: it.productId,
    variantId: it.variantId ?? '',
    quantity: String(it.quantity),
    unitPriceUsd: String(it.unitPriceUsd),
    unitPriceBs: it.unitPriceBs != null ? String(it.unitPriceBs) : '',
    priceLocked: true,
  }))
}

function effectiveUnit(
  line: LineDraft,
  product: Product | undefined,
  priceRef: PriceRef,
  tierQty: number,
): number | null {
  if (line.priceLocked && line.unitPriceUsd.trim() !== '') {
    const n = Number(line.unitPriceUsd)
    return Number.isFinite(n) && n > 0 ? n : null
  }
  if (!product) return null
  return priceOf(product.prices, priceRef, tierQty || 1)
}

type Props = {
  products: Product[]
  rates: ExchangeRates | null
  rateHistory: ExchangeRateRow[]
  initialSale?: Sale
}

export function SaleForm({ products, rates, rateHistory, initialSale }: Props) {
  const api = useApi()
  const router = useRouter()
  const isEdit = Boolean(initialSale)
  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products],
  )

  const [customer, setCustomer] = useState<Customer | null>(
    initialSale?.customer ?? null,
  )
  const [priceRef, setPriceRef] = useState<PriceRef>(
    initialSale?.priceRef ?? 'REF_BS',
  )
  const [lines, setLines] = useState<LineDraft[]>(() =>
    initialSale ? linesFromSale(initialSale) : [emptyLine()],
  )
  const [note, setNote] = useState(initialSale?.note ?? '')
  const [delivery, setDelivery] = useState<DeliveryDraft>(() => deliveryDraftFromSale(initialSale))
  const [charges, setCharges] = useState<ChargeDraft[]>(() => chargeDraftsFromSale(initialSale))
  const [layaway, setLayaway] = useState<LayawayDraft>(() => layawayDraftFromSale(initialSale))
  const [rateId, setRateId] = useState(rateHistory[0]?.id ?? '')
  const [saving, setSaving] = useState(false)
  const [tagIds, setTagIds] = useState<string[]>([])
  const [errors, setErrors] = useState<{
    customer?: string
    lines?: string
    delivery?: string
    charges?: string
    layaway?: string
  }>({})

  // Tasa solo para el equivalente Bs en pantalla; la venta se guarda en USD.
  const pickedRate = rateHistory.find((r) => r.id === rateId) ?? null
  const rawQuoteRate = pickedRate?.rate ?? rates?.bcv?.rate ?? null
  const quoteRate = rawQuoteRate != null ? round2(rawQuoteRate) : null
  const quoteFetchedAt = pickedRate?.fetchedAt ?? rates?.bcv?.fetchedAt
  // El precio promo en Bs se convierte con la BCV live, no con la tasa del selector.
  const liveRate = rates?.bcv?.rate != null ? round2(rates.bcv.rate) : null

  const productQtys = useMemo(
    () =>
      qtyByProduct(
        lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
      ),
    [lines],
  )

  const totals = useMemo(() => {
    let totalUsd = 0
    let totalBs = 0
    let selected = 0
    let promoBs = 0
    let catalogUsd = 0
    let catalogBsUsd = 0
    for (const line of lines) {
      const product = activeProducts.find((p) => p.id === line.productId)
      if (!product) continue
      const qty = Number(line.quantity) || 0
      if (qty < 1) continue
      const tierQty = productQtys.get(line.productId) ?? qty
      const promo = priceRef === 'REF_BS' ? Number(line.unitPriceBs) : NaN
      if (Number.isFinite(promo) && promo > 0) {
        const lineBs = round2(promo * qty)
        promoBs += lineBs
        // La tarjeta de divisas sigue el catálogo; la promo solo aplica en REF_BS.
        const unitUsd = priceOf(product.prices, 'REF_USD', tierQty)
        if (unitUsd != null) totalUsd += unitUsd * qty
        if (liveRate && liveRate > 0) {
          const lineUsd = round2(lineBs / liveRate)
          selected += lineUsd
          totalBs += lineUsd
        }
        continue
      }
      const unitSelected = effectiveUnit(line, product, priceRef, tierQty)
      // Override solo aplica al priceRef actual; el otro modo usa el catálogo.
      const unitUsd =
        priceRef === 'REF_USD' && unitSelected != null
          ? unitSelected
          : priceOf(product.prices, 'REF_USD', tierQty)
      const unitBs =
        priceRef === 'REF_BS' && unitSelected != null
          ? unitSelected
          : priceOf(product.prices, 'REF_BS', tierQty)
      if (unitUsd != null) totalUsd += unitUsd * qty
      if (unitBs != null) {
        totalBs += unitBs * qty
        catalogBsUsd += unitBs * qty
      }
      if (unitSelected != null) {
        selected += unitSelected * qty
        catalogUsd += unitSelected * qty
      }
    }
    // Cargos cobrados al cliente suman al total (USD) igual que en el backend.
    const billed = billedTotal(charges)
    selected += billed
    // Líneas promo: el cliente paga esos Bs. El resto se convierte con la tasa live.
    const promoEquivBs =
      promoBs > 0 && liveRate && liveRate > 0
        ? round2(promoBs + catalogBsUsd * liveRate)
        : null
    const equivBs =
      promoBs > 0
        ? promoEquivBs != null
          ? round2(promoEquivBs + billed * (liveRate ?? 0))
          : null
        : quoteRate && quoteRate > 0
          ? round2(selected * quoteRate)
          : null
    return { totalUsd, totalBs, selected, equivBs, promoEquivBs }
  }, [lines, activeProducts, priceRef, quoteRate, liveRate, productQtys, charges])

  async function submit() {
    setErrors({})
    if (!customer?.id) {
      setErrors({ customer: 'Selecciona o registra un cliente' })
      return
    }
    let items: Array<{
      productId: string
      variantId: string | null
      quantity: number
      unitPriceUsd?: number
      unitPriceBs?: number
    }>
    try {
      items = []
      for (const line of lines) {
        const product = activeProducts.find((p) => p.id === line.productId)
        if (!product) throw new Error('Producto inválido en una línea')
        const qty = Number(line.quantity)
        if (!Number.isInteger(qty) || qty < 1) {
          throw new Error('Cantidad inválida')
        }
        const variants = product.variants.filter((v) => v.active)
        if (variants.length > 0 && !line.variantId) {
          throw new Error(`Elige variante para ${product.name}`)
        }
        const variantId = variants.length > 0 ? line.variantId : null
        const promoBs = line.unitPriceBs.trim()
        if (priceRef === 'REF_BS' && promoBs !== '') {
          const bs = Number(promoBs)
          if (!Number.isFinite(bs) || !(bs > 0)) {
            throw new Error(`Precio Bs inválido para ${product.name}`)
          }
          if (!liveRate || !(liveRate > 0)) {
            throw new Error('Sin tasa BCV para convertir el precio en Bs')
          }
          items.push({
            productId: line.productId,
            variantId,
            quantity: qty,
            unitPriceBs: round2(bs),
          })
          continue
        }
        const tierQty = productQtys.get(line.productId) ?? qty
        const unit = effectiveUnit(line, product, priceRef, tierQty)
        if (unit == null) {
          throw new Error(`Sin precio ${priceRef} para ${product.name}`)
        }
        items.push({
          productId: line.productId,
          variantId,
          quantity: qty,
          unitPriceUsd: Math.round(unit * 100) / 100,
        })
      }
      if (items.length === 0) throw new Error('Agrega al menos un producto')
    } catch (err) {
      setErrors({
        lines: err instanceof Error ? err.message : 'Revisa las líneas',
      })
      return
    }

    let extras
    try {
      extras = { delivery: deliveryPayload(delivery) }
    } catch (err) {
      setErrors({ delivery: err instanceof Error ? err.message : 'Revisa la entrega' })
      return
    }
    try {
      Object.assign(extras, { charges: chargesPayload(charges) })
    } catch (err) {
      setErrors({ charges: err instanceof Error ? err.message : 'Revisa los costos' })
      return
    }
    try {
      Object.assign(extras, { layaway: layawayPayload(layaway, round2(totals.selected)) })
    } catch (err) {
      setErrors({ layaway: err instanceof Error ? err.message : 'Revisa el apartado' })
      return
    }

    setSaving(true)
    try {
      const payload = {
        customerId: customer.id,
        priceRef,
        items,
        note: note.trim() || null,
        ...extras,
      }

      const sale = initialSale
        ? await api.updateSale(initialSale.id, payload)
        : await api.createSale(payload)
      if (!isEdit && tagIds.length > 0) {
        try {
          await api.setSaleTags(sale.id, tagIds)
        } catch (err) {
          notify.error(
            err instanceof Error
              ? `Venta creada. ${err.message}`
              : 'Venta creada. No se pudieron asignar las etiquetas',
          )
          router.push(`/ventas/${sale.id}`)
          return
        }
      }
      notify.success(isEdit ? 'Venta actualizada' : 'Venta creada')
      router.push(`/ventas/${sale.id}`)
    } catch (err) {
      notify.error(
        err instanceof Error
          ? err.message
          : isEdit
            ? 'Error actualizando venta'
            : 'Error creando venta',
      )
    } finally {
      setSaving(false)
    }
  }

  const rateLabel = quoteRate
    ? `tasa ${quoteRate.toFixed(2)} · ${rateAgeLabel(quoteFetchedAt)}`
    : null

  const toBs = (usd: number) =>
    quoteRate && quoteRate > 0
      ? round2(usd * quoteRate)
      : null

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-4 pb-24 sm:px-6 sm:py-6">
      <PageHeader title={isEdit ? 'Editar venta' : 'Nueva venta'} />

      <section className="space-y-2 rounded-lg border border-gray-200 bg-white p-4">
        <Label>
          Cliente <span className="text-red-600">*</span>
        </Label>
        <CustomerPicker
          value={customer}
          onChange={(c) => {
            setCustomer(c)
            // Otro cliente → su última dirección reemplaza la anterior
            setDelivery((d) =>
              withCustomerAddress({ ...d, address: '', reference: '', location: '' }, c),
            )
            setErrors((e) => ({ ...e, customer: undefined }))
          }}
        />
        {errors.customer && (
          <p className="mt-1 text-xs text-red-600">{errors.customer}</p>
        )}
      </section>

      {rateHistory.length > 0 && (
        <section className="rounded-lg border border-gray-200 bg-white p-4">
          <Label>Tasa BCV (equivalente en Bs)</Label>
          <BcvRatePicker
            options={rateHistory}
            value={rateId}
            onChange={setRateId}
          />
        </section>
      )}

      <PriceModeSelector
        priceRef={priceRef}
        totalUsd={totals.totalUsd}
        totalBs={totals.totalBs}
        equivBsUsd={toBs(totals.totalUsd)}
        equivBsRef={totals.promoEquivBs ?? toBs(totals.totalBs)}
        rateLabel={rateLabel}
        onChange={(ref) => {
          setPriceRef(ref)
          setLines((prev) =>
            prev.map((l) => ({
              ...l,
              unitPriceUsd: '',
              unitPriceBs: '',
              priceLocked: false,
            })),
          )
        }}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium text-gray-900">
            Líneas <span className="text-red-600">*</span>
          </h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setLines((prev) => [
                ...prev,
                emptyLine(activeProducts[0]?.id ?? ''),
              ])
            }
          >
            <Plus className="mr-1 h-4 w-4" />
            Línea
          </Button>
        </div>
        {lines.map((line) => (
          <SaleLineItem
            key={line.key}
            line={line}
            products={activeProducts}
            priceRef={priceRef}
            tierQty={
              productQtys.get(line.productId) ?? (Number(line.quantity) || 1)
            }
            liveRate={liveRate}
            canRemove={lines.length > 1}
            onChange={(patch) => {
              setLines((prev) =>
                prev.map((l) => (l.key === line.key ? { ...l, ...patch } : l)),
              )
              setErrors((e) => ({ ...e, lines: undefined }))
            }}
            onRemove={() =>
              setLines((prev) => prev.filter((l) => l.key !== line.key))
            }
          />
        ))}
        {errors.lines && (
          <p className="mt-1 text-xs text-red-600">{errors.lines}</p>
        )}
      </section>

      <DeliveryFields
        value={delivery}
        onChange={(d) => {
          setDelivery(delivery.type === 'RETIRO' ? withCustomerAddress(d, customer) : d)
          setErrors((e) => ({ ...e, delivery: undefined }))
        }}
        error={errors.delivery}
      />

      <ChargesFields
        value={charges}
        onChange={(c) => {
          setCharges(c)
          setErrors((e) => ({ ...e, charges: undefined }))
        }}
        error={errors.charges}
      />

      <LayawayFields
        value={layaway}
        onChange={(l) => {
          setLayaway(l)
          setErrors((e) => ({ ...e, layaway: undefined }))
        }}
        totalUsd={round2(totals.selected)}
        error={errors.layaway}
      />

      {!isEdit && (
        <section className="space-y-2 rounded-lg border border-gray-200 bg-white p-4">
          <Label>Etiquetas</Label>
          <SaleTagPicker value={tagIds} onChange={setTagIds} disabled={saving} />
        </section>
      )}

      <div>
        <Label>Nota (opcional)</Label>
        <Input
          className="mt-1"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      <div className="sticky bottom-0 -mx-4 border-t border-gray-200 bg-gray-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">
              <span>{formatUsd(totals.selected)}</span>
              {totals.equivBs != null && (
                <>
                  <span className="font-normal text-gray-400">·</span>
                  <span>{formatBs(totals.equivBs)}</span>
                </>
              )}
            </p>
            <p className="text-xs text-gray-500">
              {rateLabel ?? 'Sin tasa BCV para equivalente en Bs'}
            </p>
          </div>
          <Button
            variant="primary"
            size="lg"
            disabled={saving || !customer}
            onClick={() => void submit()}
            className="min-w-[140px]"
          >
            {saving
              ? isEdit
                ? 'Guardando…'
                : 'Creando…'
              : isEdit
                ? 'Guardar cambios'
                : 'Confirmar venta'}
          </Button>
        </div>
      </div>
    </div>
  )
}
