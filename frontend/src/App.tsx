import { useState } from 'react'
import { Toasts } from './components/Toast'
import { Sidebar } from './components/Sidebar'
import { Header } from './components/Header'
import { titles } from './app/route'
import { HelpDialog } from './components/HelpDialog'
import { LeaveYearDialog } from './components/LeaveYearDialog'
import { StatusScreen } from './components/StatusScreen'
import { AccessDenied } from './components/AccessDenied'
import { useAccessCheck } from './app/useAccessCheck'
import { accessScreen } from './app/websiteAccess'
import { SaveButton } from './components/SaveButton'
import { thisYear } from './schedule/calendar'
import { useDatabase } from './app/useDatabase'
import { WorkspaceProvider } from './app/workspace'
import { useWorkspaceState, type WorkspaceProps } from './app/useWorkspaceState'
import { trimLeadingSpace } from './app/shortcuts'
import { SchedulePage } from './pages/SchedulePage'
import { PeoplePage } from './pages/PeoplePage'
import { ImportPage } from './pages/ImportPage'
import { SettingsPage } from './pages/SettingsPage'

const pages = {
  schedule: SchedulePage,
  people: PeoplePage,
  import: ImportPage,
  settings: SettingsPage,
}

/**
 * The access check first (backend/Auth/README.md): only a member gets the
 * app and its data calls; a non-member sees the warning window. The local
 * developer sign-in shows only as the "Local Developer" name at the top right.
 */
export default function App() {
  const { access, retry } = useAccessCheck()
  return (
    <div className="flex h-dvh flex-col">
      <div className="min-h-0 flex-1">
        <Gate access={access} retry={retry} />
      </div>
    </div>
  )
}

function Gate({ access, retry }: ReturnType<typeof useAccessCheck>) {
  const screen = accessScreen(access)
  if (screen === 'app') return <Loaded />
  if (screen === 'denied' && access?.me)
    return <AccessDenied me={access.me} retry={retry} />
  return (
    <StatusScreen
      error={
        screen === 'checking'
          ? undefined
          : 'Team Planning could not check your Windows account.'
      }
      title="Can’t verify your Windows account"
      hint="Check that you’re on the company network and signed in to Windows, then try again."
      retryLabel="Check again"
      loading="Checking your Windows account…"
      retry={retry}
    />
  )
}

/** Loads the year asked for, then shows the workspace; the API being down shows Retry. */
function Loaded() {
  const [wanted, setYear] = useState(thisYear)
  const { state, reload } = useDatabase(wanted)
  if (state.status !== 'ready')
    return (
      <StatusScreen
        error={state.status === 'error' ? state.message : undefined}
        retry={() => reload()}
      />
    )
  return (
    <Workspace
      view={state.view}
      year={state.year}
      switching={wanted !== state.year}
      setYear={setYear}
      reload={reload}
    />
  )
}

/** Layout and routing; the pages read the shared state from the context. */
function Workspace(props: WorkspaceProps) {
  const w = useWorkspaceState(props)
  const [collapsed, toggle] = useState(false)
  const Page = pages[w.route]
  return (
    <WorkspaceProvider value={w}>
      <div
        className={
          'grid h-full max-[691px]:flex max-[691px]:flex-col ' +
          (collapsed
            ? 'compact grid-cols-[66px_minmax(0,1fr)]'
            : 'grid-cols-[192px_minmax(0,1fr)]')
        }
        onInput={trimLeadingSpace}
      >
        <Toasts items={w.toast.items} dismiss={w.toast.dismiss} />
        <Sidebar
          collapsed={collapsed}
          toggle={toggle}
          guest={w.guest}
          manager={w.manager}
          route={w.route}
        />
        <main className="flex min-h-0 flex-col px-[26px] pb-3 max-[981px]:px-[14px] max-[691px]:flex-1">
          <Header
            refresh={w.saver.refresh}
            save={
              !w.guest && (
                <SaveButton
                  count={w.headerSave.count}
                  ready={w.headerSave.ready}
                  importing={w.headerSave.importing}
                  saving={w.headerSave.saving}
                  save={w.headerSave.save}
                />
              )
            }
            role={w.role}
            title={titles[w.route]}
            showHelp={w.showHelp}
            setRole={w.setRole}
          />
          <Page />
        </main>
        {w.team.dialogs(w.route === 'schedule')}
        {w.years.asking && (
          <LeaveYearDialog
            count={w.unsaved.count}
            year={w.year}
            saving={w.saver.saving}
            save={() => void w.years.saveAndGo()}
            discard={w.years.discardAndGo}
            stay={w.years.stay}
          />
        )}
        {w.help && (
          <HelpDialog
            guest={w.guest}
            manager={w.manager}
            showHelp={w.showHelp}
          />
        )}
      </div>
    </WorkspaceProvider>
  )
}
