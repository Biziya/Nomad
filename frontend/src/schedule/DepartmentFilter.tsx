import { useState, useRef, useEffect } from 'react'
import { Building2, ChevronDown, Search } from 'lucide-react'

type Props = {
  names: string[]
  selected: string[]
  onChange: (names: string[]) => void
}

export function DepartmentFilter({ names, selected, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [query, search] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    function dismiss(e: Event) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])
  const term = query.toLocaleLowerCase().trim()
  const matches = names
    .map((name) => ({ name, position: name.toLocaleLowerCase().indexOf(term) }))
    .filter((m) => m.position >= 0)
    .sort(
      (a, b) =>
        a.position - b.position || (term ? a.name.length - b.name.length : 0),
    )
  const summary =
    selected.length === names.length
      ? 'All departments'
      : selected.length === 1
        ? selected[0]
        : selected.length + ' departments'
  function toggle(name: string) {
    onChange(
      selected.includes(name)
        ? selected.filter((n) => n !== name)
        : [...selected, name],
    )
  }
  return (
    <div
      className="relative z-5 max-[691px]:ml-auto"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          setOpen(false)
          button.current?.focus()
        }
      }}
    >
      <button
        ref={button}
        className="control"
        aria-expanded={open}
        onClick={() => {
          search('')
          setOpen(!open)
        }}
      >
        <Building2 />
        <span className="max-w-[155px] truncate">{summary}</span>
        <ChevronDown />
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] w-[min(282px,90vw)] rounded-[10px] border border-solid border-line bg-surface p-[10px] text-[13px] shadow-[0_8px_30px_#20334520] max-[691px]:max-w-[calc(100vw-28px)]">
          <label className="control">
            <Search />
            <input
              type="search"
              className="flex-1"
              autoFocus
              aria-label="Search departments"
              placeholder="Search departments"
              value={query}
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && matches.length) toggle(matches[0].name)
              }}
            />
          </label>
          <div className="options my-[8px] max-h-[min(35vh,270px)] overflow-auto">
            {matches.map(({ name }) => (
              <label key={name}>
                <input
                  className="size-[16px] flex-none accent-primary"
                  type="checkbox"
                  checked={selected.includes(name)}
                  onChange={() => toggle(name)}
                />
                {name}
              </label>
            ))}
            {!matches.length && <p>No matching departments</p>}
          </div>
          <div className="bulk flex border-0 border-t border-solid border-line pt-[6px]">
            <button onClick={() => onChange(names)}>Show all</button>
            <button onClick={() => onChange([])}>Hide all</button>
          </div>
        </div>
      )}
    </div>
  )
}
