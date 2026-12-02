import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyA11y, DEFAULT_A11Y } from '../lib/a11y'
import { renderRoute } from '../test/render'

const root = document.documentElement

afterEach(() => applyA11y(DEFAULT_A11Y))

describe('accessibility bundle', () => {
  it('changes theme, text size and reading options from the top bar, and resets them', async () => {
    const user = userEvent.setup()
    renderRoute('/projects')
    await user.click(await screen.findByRole('button', { name: 'Aksesibilitas' }))
    const panel = await screen.findByRole('dialog', { name: 'Aksesibilitas' })

    await user.click(within(panel).getByRole('radio', { name: /Gelap/ }))
    expect(root.dataset.theme).toBe('dark')
    await user.click(within(panel).getByRole('radio', { name: 'Teks Paling Besar (140%)' }))
    expect(root.style.fontSize).toBe('140%')
    await user.click(within(panel).getByRole('switch', { name: /Huruf Mudah Dibaca/ }))
    expect(root.dataset.readable).toBe('on')

    await user.click(within(panel).getByRole('button', { name: 'Kembalikan seperti Semula' }))
    expect(root.dataset.theme).toBe('light')
    expect(root.style.fontSize).toBe('')
    expect(root.dataset.readable).toBeUndefined()
  })

  it('filters colours, shows a reading guide, a big cursor and hides images', async () => {
    const user = userEvent.setup()
    renderRoute('/projects')
    await user.click(await screen.findByRole('button', { name: 'Aksesibilitas' }))
    const panel = await screen.findByRole('dialog', { name: 'Aksesibilitas' })

    await user.click(within(panel).getByRole('radio', { name: 'Abu-Abu' }))
    expect(root.dataset.filter).toBe('grayscale')
    await user.click(within(panel).getByRole('switch', { name: /Kursor Besar/ }))
    expect(root.dataset.bigCursor).toBe('on')
    await user.click(within(panel).getByRole('switch', { name: /Sembunyikan Gambar/ }))
    expect(root.dataset.hideImages).toBe('on')

    await user.click(within(panel).getByRole('switch', { name: /Pemandu Baca/ }))
    const guide = screen.getByTestId('reading-guide')
    fireEvent.pointerMove(window, { clientY: 240 })
    await waitFor(() => expect(guide.style.transform).toBe('translateY(240px)'))

    await user.click(within(panel).getByRole('radio', { name: 'Warna Asli' }))
    expect(root.dataset.filter).toBeUndefined()
  })

  it('reads the page aloud and stops from the bar at the bottom', async () => {
    const user = userEvent.setup()
    const said: string[] = []
    vi.stubGlobal('speechSynthesis', {
      speak: (u: { text: string }) => said.push(u.text),
      cancel: vi.fn(),
      getVoices: () => [],
    })
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(public text: string) {}
      },
    )
    renderRoute('/projects')
    await screen.findByRole('heading', { name: 'Proyek' })
    await user.click(screen.getByRole('button', { name: 'Aksesibilitas' }))
    const panel = await screen.findByRole('dialog', { name: 'Aksesibilitas' })
    await user.click(within(panel).getByRole('button', { name: 'Bacakan Halaman Ini' }))

    expect(screen.queryByRole('dialog', { name: 'Aksesibilitas' })).not.toBeInTheDocument()
    expect(said.join(' ')).toContain('Proyek.')
    const bar = await screen.findByRole('status')
    expect(bar).toHaveTextContent('Sedang membacakan…')
    await user.click(within(bar).getByRole('button', { name: 'Berhenti Membacakan' }))
    expect(screen.queryByText('Sedang membacakan…')).not.toBeInTheDocument()
    vi.unstubAllGlobals()
  })

  it('is on the public pages and the sign-in page too', async () => {
    renderRoute('/publik')
    expect(await screen.findByRole('button', { name: 'Aksesibilitas' })).toBeInTheDocument()
  })
})
