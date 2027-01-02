import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SoftBreaks } from './SoftBreaks'

const html = (text: string) => render(<SoftBreaks text={text} />).container.innerHTML

describe('SoftBreaks', () => {
  it('lets joined words wrap after the sign', () => {
    expect(html('Routing Badan Usaha/Instansi/Lembaga')).toBe(
      'Routing Badan Usaha/<wbr>Instansi/<wbr>Lembaga',
    )
    expect(html('Status REGION_MISMATCH')).toBe('Status REGION_<wbr>MISMATCH')
  })

  it('leaves every other text alone', () => {
    for (const text of ['Fase 1', 'tautan pendek (…/K7QM)', '20 / 90', '']) {
      expect(html(text)).toBe(text)
    }
  })

  it('reads and is found as the same text', () => {
    render(
      <p>
        <SoftBreaks text="Kementerian/Lembaga" />
      </p>,
    )
    expect(screen.getByText('Kementerian/Lembaga')).toHaveTextContent(/^Kementerian\/Lembaga$/)
  })
})
