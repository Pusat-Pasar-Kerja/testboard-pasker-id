import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EXIT_MS, usePresence } from './use-presence'

function Panel({ open }: { open: boolean }) {
  const { mounted, closing } = usePresence(open)
  return mounted ? <div data-testid="panel">{closing ? 'closing' : 'open'}</div> : null
}

describe('closing animations', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.reduceMotion
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it('keeps a closing panel on screen until its animation has ended', () => {
    const { rerender } = render(<Panel open />)
    expect(screen.getByTestId('panel')).toHaveTextContent('open')
    rerender(<Panel open={false} />)
    expect(screen.getByTestId('panel')).toHaveTextContent('closing')
    act(() => vi.advanceTimersByTime(EXIT_MS))
    expect(screen.queryByTestId('panel')).not.toBeInTheDocument()
  })

  it('opens again at once when reopened while closing', () => {
    const { rerender } = render(<Panel open />)
    rerender(<Panel open={false} />)
    rerender(<Panel open />)
    act(() => vi.advanceTimersByTime(EXIT_MS))
    expect(screen.getByTestId('panel')).toHaveTextContent('open')
  })

  it('closes at once with "Kurangi gerakan"', () => {
    document.documentElement.dataset.reduceMotion = 'on'
    const { rerender } = render(<Panel open />)
    rerender(<Panel open={false} />)
    expect(screen.queryByTestId('panel')).not.toBeInTheDocument()
  })
})
