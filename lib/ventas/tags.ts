export const TAG_COLORS = [
  { name: 'Violeta', hex: '#7c3aed' },
  { name: 'Azul', hex: '#2563eb' },
  { name: 'Verde', hex: '#15803d' },
  { name: 'Ámbar', hex: '#b45309' },
  { name: 'Rojo', hex: '#dc2626' },
  { name: 'Rosa', hex: '#db2777' },
  { name: 'Gris', hex: '#4b5563' },
  { name: 'Verde azulado', hex: '#0f766e' },
] as const

const HEX = /^#[0-9a-fA-F]{6}$/

export function tagColor(color: string | null | undefined): string {
  if (color && HEX.test(color)) return color
  return TAG_COLORS[0].hex
}

/** Texto blanco o casi negro según la luminosidad del fondo. */
export function tagTextColor(hex: string): '#111827' | '#ffffff' {
  const n = Number.parseInt(hex.slice(1), 16)
  const y = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000
  return y > 160 ? '#111827' : '#ffffff'
}
