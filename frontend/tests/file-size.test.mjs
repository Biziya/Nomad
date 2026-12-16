import test from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'

const LIMIT = 350
const root = new URL('../src/', import.meta.url)

async function sourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const nested = await Promise.all(
    entries.map((e) =>
      e.isDirectory()
        ? sourceFiles(new URL(e.name + '/', dir))
        : /\.(tsx?|css)$/.test(e.name)
          ? [new URL(e.name, dir)]
          : [],
    ),
  )
  return nested.flat()
}

test(`every source file stays within ${LIMIT} lines`, async () => {
  const over = []
  for (const file of await sourceFiles(root)) {
    const text = await readFile(file, 'utf8')
    const lines = text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
    if (lines > LIMIT) over.push(`${file.pathname.split('/src/')[1]}: ${lines}`)
  }
  assert.deepEqual(over, [], `Split these files:\n${over.join('\n')}`)
})
