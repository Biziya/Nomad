import test from 'node:test'
import assert from 'node:assert/strict'

// sessionStorage as in a browser tab.
const store = new Map()
globalThis.sessionStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}

const draftModule = '../src/import/importDraft.ts'
const preview = { fileName: 'a.xlsx', people: [{ row: 12 }] }
const tick = () => new Promise((r) => setTimeout(r, 10))

test('the upload, preview, edits and department outlive the page and a reload', async () => {
  const first = await import(draftModule + '?tab=1')
  const file = new File([new Uint8Array([80, 75, 3, 4, 255])], 'a.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const edits = { 17: { employeeCode: 'AMNS147' } }
  first.saveDraft({ file, preview, edits, department: 'GEOS' })
  // Going to another page and back: the same draft, in memory.
  assert.equal(first.restoreDraft().file, file)
  await tick()

  // A reload: a fresh module reads it back from sessionStorage.
  const reloaded = await import(draftModule + '?tab=2')
  const back = reloaded.restoreDraft()
  assert.deepEqual(back.preview, preview)
  assert.deepEqual(back.edits, edits)
  assert.equal(back.department, 'GEOS')
  assert.equal(back.file.name, 'a.xlsx')
  assert.deepEqual([...new Uint8Array(await back.file.arrayBuffer())], [80, 75, 3, 4, 255])

  reloaded.clearDraft()
  assert.equal(reloaded.restoreDraft(), null)
  assert.equal((await import(draftModule + '?tab=3')).restoreDraft(), null)
})
