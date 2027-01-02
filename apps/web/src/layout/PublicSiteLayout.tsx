import { ArrowRight, BookOpen, House, LogIn, QrCode } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'
import { AnnouncementBanner } from '../components/AnnouncementBanner'
import { AccessibilityMenu } from '../components/a11y/AccessibilityMenu'
import { useCurrentUser, usePublicSettings } from '../hooks/queries'
import { HEADER_PILL } from './header-styles'
import { lastPage } from './return-path'
import { ScrollToTop } from './ScrollToTop'
import { SiteFooter } from './SiteFooter'
import { TopBar } from './TopBar'

/**
 * The account slot of the public header: sign in, or go back to the page this tab was
 * working on (the application or the table screen).
 */
function HeaderAction() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  // Until we know who this is, keep the place empty: never flash "Masuk" to a signed-in user.
  if (me.isPending) return <span aria-hidden="true" className="inline-block h-11 w-28" />
  const kind = me.data?.account_kind
  const target = !me.data
    ? { to: '/masuk', label: t('public.signIn'), icon: LogIn }
    : kind === 'TABLE'
      ? { to: lastPage('table', '/meja/kerja'), label: t('public.backToTable'), icon: QrCode }
      : { to: lastPage('app', '/projects'), label: t('public.backToApp'), icon: ArrowRight }
  const Icon = target.icon
  // "Buka TestBoard" and "Kembali ke Meja" are long: on a phone they go without the icon, so the
  // icons before them keep their distance.
  const long = Boolean(me.data)
  return (
    <Link to={target.to} className={`inline-flex ${HEADER_PILL} ${long ? 'max-sm:px-3' : ''}`}>
      <Icon aria-hidden="true" className={`size-4 ${long ? 'max-sm:hidden' : ''}`} />
      {target.label}
    </Link>
  )
}

/**
 * The frame of every page anyone may open without signing in (front page, public Fase,
 * guide, the sign-in page, account recovery): the same one-row header and the same footer
 * as the application and the table screen, so the whole website feels like one place.
 */
export function PublicSiteLayout({
  children,
  wide = false,
}: {
  children: ReactNode
  wide?: boolean
}) {
  const { t } = useTranslation()
  const settings = usePublicSettings()
  const siteName = settings.data?.['site.name'] ?? 'TestBoard Pasker ID'
  const width = wide ? 'max-w-7xl' : 'max-w-6xl'
  // On phones the menu shows its icons only, as big as the other round controls (HEADER_TAP);
  // the words stay for screen readers.
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-full px-[12px] text-sm font-semibold sm:h-11 sm:min-w-11 sm:px-4 ${
      isActive ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-100' : 'text-ink hover:bg-brand-50'
    }`

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <a
        href="#isi"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2"
      >
        {t('shell.skipToContent')}
      </a>
      <TopBar
        home="/"
        homeLabel={siteName}
        width={width}
        context={
          <nav aria-label={t('public.nav')} className="flex items-center gap-1">
            {/* The logo leads to the same page, so this is what a full bar can do without. */}
            <NavLink
              to="/publik"
              className={(state) =>
                `${navClass(state)} max-sm:large-text:hidden max-[21rem]:hidden`
              }
            >
              <House aria-hidden="true" className="size-4 shrink-0" />
              <span className="sr-only sm:not-sr-only">{t('public.home')}</span>
            </NavLink>
            <NavLink to="/panduan" className={navClass}>
              <BookOpen aria-hidden="true" className="size-4 shrink-0" />
              <span className="sr-only sm:not-sr-only">{t('public.guide')}</span>
            </NavLink>
          </nav>
        }
        actions={<AccessibilityMenu />}
        account={<HeaderAction />}
      />
      <AnnouncementBanner />
      <main id="isi" className={`mx-auto w-full flex-1 px-4 py-8 sm:px-6 sm:py-10 ${width}`}>
        {children}
      </main>
      <SiteFooter width={width} />
      <ScrollToTop />
    </div>
  )
}
