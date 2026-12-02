import { Square, Volume2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { useA11y } from '../../lib/a11y'
import { stopSpeaking, useSpeaking } from '../../lib/speech'

/** "Pemandu baca": a soft band that follows the pointer, so the eye stays on one line. */
export function ReadingGuide() {
  const { settings } = useA11y()
  const band = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!settings.guide) return
    let frame = 0
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!band.current) return
        band.current.style.transform = `translateY(${event.clientY}px)`
        band.current.style.opacity = '1'
      })
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
    }
  }, [settings.guide])

  if (!settings.guide) return null
  return createPortal(
    <div
      ref={band}
      aria-hidden="true"
      data-testid="reading-guide"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] -mt-6 h-12 border-y-2 border-amber-600 bg-amber-300/15 opacity-0 transition-opacity"
    />,
    document.body,
  )
}

/** While a page is read aloud, a small bar to stop it from anywhere. */
export function ReadAloudBar() {
  const { t } = useTranslation()
  const speaking = useSpeaking()

  useEffect(() => {
    if (!speaking) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stopSpeaking()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [speaking])

  if (!speaking) return null
  return createPortal(
    <div
      role="status"
      className="fixed bottom-4 left-4 z-[65] flex animate-pop-in items-center gap-3 rounded-full border border-line bg-surface py-2 pr-2 pl-4 text-sm font-semibold text-ink shadow-lg"
    >
      <Volume2 aria-hidden="true" className="size-5 animate-soft-pulse text-brand-700" />
      {t('a11y.speech.speaking')}
      <button
        type="button"
        onClick={stopSpeaking}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-700 px-4 text-white hover:bg-brand-800"
      >
        <Square aria-hidden="true" className="size-4" />
        {t('a11y.speech.stop')}
      </button>
    </div>,
    document.body,
  )
}

/** Accessibility helpers above the page, next to the accessibility button. */
export function A11yLayer() {
  const { pathname } = useLocation()
  // Another page, or leaving the site's layout, stops the voice of the last page.
  useEffect(() => stopSpeaking, [pathname])
  return (
    <>
      <ReadingGuide />
      <ReadAloudBar />
    </>
  )
}
