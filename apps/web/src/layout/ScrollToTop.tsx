import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * A new page starts at the top, like a normal website. Tabs and filters on the same page
 * (only the search part of the address changes) keep the reader's place, "Back" leaves the
 * browser's own position alone, and an address with #part jumps to that part instead.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const navigationType = useNavigationType()
  const shown = useRef<string | null>(null)
  useEffect(() => {
    const samePage = shown.current === pathname
    shown.current = pathname
    if (samePage || navigationType === 'POP' || hash) return
    window.scrollTo(0, 0)
  }, [pathname, hash, navigationType])
  return null
}
