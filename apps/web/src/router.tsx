import type { ComponentType } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { AppShell } from './layout/AppShell'
import { EasyLayout } from './layout/EasyLayout'
import { FirstLoad } from './layout/FirstLoad'
import { HomeGate } from './layout/HomeGate'
import { RequireAuth } from './layout/RequireAuth'
import { NotFoundPage } from './pages/NotFoundPage'
import { NotFoundRoute } from './pages/NotFoundRoute'
import { ProjectGate } from './pages/ProjectGate'
import { PublicHomePage } from './pages/PublicHomePage'
import { RecoverPage } from './pages/RecoverPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { SignInPage } from './pages/SignInPage'
import { TableBugsPage } from './pages/TableBugsPage'
import { TableFeaturePage } from './pages/TableFeaturePage'
import { TableHomePage } from './pages/TableHomePage'

/**
 * Pages for signed-in staff are loaded on demand, so a participant's phone on venue Wi-Fi
 * only downloads the public pages and Mode Mudah (ADR 0016).
 */
const page = (load: () => Promise<ComponentType>): Pick<RouteObject, 'lazy'> => ({
  lazy: async () => ({ Component: await load() }),
})

/** Full-screen staff pages (projector, printing): signed in, without the app shell. */
const signedIn = (load: () => Promise<ComponentType>) =>
  page(async () => {
    const Page = await load()
    return function SignedInPage() {
      return (
        <RequireAuth>
          <Page />
        </RequireAuth>
      )
    }
  })

/** Sitemap from docs/blueprint/docs/04_SITEMAP_AND_SCREEN_SPECS.md. */
const pages: RouteObject[] = [
  // Front page: the public UATs and Bug Reporting for visitors; staff go to their projects,
  // a group card to Mode Mudah (ADR 0016, 0019).
  { path: '/', element: <HomeGate /> },
  { path: '/publik', element: <PublicHomePage /> },
  {
    path: '/publik/uat/:uatId',
    ...page(async () => (await import('./pages/PublicUatPage')).PublicUatPage),
  },
  {
    path: '/publik/masalah/:projectCode',
    ...page(async () => (await import('./pages/PublicBugsPage')).PublicBugsPage),
  },
  // Links printed before UATs existed point at a Fase.
  {
    path: '/publik/:cycleId',
    ...page(async () => (await import('./pages/PublicUatPage')).PublicCycleRedirect),
  },
  { path: '/panduan', ...page(async () => (await import('./pages/GuidePage')).GuidePage) },
  { path: '/privasi', ...page(async () => (await import('./pages/PrivacyPage')).PrivacyPage) },
  // One sign-in page with two ways in. Printed QR cards point to /meja.
  { path: '/masuk', element: <SignInPage /> },
  { path: '/meja', element: <SignInPage way="meja" /> },
  {
    path: '/meja/kerja',
    element: <EasyLayout />,
    children: [
      { index: true, element: <TableHomePage /> },
      { path: 'fitur/:moduleId', element: <TableFeaturePage /> },
      { path: 'masalah', element: <TableBugsPage /> },
    ],
  },
  { path: '/login', element: <SignInPage way="pengguna" /> },
  // Account recovery (ADR 0012): reachable while signed out.
  { path: '/recover', element: <RecoverPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    path: '/layar/:projectCode/:uatId',
    ...signedIn(async () => (await import('./pages/BigScreenPage')).BigScreenPage),
  },
  {
    path: '/cetak/kartu/:projectCode/:uatId',
    ...signedIn(async () => (await import('./pages/PrintPages')).PrintCardsPage),
  },
  {
    path: '/cetak/lembar/:projectCode/:uatId/:tableId',
    ...signedIn(async () => (await import('./pages/PrintPages')).PrintSheetPage),
  },
  {
    path: '/cetak/berita-acara/:projectCode/:uatId',
    ...signedIn(async () => (await import('./pages/EventPrintPages')).PrintMinutesPage),
  },
  {
    path: '/cetak/daftar-hadir/:projectCode/:uatId',
    ...signedIn(async () => (await import('./pages/EventPrintPages')).PrintAttendancePage),
  },
  {
    path: '/u/:code',
    ...page(async () => (await import('./pages/ShareRedirectPage')).ShareRedirectPage),
  },
  {
    path: '/:code',
    ...page(async () => (await import('./pages/ShortLinkPage')).ShortLinkPage),
  },
  {
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      {
        path: '/projects',
        ...page(async () => (await import('./pages/ProjectsPage')).ProjectsPage),
      },
      { path: '/profile', ...page(async () => (await import('./pages/ProfilePage')).ProfilePage) },
      { path: '/tugas', ...page(async () => (await import('./pages/MyTasksPage')).MyTasksPage) },
      { path: '/admin', element: <Navigate to="/admin/projects" replace /> },
      {
        path: '/admin/projects',
        ...page(async () => (await import('./pages/AdminProjectsPage')).AdminProjectsPage),
      },
      {
        path: '/admin/users',
        ...page(async () => (await import('./pages/AdminUsersPage')).AdminUsersPage),
      },
      {
        path: '/admin/recovery',
        ...page(async () => (await import('./pages/AdminRecoveryPage')).AdminRecoveryPage),
      },
      {
        path: '/admin/settings',
        ...page(async () => (await import('./pages/AdminSettingsPage')).AdminSettingsPage),
      },
      {
        path: '/admin/audit',
        ...page(async () => (await import('./pages/AdminAuditPage')).AdminAuditPage),
      },
      {
        path: '/admin/privacy',
        ...page(async () => (await import('./pages/AdminPrivacyPage')).AdminPrivacyPage),
      },
      {
        path: '/projects/:projectCode',
        element: <ProjectGate />,
        children: [
          { index: true, element: <Navigate to="dashboard" replace /> },
          {
            path: 'dashboard',
            ...page(async () => (await import('./pages/DashboardPage')).DashboardPage),
          },
          {
            path: 'berkas/:fileId',
            ...page(async () => (await import('./pages/FileViewPage')).FileViewPage),
          },
          {
            path: 'search',
            ...page(async () => (await import('./pages/SearchPage')).SearchPage),
          },
          // Pengembangan: every Fitur with its progress rows (ADR 0029, ADR 0030).
          {
            path: 'pengembangan',
            ...page(async () => (await import('./pages/DevelopmentPage')).DevelopmentPage),
          },
          {
            path: 'pengembangan/fitur/:moduleId',
            ...page(async () => (await import('./pages/DevFeaturePage')).DevFeaturePage),
          },
          // A v1.10.0 link to a row opens the Fitur it belongs to.
          {
            path: 'pengembangan/:devItemId',
            ...page(async () => (await import('./pages/DevFeaturePage')).DevRowRedirect),
          },
          // Fase > Fitur > Skenario, like folders in Google Drive (ADR 0019).
          { path: 'fase', ...page(async () => (await import('./pages/PhasesPage')).PhasesPage) },
          {
            path: 'fase/:cycleId',
            ...page(async () => (await import('./pages/PhasePage')).PhasePage),
          },
          {
            path: 'fase/:cycleId/fitur/:moduleId',
            ...page(async () => (await import('./pages/FeaturePage')).FeaturePage),
          },
          // UAT: a Fase with chosen features, people, groups and its own public page.
          { path: 'uat', ...page(async () => (await import('./pages/UatListPage')).UatListPage) },
          {
            path: 'uat/baru',
            ...page(async () => (await import('./pages/UatCreatePage')).UatCreatePage),
          },
          {
            path: 'uat/:uatId',
            ...page(async () => (await import('./pages/UatPage')).UatPage),
          },
          {
            path: 'test-cases',
            ...page(async () => (await import('./pages/TestCasesPage')).TestCasesPage),
          },
          {
            path: 'test-cases/new',
            ...page(async () => {
              const { TestCaseFormPage } = await import('./pages/TestCaseFormPage')
              return function NewTestCasePage() {
                return <TestCaseFormPage mode="create" />
              }
            }),
          },
          {
            path: 'test-cases/similar',
            ...page(async () => (await import('./pages/SimilarCasesPage')).SimilarCasesPage),
          },
          {
            path: 'test-cases/:caseId',
            ...page(async () => (await import('./pages/TestCaseDetailPage')).TestCaseDetailPage),
          },
          {
            path: 'test-cases/:caseId/edit',
            ...page(async () => {
              const { TestCaseFormPage } = await import('./pages/TestCaseFormPage')
              return function EditTestCasePage() {
                return <TestCaseFormPage mode="edit" />
              }
            }),
          },
          // A test run is a UAT now; the scenario list and the attempts stay under runs/.
          { path: 'runs', element: <Navigate to="../uat" replace /> },
          { path: 'runs/new', element: <Navigate to="../uat/baru" replace /> },
          {
            path: 'runs/:runId',
            ...page(async () => (await import('./pages/RunDetailPage')).RunDetailPage),
          },
          {
            path: 'runs/:runId/edit',
            ...page(async () => {
              const { RunFormPage } = await import('./pages/RunFormPage')
              return function EditRunPage() {
                return <RunFormPage mode="edit" />
              }
            }),
          },
          {
            path: 'runs/:runId/cases/:runCaseId',
            ...page(async () => (await import('./pages/ExecutionPage')).ExecutionPage),
          },
          { path: 'bugs', ...page(async () => (await import('./pages/BugsPage')).BugsPage) },
          {
            path: 'bugs/new',
            ...page(async () => {
              const { BugFormPage } = await import('./pages/BugFormPage')
              return function NewBugPage() {
                return <BugFormPage mode="create" />
              }
            }),
          },
          {
            path: 'bugs/:bugId',
            ...page(async () => (await import('./pages/BugDetailPage')).BugDetailPage),
          },
          {
            path: 'bugs/:bugId/edit',
            ...page(async () => {
              const { BugFormPage } = await import('./pages/BugFormPage')
              return function EditBugPage() {
                return <BugFormPage mode="edit" />
              }
            }),
          },
          // Old menu items: Fase and Mode Workshop live in the Fase folders and the UATs now.
          { path: 'cycles', element: <Navigate to="../fase" replace /> },
          { path: 'workshop', element: <Navigate to="../uat" replace /> },
          { path: 'workshop/:cycleId', element: <Navigate to="../uat" replace /> },
          {
            path: 'evidence',
            ...page(async () => (await import('./pages/EvidencePage')).EvidencePage),
          },
          {
            path: 'imports',
            ...page(async () => (await import('./pages/ImportsPage')).ImportsPage),
          },
          {
            path: 'imports/:jobId',
            ...page(async () => (await import('./pages/ImportJobPage')).ImportJobPage),
          },
          {
            path: 'reports',
            ...page(async () => (await import('./pages/ReportsPage')).ReportsPage),
          },
          {
            path: 'members',
            ...page(async () => (await import('./pages/MembersPage')).MembersPage),
          },
          {
            path: 'settings',
            ...page(async () => (await import('./pages/ProjectSettingsPage')).ProjectSettingsPage),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

pages.push({ path: '*', element: <NotFoundRoute /> })

export const routes: RouteObject[] = [{ HydrateFallback: FirstLoad, children: pages }]

/** Browser router honouring the Vite base path (e.g. '/testboard/' for a subpath deploy). */
export function createAppRouter() {
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/'
  return createBrowserRouter(routes, { basename })
}
