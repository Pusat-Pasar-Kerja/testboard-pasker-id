import { act, render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ScrollToTop } from './ScrollToTop'

function setup() {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const page = (
    <>
      <ScrollToTop />
      <p>Halaman</p>
    </>
  )
  const router = createMemoryRouter(
    [
      { path: '/skenario', element: page },
      { path: '/skenario/:id', element: page },
    ],
    { initialEntries: ['/skenario'] },
  )
  render(<RouterProvider router={router} />)
  scrollTo.mockClear()
  return { router, scrollTo }
}

describe('ScrollToTop', () => {
  afterEach(() => vi.restoreAllMocks())

  it('starts a new page at the top', async () => {
    const { router, scrollTo } = setup()
    await act(() => router.navigate('/skenario/27'))
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
  })

  it('keeps the place when only a tab or a filter changes', async () => {
    const { router, scrollTo } = setup()
    await act(() => router.navigate('/skenario?tab=results'))
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('leaves "Back" and #parts to the browser', async () => {
    const { router, scrollTo } = setup()
    await act(() => router.navigate('/skenario/27#hasil'))
    await act(() => router.navigate(-1))
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
