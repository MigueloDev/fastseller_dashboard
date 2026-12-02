'use client'

import { useState } from 'react'
import { Download, Link2 } from 'lucide-react'
import { useApi } from '@/hooks/useApi'
import { notify } from '@/lib/toast'
import { downloadBlob } from '@/lib/download'
import { Button } from '@/components/ui/button'

/** Comprobante para el cliente. Va aparte del contrato de apartado. */
export function ReceiptActions({ saleId }: { saleId: string }) {
  const api = useApi()
  const [busy, setBusy] = useState<'pdf' | 'link' | null>(null)

  async function download() {
    setBusy('pdf')
    try {
      const blob = await api.getSaleReceiptPdf(saleId)
      downloadBlob(`comprobante-${saleId}.pdf`, blob)
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Error descargando el comprobante')
    } finally {
      setBusy(null)
    }
  }

  async function copyLink() {
    setBusy('link')
    try {
      const { url } = await api.getSaleReceiptLink(saleId)
      await navigator.clipboard.writeText(url)
      notify.success('Enlace del comprobante copiado')
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Error copiando el enlace')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3">
      <div>
        <h2 className="text-lg font-medium text-gray-900">Comprobante para el cliente</h2>
        <p className="text-xs text-gray-500">PDF o enlace para enviar por WhatsApp</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void download()}>
          <Download className="mr-1 size-4" />
          {busy === 'pdf' ? 'Generando…' : 'Comprobante PDF'}
        </Button>
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void copyLink()}>
          <Link2 className="mr-1 size-4" />
          {busy === 'link' ? 'Copiando…' : 'Copiar enlace'}
        </Button>
      </div>
    </section>
  )
}
