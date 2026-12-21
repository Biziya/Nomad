/** Roles from least to most: Guest reads, Developer edits shifts, Manager also edits people and imports. */
const roles = ['Guest', 'Developer', 'Manager']

/**
 * The roles a development preview may show. A Developer or Manager gets the
 * switch, to check what each role sees; it changes only the screen, as the
 * server still decides with the real role. A Guest has just their own.
 */
export function previewRoles(real: string | undefined) {
  if (real === 'Developer' || real === 'Manager') return roles
  return roles.includes(real ?? '') ? [real as string] : ['Guest']
}

type Env = { DEV?: boolean; VITE_ROLE_PREVIEW?: string }

/**
 * Whether a Developer or Manager gets the role switch: always in `npm run dev`, and in a
 * built site when VITE_ROLE_PREVIEW=true (temporary on the server, see
 * .env.production). It only changes the screen.
 */
export function rolePreviewOn(env: Env | undefined): boolean {
  if (!env) return false
  return env.DEV === true || env.VITE_ROLE_PREVIEW?.trim().toLowerCase() === 'true'
}

export const ROLE_PREVIEW = rolePreviewOn(import.meta.env as Env | undefined)

/**
 * The role the app acts as: the preview when it is allowed, else the real
 * role. Guest while the real role is unknown, so nothing can be edited.
 */
export function shownRole(real: string | undefined, preview: string | null) {
  const allowed = previewRoles(real)
  if (preview && allowed.includes(preview)) return preview
  return real && roles.includes(real) ? real : 'Guest'
}
