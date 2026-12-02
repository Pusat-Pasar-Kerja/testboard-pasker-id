import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'

// Multi-step user flows (type, save, navigate, refetch) need more than the 1s default; staff
// pages load on demand, which under a busy parallel run can take a few seconds.
configure({ asyncUtilTimeout: 8000 })

// Closing animations end at once, as with "Kurangi gerakan": a closed dialog is gone right away.
// Tests of the animations themselves remove this flag.
beforeEach(() => {
  document.documentElement.dataset.reduceMotion = 'on'
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
})
