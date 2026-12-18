import { useWorkspace } from '../app/workspace'
import { ManageTeam } from '../team/ManageTeam'
import { mergeRoster } from '../team/team'

/** People & teams (managers): departments and teams, add a worker, removed people. */
export function PeoplePage() {
  const { roster, team, notify, controls, selected, filter } = useWorkspace()
  return (
    <div className="people-page">
      <ManageTeam
        key={team.revision}
        notify={notify}
        controls={controls}
        drag={team.drag}
        roster={roster}
        edit={team.setTarget}
        current={selected.length === 1 ? selected[0] : ''}
        apply={(batch, message) => {
          if (!team.updateRoster(mergeRoster(roster, batch), message))
            return false
          if (batch.workers.length === 1) filter([batch.workers[0].department])
          return true
        }}
      />
    </div>
  )
}
