'use client'

import { X } from 'lucide-react'
import type { SaleTag } from '@/types'
import { TAG_COLORS, tagColor, tagTextColor } from '@/lib/ventas/tags'

export function TagChip({
  tag,
  onRemove,
}: {
  tag: Pick<SaleTag, 'name' | 'color'>
  onRemove?: () => void
}) {
  const bg = tagColor(tag.color)
  return (
    <span
      className="inline-flex h-5 max-w-full items-center gap-1 rounded-md px-1.5 text-xs font-medium"
      style={{ backgroundColor: bg, color: tagTextColor(bg) }}
    >
      <span className="truncate">{tag.name}</span>
      {onRemove && (
        <button
          type="button"
          aria-label={`Quitar ${tag.name}`}
          className="rounded-sm hover:opacity-70 focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:outline-none"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
        >
          <X className="size-3" />
        </button>
      )}
    </span>
  )
}

export function TagColorSwatches({
  value,
  onChange,
}: {
  value: string
  onChange: (hex: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Color">
      {TAG_COLORS.map(({ name, hex }) => (
        <button
          key={hex}
          type="button"
          role="radio"
          aria-checked={value === hex}
          aria-label={name}
          className="size-5 rounded-full focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:outline-none"
          style={{
            backgroundColor: hex,
            boxShadow: value === hex ? '0 0 0 2px white, 0 0 0 4px #111827' : undefined,
          }}
          onClick={() => onChange(hex)}
        />
      ))}
    </div>
  )
}
