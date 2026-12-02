import { PUBLIC_EVIDENCE_ACCEPT } from '@testboard/shared'
import { Camera, CircleAlert, FileText, ImagePlus, LoaderCircle, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { PickedPhoto, usePhotoUploads } from './use-photo-uploads'

/**
 * Photos and documents as evidence (Mode Mudah and the public report form): a camera button on
 * phones, a button for pictures or documents, and each file with its state in words. At least
 * one file is required for a problem or a "Tidak Sesuai" answer (owner's choice, 2 Dec 2026).
 * `compact` matches the ordinary form fields of the public page; Mode Mudah keeps large text.
 */
export function PhotoPicker({
  uploads,
  required = false,
  error,
  compact = false,
}: {
  uploads: ReturnType<typeof usePhotoUploads>
  required?: boolean
  /** Shown when the person tried to send without a ready file. */
  error?: string | null
  compact?: boolean
}) {
  const { t } = useTranslation()
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const id = useId()
  const showError = Boolean(error) && uploads.readyCount === 0
  const pick = (input: HTMLInputElement | null) => {
    if (input?.files?.length) uploads.add(input.files)
    if (input) input.value = ''
  }
  const stateText = (photo: PickedPhoto) =>
    photo.state === 'failed' && photo.reason
      ? t(`evidence.reason.${photo.reason}`)
      : t(`easy.photo.state.${photo.state}`)
  // Full width and stacked on a phone, side by side from a tablet up.
  const button = compact
    ? 'min-h-11 justify-center gap-2 rounded-lg px-4 text-sm font-semibold'
    : 'min-h-14 justify-center gap-2 rounded-xl px-5 text-lg font-semibold'
  const icon = compact ? 'size-5' : 'size-6'

  return (
    <div
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={[`${id}-hint`, showError ? `${id}-error` : ''].filter(Boolean).join(' ')}
    >
      <p
        id={`${id}-title`}
        className={compact ? 'mb-1 block text-sm font-medium' : 'text-lg font-semibold'}
      >
        {required ? t('easy.photo.titleRequired') : t('easy.photo.title')}
        {required && (
          <span aria-hidden="true" className="text-danger">
            {' '}
            *
          </span>
        )}
      </p>
      <p
        id={`${id}-hint`}
        className={compact ? 'text-xs text-ink-muted' : 'text-sm text-ink-muted'}
      >
        {required ? t('easy.photo.hintRequired') : t('easy.photo.hint')}
      </p>
      <div className={`flex flex-col gap-2 sm:flex-row sm:flex-wrap ${compact ? 'mt-2' : 'mt-3'}`}>
        {/* The camera opens straight away on phones; a computer only has the file chooser. */}
        <button
          type="button"
          disabled={uploads.full}
          onClick={() => camera.current?.click()}
          className={`hidden items-center border-2 border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100 disabled:opacity-50 pointer-coarse:inline-flex ${button}`}
        >
          <Camera aria-hidden="true" className={icon} />
          {t('easy.photo.camera')}
        </button>
        <button
          type="button"
          disabled={uploads.full}
          onClick={() => gallery.current?.click()}
          className={`inline-flex items-center border border-line-strong bg-surface hover:bg-neutral-soft disabled:opacity-50 ${button}`}
        >
          <ImagePlus aria-hidden="true" className={icon} />
          {t('easy.photo.gallery')}
        </button>
        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => pick(e.currentTarget)}
        />
        <input
          ref={gallery}
          type="file"
          accept={`image/*,${PUBLIC_EVIDENCE_ACCEPT}`}
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-label={t('easy.photo.gallery')}
          onChange={(e) => pick(e.currentTarget)}
        />
      </div>
      {showError && (
        <p
          id={`${id}-error`}
          role="alert"
          className={
            compact
              ? 'mt-1 flex items-center gap-1 text-xs font-medium text-danger'
              : 'mt-2 flex items-start gap-2 text-base font-semibold text-danger'
          }
        >
          <CircleAlert
            aria-hidden="true"
            className={compact ? 'size-3.5 shrink-0' : 'mt-0.5 size-5 shrink-0'}
          />
          {error}
        </p>
      )}
      {uploads.photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {uploads.photos.map((photo) => (
            <li key={photo.key} className="relative overflow-hidden rounded-xl border border-line">
              {photo.isImage ? (
                <img
                  src={photo.localUrl}
                  alt={photo.name}
                  className="aspect-square w-full object-cover"
                />
              ) : (
                // Room above for the remove button and below for the state, so the name stays readable.
                <div className="flex aspect-square w-full flex-col items-center justify-center gap-1.5 bg-neutral-soft px-3 pt-8 pb-9 text-center">
                  <FileText aria-hidden="true" className="size-9 shrink-0 text-brand-700" />
                  <span className="line-clamp-2 text-xs font-semibold wrap-anywhere">
                    {photo.name}
                  </span>
                </div>
              )}
              <span
                className={`absolute inset-x-0 bottom-0 flex items-center gap-1 px-2 py-1 text-xs font-semibold ${
                  photo.state === 'ready'
                    ? 'bg-success-soft text-success'
                    : photo.state === 'failed'
                      ? 'bg-danger-soft text-danger'
                      : 'bg-surface/90 text-ink'
                }`}
                role="status"
              >
                {photo.state === 'failed' ? (
                  <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
                ) : photo.state !== 'ready' ? (
                  <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 animate-spin" />
                ) : null}
                {stateText(photo)}
              </span>
              <button
                type="button"
                onClick={() => uploads.remove(photo.key)}
                className="absolute top-1 right-1 inline-flex size-9 items-center justify-center rounded-full bg-surface/90 text-ink shadow"
              >
                <X aria-hidden="true" className="size-5" />
                <span className="sr-only">{t('easy.photo.remove', { name: photo.name })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
