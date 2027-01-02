import { Menu, Search, Settings } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useLocation, useNavigate, useParams } from 'react-router'
import { AccessibilityMenu } from '../components/a11y/AccessibilityMenu'
import { AnnouncementBanner } from '../components/AnnouncementBanner'
import { PageHelp } from '../components/help/PageHelp'
import { Tour } from '../components/help/Tour'
import { useCurrentUser, usePublicSettings, useRecoverySummary } from '../hooks/queries'
import { projectPath } from '../hooks/route-state'
import { homeOf } from '../lib/home'
import { HEADER_FIELD, HEADER_ICON, HEADER_TAP } from './header-styles'
import { MobileDrawer } from './MobileDrawer'
import { ProjectSwitcher } from './ProjectSwitcher'
import { rememberPage } from './return-path'
import { ScrollToTop } from './ScrollToTop'
import { SidebarNav } from './SidebarNav'
import { SiteFooter } from './SiteFooter'
import { TopBar } from './TopBar'
import { UserMenu } from './UserMenu'
import { useExitRef } from '../components/ui/exit'

/** The search field in the top bar (wide screens; smaller screens get the search icon). */
function TopbarSearch({ projectCode }: { projectCode: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  return (
    <form
      role="search"
      className="hidden max-w-sm min-w-0 flex-1 xl:block"
      onSubmit={(event) => {
        event.preventDefault()
        const q = value.trim()
        // One search for scenarios, problems and test sheets.
        navigate(`${projectPath(projectCode, 'search')}${q ? `?q=${encodeURIComponent(q)}` : ''}`)
        setValue('')
      }}
    >
      <label className="relative block">
        <span className="sr-only">{t('shell.searchLabel')}</span>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted"
        />
        <input
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t('shell.search')}
          className={`${HEADER_FIELD} pr-4`}
        />
      </label>
    </form>
  )
}

/** "Administrasi" in the top bar, with the count of new account-recovery requests. */
function AdminLink() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const role = me.data?.system_role ?? null
  const summary = useRecoverySummary(role === 'SUPER_ADMIN')
  if (!role) return null
  const open = summary.data?.open_requests ?? 0
  const label = t('nav.adminSection')
  return (
    <Link
      to={role === 'SUPER_ADMIN' ? '/admin/users' : '/admin/projects'}
      aria-label={open > 0 ? `${label} (${open} ${t('nav.openRequests')})` : label}
      data-tip={label}
      data-tour="admin"
      className={`hidden sm:inline-flex ${HEADER_ICON}`}
    >
      <Settings aria-hidden="true" className="size-5" />
      {open > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] leading-5 font-bold text-white tabular-nums"
        >
          {open}
        </span>
      )}
    </Link>
  )
}

/**
 * Application frame, like Google Drive: one top bar in a single row
 * (logo above the left panel; project and search; accessibility with the language, help,
 * administration; the account) and below it the left panel with only the current context.
 * The same top bar and footer are used on the public pages and the table screen, so the
 * website feels like one place.
 * Renders the matched child route, or `children` for a page that picks its frame itself
 * (the guide).
 */
export function AppShell({ children }: { children?: ReactNode }) {
  const { t } = useTranslation()
  const { projectCode } = useParams()
  const { pathname, search } = useLocation()
  // The page that is left fades out over the new one.
  const pageRef = useExitRef<HTMLDivElement>({ overlay: true })
  // "Buka TestBoard" on the guide and the public pages comes back to this very page.
  useEffect(() => rememberPage('app', pathname + search), [pathname, search])
  const me = useCurrentUser()
  const siteName = usePublicSettings().data?.['site.name'] ?? 'TestBoard Pasker ID'
  const [menuOpen, setMenuOpen] = useState(false)
  // Every drawer link calls closeMenu, so navigation from the drawer always closes it.
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-brand-700 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t('shell.skipToContent')}
      </a>

      <TopBar
        frame="app"
        home={homeOf(me.data)}
        homeLabel={siteName}
        menuButton={
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-expanded={menuOpen}
            className={`inline-flex ${HEADER_TAP} items-center justify-center rounded-full text-ink-muted hover:bg-brand-50 hover:text-brand-700 lg:hidden`}
          >
            <Menu aria-hidden="true" className="size-5" />
            <span className="sr-only">{t('nav.openMenu')}</span>
          </button>
        }
        context={
          projectCode ? (
            <>
              <div className="hidden shrink-0 md:block">
                <ProjectSwitcher projectCode={projectCode} />
              </div>
              <TopbarSearch projectCode={projectCode} />
            </>
          ) : undefined
        }
        actions={
          <>
            {projectCode && (
              <Link
                to={projectPath(projectCode, 'search')}
                aria-label={t('search.title')}
                data-tip={t('search.title')}
                className={`inline-flex xl:hidden ${HEADER_ICON}`}
              >
                <Search aria-hidden="true" className="size-5" />
              </Link>
            )}
            <AccessibilityMenu />
            <PageHelp />
            <AdminLink />
          </>
        }
        account={<UserMenu />}
      />

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[288px_minmax(0,1fr)] xl:grid-cols-[304px_minmax(0,1fr)]">
        {/* Exactly the screen below the header, on short and long pages alike. Nothing may come
            between the header and this row, or the panel would end below the screen. */}
        <aside className="sticky top-[calc(4.25rem+1px)] hidden h-[calc(100dvh-4.25rem-1px)] border-r border-line bg-surface lg:block">
          <SidebarNav projectCode={projectCode} />
        </aside>

        {/* As high as the screen on a phone too: a short page keeps its footer at the bottom. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <AnnouncementBanner />
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8"
          >
            <div key={pathname} ref={pageRef} className="animate-page-in">
              {children ?? <Outlet />}
            </div>
          </main>
          <SiteFooter frame="app" />
          <ScrollToTop />
        </div>
      </div>

      <Tour />
      <MobileDrawer open={menuOpen} onClose={closeMenu}>
        <SidebarNav projectCode={projectCode} onNavigate={closeMenu} />
      </MobileDrawer>
    </div>
  )
}
