import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from '../../i18n'
import { BulkBar } from './BulkBar'

const root = document.documentElement
const room = () => root.style.getPropertyValue('--bulk-bar-room')

/** Two lists on one page, each with its own selection (a Fitur page has progress and scenarios). */
function TwoLists() {
  const [first, setFirst] = useState(2)
  const [second, setSecond] = useState(3)
  return (
    <I18nextProvider i18n={createI18n('id')}>
      <section aria-label="Progres">
        <BulkBar count={first} onClear={() => setFirst(0)} />
      </section>
      <section aria-label="Skenario">
        <BulkBar count={second} onClear={() => setSecond(0)} />
      </section>
    </I18nextProvider>
  )
}

afterEach(() => vi.restoreAllMocks())

describe('the selection bar on a phone', () => {
  it('gives the page as much room as the highest bar, until the last one closes', async () => {
    // jsdom lays nothing out: the bar of the first list is 120px high here, the other 214px.
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.closest('[aria-label="Skenario"]') ? 214 : 120
    })
    const user = userEvent.setup()
    render(<TwoLists />)
    expect(root).toHaveClass('bulk-bar-open')
    expect(room()).toBe('230px')

    const clear = () => screen.getAllByRole('button', { name: 'Batal Pilih' })
    await user.click(clear()[1]!)
    expect(root).toHaveClass('bulk-bar-open')
    expect(room()).toBe('136px')

    await user.click(clear()[0]!)
    expect(screen.queryByRole('button', { name: 'Batal Pilih' })).not.toBeInTheDocument()
    expect(root).not.toHaveClass('bulk-bar-open')
    expect(room()).toBe('')
  })
})
