import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { FOCUSABLE } from '../../hooks/use-focus-trap'
import { useExitRef } from './exit'

const WIDTH = { narrow: 'max-w-md', normal: 'max-w-lg', wide: 'max-w-2xl' } as const

/** The part of a dialog that holds its scrolling body and its buttons (a form, a tab panel). */
export const DIALOG_COLUMN = 'flex min-h-0 flex-col short:block'

/**
 * The frame of every pop-up (v1.14.0). It is never taller than the screen and keeps the same
 * margin above and below. Build it from DialogHead, DialogBody and DialogFoot: the title and the
 * buttons always stay in view, and only the part between them scrolls, with one scrollbar.
 *
 * It is drawn in <body>: an animated (transformed) page wrapper would otherwise become the
 * containing block of `position: fixed` and the dialog would open off-screen.
 */
export function DialogFrame({
  panelRef,
  role = 'dialog',
  titleId,
  descriptionId,
  width = 'normal',
  onBackdrop,
  children,
}: {
  panelRef: RefObject<HTMLDivElement | null>
  role?: 'dialog' | 'alertdialog'
  titleId: string
  descriptionId?: string
  width?: keyof typeof WIDTH
  /** A press beside the dialog; left out while something is being saved. */
  onBackdrop?: () => void
  children: ReactNode
}) {
  const exitRef = useExitRef<HTMLDivElement>()
  return createPortal(
    <div ref={exitRef} className="fixed inset-0 z-50 flex justify-center p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 animate-fade-in bg-brand-900/45 backdrop-blur-[2px]"
        onClick={onBackdrop}
      />
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className={`@container relative mt-auto flex max-h-full w-full flex-col sm:mb-auto ${WIDTH[width]} animate-pop-in rounded-2xl bg-surface shadow-lg short:block short:overflow-y-auto`}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** The title and what the dialog is about. */
export function DialogHead({
  className = 'pb-3',
  children,
}: {
  /** Room before the body: less for a question with one line of text. */
  className?: string
  children: ReactNode
}) {
  return <div className={`shrink-0 px-6 pt-6 ${className}`}>{children}</div>
}

/**
 * The part that scrolls when it does not fit. A thin line at its edge says there is more that
 * way. The content is always as wide as the title and the buttons: the scrollbar takes its room
 * from the margin on the right, so both sides stay even.
 */
export function DialogBody({
  className = '',
  children,
}: {
  className?: string
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const [more, setMore] = useState({ above: false, below: false, stop: false })
  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const read = () => {
      const above = element.scrollTop > 1
      const below = element.scrollTop + element.clientHeight < element.scrollHeight - 1
      // Text alone cannot take the focus: the area itself does, so the arrow keys scroll it.
      const stop = (above || below) && !element.querySelector(FOCUSABLE)
      setMore((old) =>
        old.above === above && old.below === below && old.stop === stop
          ? old
          : { above, below, stop },
      )
    }
    read()
    element.addEventListener('scroll', read, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(read)
    observer?.observe(element)
    if (element.firstElementChild) observer?.observe(element.firstElementChild)
    return () => {
      element.removeEventListener('scroll', read)
      observer?.disconnect()
    }
  }, [])
  return (
    <div
      ref={box}
      data-dialog-body=""
      tabIndex={more.stop ? 0 : undefined}
      className={`min-h-0 overflow-y-auto overscroll-contain border-y py-1 pl-6 short:overflow-visible ${
        more.above ? 'border-t-line' : 'border-t-transparent'
      } ${more.below ? 'border-b-line' : 'border-b-transparent'}`}
    >
      <div className={`w-[calc(100cqw-3rem)] ${className}`}>{children}</div>
    </div>
  )
}

/** The buttons: side by side on the right, one under the other on a phone. */
export function DialogFoot({ children }: { children: ReactNode }) {
  return (
    <div className="flex shrink-0 flex-col-reverse gap-2 px-6 pt-5 pb-6 sm:flex-row sm:justify-end">
      {children}
    </div>
  )
}
