import { Plus, Trash2 } from 'lucide-react'
import type { Entry } from '../data'
import { Badge } from '../components/Badge'

/** The shift code table: colour, code and both descriptions, with delete for non-guests. */
export function CodeList({
  entries,
  add,
  remove,
}: {
  entries: Entry[]
  add?: (v: boolean) => void
  /** Deletes an unused code (until Save to database); hidden for guests. */
  remove?: (code: string) => void
}) {
  return (
    <>
      <div className="toolbar line">
        <h2 className="text-[18px] tracking-[-0.5px]">Schedule codes</h2>
        {add && (
          <button className="primary" onClick={() => add(true)}>
            <Plus />
            Add code
          </button>
        )}
      </div>
      <div className="frame">
        <table className="settings min-w-[640px] text-[13px] [&_tr:hover]:bg-canvas">
          <thead>
            <tr>
              <th>Code</th>
              <th>Утга</th>
              <th>Description</th>
              {remove && <th aria-label="Delete" />}
            </tr>
          </thead>
          <tbody>
            {entries.map((item) => (
              <tr key={item.code}>
                <td>
                  <Badge item={item} />
                </td>
                <td className="w-[49%]" lang="mn">
                  {item.mn}
                </td>
                <td>{item.en}</td>
                {remove && (
                  <td className="w-10">
                    <button
                      className="icon-button"
                      aria-label={'Delete code ' + item.code}
                      title="Delete (only if no day uses it)"
                      onClick={() => remove(item.code)}
                    >
                      <Trash2 />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
