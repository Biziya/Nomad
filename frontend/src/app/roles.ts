/** Roles from least to most: Guest reads, Developer edits shifts, Manager also edits people and imports. */
const roles = ['Guest', 'Developer', 'Manager']

/**
 * The roles a development preview may show. Only a Developer gets the
 * switch, to check what each role sees; it changes only the screen, as the
 * server still decides with the real role. Anyone else has just their own.
 */
export function previewRoles(real: string | undefined) {
  if (real === 'Developer') return roles
  return roles.includes(real ?? '') ? [real as string] : ['Guest']
}

/**
 * The role the app acts as: the preview when it is allowed, else the real
 * role. Guest while the real role is unknown, so nothing can be edited.
 */
export function shownRole(real: string | undefined, preview: string | null) {
  const allowed = previewRoles(real)
  if (preview && allowed.includes(preview)) return preview
  return real && roles.includes(real) ? real : 'Guest'
}
