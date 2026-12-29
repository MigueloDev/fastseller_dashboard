'use client'

import type { SaleTag } from '@/types'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { TagChip } from '@/components/ventas/TagChip'

/** Una etiqueta visible; el resto en popover, sin crecer la fila. */
export function SaleTagsPreview({ tags }: { tags: SaleTag[] }) {
  if (tags.length === 0) return <span className="text-gray-300">—</span>
  const [first, ...rest] = tags
  return (
    <div className="flex items-center gap-1">
      <TagChip tag={first} />
      {rest.length > 0 && (
        <Popover>
          <PopoverTrigger
            openOnHover
            delay={150}
            closeDelay={100}
            onClick={(e) => e.stopPropagation()}
            aria-label={`${rest.length} etiquetas más`}
            className="inline-flex h-5 items-center rounded-md border border-gray-200 bg-white px-1.5 text-xs tabular-nums text-gray-600 hover:bg-gray-50"
          >
            +{rest.length}
          </PopoverTrigger>
          <PopoverContent
            className="w-56 p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="mb-1.5 px-1 text-xs font-medium text-gray-500">Etiquetas</p>
            <div className="flex flex-wrap gap-1">
              {tags.map((tag) => (
                <TagChip key={tag.id} tag={tag} />
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  )
}
