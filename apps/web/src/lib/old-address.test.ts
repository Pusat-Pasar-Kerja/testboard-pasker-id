import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanBuildPath, leaveBuildFolder } from './old-address'

describe('the old build-folder address (v1.12.1)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', '/')
  })

  it('maps the address of the old redirect to the real page', () => {
    expect(cleanBuildPath('/testboard/apps/web/dist/panduan/', '/testboard/')).toBe(
      '/testboard/panduan',
    )
    expect(cleanBuildPath('/testboard/apps/web/dist/panduan', '/testboard/')).toBe(
      '/testboard/panduan',
    )
    expect(cleanBuildPath('/testboard/apps/web/dist/', '/testboard/')).toBe('/testboard/')
    expect(cleanBuildPath('/testboard/apps/web/dist', '/testboard')).toBe('/testboard/')
    expect(cleanBuildPath('/apps/web/dist//panduan/', '/')).toBe('/panduan')
  })

  it('leaves every other address alone', () => {
    expect(cleanBuildPath('/testboard/panduan', '/testboard/')).toBeNull()
    expect(cleanBuildPath('/testboard/', '/testboard/')).toBeNull()
    expect(cleanBuildPath('/testboard/apps/web/distro', '/testboard/')).toBeNull()
    expect(cleanBuildPath('/apps/web/dist/panduan/', '/testboard/')).toBeNull()
  })

  it('puts the real address back and replaces the redirect the browser kept', () => {
    const fetch = vi.fn(() => Promise.resolve(new Response('')))
    vi.stubGlobal('fetch', fetch)
    window.history.replaceState(null, '', '/testboard/apps/web/dist/panduan/?bagian=ai#masuk')

    leaveBuildFolder('/testboard/')

    expect(window.location.pathname).toBe('/testboard/panduan')
    expect(window.location.search).toBe('?bagian=ai')
    expect(window.location.hash).toBe('#masuk')
    expect(fetch).toHaveBeenCalledWith('/testboard/panduan', { cache: 'reload' })
  })

  it('does nothing on a normal address', () => {
    const fetch = vi.fn(() => Promise.resolve(new Response('')))
    vi.stubGlobal('fetch', fetch)
    window.history.replaceState(null, '', '/testboard/panduan')

    leaveBuildFolder('/testboard/')

    expect(window.location.pathname).toBe('/testboard/panduan')
    expect(fetch).not.toHaveBeenCalled()
  })
})
