'use client'

import { useEffect, useMemo, useState } from 'react'
import type { SaleTag, Tag } from '@/types'
import { useApi } from '@/hooks/useApi'
import { useMe } from '@/hooks/useMe'
import { notify } from '@/lib/toast'
import { TAG_COLORS } from '@/lib/ventas/tags'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TagChip, TagColorSwatches } from '@/components/ventas/TagChip'

type Props = {
  value: string[]
  onChange: (ids: string[]) => void
  /** Etiquetas ya asignadas, para pintar el chip antes de que cargue el catálogo. */
  selectedTags?: SaleTag[]
  disabled?: boolean
}

/** Chips de la venta + agregar. El admin puede crear una etiqueta sin salir. */
export function SaleTagPicker({ value, onChange, selectedTags, disabled }: Props) {
  const api = useApi()
  const { me } = useMe()
  const admin = me?.role === 'ADMIN'
  const [tags, setTags] = useState<Tag[]>([])
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(TAG_COLORS[0].hex)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .getTags()
      .then((rows) => {
        if (!cancelled) setTags(rows)
      })
      .catch(() => {
        if (!cancelled) setTags([])
      })
    return () => {
      cancelled = true
    }
  }, [api])

  const byId = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags])
  const known = useMemo(() => {
    const map = new Map<string, SaleTag>()
    for (const tag of selectedTags ?? []) map.set(tag.id, tag)
    for (const [id, tag] of byId) map.set(id, tag)
    return map
  }, [byId, selectedTags])
  const selected = value.map((id) => known.get(id)).filter((t): t is SaleTag => Boolean(t))
  const available = tags.filter((t) => t.active && !value.includes(t.id))

  async function create() {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Escribe un nombre')
      return
    }
    setCreating(true)
    setError(null)
    try {
      const tag = await api.createTag({ name: trimmed, color })
      setTags((prev) => [...prev.filter((t) => t.id !== tag.id), tag])
      setName('')
      onChange([...value, tag.id])
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo crear la etiqueta'
      setError(message)
      notify.error(message)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {selected.map((tag) => (
          <TagChip
            key={tag.id}
            tag={tag}
            onRemove={disabled ? undefined : () => onChange(value.filter((id) => id !== tag.id))}
          />
        ))}
        {selected.length === 0 && (
          <span className="text-xs text-gray-500">Sin etiquetas</span>
        )}
      </div>
      <select
        aria-label="Agregar etiqueta"
        disabled={disabled || available.length === 0}
        value=""
        className="h-9 max-w-full rounded-md border border-gray-200 bg-white px-2 text-sm focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-50"
        onChange={(e) => {
          const id = e.target.value
          if (id) onChange([...value, id])
        }}
      >
        <option value="">
          {available.length === 0 ? 'No hay más etiquetas' : 'Agregar etiqueta'}
        </option>
        {available.map((tag) => (
          <option key={tag.id} value={tag.id}>
            {tag.name}
          </option>
        ))}
      </select>
      {admin && (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={name}
            disabled={disabled || creating}
            placeholder="Nueva etiqueta"
            aria-label="Nombre de la etiqueta"
            className="h-8 max-w-48"
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void create()
              }
            }}
          />
          <TagColorSwatches value={color} onChange={setColor} />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || creating || !name.trim()}
            onClick={() => void create()}
          >
            {creating ? 'Creando…' : 'Crear'}
          </Button>
        </div>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
