import type { Edits } from './edits'
import type { TimesheetPreview } from './timesheet'

/**
 * The upload the Import page is working on: the file, its preview, the
 * user's edits and the chosen department. It lives here, outside the page,
 * so going to another page and back keeps it, and in sessionStorage, so a
 * reload of the tab keeps it too. It goes only after a save, Remove, or a
 * new upload.
 */
export type ImportDraft = {
  file: File
  preview: TimesheetPreview
  edits: Edits
  department: string
}

const key = 'nomad.importDraft'
let current: ImportDraft | null = null
// The file as base64, worked out once per file.
let encoded: { file: File; data: Promise<string> } | null = null

export const getDraft = () => current

export function saveDraft(draft: ImportDraft) {
  current = draft
  if (encoded?.file !== draft.file)
    encoded = { file: draft.file, data: toBase64(draft.file) }
  const { file } = encoded
  void encoded.data.then((data) => {
    if (current !== draft) return
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          name: file.name,
          type: file.type,
          data,
          preview: draft.preview,
          edits: draft.edits,
          department: draft.department,
        }),
      )
    } catch {
      // Too big for this tab's storage: kept in memory only, until a reload.
      sessionStorage.removeItem(key)
    }
  })
}

export function clearDraft() {
  current = null
  encoded = null
  sessionStorage.removeItem(key)
}

/** The draft kept in this tab before a reload, or null. */
export function restoreDraft(): ImportDraft | null {
  if (current) return current
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (!saved?.data || !saved.preview) return null
    const bytes = Uint8Array.from(atob(saved.data), (c) => c.charCodeAt(0))
    const file = new File([bytes], saved.name, { type: saved.type })
    current = {
      file,
      preview: saved.preview,
      edits: saved.edits ?? {},
      department: saved.department ?? '',
    }
    encoded = { file, data: Promise.resolve(saved.data) }
    return current
  } catch {
    sessionStorage.removeItem(key)
    return null
  }
}

async function toBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}
