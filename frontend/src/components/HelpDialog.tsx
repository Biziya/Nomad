import { Modal } from './Modal'
export function HelpDialog({
  guest,
  manager,
  showHelp,
}: {
  guest: boolean
  manager: boolean
  showHelp: (v: boolean) => void
}) {
  return (
    <Modal title="Help & shortcuts" close={() => showHelp(false)}>
      <div className="guide [&_details]:border-0 [&_details]:border-t [&_details]:border-solid [&_details]:border-line [&_summary]:cursor-pointer [&_summary]:py-[11px] [&_summary]:font-semibold [&_summary]:text-primary">
        <b>{guest ? 'Find a shift' : 'Change a shift'}</b>
        {guest ? (
          <p>
            Search by name, worker ID, Register No or phone. Hover over a code to see
            what it means.
          </p>
        ) : (
          <>
            <p>
              Click a day twice to pick a code. For several days, drag across
              the cells and choose <strong>Assign code</strong>.
            </p>
            <dl>
              {[
                ['Extend selection', 'Shift + click'],
                ['Move shifts', 'Drag selected cells'],
                ['Copy shifts', 'Ctrl + drag'],
                ['Copy and paste cells', 'Ctrl + C / Ctrl + V'],
                ['Clear shifts', 'Delete or Backspace'],
                ['Deselect', 'Esc'],
                ['Undo', 'Ctrl + Z'],
                ['Redo', 'Ctrl + Y or Ctrl + Shift + Z'],
              ].map(([label, key]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{key}</dd>
                </div>
              ))}
            </dl>
            <p>
              On Mac, use ⌘ for Ctrl. You can undo up to 100 changes until you
              reload the page.
            </p>
            {manager && (
              <p>
                Click <strong>Edit mode</strong> to arrange rows. Drag a handle
                or focus it and press Alt + ↑ or ↓. Click <strong>Arrange mode</strong> to
                return to editing shifts.
              </p>
            )}
            <details>
              <summary>Why can’t I save a shift?</summary>
              <p>
                Use UB on weekdays only. Between R+T and S+T, Team Planning fills blank
                days with S. Clear any other codes first.
              </p>
            </details>
            <details>
              <summary>Add a schedule code</summary>
              <p>
                In Settings, choose <strong>Add code</strong>. Enter both
                descriptions and pick a color or type a hex value like #12AB34.
              </p>
            </details>
            <details>
              <summary>Manage people and teams</summary>
              <p>
                {!manager && 'This needs the Manager role. '}Open{' '}
                <strong>People &amp; teams</strong> in the sidebar to add
                workers or create teams. Each new department needs a team. Excel
                files (a month of the schedule or the staff list) go in{' '}
                <strong>Import</strong>.
              </p>
              <p>
                Click a name to edit it. Drag a worker to another team, then
                choose <strong>Move worker</strong>. You can only delete empty
                teams and departments.
              </p>
            </details>
          </>
        )}
        <details>
          <summary>Switch access levels</summary>
          <p>
            Click your initials and choose an access level. Guests can only view
            the schedule.
          </p>
        </details>
        <details>
          <summary>Where are my changes saved?</summary>
          <p>
            Only when you press Save to database (or Ctrl + S). Until then your
            changes show in amber and the button counts them. Undo (Ctrl + Z)
            works on changes you haven’t saved yet. If someone else changed the
            same day first, nothing is saved: that day is outlined in red and
            shows their value, and your other changes stay for the next save.
            Use Refresh data beside Help to load other people’s changes.
          </p>
        </details>
      </div>
    </Modal>
  )
}
