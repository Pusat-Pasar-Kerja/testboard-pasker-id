import { useEffect, useState } from 'react'

/** Closing animations last this long; keep in step with the *-out keyframes in styles.css. */
export const EXIT_MS = 180

/** "Kurangi gerakan" from the accessibility menu or from the device. */
export function motionReduced(): boolean {
  if (typeof document === 'undefined') return true
  if (document.documentElement.dataset.reduceMotion === 'on') return true
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false
}

/**
 * Keeps a panel, dialog, menu or message on screen until its closing animation has ended
 * (QUALITY.md: everything animates in and out). `closing` is true during that time, to switch
 * to the closing animation. With reduced motion it disappears at once.
 */
export function usePresence(open: boolean, ms = EXIT_MS): { mounted: boolean; closing: boolean } {
  const [shown, setShown] = useState(open)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setShown(true)
  }
  const instant = !open && shown && motionReduced()
  useEffect(() => {
    if (open || !shown) return
    const timer = window.setTimeout(() => setShown(false), instant ? 0 : ms)
    return () => window.clearTimeout(timer)
  }, [open, shown, instant, ms])
  const mounted = open || (shown && !instant)
  return { mounted, closing: mounted && !open }
}
