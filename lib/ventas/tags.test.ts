import { describe, expect, it } from 'vitest'
import { tagColor, tagTextColor } from '@/lib/ventas/tags'

describe('tagColor', () => {
  it('cae a violeta si el color no es un hex de 6 dígitos', () => {
    expect(tagColor(null)).toBe('#7c3aed')
    expect(tagColor('red')).toBe('#7c3aed')
    expect(tagColor('#15803d')).toBe('#15803d')
  })

  it('elige texto claro sobre fondos oscuros', () => {
    expect(tagTextColor('#7c3aed')).toBe('#ffffff')
    expect(tagTextColor('#ffffff')).toBe('#111827')
  })
})
