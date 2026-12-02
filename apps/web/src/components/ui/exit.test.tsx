import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeDetails, useExitRef } from './exit'
import { EXIT_MS } from './use-presence'

function Box({ open }: { open: boolean }) {
  const ref = useExitRef<HTMLDivElement>()
  return (
    <section>
      {open && (
        <div ref={ref} id="kotak" className="animate-pop-in">
          <input name="nama" defaultValue="" />
          Pesan
        </div>
      )}
    </section>
  )
}

describe('closing copies', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.reduceMotion
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('leaves a still copy that plays the closing animation, then goes', () => {
    const { container, rerender } = render(<Box open />)
    const input = container.querySelector('input')!
    input.value = 'Bu Sri'
    rerender(<Box open={false} />)

    const copy = container.querySelector<HTMLElement>('[data-closing]')!
    expect(copy).toHaveTextContent('Pesan')
    expect(copy).toHaveAttribute('aria-hidden', 'true')
    expect(copy.inert).toBe(true)
    // Never found by id, never part of a form; what was typed stays visible.
    expect(container.querySelector('#kotak')).toBeNull()
    const copied = copy.querySelector('input')!
    expect(copied).not.toHaveAttribute('name')
    expect(copied).toBeDisabled()
    expect(copied.value).toBe('Bu Sri')

    act(() => vi.advanceTimersByTime(EXIT_MS))
    expect(container.querySelector('[data-closing]')).toBeNull()
  })

  it('leaves nothing behind with reduced motion', () => {
    document.documentElement.dataset.reduceMotion = 'on'
    const { container, rerender } = render(<Box open />)
    rerender(<Box open={false} />)
    expect(container.querySelector('[data-closing]')).toBeNull()
  })

  it('closes a menu after its closing animation', () => {
    const details = document.createElement('details')
    details.open = true
    closeDetails(details)
    expect(details.open).toBe(true)
    expect(details.dataset.closing).toBe('')
    act(() => vi.advanceTimersByTime(EXIT_MS))
    expect(details.open).toBe(false)
    expect(details.dataset.closing).toBeUndefined()
  })
})
