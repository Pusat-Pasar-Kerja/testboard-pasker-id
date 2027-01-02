import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Tabs } from './Tabs'

const NAMES = ['Papan', 'Peserta', 'Kelompok', 'Skenario', 'Masukan', 'Tampilan Publik']

/** jsdom lays nothing out: every tab is 100 px wide in a bar that shows 300 px of them. */
function layOut() {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100)
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return [...(this.parentElement?.children ?? [])].indexOf(this) * 100
  })
}

function Page({ start }: { start: string }) {
  const [active, setActive] = useState(start)
  return (
    <Tabs
      label="Bagian UAT"
      active={active}
      onChange={setActive}
      tabs={NAMES.map((name) => ({ id: name, label: name, content: <p>Isi {name}</p> }))}
    />
  )
}

afterEach(() => vi.restoreAllMocks())

describe('Tabs on a phone', () => {
  it('opens with its tab in the middle of the bar, also when that tab is far to the right', () => {
    layOut()
    render(<Page start="Masukan" />)
    expect(screen.getByRole('tab', { name: 'Masukan' })).toHaveAttribute('aria-selected', 'true')
    // The tab runs from 400 to 500; the 300 px shown start at 300.
    expect(screen.getByRole('tablist').scrollLeft).toBe(300)
  })

  it('follows the tab a person chooses', async () => {
    layOut()
    render(<Page start="Masukan" />)
    await userEvent.click(screen.getByRole('tab', { name: 'Kelompok' }))
    expect(screen.getByText('Isi Kelompok')).toBeInTheDocument()
    expect(screen.getByRole('tablist').scrollLeft).toBe(100)
  })
})
