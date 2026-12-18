/** Roles from least to most: Guest reads, Developer edits shifts, Manager also edits people and imports. */
export const roles = ['Guest', 'Developer', 'Manager']

/** The roles a development preview may show: the real role and those below it. */
export function previewRoles(real: string | undefined) {
  return roles.slice(0, roles.indexOf(real ?? '') + 1)
}

/**
 * The role the app acts as: the preview when it is allowed, else the real
 * role. Guest while the real role is unknown, so nothing can be edited.
 */
export function shownRole(real: string | undefined, preview: string | null) {
  const allowed = previewRoles(real)
  if (preview && allowed.includes(preview)) return preview
  return allowed.at(-1) ?? 'Guest'
}
