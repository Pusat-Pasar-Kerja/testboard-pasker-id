import { useCallback } from 'react'
import { EXIT_MS, motionReduced } from './use-presence'

/**
 * Closing animations for things React removes at once (dialogs, drawers, menus, messages,
 * tab panels, pages). When the element goes, a still copy of it takes its place for EXIT_MS
 * and plays the opening animations backwards (styles.css, [data-closing]); the copy cannot be
 * clicked, focused or read by screen readers. Nothing happens with reduced motion.
 */
export function leaveCopy(element: HTMLElement, { overlay = false } = {}): void {
  const parent = element.parentNode
  if (!parent || !element.isConnected || motionReduced()) return
  const copy = element.cloneNode(true) as HTMLElement
  // What the reader saw: typed values and scroll positions.
  const before = [element, ...element.querySelectorAll<HTMLElement>('*')]
  const after = [copy, ...copy.querySelectorAll<HTMLElement>('*')]
  before.forEach((node, index) => {
    const twin = after[index]
    if (!twin) return
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      ;(twin as HTMLInputElement).value = node.value
    }
    if (node.scrollTop || node.scrollLeft) {
      twin.dataset.scrollTop = String(node.scrollTop)
      twin.dataset.scrollLeft = String(node.scrollLeft)
    }
  })
  if (overlay) {
    // A panel in the page flow fades out over its successor instead of pushing it down.
    Object.assign(copy.style, {
      position: 'absolute',
      top: `${element.offsetTop}px`,
      left: `${element.offsetLeft}px`,
      width: `${element.offsetWidth}px`,
      margin: '0',
    })
  }
  copy.dataset.closing = ''
  copy.setAttribute('aria-hidden', 'true')
  copy.inert = true
  // The copy must never be found by id, join a radio group or be sent with a form.
  for (const node of [copy, ...copy.querySelectorAll<HTMLElement>('[id], [name]')]) {
    node.removeAttribute('id')
    node.removeAttribute('name')
  }
  for (const control of copy.querySelectorAll<HTMLInputElement>(
    'input, select, textarea, button',
  )) {
    control.disabled = true
  }
  parent.insertBefore(copy, element.nextSibling)
  for (const node of [copy, ...copy.querySelectorAll<HTMLElement>('[data-scroll-top]')]) {
    node.scrollTop = Number(node.dataset.scrollTop ?? 0)
    node.scrollLeft = Number(node.dataset.scrollLeft ?? 0)
  }
  window.setTimeout(() => copy.remove(), EXIT_MS)
}

/** A ref for the outermost element of something that should animate out when it is removed. */
export function useExitRef<T extends HTMLElement>(options?: { overlay?: boolean }) {
  const overlay = options?.overlay ?? false
  return useCallback(
    (element: T | null) => {
      if (!element) return
      return () => leaveCopy(element, { overlay })
    },
    [overlay],
  )
}

/** Closes a <details> menu after its closing animation. */
export function closeDetails(details: HTMLDetailsElement | null | undefined): void {
  if (!details?.open || details.dataset.closing !== undefined) return
  if (motionReduced()) {
    details.open = false
    return
  }
  details.dataset.closing = ''
  window.setTimeout(() => {
    details.open = false
    delete details.dataset.closing
  }, EXIT_MS)
}

/**
 * Accordions (<details> without data-menu) close with the same animation as menus: a click
 * on the summary of an open one waits for the content to leave. Call once at start-up.
 */
export function startAccordionAnimations(): void {
  document.addEventListener('click', (event) => {
    const summary = (event.target as Element | null)?.closest('summary')
    const details = summary?.parentElement
    if (!(details instanceof HTMLDetailsElement) || details.hasAttribute('data-menu')) return
    if (!details.open || summary !== details.querySelector(':scope > summary')) return
    event.preventDefault()
    closeDetails(details)
  })
}
