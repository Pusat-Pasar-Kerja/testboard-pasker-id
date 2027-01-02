import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { createI18n } from '../../i18n'
import { ConfirmDialog } from './Dialog'
import { TextField } from './Form'
import { FormDialog } from './FormDialog'
import { ToastProvider } from './Toast'

const show = (node: React.ReactNode) =>
  render(
    <I18nextProvider i18n={createI18n('id')}>
      <ToastProvider>{node}</ToastProvider>
    </I18nextProvider>,
  )

/** Two fields; the second is refused until it has something in it. */
function TwoFields({ onSaved }: { onSaved: () => void }) {
  const [name, setName] = useState('')
  const [tried, setTried] = useState(false)
  return (
    <FormDialog
      open
      title="Catat Fitur"
      submitLabel="Simpan"
      onSubmit={() => (name ? onSaved() : setTried(true))}
      onCancel={() => {}}
    >
      <TextField label="Kode" defaultValue="" />
      <TextField
        label="Nama"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={tried && !name ? 'Wajib diisi.' : undefined}
      />
    </FormDialog>
  )
}

describe('The frame of every dialog', () => {
  it('scrolls only the part between the title and the buttons', () => {
    show(
      <FormDialog open title="Judul" submitLabel="Simpan" onSubmit={() => {}} onCancel={() => {}}>
        <p>Isi yang panjang</p>
      </FormDialog>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Judul' })
    const body = dialog.querySelector<HTMLElement>('[data-dialog-body]')!
    expect(within(body).getByText('Isi yang panjang')).toBeInTheDocument()
    expect(within(body).queryByText('Judul')).toBeNull()
    expect(within(body).queryByRole('button')).toBeNull()
    expect(within(dialog).getByRole('button', { name: 'Simpan' })).toBeInTheDocument()
    expect(dialog).toHaveClass('max-h-full')
  })

  it('keeps the consequences of a question in the part that scrolls', () => {
    show(
      <ConfirmDialog
        open
        title="Hapus Fitur Ini?"
        body="Tiga skenario ikut dihapus."
        confirmLabel="Hapus"
        onConfirm={() => {}}
        onCancel={() => {}}
      />,
    )
    const dialog = screen.getByRole('alertdialog', { name: 'Hapus Fitur Ini?' })
    expect(dialog).toHaveAccessibleDescription('Tiga skenario ikut dihapus.')
    const body = dialog.querySelector<HTMLElement>('[data-dialog-body]')!
    expect(within(body).getByText('Tiga skenario ikut dihapus.')).toBeInTheDocument()
    expect(within(body).queryByRole('button')).toBeNull()
  })

  it('goes to the first refused field after the button, then leaves the cursor alone', async () => {
    const user = userEvent.setup()
    const saved = vi.fn()
    show(<TwoFields onSaved={saved} />)
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    const name = screen.getByLabelText(/^Nama/)
    expect(name).toHaveFocus()
    const code = screen.getByLabelText(/^Kode/)
    await user.type(code, 'LOKER')
    expect(code).toHaveFocus()
    expect(code).toHaveValue('LOKER')
    await user.type(name, 'Cari Loker')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    expect(saved).toHaveBeenCalledOnce()
  })
})
