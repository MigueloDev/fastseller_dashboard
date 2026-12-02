'use client'

import { useEffect, useState } from 'react'
import type { Tag } from '@/types'
import { useApi } from '@/hooks/useApi'
import { notify } from '@/lib/toast'
import { TAG_COLORS, tagColor } from '@/lib/ventas/tags'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { TagChip, TagColorSwatches } from '@/components/ventas/TagChip'

type Draft = { id: string; name: string; color: string }

export function TagCatalogDialog({
  open,
  onOpenChange,
  onChanged,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onChanged: () => void
}) {
  const api = useApi()
  const [tags, setTags] = useState<Tag[]>([])
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(TAG_COLORS[0].hex)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      setDraft(null)
      setName('')
      setError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    api
      .getTags()
      .then((rows) => {
        if (!cancelled) setTags(rows)
      })
      .catch((err) => {
        if (!cancelled) {
          setTags([])
          setError(err instanceof Error ? err.message : 'No se pudieron cargar las etiquetas')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, api])

  function replace(tag: Tag) {
    setTags((prev) => prev.map((t) => (t.id === tag.id ? tag : t)))
    onChanged()
  }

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
      setTags((prev) => [...prev, tag])
      setName('')
      onChanged()
      notify.success('Etiqueta creada')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la etiqueta')
    } finally {
      setCreating(false)
    }
  }

  async function saveDraft() {
    if (!draft) return
    const trimmed = draft.name.trim()
    if (!trimmed) {
      setError('Escribe un nombre')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const tag = await api.updateTag(draft.id, { name: trimmed, color: draft.color })
      replace(tag)
      setDraft(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setSaving(false)
    }
  }

  async function setActive(tag: Tag, active: boolean) {
    setError(null)
    try {
      replace(await api.updateTag(tag.id, { active }))
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'No se pudo actualizar')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Etiquetas</DialogTitle>
          <DialogDescription>
            El nombre y el color se ven en las ventas. Si la desactivas, deja de salir en el filtro.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={name}
            placeholder="Nueva etiqueta"
            aria-label="Nombre de la etiqueta"
            className="h-8 min-w-32 flex-1"
            onChange={(e) => setName(e.target.value)}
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
            variant="primary"
            disabled={creating || !name.trim()}
            onClick={() => void create()}
          >
            {creating ? 'Creando…' : 'Crear'}
          </Button>
        </div>

        {loading ? (
          <Skeleton className="h-16 w-full" />
        ) : tags.length === 0 ? (
          <p className="text-sm text-gray-500">Aún no hay etiquetas.</p>
        ) : (
          <ul className="max-h-72 divide-y divide-gray-100 overflow-y-auto">
            {tags.map((tag) => (
              <li key={tag.id} className="flex items-center justify-between gap-2 py-2">
                <TagChip tag={{ ...tag, color: tagColor(tag.color) }} />
                <div className="flex shrink-0 items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-gray-500">
                    Activa
                    <Switch
                      size="sm"
                      checked={tag.active}
                      onCheckedChange={(next) => void setActive(tag, next)}
                    />
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setError(null)
                      setDraft({ id: tag.id, name: tag.name, color: tagColor(tag.color) })
                    }}
                  >
                    Editar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {draft && (
          <div className="space-y-2 rounded-lg border border-gray-200 p-3">
            <Input
              value={draft.name}
              aria-label="Nuevo nombre"
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <TagColorSwatches
              value={draft.color}
              onChange={(hex) => setDraft({ ...draft, color: hex })}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={saving || !draft.name.trim()}
                onClick={() => void saveDraft()}
              >
                {saving ? 'Guardando…' : 'Guardar'}
              </Button>
            </div>
          </div>
        )}

        {error && <p className="text-xs text-red-600">{error}</p>}
      </DialogContent>
    </Dialog>
  )
}
