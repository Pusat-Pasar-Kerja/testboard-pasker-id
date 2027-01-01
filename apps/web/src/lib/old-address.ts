/**
 * From v1.10.0 to v1.11.0, Apache answered /testboard/panduan with a 301 to the build folder
 * (/testboard/apps/web/dist/panduan/), and a browser keeps a 301 until its cache is cleared. The
 * server is right again since v1.12.0; this puts the browsers that kept the old redirect back on
 * the real page (v1.12.1).
 */
const BUILD_FOLDER = 'apps/web/dist'

/** The real address for a path inside the build folder, or null when the path is already right. */
export function cleanBuildPath(pathname: string, base: string): string | null {
  const root = base.endsWith('/') ? base : `${base}/`
  const folder = `${root}${BUILD_FOLDER}`
  if (pathname !== folder && !pathname.startsWith(`${folder}/`)) return null
  return `${root}${pathname.slice(folder.length).replace(/^\/+|\/+$/g, '')}`
}

/**
 * Puts the real address back before the router reads it, then asks the server for that address
 * once without the cache, so the browser stores the page in place of the old redirect.
 */
export function leaveBuildFolder(base: string = import.meta.env.BASE_URL): void {
  const clean = cleanBuildPath(window.location.pathname, base)
  if (clean === null) return
  const { search, hash } = window.location
  window.history.replaceState(window.history.state, '', `${clean}${search}${hash}`)
  void fetch(clean, { cache: 'reload' }).catch(() => undefined)
}
