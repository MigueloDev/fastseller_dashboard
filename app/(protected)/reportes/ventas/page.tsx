'use client'

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronRight, Download, FileText, SlidersHorizontal } from 'lucide-react'
import type { CashAccount, DeliveryStatus, PaymentState, Product, SalesReport } from '@/types'
import { useApi } from '@/hooks/useApi'
import { notify } from '@/lib/toast'
import { Button } from '@/components/ui/button'
import { PageContainer } from '@/components/ui/page-header'
import { StatusBadge } from '@/components/ui/status-badge'
import { SelectCombobox, type ComboboxItem } from '@/components/ui/select-combobox'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Field, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { TableSkeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { SaleItemsPopover } from '@/components/ventas/SaleItemsPopover'
import {
  DEFAULT_RANGE,
  ReportRange,
  rangeLabel,
  rangeQuery,
  type RangeState,
} from '@/components/reportes/ReportRange'
import {
  PAYMENT_METHOD_META,
  PAYMENT_METHODS,
  formatBs,
  formatUsd,
} from '@/lib/ventas/money'
import { formatDateTime } from '@/lib/format'
import { csvDateTime, downloadCsv, toCsv } from '@/lib/reports/csv'
import { rollupByProduct } from '@/lib/reports/byProduct'
import { cn } from '@/lib/utils'

const PAYMENT_STATE_LABEL: Record<PaymentState, string> = {
  PAGADA: 'Pagada',
  ABONADA: 'Abonada',
  CREDITO: 'A crédito',
}

const DELIVERY_LABEL: Record<DeliveryStatus, string> = {
  POR_ENTREGAR: 'Por entregar',
  ENTREGADA: 'Entregada',
}

const STATUS_ITEMS: ComboboxItem[] = [
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'PAGADA', label: 'Pagadas' },
  { value: 'ANULADA', label: 'Anuladas' },
]

const PAYMENT_STATE_ITEMS: ComboboxItem[] = (
  ['PAGADA', 'ABONADA', 'CREDITO'] as const
).map((v) => ({ value: v, label: PAYMENT_STATE_LABEL[v] }))

const METHOD_ITEMS: ComboboxItem[] = PAYMENT_METHODS.map((m) => ({
  value: m,
  label: PAYMENT_METHOD_META[m].label,
}))

const DELIVERY_ITEMS: ComboboxItem[] = (
  ['POR_ENTREGAR', 'ENTREGADA'] as const
).map((v) => ({ value: v, label: DELIVERY_LABEL[v] }))

function CobroBadge({ sale }: { sale: SalesReport['sales'][number] }) {
  if (sale.status === 'ANULADA') return <StatusBadge status="ANULADA" />
  if (sale.paymentState) return <StatusBadge status={sale.paymentState} />
  return <StatusBadge status={sale.status} />
}

function cobroLabel(sale: SalesReport['sales'][number]): string {
  if (sale.status === 'ANULADA') return 'Anulada'
  if (sale.paymentState) return PAYMENT_STATE_LABEL[sale.paymentState]
  return sale.status === 'PAGADA' ? 'Pagada' : 'Pendiente'
}

function itemsSummary(sale: SalesReport['sales'][number]): string {
  return sale.items
    .map(
      (it) =>
        `${it.productName}${it.variantName ? ` (${it.variantName})` : ''} ×${it.quantity}`,
    )
    .join(', ')
}

function formatUsdt(n: number) {
  return `${n.toLocaleString('es-VE', { maximumFractionDigits: 6 })} USDT`
}

export default function ReporteVentasPage() {
  const api = useApi()
  const [range, setRange] = useState<RangeState>(DEFAULT_RANGE)
  const [status, setStatus] = useState<string[]>([])
  const [delivery, setDelivery] = useState<string[]>([])
  const [paymentState, setPaymentState] = useState<string[]>([])
  const [method, setMethod] = useState<string[]>([])
  const [accountId, setAccountId] = useState<string[]>([])
  const [productIds, setProductIds] = useState<string[]>([])
  const [accounts, setAccounts] = useState<CashAccount[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [report, setReport] = useState<SalesReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [splitVariants, setSplitVariants] = useState(true)
  const [openSaleId, setOpenSaleId] = useState<string | null>(null)

  useEffect(() => {
    api
      .getCashAccounts()
      .then(setAccounts)
      .catch((err) =>
        notify.error(err instanceof Error ? err.message : 'Error cargando cuentas'),
      )
    api
      .getProducts(true)
      .then(setProducts)
      .catch((err) =>
        notify.error(err instanceof Error ? err.message : 'Error cargando productos'),
      )
  }, [api])

  const accountItems: ComboboxItem[] = accounts.map((a) => ({
    value: a.id,
    label: `${a.alias} · ${a.currency}${a.active ? '' : ' (inactiva)'}`,
  }))
  const productItems: ComboboxItem[] = products.map((p) => ({
    value: p.id,
    label: p.active ? p.name : `${p.name} (inactivo)`,
  }))
  const advancedCount = method.length + accountId.length

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getSalesReport({
        ...rangeQuery(range),
        status: status.length > 0 ? status.join(',') : undefined,
        delivery: delivery.length > 0 ? delivery.join(',') : undefined,
        paymentState: paymentState.length > 0 ? paymentState.join(',') : undefined,
        method: method.length > 0 ? method.join(',') : undefined,
        accountId: accountId.length > 0 ? accountId.join(',') : undefined,
        productId: productIds.length > 0 ? productIds.join(',') : undefined,
      })
      setReport(data)
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Error cargando reporte')
    } finally {
      setLoading(false)
    }
  }, [api, range, status, delivery, paymentState, method, accountId, productIds])

  useEffect(() => {
    void load()
  }, [load])

  const productRows = useMemo(
    () => rollupByProduct(report?.byProduct ?? [], splitVariants),
    [report, splitVariants],
  )

  function exportCsv() {
    if (!report || report.sales.length === 0) return
    const csvFiltered = report.totals.collectedFilteredUsd != null
    let csv = toCsv(
      [
        'Fecha',
        'Venta',
        'Cliente',
        'Cédula',
        'Ítems',
        'Precio',
        'Estado',
        'Entrega',
        'Total USD',
        'Cobrado USD',
        ...(csvFiltered ? ['Cobrado filtro USD'] : []),
        'Saldo USD',
        'Ganancia USD',
        'USD ingresado',
        'Bs ingresado',
        'USDT',
        'Agente',
      ],
      report.sales.map((sale) => [
        csvDateTime(sale.createdAt),
        sale.id,
        sale.customerName,
        sale.customerCedula ?? '',
        itemsSummary(sale),
        sale.priceRef === 'REF_USD' ? 'Divisas' : 'Bolívares',
        cobroLabel(sale),
        DELIVERY_LABEL[sale.deliveryStatus],
        sale.totalUsd.toFixed(2),
        sale.collectedUsd.toFixed(2),
        ...(csvFiltered ? [(sale.collectedFilteredUsd ?? 0).toFixed(2)] : []),
        sale.balanceUsd.toFixed(2),
        sale.profitUsd != null ? sale.profitUsd.toFixed(2) : '',
        sale.usdCollected.toFixed(2),
        sale.bsCollected.toFixed(2),
        sale.usdtReceived.toFixed(6),
        sale.agentName ?? '',
      ]),
    )
    const buckets = report.byPaymentState
    csv += `\r\n\r\nCobro\r\n${toCsv(
      ['Estado', 'Ventas', 'Unidades', 'Total USD', 'Cobrado USD', 'Saldo USD'],
      (['PAGADA', 'ABONADA', 'CREDITO'] as const).map((key) => {
        const b = buckets[key]
        return [
          PAYMENT_STATE_LABEL[key],
          b.count,
          b.unitsSold,
          b.totalUsd.toFixed(2),
          b.collectedUsd.toFixed(2),
          b.balanceUsd.toFixed(2),
        ]
      }),
    )}`
    if (productRows.length > 0) {
      const productsCsv = toCsv(
        ['Producto', 'Variante', 'Unidades', 'Restantes', 'Total USD', 'Ganancia USD'],
        productRows.map((row) => [
          row.productName,
          row.variantName ?? '',
          row.unitsSold,
          row.remainingQty,
          row.revenueUsd.toFixed(2),
          row.profitUsd != null ? row.profitUsd.toFixed(2) : '',
        ]),
      )
      csv += `\r\n\r\nProductos vendidos\r\n${productsCsv}`
    }
    downloadCsv(`ventas_${rangeLabel(range)}`, csv)
  }

  const totals = report?.totals
  const byPay = report?.byPaymentState
  const filteredUsd = totals?.collectedFilteredUsd ?? null
  const filterLabel = [
    ...METHOD_ITEMS.filter((i) => method.includes(i.value)).map((i) => i.label),
    ...accounts.filter((a) => accountId.includes(a.id)).map((a) => a.alias),
  ].join(' · ')
  const creditSales =
    report && !(paymentState.length === 1 && paymentState[0] === 'CREDITO')
      ? report.sales.filter((s) => s.paymentState === 'CREDITO')
      : []
  const colCount = 10 + (filteredUsd != null ? 1 : 0)

  return (
    <PageContainer wide>
      <Collapsible className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ReportRange value={range} onChange={setRange} />
          <div className="flex flex-wrap items-center gap-2">
            <SelectCombobox
              multiple
              className="w-40"
              items={STATUS_ITEMS}
              value={status}
              onChange={setStatus}
              placeholder="Todo estado"
              aria-label="Filtrar por estado"
            />
            <SelectCombobox
              multiple
              className="w-40"
              items={PAYMENT_STATE_ITEMS}
              value={paymentState}
              onChange={setPaymentState}
              placeholder="Todo cobro"
              aria-label="Filtrar por estado de cobro"
            />
            <SelectCombobox
              multiple
              className="w-40"
              items={DELIVERY_ITEMS}
              value={delivery}
              onChange={setDelivery}
              placeholder="Toda entrega"
              aria-label="Filtrar por estado de entrega"
            />
            <SelectCombobox
              multiple
              className="w-48"
              items={productItems}
              value={productIds}
              onChange={setProductIds}
              placeholder="Todo producto"
              aria-label="Filtrar por producto"
            />
            <CollapsibleTrigger
              render={
                <Button variant="outline" size="sm" className="group">
                  <SlidersHorizontal className="size-4" />
                  Pagos
                  {advancedCount > 0 && (
                    <span className="rounded-full bg-violet-100 px-1.5 text-xs tabular-nums text-violet-700">
                      {advancedCount}
                    </span>
                  )}
                  <ChevronDown className="size-4 transition-transform group-data-[panel-open]:rotate-180" />
                </Button>
              }
            />
            <Button
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={!report || report.sales.length === 0}
            >
              <Download className="size-4" />
              CSV
            </Button>
          </div>
        </div>
        <CollapsibleContent className="rounded-lg border border-gray-200 bg-white p-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field>
              <FieldLabel htmlFor="filtro-metodo">Método de pago</FieldLabel>
              <SelectCombobox
                multiple
                id="filtro-metodo"
                items={METHOD_ITEMS}
                value={method}
                onChange={setMethod}
                placeholder="Todo método"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="filtro-cuenta">Cuenta</FieldLabel>
              <SelectCombobox
                multiple
                id="filtro-cuenta"
                items={accountItems}
                value={accountId}
                onChange={setAccountId}
                placeholder="Toda cuenta"
              />
            </Field>
            <Button
              variant="ghost"
              size="sm"
              disabled={advancedCount === 0}
              onClick={() => {
                setMethod([])
                setAccountId([])
              }}
            >
              Limpiar
            </Button>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Muestra ventas con al menos un pago que cumpla ambos filtros.
            {advancedCount > 0 && totals && (
              <>
                {' '}Cobrado en el período con esos pagos:{' '}
                <span className="font-medium tabular-nums text-green-700">
                  {formatUsd(totals.collectedUsd)}
                </span>
                {` (${totals.collectedCount} pago${totals.collectedCount === 1 ? '' : 's'})`}
              </>
            )}
          </p>
        </CollapsibleContent>
      </Collapsible>

      {totals && byPay && (
        <div className="space-y-3">
          <div
            className={cn(
              'grid grid-cols-2 gap-3',
              filteredUsd != null ? 'lg:grid-cols-4' : 'lg:grid-cols-4',
            )}
          >
            <SummaryCard
              label="Vendidas"
              usd={totals.totalUsd}
              bs={totals.totalBs}
              hint={`${totals.unitsSold} ud. · ${totals.count} venta${totals.count === 1 ? '' : 's'}`}
            />
            <SummaryCard
              label="Ganancia"
              usd={totals.profitUsd}
              bs={null}
              hint={
                totals.profitUnknownCount > 0
                  ? `${totals.profitUnknownCount} venta${totals.profitUnknownCount === 1 ? '' : 's'} sin costo`
                  : 'Precio − costo − gastos'
              }
              tone={totals.profitUsd != null && totals.profitUsd < 0 ? 'bad' : 'good'}
            />
            <SummaryCard
              label="Cobrado"
              usd={totals.collectedUsd}
              bs={totals.collectedBs}
              hint={`${totals.collectedCount} pago${totals.collectedCount === 1 ? '' : 's'} del período`}
            />
            <SummaryCard
              label="Saldo"
              usd={totals.balanceUsd}
              bs={totals.balanceBs}
              hint="Por cobrar de estas ventas"
              tone="warn"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard
              label="USD ingresados"
              usd={totals.usdCollected}
              bs={null}
              hint={`En caja del período ${formatUsd(totals.collectedUsdCash)}`}
            />
            <SummaryCard
              label="Bs ingresados"
              usd={null}
              bs={totals.bsCollected}
              hint={`En caja del período ${formatBs(totals.collectedBsCash)}`}
            />
            <SummaryCard
              label="USDT adquiridos"
              usd={null}
              bs={null}
              usdt={totals.usdtReceived}
              hint="Conversiones de estas ventas"
            />
            {filteredUsd != null ? (
              <SummaryCard
                label="Cobrado según filtro"
                usd={filteredUsd}
                bs={null}
                hint={filterLabel || 'Pagos filtrados'}
              />
            ) : (
              <SummaryCard
                label="Pagadas / abonadas / crédito"
                usd={byPay.PAGADA.totalUsd}
                bs={null}
                hint={`${byPay.PAGADA.count} pagadas · ${byPay.ABONADA.count} abonadas · ${byPay.CREDITO.count} a crédito`}
              />
            )}
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={6} />
      ) : !report || report.sales.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No hay ventas en este período."
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
            <table className="w-full min-w-[60rem] text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="w-8 px-2 py-2" />
                  <th className="px-3 py-2 font-medium">Fecha</th>
                  <th className="px-3 py-2 font-medium">Cliente</th>
                  <th className="px-3 py-2 font-medium">Ítems</th>
                  <th className="px-3 py-2 text-right font-medium">Total</th>
                  <th className="px-3 py-2 text-right font-medium">Ganancia</th>
                  <th className="px-3 py-2 text-right font-medium">Cobrado</th>
                  {filteredUsd != null && (
                    <th className="px-3 py-2 text-right font-medium">Cobrado filtro</th>
                  )}
                  <th className="px-3 py-2 text-right font-medium">Saldo</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="px-3 py-2 font-medium">Entrega</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {report.sales.map((sale) => {
                  const open = openSaleId === sale.id
                  return (
                    <Fragment key={sale.id}>
                      <tr className="hover:bg-gray-50">
                        <td className="px-2 py-2">
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-label={open ? 'Ocultar divisas' : 'Ver divisas de la venta'}
                            className="rounded p-0.5 text-gray-500 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
                            onClick={() => setOpenSaleId(open ? null : sale.id)}
                          >
                            {open ? (
                              <ChevronDown className="size-4" />
                            ) : (
                              <ChevronRight className="size-4" />
                            )}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                          <Link
                            href={`/ventas/${sale.id}`}
                            className="hover:text-violet-700 hover:underline"
                          >
                            {formatDateTime(sale.createdAt)}
                          </Link>
                        </td>
                        <td className="px-3 py-2 text-gray-900">{sale.customerName}</td>
                        <td className="px-3 py-2">
                          <SaleItemsPopover
                            items={sale.items.map((it, idx) => ({
                              id: `${sale.id}-${idx}`,
                              quantity: it.quantity,
                              productName: it.productName,
                              variantName: it.variantName,
                              subtotalUsd: it.subtotalUsd,
                            }))}
                          />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-gray-900">
                          {formatUsd(sale.totalUsd)}
                        </td>
                        <td
                          className={cn(
                            'whitespace-nowrap px-3 py-2 text-right tabular-nums',
                            sale.profitUsd == null
                              ? 'text-gray-400'
                              : sale.profitUsd >= 0
                                ? 'text-green-700'
                                : 'text-red-600',
                          )}
                        >
                          {sale.status === 'ANULADA' || sale.profitUsd == null
                            ? '—'
                            : formatUsd(sale.profitUsd)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-green-700">
                          {formatUsd(sale.collectedUsd)}
                        </td>
                        {filteredUsd != null && (
                          <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-violet-700">
                            {formatUsd(sale.collectedFilteredUsd ?? 0)}
                          </td>
                        )}
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-amber-800">
                          {sale.status === 'ANULADA' ? '—' : formatUsd(sale.balanceUsd)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          <CobroBadge sale={sale} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                          {sale.status === 'ANULADA'
                            ? '—'
                            : DELIVERY_LABEL[sale.deliveryStatus]}
                        </td>
                      </tr>
                      {open && (
                        <tr className="bg-gray-50">
                          <td colSpan={colCount} className="px-4 py-3">
                            <SaleFxDetail sale={sale} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
              {totals && (
                <tfoot className="border-t border-gray-200 bg-gray-50 font-medium">
                  <tr>
                    <td className="px-3 py-2 text-gray-600" colSpan={4}>
                      {totals.count} venta{totals.count === 1 ? '' : 's'}
                      {` · ${totals.unitsSold} ud.`}
                      {totals.voidedCount > 0
                        ? ` · ${totals.voidedCount} anulada${totals.voidedCount === 1 ? '' : 's'} (no suman)`
                        : ''}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatUsd(totals.totalUsd)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-green-700">
                      {totals.profitUsd != null ? formatUsd(totals.profitUsd) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-green-700">
                      {formatUsd(totals.collectedUsd)}
                    </td>
                    {filteredUsd != null && (
                      <td className="px-3 py-2 text-right tabular-nums text-violet-700">
                        {formatUsd(filteredUsd)}
                      </td>
                    )}
                    <td className="px-3 py-2 text-right tabular-nums text-amber-800">
                      {formatUsd(totals.balanceUsd)}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {creditSales.length > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-medium text-gray-900">
                A crédito
              </h2>
              <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                <table className="w-full min-w-[28rem] text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Fecha</th>
                      <th className="px-3 py-2 font-medium">Cliente</th>
                      <th className="px-3 py-2 font-medium">Cédula</th>
                      <th className="px-3 py-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {creditSales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-gray-50">
                        <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                          <Link
                            href={`/ventas/${sale.id}`}
                            className="hover:text-violet-700 hover:underline"
                          >
                            {formatDateTime(sale.createdAt)}
                          </Link>
                        </td>
                        <td className="px-3 py-2 text-gray-900">{sale.customerName}</td>
                        <td className="px-3 py-2 text-gray-600">
                          {sale.customerCedula ?? '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-amber-800">
                          {formatUsd(sale.totalUsd)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {report.byProduct.length > 0 && (
            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-medium text-gray-900">
                  Por producto
                </h2>
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <Switch
                    checked={splitVariants}
                    onCheckedChange={setSplitVariants}
                    aria-label="Separar variantes"
                  />
                  Separar variantes
                </label>
              </div>
              <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                <table className="w-full min-w-[36rem] text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Producto</th>
                      <th className="px-3 py-2 text-right font-medium">Unidades</th>
                      <th className="px-3 py-2 text-right font-medium">Restantes</th>
                      <th className="px-3 py-2 text-right font-medium">Facturado</th>
                      <th className="px-3 py-2 text-right font-medium">Ganancia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {productRows.map((row) => (
                      <tr key={`${row.productId}-${row.variantId ?? ''}`}>
                        <td className="px-3 py-2 text-gray-900">
                          {row.productName}
                          {row.variantName && (
                            <span className="text-gray-500"> · {row.variantName}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-gray-700">
                          {row.unitsSold}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-gray-700">
                          {row.remainingQty}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-gray-900">
                          {formatUsd(row.revenueUsd)}
                        </td>
                        <td
                          className={cn(
                            'px-3 py-2 text-right tabular-nums',
                            row.profitUsd == null
                              ? 'text-gray-400'
                              : row.profitUsd >= 0
                                ? 'text-green-700'
                                : 'text-red-600',
                          )}
                        >
                          {row.profitUsd != null ? formatUsd(row.profitUsd) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </PageContainer>
  )
}

function SaleFxDetail({ sale }: { sale: SalesReport['sales'][number] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
          Pagos
        </p>
        {sale.payments.length === 0 ? (
          <p className="text-sm text-gray-500">Sin pagos</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {sale.payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-3">
                <span className="text-gray-600">
                  {formatDateTime(p.paidAt)} · {PAYMENT_METHOD_META[p.method].label}
                </span>
                <span className="tabular-nums text-gray-900">
                  {p.currency === 'BS' ? formatBs(p.amount) : formatUsd(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
          Divisas de la venta
        </p>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
          <dt className="text-gray-500">USD ingresados</dt>
          <dd className="text-right tabular-nums">{formatUsd(sale.usdCollected)}</dd>
          <dt className="text-gray-500">Bs ingresados</dt>
          <dd className="text-right tabular-nums">{formatBs(sale.bsCollected)}</dd>
          <dt className="text-gray-500">Bs convertidos</dt>
          <dd className="text-right tabular-nums">{formatBs(sale.bsConverted)}</dd>
          <dt className="text-gray-500">Bs pendientes</dt>
          <dd className="text-right tabular-nums">{formatBs(sale.bsPending)}</dd>
          <dt className="text-gray-500">USDT adquiridos</dt>
          <dd className="text-right tabular-nums">{formatUsdt(sale.usdtReceived)}</dd>
          <dt className="text-gray-500">Ganancia</dt>
          <dd className="text-right tabular-nums">
            {sale.profitUsd != null ? formatUsd(sale.profitUsd) : '—'}
          </dd>
        </dl>
      </div>
    </div>
  )
}

function SummaryCard({
  label,
  usd,
  bs,
  usdt,
  hint,
  tone,
}: {
  label: string
  usd: number | null
  bs: number | null
  usdt?: number
  hint: string
  tone?: 'good' | 'bad' | 'warn'
}) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3">
      <p className="text-sm text-gray-500">{label}</p>
      <p
        className={cn(
          'mt-0.5 tabular-nums text-xl font-semibold',
          tone === 'good' && 'text-green-700',
          tone === 'bad' && 'text-red-600',
          tone === 'warn' && 'text-amber-800',
          !tone && 'text-gray-900',
        )}
      >
        {usdt != null
          ? formatUsdt(usdt)
          : usd != null
            ? formatUsd(usd)
            : bs != null
              ? formatBs(bs)
              : '—'}
      </p>
      {usd != null && bs != null && (
        <p className="tabular-nums text-xs text-gray-500">{formatBs(bs)}</p>
      )}
      <p className="mt-0.5 text-xs text-gray-400">{hint}</p>
    </div>
  )
}
