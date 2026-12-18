import { createContext, useContext, type ReactNode } from 'react'
import type { Workspace } from './useWorkspaceState'

const Context = createContext<Workspace | null>(null)

export function WorkspaceProvider({
  value,
  children,
}: {
  value: Workspace
  children: ReactNode
}) {
  return <Context.Provider value={value}>{children}</Context.Provider>
}

/** The shared state of the open workspace; only inside WorkspaceProvider. */
export function useWorkspace() {
  const workspace = useContext(Context)
  if (!workspace) throw new Error('useWorkspace needs a WorkspaceProvider.')
  return workspace
}
