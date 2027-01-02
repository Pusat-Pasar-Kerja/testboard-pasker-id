import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  A11Y_STORAGE_KEY,
  COLOR_FILTERS,
  DEFAULT_A11Y,
  LARGE_TEXT,
  TEXT_SIZES,
  THEMES,
  applyA11y,
  readA11y,
  setA11y,
} from './a11y'

const root = document.documentElement

afterEach(() => {
  window.localStorage.clear()
  applyA11y(DEFAULT_A11Y)
})

describe('accessibility settings', () => {
  it('applies size, theme and reading options to <html> and keeps them', () => {
    setA11y({
      size: 4,
      theme: 'contrast',
      filter: 'grayscale',
      spacing: true,
      readable: true,
      underline: true,
      guide: true,
      bigCursor: true,
      hideImages: true,
      reduceMotion: true,
    })
    expect(root.style.fontSize).toBe('140%')
    expect(root.dataset.theme).toBe('contrast')
    expect(root.dataset.spacing).toBe('on')
    expect(root.dataset.readable).toBe('on')
    expect(root.dataset.underline).toBe('on')
    expect(root.getAttribute('data-reduce-motion')).toBe('on')
    expect(root.getAttribute('data-filter')).toBe('grayscale')
    expect(root.getAttribute('data-big-cursor')).toBe('on')
    expect(root.getAttribute('data-hide-images')).toBe('on')
    expect(readA11y()).toMatchObject({
      size: 4,
      theme: 'contrast',
      filter: 'grayscale',
      readable: true,
      guide: true,
    })

    setA11y({ ...DEFAULT_A11Y })
    expect(root.style.fontSize).toBe('')
    expect(root.dataset.theme).toBe('light')
    expect(root.dataset.spacing).toBeUndefined()
    expect(root.dataset.filter).toBeUndefined()
    expect(root.dataset.bigCursor).toBeUndefined()
  })

  it('takes over the size chosen with the old A-/A/A+ buttons', () => {
    window.localStorage.setItem('tb.font-scale', '1.25')
    expect(readA11y()).toEqual({ ...DEFAULT_A11Y, size: 3 })
  })

  it('ignores damaged stored values', () => {
    window.localStorage.setItem(A11Y_STORAGE_KEY, '{"size":99,"theme":"neon","filter":"sepia"}')
    expect(readA11y()).toEqual(DEFAULT_A11Y)
  })

  it('is mirrored by the boot script that runs before the app (no white flash)', () => {
    const boot = readFileSync(resolve(process.cwd(), 'public/a11y-boot.js'), 'utf8')
    expect(boot).toContain(`'${A11Y_STORAGE_KEY}'`)
    expect(boot).toContain(`[${TEXT_SIZES.join(', ')}]`)
    expect(boot).toContain(`size >= ${LARGE_TEXT}`)
    for (const theme of THEMES) expect(boot).toContain(`'${theme}'`)
    for (const filter of COLOR_FILTERS.filter((f) => f !== 'none')) {
      expect(boot).toContain(`'${filter}'`)
    }
    for (const flag of [
      'filter',
      'large-text',
      'spacing',
      'readable',
      'underline',
      'big-cursor',
      'hide-images',
      'reduce-motion',
    ]) {
      expect(boot).toContain(`data-${flag}`)
    }
  })
})
