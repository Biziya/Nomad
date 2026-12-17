import { Modal } from '../components/Modal'
import { Badge } from '../components/Badge'
import type { Entry } from '../data'
import type { Range } from './range'

/** "A.Altan · March 4" for one cell, else "6 cells selected". */
export function pickerTitle(
  range: Range | null,
  count: number,
  rows: { name: string }[],
  month: string,
) {
  const at = range?.start
  return at && count === 1
    ? rows[at.row].name + ' · ' + month + ' ' + (at.col + 1)
    : count + ' cells selected'
}

export function CodePicker({
  title,
  entries,
  current,
  count,
  assign,
  close,
}: {
  title: string
  entries: Entry[]
  current: string | null | undefined
  count: number
  assign: (code: string) => void
  close: () => void
}) {
  return (
    <Modal title={title} close={close}>
      <div className="choices mb-[16px] max-h-[52vh] overflow-auto">
        {entries.map((item) => (
          <button
            className="w-full justify-start rounded-[5px] p-[7px] text-left text-[13px] hover:bg-[#edf1f4] aria-pressed:bg-[#dff5ed]"
            key={item.code}
            aria-pressed={item.code === current}
            onClick={() => assign(item.code)}
          >
            <Badge item={item} />
            {item.en}
          </button>
        ))}
      </div>
      <button className="control" onClick={() => assign('')}>
        Clear {count === 1 ? 'cell' : 'cells'}
      </button>
    </Modal>
  )
}
