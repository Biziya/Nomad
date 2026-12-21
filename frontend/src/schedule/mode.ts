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
    canEdit: (manager || role === 'Developer') && !active,
    canEditPeople: manager && !active,
    toggleTitle: filtered
      ? 'Clear search and filters to arrange'
      : active
        ? 'Switch to Edit mode'
        : 'Switch to Arrange mode',
  }
}
