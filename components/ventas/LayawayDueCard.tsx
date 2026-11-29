'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { LayawayDueResponse } from '@/types'
import { useApi } from '@/hooks/useApi'
import { formatDate } from '@/lib/format'
import { formatUsd } from '@/lib/ventas/money'
import { layawayDueLabel } from '@/lib/ventas/layawayDue'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/ui/status-badge'

const WINDOWS = [3, 7, 15, 30] as const

export function LayawayDueCard() {
  const api = useApi()
  const [withinDays, setWithinDays] = useState<(typeof WINDOWS)[number]>(7)
  const [data, setData] = useState<LayawayDueResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .getLayawayDue(withinDays)
      .then((res) => {
        if (!cancelled) setData(res)
      })
      .catch((err) => {
        if (!cancelled) {
          setData(null)
          setError(err instanceof Error ? err.message : 'No se pudieron cargar las cuotas')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [api, withinDays])

  const overdue = data?.items.some((item) => item.overdue || item.status === 'VENCIDA')

  return (
    <div
      className={cn(
        'rounded-lg border bg-white p-4',
        overdue ? 'border-amber-300 bg-amber-50/40' : 'border-gray-200',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-medium text-gray-900">
          Cuotas de apartado
          {data && data.items.length > 0 && (
            <span className="ml-2 text-sm font-normal tabular-nums text-gray-500">
              {data.items.length}
            </span>
          )}
        </p>
        <label htmlFor="layaway-due-window" className="flex items-center gap-2 text-xs text-gray-500">
          Ventana
          <select
            id="layaway-due-window"
            value={withinDays}
            className="h-8 rounded-md border border-gray-200 bg-white px-2 text-sm text-gray-900 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:outline-none"
            onChange={(e) => setWithinDays(Number(e.target.value) as (typeof WINDOWS)[number])}
          >
            {WINDOWS.map((days) => (
              <option key={days} value={days}>
                {days} días
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : error ? (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      ) : !data || data.items.length === 0 ? (
        <p className="mt-1 text-sm text-gray-500">
          Sin cuotas vencidas ni en los próximos {withinDays} días.
        </p>
      ) : (
        <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto">
          {data.items.map((item) => {
            const badge = layawayDueLabel(item)
            return (
              <li key={`${item.saleId}-${item.rowIndex}`}>
                <Link
                  href={`/ventas/${item.saleId}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-md px-1 py-1.5 hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  <span className="truncate text-sm font-medium text-gray-900">
                    {item.customer.name}
                  </span>
                  <StatusBadge status={badge.status} label={badge.label} />
                  <span className="truncate text-xs text-gray-500">
                    {item.saleCode ?? 'Venta'} · {item.label} ·{' '}
                    <span className="tabular-nums">{formatDate(item.dueAt)}</span>
                  </span>
                  <span className="text-right text-sm tabular-nums text-amber-800">
                    {formatUsd(item.balanceUsd)}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
