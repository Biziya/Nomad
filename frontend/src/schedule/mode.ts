export type ScheduleMode = 'edit' | 'arrange' | 'view'
export const modeLabels = {
  edit: 'Edit mode',
  arrange: 'Arrange mode',
  view: 'View mode',
}

/** Only managers cycle modes. Reordering needs the complete roster. */
export function scheduleMode(
  role: string,
  filtered: boolean,
  requested: ScheduleMode,
) {
  const manager = role === 'Manager'
  const mode = manager
    ? filtered && requested === 'arrange'
      ? 'edit'
      : requested
    : undefined
  const next: ScheduleMode =
    mode === 'view' ? 'edit' : mode === 'edit' && !filtered ? 'arrange' : 'view'
  return {
    mode,
    next,
    canEdit: mode === 'edit' || role === 'Developer',
    canEditPeople: manager && mode !== 'view',
    canMove: manager && !filtered && mode !== 'view',
  }
}
