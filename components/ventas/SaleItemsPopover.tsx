'use client'

import { Package } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatUsd } from '@/lib/ventas/money'

export type SaleItemsPopoverItem = {
  id?: string
  quantity: number
  productName: string
  variantName?: string | null
  subtotalUsd?: number
}

export function SaleItemsPopover({ items }: { items: SaleItemsPopoverItem[] }) {
  if (items.length === 0) return null
  const units = items.reduce((n, i) => n + i.quantity, 0)
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        closeDelay={100}
        onClick={(e) => e.stopPropagation()}
        aria-label="Ver productos"
        className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-xs text-gray-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
      >
        <Package className="size-3.5" />
        <span className="tabular-nums">{units} uds</span>
      </PopoverTrigger>
      <PopoverContent
        className="w-72 max-h-72 overflow-auto p-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-gray-100 px-3 py-2">
          <p className="text-xs font-medium text-gray-900">Productos</p>
          <p className="text-xs text-gray-500">
            {items.length} línea{items.length === 1 ? '' : 's'} · {units} uds
          </p>
        </div>
        <ul className="divide-y divide-gray-100">
          {items.map((item, idx) => (
            <li key={item.id ?? `${item.productName}-${idx}`} className="flex items-start gap-2 px-3 py-2">
              <span className="mt-0.5 inline-flex min-w-7 justify-center rounded bg-violet-50 px-1 text-xs font-medium tabular-nums text-violet-700">
                {item.quantity}×
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-gray-900">{item.productName}</p>
                {item.variantName && (
                  <p className="truncate text-xs text-gray-500">{item.variantName}</p>
                )}
              </div>
              {item.subtotalUsd != null && (
                <span className="shrink-0 tabular-nums text-xs text-gray-600">
                  {formatUsd(item.subtotalUsd)}
                </span>
              )}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
