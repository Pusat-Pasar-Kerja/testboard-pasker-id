import type { FileFailureReason } from '@testboard/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useDataSource } from '../../services/use-data-source'

export interface PickedPhoto {
  key: string
  name: string
  /** A picture shows a preview; a document shows its name. */
  isImage: boolean
  localUrl: string
  fileId: string | null
  /** Public form only: the proof the server gave for this file. */
  claim: string | null
  state: 'uploading' | 'checking' | 'ready' | 'failed'
  /** Why the server refused the file, when it said so. */
  reason: FileFailureReason | null
}

/** What an upload answers: the file taken, or why it was refused. */
export type PhotoUploaded =
  { id: string; processing_status: string; claim?: string } | { rejected: FileFailureReason }

/** Where the files go: the table's own upload, or the public report form. */
export interface PhotoTransport {
  upload: (file: File) => Promise<PhotoUploaded>
  status: (
    id: string,
    claim: string | null,
  ) => Promise<{ processing_status: string; scan_status: string }>
}

const POLL_MS = 1000
const MAX_POLLS = 60
const MAX_FILES = 10

/**
 * Photos and documents for Mode Mudah and the public report form: uploaded right away through
 * the normal evidence checks, then polled until they are ready to attach. Older phones and
 * slow venue Wi-Fi are expected, so every state is shown in words next to the file.
 */
export function usePhotoUploads(transport?: PhotoTransport, limit = MAX_FILES) {
  const ds = useDataSource()
  const [photos, setPhotos] = useState<PickedPhoto[]>([])
  const alive = useRef(true)
  const urls = useRef<string[]>([])
  const count = useRef(0)

  useEffect(() => {
    alive.current = true
    const created = urls.current
    return () => {
      alive.current = false
      for (const url of created) URL.revokeObjectURL(url)
    }
  }, [])

  const patch = (key: string, change: Partial<PickedPhoto>) =>
    setPhotos((list) => list.map((p) => (p.key === key ? { ...p, ...change } : p)))

  const add = useCallback(
    (files: FileList | File[]) => {
      const via: PhotoTransport = transport ?? {
        upload: async (file) => {
          const result = await ds.uploadWorkshopFile(file)
          const uploaded = result.files[0]
          if (uploaded) return { id: uploaded.id, processing_status: uploaded.processing_status }
          return { rejected: result.rejected[0]?.failure_reason ?? 'PROCESSING_ERROR' }
        },
        status: (id) => ds.getWorkshopFileStatus(id),
      }
      const room = Math.max(0, limit - count.current)
      for (const file of Array.from(files).slice(0, room)) {
        count.current += 1
        const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`
        const isImage = file.type.startsWith('image/')
        const localUrl = isImage ? URL.createObjectURL(file) : ''
        if (localUrl) urls.current.push(localUrl)
        setPhotos((list) => [
          ...list,
          {
            key,
            name: file.name,
            isImage,
            localUrl,
            fileId: null,
            claim: null,
            state: 'uploading',
            reason: null,
          },
        ])
        void (async () => {
          try {
            const uploaded = await via.upload(file)
            if ('rejected' in uploaded) {
              if (alive.current) patch(key, { state: 'failed', reason: uploaded.rejected })
              return
            }
            if (uploaded.processing_status === 'REJECTED') {
              if (alive.current) patch(key, { state: 'failed' })
              return
            }
            const claim = uploaded.claim ?? null
            if (alive.current) patch(key, { fileId: uploaded.id, claim, state: 'checking' })
            for (let i = 0; i < MAX_POLLS && alive.current; i += 1) {
              const status = await via.status(uploaded.id, claim)
              if (status.processing_status === 'READY' && status.scan_status === 'CLEAN') {
                if (alive.current) patch(key, { state: 'ready' })
                return
              }
              if (['REJECTED', 'FAILED'].includes(status.processing_status)) break
              await new Promise((resolve) => setTimeout(resolve, POLL_MS))
            }
            if (alive.current) patch(key, { state: 'failed' })
          } catch {
            if (alive.current) patch(key, { state: 'failed' })
          }
        })()
      }
    },
    [ds, limit, transport],
  )

  const ready = photos.filter((p) => p.state === 'ready' && p.fileId)
  return {
    photos,
    add,
    remove: (key: string) => {
      count.current = Math.max(0, count.current - 1)
      setPhotos((list) => list.filter((p) => p.key !== key))
    },
    clear: () => {
      count.current = 0
      setPhotos([])
    },
    busy: photos.some((p) => p.state === 'uploading' || p.state === 'checking'),
    full: photos.length >= limit,
    readyCount: ready.length,
    evidence: () => ready.map((p) => ({ file_id: p.fileId! })),
    /** Public form: each ready file with its proof. */
    claimed: () => ready.map((p) => ({ file_id: p.fileId!, claim: p.claim ?? '' })),
  }
}
