import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { expect } from 'vitest'
import type { DataSource } from '../services/data-source'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/** A small PNG the demo's file checks accept. */
export function pngFile(name = 'layar.png', size = 4000): File {
  return new File([new Uint8Array([...PNG_SIGNATURE, ...new Array<number>(size).fill(7)])], name, {
    type: 'image/png',
  })
}

/** The demo finishes checking a file a moment after it was sent. */
export const filesChecked = () => new Promise((resolve) => setTimeout(resolve, 150))

/** A photo sent from the public report form, ready to go with a report (with its proof). */
export async function publicReportFiles(source: DataSource, projectCode: string) {
  const { files } = await source.uploadPublicReportFile(projectCode, pngFile())
  await filesChecked()
  return files.map(({ file_id, claim }) => ({ file_id, claim }))
}

/** A ready photo uploaded by a team member, as an evidence reference for a result or problem. */
export async function teamProof(source: DataSource, projectCode: string) {
  const { files } = await source.uploadFile(projectCode, pngFile())
  await filesChecked()
  return { file_id: files[0]!.id }
}

/** A ready photo sent from a table card (Mode Mudah), as an evidence reference. */
export async function tableProof(source: DataSource) {
  const { files } = await source.uploadWorkshopFile(pngFile())
  await filesChecked()
  return { file_id: files[0]!.id }
}

/** Staff forms: attaches a screenshot and waits until the demo has checked it. */
export async function attachScreenshot(user: UserEvent, name = 'bukti.png') {
  await user.upload(screen.getByLabelText('Pilih File'), pngFile(name))
  await screen.findByText(/tanpa mengurangi ketajaman/)
}

/** Mode Mudah and the public form: picks a photo and waits until it shows as ready. */
export async function pickPhoto(user: UserEvent, area: HTMLElement = document.body) {
  const ready = () => within(area).queryAllByText('Siap').length
  const before = ready()
  await user.upload(within(area).getByLabelText('Pilih Gambar atau Berkas'), pngFile())
  await waitFor(() => expect(ready()).toBe(before + 1))
}
