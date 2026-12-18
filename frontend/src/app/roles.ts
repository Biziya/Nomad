/** Roles from least to most: Guest reads, Developer edits shifts, Manager also edits people and imports. */
export const roles = ['Guest', 'Developer', 'Manager']

/**
 * The roles a development preview may show. A Developer may preview every
 * role, to check what each one sees; anyone else only their own and those below.
 */
export function previewRoles(real: string | undefined) {
  if (real === 'Developer') return roles
  return roles.slice(0, roles.indexOf(real ?? '') + 1)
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
