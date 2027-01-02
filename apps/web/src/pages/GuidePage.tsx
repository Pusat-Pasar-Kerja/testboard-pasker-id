import {
  ArrowUp,
  BookOpen,
  Boxes,
  Bug,
  CalendarRange,
  CircleCheckBig,
  CircleSlash,
  CircleX,
  ClipboardCheck,
  FlaskConical,
  Globe,
  Images,
  ListChecks,
  LockKeyhole,
  LogIn,
  MessagesSquare,
  PlayCircle,
  Presentation,
  Printer,
  QrCode,
  ScanQrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCog,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { guidePrompts } from '../components/guide/ai-prompts'
import { PhoneShots, Shot } from '../components/guide/GuideShot'
import { PromptCard } from '../components/guide/PromptCard'
import {
  ReportIllustration,
  TableGroupIllustration,
} from '../components/illustrations/GuideIllustrations'
import { WelcomeIllustration } from '../components/illustrations/WelcomeIllustration'
import { SoftBreaks } from '../components/ui/SoftBreaks'
import { useCurrentUser } from '../hooks/queries'
import { PublicSiteLayout } from '../layout/PublicSiteLayout'
import { toLocale } from '../lib/format'

type Item = { title: string; body: string }

type FlowKey = 'phase' | 'features' | 'uat' | 'people' | 'test' | 'bugs'
/** The Drive-like order of the work (ADR 0019): Fase > Fitur > Skenario, then UAT. */
const FLOW: { key: FlowKey; icon: LucideIcon }[] = [
  { key: 'phase', icon: CalendarRange },
  { key: 'features', icon: ListChecks },
  { key: 'uat', icon: PlayCircle },
  { key: 'people', icon: QrCode },
  { key: 'test', icon: Sparkles },
  { key: 'bugs', icon: Bug },
]

/** From the printed card to the first answer: the four moments of a table card (ADR 0033). */
const CARD_FLOW: { key: 'print' | 'scan' | 'name' | 'test'; icon: LucideIcon }[] = [
  { key: 'print', icon: Printer },
  { key: 'scan', icon: ScanQrCode },
  { key: 'name', icon: UserRound },
  { key: 'test', icon: ClipboardCheck },
]

/** The three kinds of QR codes and links, and the same questions answered for each. */
const QR_KINDS: { key: 'table' | 'uat' | 'bugs'; icon: LucideIcon }[] = [
  { key: 'table', icon: QrCode },
  { key: 'uat', icon: PlayCircle },
  { key: 'bugs', icon: Bug },
]
const QR_LINES = ['who', 'signIn', 'can', 'where'] as const

type SectionId =
  | 'cara-kerja'
  | 'qr'
  | 'masuk'
  | 'peserta'
  | 'penguji'
  | 'admin'
  | 'pengembangan'
  | 'bug-reporting'
  | 'memakai-ai'
  | 'peran'
  | 'publik'
  | 'super-admin'
  | 'istilah'
  | 'privasi'

/** The parts of the guide in reading order; "Memakai AI" only for signed-in people. */
const SECTIONS: { id: SectionId; icon: LucideIcon }[] = [
  { id: 'cara-kerja', icon: BookOpen },
  { id: 'qr', icon: ScanQrCode },
  { id: 'masuk', icon: LogIn },
  { id: 'peserta', icon: QrCode },
  { id: 'penguji', icon: FlaskConical },
  { id: 'admin', icon: Presentation },
  { id: 'pengembangan', icon: Boxes },
  { id: 'bug-reporting', icon: Bug },
  { id: 'memakai-ai', icon: MessagesSquare },
  { id: 'peran', icon: ShieldCheck },
  { id: 'publik', icon: Globe },
  { id: 'super-admin', icon: UserCog },
  { id: 'istilah', icon: ListChecks },
  { id: 'privasi', icon: LockKeyhole },
]

/** "Mulai dari peran Anda": each kind of reader jumps straight to their own part. */
const START: { id: 'peserta' | 'penguji' | 'admin' | 'super-admin'; icon: LucideIcon }[] = [
  { id: 'peserta', icon: QrCode },
  { id: 'penguji', icon: FlaskConical },
  { id: 'admin', icon: Presentation },
  { id: 'super-admin', icon: UserCog },
]

/** A long page: after scrolling, one tap leads back to the contents. */
function BackToContents() {
  const { t } = useTranslation()
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 900)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  if (!show) return null
  return (
    <a
      href="#daftar-isi"
      className="fixed right-4 bottom-4 z-20 inline-flex h-12 animate-pop-in items-center gap-2 rounded-full bg-brand-700 px-5 text-sm font-semibold text-white shadow-lg hover:bg-brand-800 sm:right-6 sm:bottom-6"
    >
      <ArrowUp aria-hidden="true" className="size-4" />
      {t('guide.backToContents')}
    </a>
  )
}

function Section({
  id,
  icon: Icon,
  title,
  intro,
  aside,
  children,
}: {
  id: string
  icon: LucideIcon
  title: string
  intro?: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 rounded-3xl card-pasker p-6 max-sm:large-text:p-4 sm:p-8"
    >
      <div className={aside ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]' : ''}>
        <div>
          <h2
            id={`${id}-title`}
            className="flex items-center gap-3 text-2xl font-bold text-brand-800 max-sm:large-text:flex-col max-sm:large-text:items-start max-sm:large-text:text-[length:max(24px,1.25rem)]"
          >
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl chip-gradient">
              <Icon aria-hidden="true" className="size-6" />
            </span>
            {title}
          </h2>
          {intro && <p className="mt-3 max-w-3xl text-lg text-ink-muted">{intro}</p>}
        </div>
        {aside && <div className="hidden lg:block">{aside}</div>}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  )
}

/**
 * Numbered steps. `shots` puts pictures under a step (by its index): in line with the text on
 * wider screens, the full width of the card on a phone.
 */
function Steps({ items, shots }: { items: Item[]; shots?: Partial<Record<number, ReactNode>> }) {
  return (
    <ol className="space-y-4">
      {items.map((item, index) => (
        <li key={item.title}>
          <div className="flex gap-4">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-700 text-lg font-bold text-white">
              {index + 1}
            </span>
            <div>
              <p className="text-lg font-semibold max-sm:large-text:text-base">{item.title}</p>
              <p className="text-ink-muted">{item.body}</p>
            </div>
          </div>
          {shots?.[index] && <div className="mt-3 mb-6 sm:pl-14">{shots[index]}</div>}
        </li>
      ))}
    </ol>
  )
}

function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <details
          key={item.q}
          className="group rounded-xl border border-line bg-surface p-4 open:bg-canvas"
        >
          <summary className="cursor-pointer list-none text-lg font-semibold marker:hidden">
            <span className="mr-2 inline-block transition-transform group-open:rotate-90">›</span>
            {item.q}
          </summary>
          <p className="mt-2 text-ink">{item.a}</p>
        </details>
      ))}
    </div>
  )
}

/**
 * "Panduan" is one reading page for everyone (next to the work panel it read like a third
 * column): the same header and footer as the rest of the website, no work
 * panel, one centred column. Signed-in readers get back with "Buka TestBoard" in the
 * header (or the browser's back button), table participants with "Kembali ke meja".
 */
export function GuidePage() {
  return (
    <PublicSiteLayout>
      <GuideContent />
    </PublicSiteLayout>
  )
}

/** The guide, arranged by role: how it works, then one part per role. */
function GuideContent() {
  const { t, i18n } = useTranslation()
  const { hash } = useLocation()
  const me = useCurrentUser()
  // "Memakai AI" is for people signed in with their own account, not for table sessions.
  const signedIn = Boolean(me.data && me.data.account_kind !== 'TABLE')
  const sections = SECTIONS.filter((section) => section.id !== 'memakai-ai' || signedIn)
  const locale = toLocale(i18n.resolvedLanguage)
  const prompts = useMemo(() => (signedIn ? guidePrompts(t, locale) : []), [signedIn, t, locale])
  // The page loads after the address: jump to the asked part once it is drawn (the signed-in
  // part appears once the account is known).
  useEffect(() => {
    const id = decodeURIComponent(hash.replace(/^#/, ''))
    if (id) document.getElementById(id)?.scrollIntoView?.({ block: 'start' })
  }, [hash, signedIn])
  // Arrays of steps / questions live in the translation files (returnObjects).
  const tx = t as unknown as (key: string, options: { returnObjects: true }) => unknown
  const list = <T,>(key: string) => tx(key, { returnObjects: true }) as T[]

  return (
    <div className="mx-auto max-w-4xl">
      <header className="text-center">
        <p className="text-sm font-semibold tracking-wide text-teal-700 uppercase">
          {t('guide.eyebrow')}
        </p>
        <h1 className="mt-1 text-4xl font-bold text-brand-800">{t('guide.title')}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-lg text-ink-muted">{t('guide.subtitle')}</p>
      </header>

      <section aria-labelledby="mulai-peran" className="mt-8">
        <h2
          id="mulai-peran"
          className="text-center text-sm font-semibold tracking-wide text-ink-muted uppercase"
        >
          {t('guide.start.title')}
        </h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {START.map((card) => (
            <li key={card.id}>
              <a
                href={`#${card.id}`}
                className="flex h-full flex-col gap-2 rounded-2xl card-pasker p-4 hover:ring-2 hover:ring-brand-200"
              >
                <span className="inline-flex size-11 items-center justify-center rounded-xl chip-gradient">
                  <card.icon aria-hidden="true" className="size-6" />
                </span>
                <span className="text-lg font-semibold text-brand-800">
                  {t(`guide.start.cards.${card.id}.title`)}
                </span>
                <span className="text-sm text-ink-muted">
                  {t(`guide.start.cards.${card.id}.body`)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <nav
        id="daftar-isi"
        aria-label={t('guide.toc')}
        className="mt-6 scroll-mt-24 rounded-2xl border border-line bg-surface p-4"
      >
        <p className="mb-3 text-center text-sm font-semibold text-ink-muted">{t('guide.toc')}</p>
        <ul className="flex flex-wrap justify-center gap-2">
          {sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium hover:bg-brand-50"
              >
                <section.icon aria-hidden="true" className="size-4 text-brand-700" />
                {t(`guide.sections.${section.id}`)}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-center justify-center gap-2 text-center text-sm text-ink-muted">
          <Images aria-hidden="true" className="size-4 shrink-0 text-brand-700" />
          {t('guide.shotsNote')}
        </p>
      </nav>

      <div className="mt-8 space-y-8">
        <Section
          id="cara-kerja"
          icon={BookOpen}
          title={t('guide.sections.cara-kerja')}
          intro={t('guide.flow.intro')}
        >
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {FLOW.map((step, index) => (
              <li key={step.key} className="rounded-2xl border border-line bg-surface p-4">
                <span className="flex items-center gap-3">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                    <step.icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="text-sm font-semibold text-ink-muted">
                    {t('guide.stepNumber', { n: index + 1 })}
                  </span>
                </span>
                <p className="mt-2 text-lg font-semibold">{t(`guide.flow.${step.key}.title`)}</p>
                <p className="text-sm font-medium text-teal-700">
                  {t(`guide.flow.${step.key}.menu`)}
                </p>
                <p className="mt-1 text-ink-muted">{t(`guide.flow.${step.key}.body`)}</p>
              </li>
            ))}
          </ol>
          <p className="mt-5 flex gap-3 rounded-xl border border-line bg-surface p-4">
            <Boxes aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-700" />
            {t('guide.flow.development')}
          </p>
          <p className="mt-3 rounded-xl bg-info-soft p-4 text-info">{t('guide.flow.example')}</p>
        </Section>

        <Section
          id="qr"
          icon={ScanQrCode}
          title={t('guide.sections.qr')}
          intro={t('guide.qr.intro')}
        >
          {/* The question everyone asks first, answered first. */}
          <div className="rounded-2xl bg-success-soft p-5">
            <h3 className="flex items-center gap-2 text-xl font-semibold text-success">
              <CircleCheckBig aria-hidden="true" className="size-6 shrink-0" />
              {t('guide.qr.answerTitle')}
            </h3>
            <p className="mt-2 text-lg">{t('guide.qr.answer')}</p>
            <p className="mt-2 text-ink-muted">{t('guide.qr.answerNote')}</p>
          </div>

          <h3 className="mt-8 mb-3 text-xl font-semibold">{t('guide.qr.flowTitle')}</h3>
          {/* The cards share their rows, so a title of one line sits level with one of two. */}
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CARD_FLOW.map((step, index) => (
              <li
                key={step.key}
                className="grid content-start justify-items-center gap-1.5 rounded-2xl border border-line bg-surface p-4 text-center sm:row-span-4 sm:grid-rows-subgrid"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <step.icon aria-hidden="true" className="size-6" />
                </span>
                <span className="text-sm font-semibold text-ink-muted">
                  {t('guide.stepNumber', { n: index + 1 })}
                </span>
                <p className="self-center text-lg leading-snug font-semibold text-balance">
                  {t(`guide.qr.flow.${step.key}.title`)}
                </p>
                <p className="text-balance text-ink-muted">{t(`guide.qr.flow.${step.key}.body`)}</p>
              </li>
            ))}
          </ol>

          <h3 className="mt-8 mb-3 text-xl font-semibold">{t('guide.qr.kindsTitle')}</h3>
          {/* The same five rows in every card, so the answers line up across the three. */}
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {QR_KINDS.map((kind) => (
              <li
                key={kind.key}
                className="grid gap-3 rounded-2xl border border-line bg-surface p-5 md:row-span-5 md:grid-rows-subgrid"
              >
                <h4 className="flex items-center gap-3 text-lg leading-snug font-semibold text-brand-800 max-sm:large-text:text-base">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl chip-gradient">
                    <kind.icon aria-hidden="true" className="size-5" />
                  </span>
                  {t(`guide.qr.kinds.${kind.key}.title`)}
                </h4>
                <dl className="grid gap-3 md:row-span-4 md:grid-rows-subgrid">
                  {QR_LINES.map((line) => (
                    <div key={line}>
                      <dt className="text-sm font-semibold text-teal-700">
                        {t(`guide.qr.line.${line}`)}
                      </dt>
                      <dd>{t(`guide.qr.kinds.${kind.key}.${line}`)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>

          <h3 id="menyiapkan-kartu" className="mt-10 scroll-mt-24 text-xl font-semibold">
            {t('guide.qr.adminTitle')}
          </h3>
          <p className="mt-2 mb-4 text-ink-muted">{t('guide.qr.adminIntro')}</p>
          <Steps
            items={list<Item>('guide.qr.adminSteps')}
            shots={{ 0: <Shot name="uat-kelompok" /> }}
          />

          <h3 className="mt-8 text-xl font-semibold">{t('guide.faqTitle')}</h3>
          <div className="mt-3">
            <Faq items={list<{ q: string; a: string }>('guide.qr.faq')} />
          </div>
        </Section>

        <Section
          id="masuk"
          icon={LogIn}
          title={t('guide.sections.masuk')}
          intro={t('guide.signIn.intro')}
          aside={<WelcomeIllustration className="w-full" />}
        >
          <div className="grid gap-6 xl:grid-cols-2">
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold">
                <QrCode aria-hidden="true" className="size-5 text-brand-700" />
                {t('guide.signIn.tableTitle')}
              </h3>
              <Steps items={list<Item>('guide.signIn.tableSteps')} />
            </div>
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold">
                <Users aria-hidden="true" className="size-5 text-brand-700" />
                {t('guide.signIn.userTitle')}
              </h3>
              <Steps items={list<Item>('guide.signIn.userSteps')} />
            </div>
          </div>
          <div className="mt-6 rounded-2xl bg-pastel-sky p-5 text-pastel-sky-ink">
            <h3 className="text-lg font-semibold">{t('guide.signIn.activationTitle')}</h3>
            <p className="mt-1">{t('guide.signIn.activationBody')}</p>
            <ul className="mt-3 space-y-2">
              {list<Item>('guide.signIn.activationSteps').map((item) => (
                <li key={item.title}>
                  <span className="font-semibold">{item.title}: </span>
                  {item.body}
                </li>
              ))}
            </ul>
          </div>
          <Link
            to="/masuk"
            className="mt-6 inline-flex min-h-12 py-2 items-center gap-2 rounded-xl bg-brand-700 px-5 font-semibold text-white hover:bg-brand-800"
          >
            <LogIn aria-hidden="true" className="size-5" />
            {t('public.signIn')}
          </Link>
        </Section>

        <Section
          id="peserta"
          icon={QrCode}
          title={t('guide.sections.peserta')}
          intro={t('guide.participant.intro')}
          aside={<TableGroupIllustration className="w-full" />}
        >
          <Steps
            items={list<Item>('guide.participant.steps')}
            shots={{
              1: <Shot name="kartu-meja" className="max-w-md" />,
              2: <PhoneShots names={['meja-kerja', 'meja-nama']} />,
              3: <PhoneShots names={['meja-skenario', 'meja-jawab']} />,
            }}
          />
          <div
            className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3"
            aria-label={t('guide.participant.buttons')}
          >
            <p className="flex min-h-20 items-center justify-center gap-2 rounded-2xl bg-success p-3 text-lg font-bold text-white">
              <CircleCheckBig aria-hidden="true" className="size-6" />
              {t('easy.result.PASSED')}
            </p>
            <p className="flex min-h-20 items-center justify-center gap-2 rounded-2xl bg-danger p-3 text-lg font-bold text-white">
              <CircleX aria-hidden="true" className="size-6" />
              {t('easy.result.FAILED')}
            </p>
            <p className="flex min-h-20 items-center justify-center gap-2 rounded-2xl bg-warning p-3 text-lg font-bold text-white">
              <CircleSlash aria-hidden="true" className="size-6" />
              {t('easy.result.BLOCKED')}
            </p>
          </div>
          <ul className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <li>{t('guide.participant.passed')}</li>
            <li>{t('guide.participant.failed')}</li>
            <li>{t('guide.participant.blocked')}</li>
          </ul>
          <h3 className="mt-8 text-xl font-semibold">{t('guide.faqTitle')}</h3>
          <div className="mt-3">
            <Faq items={list<{ q: string; a: string }>('guide.participant.faq')} />
          </div>
        </Section>

        <Section
          id="penguji"
          icon={FlaskConical}
          title={t('guide.sections.penguji')}
          intro={t('guide.tester.intro')}
        >
          <Steps items={list<Item>('guide.tester.steps')} shots={{ 2: <Shot name="jalankan" /> }} />
          <Link
            to="/tugas"
            className="mt-6 inline-flex min-h-12 py-2 items-center gap-2 rounded-xl bg-brand-700 px-5 font-semibold text-white hover:bg-brand-800"
          >
            <ClipboardCheck aria-hidden="true" className="size-5" />
            {t('nav.myTasks')}
          </Link>
        </Section>

        <Section
          id="admin"
          icon={Presentation}
          title={t('guide.sections.admin')}
          intro={t('guide.admin.intro')}
        >
          {/* Old links to the facilitator part land here. */}
          <span id="fasilitator" className="block scroll-mt-24" />
          <Steps
            items={list<Item>('guide.admin.steps')}
            shots={{
              0: <Shot name="beranda-proyek" />,
              2: <Shot name="fase" />,
              5: <Shot name="uat" />,
            }}
          />
          <ul className="mt-6 space-y-2 rounded-2xl bg-pastel-butter p-5 text-pastel-butter-ink">
            {list<string>('guide.admin.tips').map((tip) => (
              <li key={tip} className="flex gap-2">
                <Sparkles aria-hidden="true" className="mt-1 size-4 shrink-0" />
                <span className="min-w-0 break-words">
                  <SoftBreaks text={tip} />
                </span>
              </li>
            ))}
          </ul>
          <Shot name="unduh-impor" className="mt-6" />

          {/* Where the testers' photos are (ADR 0034): every place, the closest first. */}
          <h3 id="foto-bukti" className="mt-10 scroll-mt-24 text-xl font-semibold">
            {t('guide.admin.photosTitle')}
          </h3>
          <p className="mt-2 mb-4 text-ink-muted">{t('guide.admin.photosIntro')}</p>
          <Steps
            items={list<Item>('guide.admin.photosSteps')}
            shots={{ 0: <Shot name="foto-fase" />, 4: <Shot name="foto-semua" /> }}
          />

          {/* Many items at once (ADR 0032): the same bar on every list, and Add Many. */}
          <h3 id="banyak-sekaligus" className="mt-10 scroll-mt-24 text-xl font-semibold">
            {t('guide.admin.bulkTitle')}
          </h3>
          <p className="mt-2 mb-4 text-ink-muted">{t('guide.admin.bulkIntro')}</p>
          <Steps
            items={list<Item>('guide.admin.bulkSteps')}
            shots={{
              0: <Shot name="massal-pilih" />,
              2: <Shot name="massal-hapus" />,
              3: <Shot name="massal-tambah" />,
            }}
          />
        </Section>

        <Section
          id="pengembangan"
          icon={Boxes}
          title={t('guide.sections.pengembangan')}
          intro={t('guide.development.intro')}
        >
          <Steps
            items={list<Item>('guide.development.steps')}
            shots={{
              0: <Shot name="pengembangan" />,
              2: <Shot name="pengembangan-tambah" />,
              3: <Shot name="pengembangan-fitur" />,
              5: <Shot name="pengembangan-fase" />,
              7: <Shot name="pengembangan-publik" />,
              8: <Shot name="pengembangan-kolom" />,
            }}
          />
          <p className="mt-6 flex gap-3 rounded-xl bg-info-soft p-4 text-info">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            {t('guide.development.note')}
          </p>
        </Section>

        <Section
          id="bug-reporting"
          icon={Bug}
          title={t('guide.sections.bug-reporting')}
          intro={t('guide.bugReporting.intro')}
          aside={<ReportIllustration className="w-full" />}
        >
          {/* Old links to the Developer and Pemantau parts land here. */}
          <span id="developer" className="block scroll-mt-24" />
          <span id="pemantau" className="block scroll-mt-24" />
          <Steps
            items={list<Item>('guide.bugReporting.steps')}
            shots={{
              0: <Shot name="masalah" />,
              1: <PhoneShots names={['lapor-publik']} />,
              2: <Shot name="fitur-publik" />,
            }}
          />
        </Section>

        {signedIn && (
          <Section
            id="memakai-ai"
            icon={MessagesSquare}
            title={t('guide.sections.memakai-ai')}
            intro={t('guide.ai.intro')}
          >
            <div className="rounded-2xl bg-warning-soft p-5 text-warning">
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                <ShieldAlert aria-hidden="true" className="size-5 shrink-0" />
                {t('guide.ai.safetyTitle')}
              </h3>
              <ul className="mt-3 list-disc space-y-2 pl-6">
                {list<string>('guide.ai.safety').map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>
            <h3 className="mt-8 mb-3 text-xl font-semibold">{t('guide.ai.howTitle')}</h3>
            <Steps items={list<Item>('guide.ai.how')} />
            <h3 className="mt-8 mb-3 text-xl font-semibold">{t('guide.ai.promptsTitle')}</h3>
            <div className="space-y-4">
              {prompts.map((prompt) => (
                <PromptCard key={prompt.id} prompt={prompt} />
              ))}
            </div>
          </Section>
        )}

        <Section
          id="peran"
          icon={ShieldCheck}
          title={t('guide.sections.peran')}
          intro={t('guide.roles.intro')}
        >
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[36rem] text-left">
              <thead className="bg-brand-50 text-sm text-brand-800">
                <tr>
                  <th scope="col" className="p-3">
                    {t('guide.roles.head.role')}
                  </th>
                  <th scope="col" className="p-3">
                    {t('guide.roles.head.who')}
                  </th>
                  <th scope="col" className="p-3">
                    {t('guide.roles.head.can')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {list<{ role: string; who: string; can: string }>('guide.roles.rows').map((row) => (
                  <tr key={row.role} className="align-top">
                    <th scope="row" className="p-3 font-semibold">
                      {row.role}
                    </th>
                    <td className="p-3 text-ink-muted">{row.who}</td>
                    <td className="p-3">{row.can}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          id="publik"
          icon={Globe}
          title={t('guide.sections.publik')}
          intro={t('guide.publish.intro')}
        >
          <Steps items={list<Item>('guide.publish.steps')} shots={{ 4: <Shot name="publik" /> }} />
          <p className="mt-5 rounded-xl bg-success-soft p-4 text-success">
            {t('guide.publish.sees')}
          </p>
        </Section>

        <Section
          id="super-admin"
          icon={UserCog}
          title={t('guide.sections.super-admin')}
          intro={t('guide.superAdmin.intro')}
        >
          <Steps
            items={list<Item>('guide.superAdmin.steps')}
            shots={{ 0: <Shot name="pengguna" /> }}
          />
        </Section>

        <Section
          id="istilah"
          icon={ListChecks}
          title={t('guide.sections.istilah')}
          intro={t('guide.glossary.intro')}
        >
          <dl className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {list<{ term: string; original: string; meaning: string }>('guide.glossary.rows').map(
              (row) => (
                <div key={row.term} className="rounded-2xl border border-line bg-surface p-4">
                  <dt className="font-semibold">
                    {row.term}{' '}
                    <span className="text-xs font-normal text-ink-muted">({row.original})</span>
                  </dt>
                  <dd className="mt-1 text-ink-muted">{row.meaning}</dd>
                </div>
              ),
            )}
          </dl>
        </Section>

        <Section id="privasi" icon={LockKeyhole} title={t('guide.sections.privasi')}>
          <ul className="space-y-2">
            {list<string>('guide.privacy.points').map((point) => (
              <li key={point} className="flex gap-2">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-teal-700" />
                {point}
              </li>
            ))}
          </ul>
          <p className="mt-4">
            <Link
              to="/privasi"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg font-semibold text-brand-700 hover:underline"
            >
              <LockKeyhole aria-hidden="true" className="size-4" />
              {t('guide.privacyFull')}
            </Link>
          </p>
          <p className="mt-6 text-ink-muted">{t('guide.help')}</p>
        </Section>
      </div>
      <BackToContents />
    </div>
  )
}
