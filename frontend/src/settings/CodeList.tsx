import { useEffect, useRef } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Entry } from '../data'
import { Badge } from '../components/Badge'

/**
 * The shift code table: tick, No., code, Утга and Description. Non-guests
 * tick rows to delete them and click a row to edit it; guests only read.
 */
export function CodeList({
  entries,
  ticked,
  setTicked,
  add,
  remove,
  open,
}: {
  entries: Entry[]
  ticked: Set<string>
  setTicked: (next: Set<string>) => void
  /** Opens Add code; hidden for guests, like the other actions. */
  add?: () => void
  /** Asks to delete the ticked codes. */
  remove?: () => void
  /** Opens a row for editing. */
  open?: (item: Entry) => void
}) {
  const count = entries.filter((e) => ticked.has(e.code)).length
  const all = entries.length > 0 && count === entries.length
  const head = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (head.current) head.current.indeterminate = count > 0 && !all
  }, [count, all])
  const tick = (code: string, on: boolean) => {
    const next = new Set(ticked)
    if (on) next.add(code)
    else next.delete(code)
    setTicked(next)
  }
  return (
    <>
      <div className="toolbar line">
        <h2 className="text-[18px] tracking-[-0.5px]">Schedule codes</h2>
        {add && remove && (
          <div className="line">
            <button
              className="danger-action"
              disabled={!count}
              onClick={remove}
              title={count ? undefined : 'Tick codes to delete them'}
            >
              <Trash2 />
              {count ? 'Delete (' + count + ')' : 'Delete'}
            </button>
            <button className="primary" onClick={add}>
              <Plus />
              Add code
            </button>
          </div>
        )}
      </div>
      <div className="frame">
        <table className="settings code-table min-w-[640px] text-[13px]">
          <thead>
            <tr>
              {open && (
                <th className="tick">
                  <input
                    ref={head}
                    type="checkbox"
                    aria-label="Select every code"
                    checked={all}
                    onChange={() =>
                      setTicked(new Set(all ? [] : entries.map((e) => e.code)))
                    }
                  />
                </th>
              )}
              <th className="number">No.</th>
              <th>Code</th>
              <th>Утга</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((item, i) => (
              <tr
                key={item.code}
                className={
                  open
                    ? 'editable' + (ticked.has(item.code) ? ' ticked' : '')
                    : undefined
                }
                tabIndex={open ? 0 : undefined}
                title={open ? 'Click to edit ' + item.code : undefined}
                onClick={(e) =>
                  !(e.target as HTMLElement).closest('.tick') && open?.(item)
                }
                onKeyDown={(e) =>
                  e.key === 'Enter' && e.target === e.currentTarget && open?.(item)
                }
              >
                {open && (
                  <td className="tick">
                    <input
                      type="checkbox"
                      aria-label={'Select ' + item.code}
                      checked={ticked.has(item.code)}
                      onChange={(e) => tick(item.code, e.target.checked)}
                    />
                  </td>
                )}
                <td className="number">{i + 1}</td>
                <td>
                  <Badge item={item} />
                </td>
                <td className="w-[45%]" lang="mn">
                  {item.mn}
                </td>
                <td>{item.en}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
