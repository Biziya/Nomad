import { useState } from 'react'
import { Toasts } from './components/Toast'
import { Sidebar, Header, titles } from './components/Layout'
import { HelpDialog } from './components/HelpDialog'
import { HistoryDialog } from './components/HistoryDialog'
import { StatusScreen } from './components/StatusScreen'
import { SaveStatus } from './components/SaveStatus'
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

/** Loads the year asked for, then shows the workspace; the API being down shows Retry. */
export default function App() {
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
          'grid h-dvh max-[691px]:flex max-[691px]:flex-col ' +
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
            refresh={w.autosave.refresh}
            save={!w.guest && <SaveStatus saving={w.autosave.saving} />}
            role={w.role}
            title={titles[w.route]}
            showHelp={w.showHelp}
            showHistory={w.guest ? undefined : () => w.showHistory(true)}
            setRole={w.setRole}
          />
          <Page />
        </main>
        {w.team.dialogs(w.route === 'schedule')}
        {w.historyOpen && (
          <HistoryDialog
            year={w.year}
            month={w.month}
            roster={w.roster}
            close={() => w.showHistory(false)}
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
