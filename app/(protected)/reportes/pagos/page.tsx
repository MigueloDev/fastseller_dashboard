'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Download, Wallet } from 'lucide-react'
import type { PaymentCurrency, PaymentsReport, PaymentsReportRow } from '@/types'
import { useApi } from '@/hooks/useApi'
import { Button } from '@/components/ui/button'
import { PageContainer } from '@/components/ui/page-header'
import { SelectCombobox, type ComboboxItem } from '@/components/ui/select-combobox'
import { TableSkeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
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

const METHOD_ITEMS: ComboboxItem[] = PAYMENT_METHODS.map((m) => ({
  value: m,
  label: PAYMENT_METHOD_META[m].label,
}))

function formatAmount(amount: number, currency: PaymentCurrency) {
  return currency === 'BS' ? formatBs(amount) : formatUsd(amount)
}

function formatRate(rate: number) {
  return rate.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
}

function formatUsdt(amount: number) {
  return `${amount.toLocaleString('es-VE', { maximumFractionDigits: 6 })} USDT`
}

function shortId(id: string) {
  return `#${id.slice(-8)}`
}

export default function ReportePagosPage() {
  const api = useApi()
  const [range, setRange] = useState<RangeState>(DEFAULT_RANGE)
  const [methods, setMethods] = useState<string[]>([])
  const [report, setReport] = useState<PaymentsReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const data = await api.getPaymentsReport({
          ...rangeQuery(range),
          method: methods.length > 0 ? methods.join(',') : undefined,
        })
        if (!ignore) setReport(data)
      } catch (err) {
        if (!ignore) {
          setReport(null)
          setError(err instanceof Error ? err.message : 'No se pudo cargar el reporte.')
        }
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    void load()
    return () => {
      ignore = true
    }
  }, [api, range, methods])

  const purchases = report?.purchases ?? []
  const sales = new Map<string, { payments: PaymentsReportRow[]; purchaseIds: string[] }>()
  for (const payment of report?.payments ?? []) {
    const sale = sales.get(payment.saleId) ?? { payments: [], purchaseIds: [] }
    sale.payments.push(payment)
    sales.set(payment.saleId, sale)
  }
  for (const purchase of purchases) {
    for (const allocation of purchase.allocations) {
      sales.get(allocation.saleId)?.purchaseIds.push(purchase.id)
    }
  }

  function exportCsv() {
    if (!report || report.payments.length === 0) return
    let csv = toCsv(
      ['Método', 'Moneda', 'Pagos', 'Monto', 'Equivalente USD'],
      report.byMethod.map((row) => [
        PAYMENT_METHOD_META[row.method].label,
        row.currency,
        row.count,
        row.amount.toFixed(2),
        row.amountUsd.toFixed(2),
      ]),
    )
    csv += `\r\n\r\nDetalle\r\n${toCsv(
      ['Fecha', 'Venta', 'Cliente', 'Cédula', 'Método', 'Moneda', 'Monto', 'USD', 'Tasa', 'Cuenta', 'Agente'],
      report.payments.map((p) => [
        csvDateTime(p.paidAt),
        p.saleId,
        p.customerName,
        p.customerCedula ?? '',
        PAYMENT_METHOD_META[p.method].label,
        p.currency,
        p.amount.toFixed(2),
        p.amountUsd.toFixed(2),
        p.rateUsed ?? '',
        p.accountAlias ?? '',
        p.agentName ?? '',
      ]),
    )}`
    if (purchases.length > 0) {
      csv += `\r\n\r\nCompras de divisas\r\n${toCsv(
        ['Compra', 'Fecha', 'Tasa Bs/USDT', 'Bs de la compra', 'USDT de la compra'],
        purchases.map((p) => [
          p.id,
          csvDateTime(p.purchasedAt),
          p.binanceRate,
          p.bsSpent.toFixed(2),
          p.usdtReceived.toFixed(6),
        ]),
      )}`
      csv += `\r\n\r\nAtribución de compras por venta\r\n${toCsv(
        ['Compra', 'Venta', 'Bs convertidos de la venta', 'USDT atribuidos a la venta'],
        purchases.flatMap((p) => p.allocations.map((a) => [
          p.id,
          a.saleId,
          a.bsSpent.toFixed(2),
          a.usdtReceived.toFixed(6),
        ])),
      )}`
    }
    downloadCsv(`pagos_${rangeLabel(range)}`, csv)
  }

  return (
    <PageContainer wide>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ReportRange value={range} onChange={setRange} />
        <div className="flex flex-wrap items-center gap-2">
          <SelectCombobox
            multiple
            className="w-48"
            items={METHOD_ITEMS}
            value={methods}
            onChange={setMethods}
            placeholder="Todo método"
            aria-label="Filtrar por método de pago"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={loading || !report || report.payments.length === 0}
          >
            <Download className="size-4" />
            CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : !report || report.payments.length === 0 ? (
        <EmptyState icon={Wallet} title="No hay pagos en este período." />
      ) : (
        <>
          <section>
            <h2 className="mb-2 text-lg font-medium text-gray-900">
              Por tipo de pago
            </h2>
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
              <table className="w-full min-w-[28rem] text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Método</th>
                    <th className="px-3 py-2 text-right font-medium">Pagos</th>
                    <th className="px-3 py-2 text-right font-medium">Monto</th>
                    <th className="px-3 py-2 text-right font-medium">Equivalente USD</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {report.byMethod.map((row) => (
                    <tr key={row.method}>
                      <td className="px-3 py-2 text-gray-900">
                        {PAYMENT_METHOD_META[row.method].label}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700">
                        {row.count}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-gray-900">
                        {formatAmount(row.amount, row.currency)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-green-700">
                        {formatUsd(row.amountUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-gray-200 bg-gray-50 font-medium">
                  <tr>
                    <td className="px-3 py-2 text-gray-600">Total</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {report.totals.count}
                    </td>
                    <td />
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-green-700">
                      {formatUsd(report.totals.amountUsd)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <section>
            <h2 className="mb-2 text-lg font-medium text-gray-900">Pagos por venta</h2>
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
              <table className="w-full min-w-3xl text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Fecha de cobro</th>
                    <th className="px-3 py-2 font-medium">Método</th>
                    <th className="px-3 py-2 text-right font-medium">Monto recibido</th>
                    <th className="px-3 py-2 text-right font-medium">Tasa de cobro (Bs/USD)</th>
                    <th className="px-3 py-2 text-right font-medium">Equivalente USD</th>
                    <th className="px-3 py-2 font-medium">Cuenta</th>
                  </tr>
                </thead>
                {[...sales].map(([saleId, { payments, purchaseIds }]) => (
                  <tbody key={saleId} className="divide-y divide-gray-100">
                    <tr className="border-t border-gray-200 bg-gray-50">
                      <th scope="rowgroup" colSpan={6} className="px-3 py-2 text-left font-medium">
                        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                          <Link href={`/ventas/${saleId}`} className="text-violet-700 underline underline-offset-2">
                            {payments[0].customerName} · Venta {shortId(saleId)}
                          </Link>
                          {payments.some((p) => p.currency === 'BS') && (
                            <span className="text-xs text-gray-600">
                              {purchaseIds.length > 0 ? (
                                <>
                                  Compras de la venta{' '}
                                  {purchaseIds.map((id) => (
                                    <a key={id} href={`#compra-${id}`} className="mr-2 text-violet-700 underline underline-offset-2">
                                      {shortId(id)}
                                    </a>
                                  ))}
                                </>
                              ) : 'Sin compra de divisas vinculada'}
                            </span>
                          )}
                        </div>
                      </th>
                    </tr>
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-gray-50">
                        <td className="whitespace-nowrap px-3 py-2 text-gray-600">{formatDateTime(p.paidAt)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                          {PAYMENT_METHOD_META[p.method].label}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                          {formatAmount(p.amount, p.currency)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                          {p.currency === 'BS' && p.rateUsed != null ? formatRate(p.rateUsed) : '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-green-700">
                          {formatUsd(p.amountUsd)}
                        </td>
                        <td className="px-3 py-2 text-gray-600">{p.accountAlias ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </section>
          {purchases.length > 0 && (
            <section>
              <h2 className="mb-2 text-lg font-medium text-gray-900">Compras de divisas vinculadas</h2>
              <p className="mb-3 text-sm text-gray-600">
                El período se aplica a la fecha de cobro. Cada fila muestra la compra completa y la parte atribuida a cada venta del reporte.
              </p>
              <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                <table className="w-full min-w-3xl text-sm">
                  <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Compra</th>
                      <th className="px-3 py-2 text-right font-medium">Tasa (Bs/USDT)</th>
                      <th className="px-3 py-2 text-right font-medium">Bs de la compra</th>
                      <th className="px-3 py-2 text-right font-medium">USDT de la compra</th>
                      <th className="px-3 py-2 font-medium">Atribución por venta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {purchases.map((p) => (
                      <tr key={p.id} id={`compra-${p.id}`} className="align-top target:bg-violet-50">
                        <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium">
                          {shortId(p.id)}
                          <span className="block text-xs font-normal text-gray-600">{formatDateTime(p.purchasedAt)}</span>
                        </th>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatRate(p.binanceRate)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatBs(p.bsSpent)}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{formatUsdt(p.usdtReceived)}</td>
                        <td className="px-3 py-2">
                          <ul className="space-y-1">
                            {p.allocations.map((a) => (
                              <li key={a.saleId}>
                                <Link href={`/ventas/${a.saleId}`} className="text-violet-700 underline underline-offset-2">
                                  Venta {shortId(a.saleId)}
                                </Link>
                                <span className="ml-2 whitespace-nowrap tabular-nums">
                                  {formatBs(a.bsSpent)} · {formatUsdt(a.usdtReceived)}
                                </span>
                              </li>
                            ))}
                          </ul>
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
