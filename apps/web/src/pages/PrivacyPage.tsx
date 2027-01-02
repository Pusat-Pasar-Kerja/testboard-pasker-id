import {
  Clock,
  Cookie,
  Database,
  ExternalLink,
  Eye,
  History,
  Mail,
  Scale,
  ShieldCheck,
  Target,
  UserCheck,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { usePublicSettings } from '../hooks/queries'
import { PublicSiteLayout } from '../layout/PublicSiteLayout'

/** The law the policy follows, on the government's own legal database (JDIH BPK). */
const LAW_URL = 'https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022'

type Key =
  | 'data'
  | 'use'
  | 'basis'
  | 'access'
  | 'retention'
  | 'rights'
  | 'security'
  | 'cookies'
  | 'contact'
  | 'changes'

/** In the order a reader asks: what, why, on what basis, who sees it, how long, my rights. */
const SECTIONS: { key: Key; id: string; icon: LucideIcon; points?: boolean }[] = [
  { key: 'data', id: 'data', icon: Database, points: true },
  { key: 'use', id: 'kegunaan', icon: Target, points: true },
  { key: 'basis', id: 'dasar', icon: Scale },
  { key: 'access', id: 'akses', icon: Eye, points: true },
  { key: 'retention', id: 'masa-simpan', icon: Clock },
  { key: 'rights', id: 'hak', icon: UserCheck, points: true },
  { key: 'security', id: 'keamanan', icon: ShieldCheck, points: true },
  { key: 'cookies', id: 'cookie', icon: Cookie, points: true },
  { key: 'contact', id: 'kontak', icon: Mail },
  { key: 'changes', id: 'perubahan', icon: History },
]

export function PrivacyPage() {
  return (
    <PublicSiteLayout>
      <PrivacyContent />
    </PublicSiteLayout>
  )
}

/**
 * "Kebijakan Privasi": what personal data the site keeps, why, who sees it, for how long
 * and the reader's rights, in plain words, following Law No. 27 of 2022 on Personal Data
 * Protection. The contact comes from the website settings, so a Super Admin keeps it current.
 */
function PrivacyContent() {
  const { t } = useTranslation()
  const settings = usePublicSettings()
  const siteName = settings.data?.['site.name'] ?? 'TestBoard Pasker ID'
  const contact = settings.data?.['site.support_contact']?.trim() ?? ''
  useEffect(() => {
    document.title = `${t('privacy.title')} · ${siteName}`
  }, [t, siteName])
  // Lists of points live in the translation files (returnObjects).
  const tx = t as unknown as (key: string, options: { returnObjects: true }) => unknown
  const points = (key: Key) => tx(`privacy.sections.${key}.points`, { returnObjects: true })
  const text = (key: string) => (t as unknown as (key: string) => string)(key)

  const body = (key: Key): ReactNode => {
    if (key === 'contact') {
      return (
        <>
          <p>{t('privacy.sections.contact.body')}</p>
          <p className="mt-2 rounded-xl bg-brand-50 p-4 font-semibold whitespace-pre-line text-brand-800">
            {contact || t('privacy.sections.contact.fallback')}
          </p>
        </>
      )
    }
    const section = SECTIONS.find((s) => s.key === key)
    if (!section?.points) return <p>{text(`privacy.sections.${key}.body`)}</p>
    const list = points(key)
    const note = key === 'use' || key === 'rights' ? text(`privacy.sections.${key}.note`) : null
    return (
      <>
        <ul className="space-y-2">
          {(Array.isArray(list) ? (list as string[]) : []).map((point) => (
            <li key={point} className="flex gap-2">
              <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-teal-700" />
              {point}
            </li>
          ))}
        </ul>
        {note && <p className="mt-4 rounded-xl bg-info-soft p-4 text-info">{note}</p>}
      </>
    )
  }

  return (
    <div className="mx-auto max-w-4xl">
      <header className="text-center">
        <p className="text-sm font-semibold tracking-wide text-teal-700 uppercase">
          {t('privacy.eyebrow')}
        </p>
        <h1 className="mt-1 text-4xl font-bold text-brand-800">{t('privacy.title')}</h1>
        <p className="mt-2 text-sm text-ink-muted">{t('privacy.updated')}</p>
        <p className="mx-auto mt-4 max-w-3xl text-lg text-ink-muted">{t('privacy.intro')}</p>
      </header>

      <nav
        aria-label={t('privacy.toc')}
        className="mt-8 rounded-2xl border border-line bg-surface p-4"
      >
        <p className="mb-3 text-center text-sm font-semibold text-ink-muted">{t('privacy.toc')}</p>
        <ul className="flex flex-wrap justify-center gap-2">
          {SECTIONS.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-brand-50"
              >
                <section.icon aria-hidden="true" className="size-4 text-brand-700" />
                {text(`privacy.sections.${section.key}.title`)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-8 space-y-6">
        {SECTIONS.map((section) => (
          <section
            key={section.id}
            id={section.id}
            aria-labelledby={`${section.id}-title`}
            className="scroll-mt-24 rounded-3xl card-pasker p-6 max-sm:large-text:p-4 sm:p-8"
          >
            <h2
              id={`${section.id}-title`}
              className="flex items-center gap-3 text-2xl font-bold text-brand-800 max-sm:large-text:flex-col max-sm:large-text:items-start max-sm:large-text:text-[length:max(24px,1.25rem)]"
            >
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl chip-gradient">
                <section.icon aria-hidden="true" className="size-6" />
              </span>
              {text(`privacy.sections.${section.key}.title`)}
            </h2>
            <div className="mt-4 text-ink">{body(section.key)}</div>
          </section>
        ))}
      </div>

      <p className="mt-8 text-center text-sm text-ink-muted">
        <a
          href={LAW_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-medium text-brand-700 hover:bg-brand-50 hover:underline"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          {t('privacy.source')}
        </a>
      </p>
    </div>
  )
}
