/** Only a manager with the full roster visible can switch to arranging. */
export function scheduleMode(
  role: string,
  filtered: boolean,
  arranging: boolean,
) {
  const manager = role === 'Manager'
  const active = manager && !filtered && arranging
  return {
    active,
    mode: manager ? (active ? 'arrange' : 'edit') : undefined,
    canEdit: (manager || role === 'Developer') && !active,
    canEditPeople: manager,
    canMove: manager && !filtered,
    toggleTitle: filtered
      ? 'Clear search and filters to arrange'
      : active
        ? 'Switch to Edit mode'
        : 'Switch to Arrange mode',
  }
}
