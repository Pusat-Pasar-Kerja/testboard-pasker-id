import { CODE_LABELS } from '@testboard/shared'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { GUIDE_SHOTS } from '../components/guide/shots.gen'
import { createMockDataSource } from '../services/mock-data-source'
import { renderRoute } from '../test/render'

/** v1.10.0 (ADR 0029): the guide with pictures, Pengembangan, and "Memakai AI" after sign-in. */

/** Someone who has not signed in. */
const guest = () => ({
  ...createMockDataSource({ latencyMs: 0 }),
  getCurrentUser: async () => null,
})

const guidePictures = () =>
  screen.getAllByRole('img').filter((img) => img.getAttribute('src')?.includes('/panduan/'))

describe('the guide', () => {
  it('shows every picture with words, and Pengembangan, but no AI part to guests', async () => {
    renderRoute('/panduan', { dataSource: guest() })
    // The reader is known to be a guest once the header offers to sign in too (the other
    // "Masuk" link sits in the guide's sign-in part).
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Masuk' })).toHaveLength(2))

    expect(screen.getByRole('heading', { level: 2, name: 'Pengembangan' })).toBeInTheDocument()
    const toc = screen.getByRole('navigation', { name: 'Daftar Isi' })
    expect(within(toc).getByRole('link', { name: 'Pengembangan' })).toHaveAttribute(
      'href',
      '#pengembangan',
    )
    expect(within(toc).queryByRole('link', { name: 'Memakai AI' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Memakai AI' })).toBeNull()

    // Every picture once, in the reader's language, described, opening full size in a new tab.
    const pictures = guidePictures()
    expect(pictures.map((img) => img.getAttribute('src')).sort()).toEqual(
      Object.keys(GUIDE_SHOTS)
        .map((name) => `/panduan/id/${name}.webp`)
        .sort(),
    )
    for (const img of pictures) {
      expect(img.getAttribute('alt')?.length).toBeGreaterThan(20)
      expect(img).toHaveAttribute('loading', 'lazy')
      expect(img.closest('a')).toHaveAttribute('target', '_blank')
    }
    const card = screen.getByRole('img', { name: /^Kartu meja: pindai kode QR/ })
    expect(card.closest('a')).toHaveAccessibleName(/terbuka di tab baru/)
    // The pictures sit under the step they show.
    const step = screen.getByText('Pindai Kartu Meja').closest('li')
    expect(step).toContainElement(card)
  })

  // v1.14.0 (ADR 0033): the question everyone asks about the QR codes, answered first.
  it('says that a QR code needs no sign-in, and tells its three kinds apart', async () => {
    renderRoute('/panduan', { dataSource: guest() })
    const part = await screen.findByRole('region', { name: 'Cara Memakai QR dan Tautan' })
    const toc = screen.getByRole('navigation', { name: 'Daftar Isi' })
    expect(within(toc).getByRole('link', { name: 'Cara Memakai QR dan Tautan' })).toHaveAttribute(
      'href',
      '#qr',
    )

    const question = within(part).getByRole('heading', { name: 'Apakah peserta harus login?' })
    expect(question.nextElementSibling).toHaveTextContent(
      /^Tidak\. Peserta cukup memindai QR di kartu meja, memilih atau menulis namanya/,
    )

    for (const [name, where] of [
      ['Kartu Meja', 'UAT › Kelompok › Cetak Kartu'],
      ['Tautan UAT', 'UAT › Publik › Bagikan UAT'],
      ['Tautan Bug Reporting', 'Bug Reporting › Tampilan Publik › Bagikan Laporan Masalah'],
    ] as const) {
      const card = within(part).getByRole('heading', { level: 4, name }).closest('li')!
      expect(within(card).getByText('Perlu Login?').nextElementSibling).toHaveTextContent(
        /^Tidak\./,
      )
      expect(within(card).getByText(where)).toBeInTheDocument()
    }
    // The public never has to know what a Fase is.
    expect(within(part).getByText(/Fase tidak ditanyakan\.$/)).toBeInTheDocument()
  })

  it('opens at that answer from the public front page and from the Kelompok tab', async () => {
    renderRoute('/publik')
    expect(await screen.findByRole('link', { name: 'Cara Ikut Menguji' })).toHaveAttribute(
      'href',
      '/panduan#qr',
    )
    cleanup()

    const dataSource = createMockDataSource({ latencyMs: 0 })
    const uats = await dataSource.listUats('DEMO-KARIR')
    renderRoute(`/projects/DEMO-KARIR/uat/${uats[0]!.id}?tab=kelompok`, { dataSource })
    expect(await screen.findByRole('link', { name: 'Lihat Cara Memakai Kartu' })).toHaveAttribute(
      'href',
      '/panduan#qr',
    )
  })

  it('teaches signed-in people to use an AI chat app with prompts the import reads back', async () => {
    const user = userEvent.setup()
    renderRoute('/panduan')
    const part = await screen.findByRole('region', { name: 'Memakai AI' })
    const toc = screen.getByRole('navigation', { name: 'Daftar Isi' })
    expect(within(toc).getByRole('link', { name: 'Memakai AI' })).toHaveAttribute(
      'href',
      '#memakai-ai',
    )
    // Safety first. (No AI product is named: the release check searches every text for names.)
    expect(within(part).getByText(/Jangan pernah menempelkan data pribadi/)).toBeInTheDocument()

    const prompts = within(part).getAllByRole('article')
    expect(prompts.map((p) => within(p).getByRole('heading').textContent)).toEqual([
      'Menulis Skenario Uji',
      'Merapikan Laporan Masalah',
      'Meringkas Hasil UAT',
      'Mengisi Workbook Pengembangan',
    ])
    for (const box of within(part).getAllByRole('textbox')) {
      expect((box as HTMLTextAreaElement).value).not.toMatch(/\{\{|\}\}/)
    }

    const scenarios = prompts[0]!
    expect(
      // The Fase sit inside Pengembangan in the left menu (ADR 0031).
      within(scenarios).getByText(
        'Pengembangan › folder Fase › folder fitur › Unduh / Impor › Impor Skenario',
      ),
    ).toBeInTheDocument()
    await user.click(within(scenarios).getByRole('button', { name: 'Salin Perintah' }))
    expect(
      await screen.findByText('Perintah disalin. Tempel di aplikasi AI chat.'),
    ).toBeInTheDocument()
    const copied = await navigator.clipboard.readText()
    expect(copied).toContain(
      'Kode skenario, Judul, Aktor, Prasyarat, Langkah pengujian, Hasil yang diharapkan, ' +
        'Prioritas, Jenis pengujian, Kategori, Referensi kebutuhan, Status skenario',
    )
    expect(copied).toContain(Object.values(CODE_LABELS.casePriority.id).join(', '))
    expect(copied).toContain('Status skenario: Draf.')

    // The problem prompt uses the words of the form.
    const bug = (within(prompts[1]!).getByRole('textbox') as HTMLTextAreaElement).value
    expect(bug).toContain('Langkah untuk Mengulang:\nYang Seharusnya Terjadi:\nYang Terjadi:')
    // The summary asks to drop the columns with people's names first.
    expect(within(prompts[2]!).getByText(/Dilaporkan oleh dan Email pelapor/)).toBeInTheDocument()
  })

  it('keeps the AI part away from a table session', async () => {
    const dataSource = createMockDataSource({ latencyMs: 0 })
    await dataSource.joinWorkshop('246810')
    renderRoute('/panduan', { dataSource })
    expect(await screen.findByRole('link', { name: 'Kembali ke Meja' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Memakai AI' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Pengembangan' })).toBeInTheDocument()
  })

  it('speaks English, with English headers and pictures', async () => {
    const dataSource = createMockDataSource({ latencyMs: 0, locale: 'en' })
    renderRoute('/panduan', { dataSource, locale: 'en' })
    const part = await screen.findByRole('region', { name: 'Using AI' })
    const workbook = within(part).getByRole('article', {
      name: 'Filling In the Development Workbook',
    })
    const text = (within(workbook).getByRole('textbox') as HTMLTextAreaElement).value
    expect(text).toContain('ID, Phase, Module/Feature, Sprint/Release, Product Owner, Priority')
    expect(text).toContain('Current Stage, choose one: Backlog, Development, Production.')
    expect(
      within(workbook).getByText(
        'Development › Download / Import › Import the Development Workbook',
      ),
    ).toBeInTheDocument()
    expect(
      guidePictures().every((img) => img.getAttribute('src')?.startsWith('/panduan/en/')),
    ).toBe(true)
  })
})
