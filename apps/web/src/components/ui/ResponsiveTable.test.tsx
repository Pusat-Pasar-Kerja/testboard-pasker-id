import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ResponsiveTable, type Column } from './ResponsiveTable'

interface Item {
  id: string
  code: string | null
  name: string
  note: string
}

// A Fitur without progress rows has no ID yet: its code cell shows a dash.
const ITEMS: Item[] = [
  { id: '1', code: null, name: 'Lapor Loker', note: 'Belum ada progres' },
  { id: '2', code: 'KH-DEV-002', name: 'Gig Workers', note: 'Sedang dikerjakan' },
]

function List({ linkColumn, withTools = false }: { linkColumn?: string; withTools?: boolean }) {
  const [picked, setPicked] = useState<string[]>([])
  const [pressed, setPressed] = useState(0)
  const columns: Column<Item>[] = [
    { key: 'code', header: 'ID', render: (row) => row.code ?? '–' },
    { key: 'name', header: 'Fitur', render: (row) => row.name },
    { key: 'note', header: 'Catatan', render: (row) => row.note },
    ...(withTools
      ? [
          {
            key: 'tools',
            header: 'Alat',
            render: (row: Item) => (
              <>
                <button type="button" onClick={() => setPressed((n) => n + 1)}>
                  Tandai {row.name}
                </button>
                {/* A dialog opened from the row lives outside the table, as ours do. */}
                {pressed > 0 && row.id === '2' && createPortal(<p>Isi dialog</p>, document.body)}
              </>
            ),
          },
        ]
      : []),
  ]
  return (
    <>
      <p>Ditandai {pressed} kali</p>
      <ResponsiveTable
        rows={ITEMS}
        columns={columns}
        rowKey={(row) => row.id}
        rowLink={(row) => `/fitur/${row.id}`}
        linkColumn={linkColumn}
        primary={(row) => ({ code: row.code ?? undefined, title: row.name })}
        cardFields={(row) => row.note}
        caption="Daftar Fitur"
        selection={{
          isSelected: (row) => picked.includes(row.id),
          onToggle: (row) =>
            setPicked((now) =>
              now.includes(row.id) ? now.filter((id) => id !== row.id) : [...now, row.id],
            ),
          onToggleAll: () =>
            setPicked((now) => (now.length === ITEMS.length ? [] : ITEMS.map((row) => row.id))),
          allSelected: picked.length === ITEMS.length,
          someSelected: picked.length > 0,
          rowLabel: (row) => `Pilih ${row.name}`,
          allLabel: 'Pilih Semua',
        }}
      />
    </>
  )
}

function setup(element: ReactElement) {
  const router = createMemoryRouter(
    [
      { path: '/', element },
      { path: '/fitur/:id', element: <p>Halaman Fitur</p> },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
  // Both the table and the phone cards are in the page; the table is what a laptop shows.
  return { router, user: userEvent.setup(), table: within(screen.getByRole('table')) }
}

describe('ResponsiveTable', () => {
  it('opens a row from anywhere on it, as its card does on a phone', async () => {
    const { router, user, table } = setup(<List linkColumn="name" />)
    await user.click(table.getByText('Sedang dikerjakan'))
    expect(router.state.location.pathname).toBe('/fitur/2')
  })

  it('makes the named column the link, also for a row without a code', async () => {
    const { router, user, table } = setup(<List linkColumn="name" />)
    expect(table.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Lapor Loker',
      'Gig Workers',
    ])
    expect(table.queryByRole('link', { name: 'KH-DEV-002' })).toBeNull()
    await user.click(table.getByRole('link', { name: 'Lapor Loker' }))
    expect(router.state.location.pathname).toBe('/fitur/1')
  })

  it('links the first column when no other is named', () => {
    const { table } = setup(<List />)
    expect(table.getAllByRole('link').map((link) => link.textContent)).toEqual(['–', 'KH-DEV-002'])
  })

  it('leaves the row’s own buttons and the selection on the page', async () => {
    const { router, user, table } = setup(<List linkColumn="name" withTools />)
    await user.click(table.getByRole('button', { name: 'Tandai Gig Workers' }))
    expect(screen.getByText('Ditandai 1 kali')).toBeInTheDocument()
    await user.click(screen.getByText('Isi dialog'))

    const box = table.getByRole('checkbox', { name: 'Pilih Lapor Loker' })
    await user.click(box)
    expect(box).toBeChecked()
    // A click that just misses the checkbox, on its cell, stays on the page too.
    await user.click(box.closest('td')!)
    expect(router.state.location.pathname).toBe('/')
  })

  it('leaves a Ctrl+click to the browser', async () => {
    const { router, user, table } = setup(<List linkColumn="name" />)
    await user.keyboard('{Control>}')
    await user.click(table.getByText('Sedang dikerjakan'))
    await user.keyboard('{/Control}')
    expect(router.state.location.pathname).toBe('/')
  })
})
