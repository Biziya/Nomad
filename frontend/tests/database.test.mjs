import test from 'node:test'
import assert from 'node:assert/strict'
import { toView } from '../src/app/fromDatabase.ts'

const apiRoster = {
  departments: [
    { id: 1, name: 'GEOLOGY', sortOrder: 10 },
    { id: 2, name: 'GEOPHYSIC', sortOrder: 20 },
  ],
  teams: [
    { id: 5, departmentId: 1, name: 'General' },
    { id: 6, departmentId: 2, name: 'Field' },
  ],
  employees: [
    {
      id: 11,
      teamId: 6,
      surname: 'A.',
      givenName: 'Altan',
      workerId: 'DE1',
      workPhone: null,
      roster: '5/4',
      cycleStart: '2027-01-16',
      jobTitle: 'Geologist',
    },
  ],
}
const apiCodes = [
  {
    code: 'S',
    nameMn: 'Сайт',
    nameEn: 'Site work',
    color: '#bcf0cf',
    sortOrder: 30,
  },
]

test('database answers become the roster, codes and days the screen uses', () => {
  const view = toView(apiRoster, apiCodes, {
    year: 2026,
    days: { 11: ['S', ''] },
  })
  assert.deepEqual(view.roster.departments, ['GEOLOGY', 'GEOPHYSIC'])
  assert.deepEqual(view.roster.teams, [
    { department: 'GEOLOGY', name: 'General' },
    { department: 'GEOPHYSIC', name: 'Field' },
  ])
  assert.deepEqual(view.roster.workers, [
    {
      id: '11',
      department: 'GEOPHYSIC',
      team: 'Field',
      surname: 'A.',
      givenName: 'Altan',
      workerId: 'DE1',
      registerNo: '',
      phone: '',
      jobTitle: 'Geologist',
      roster: '5/4',
      cycleStart: '2027-01-16',
    },
  ])
  assert.deepEqual(view.entries, [
    { code: 'S', mn: 'Сайт', en: 'Site work', color: '#bcf0cf' },
  ])
  assert.deepEqual(view.days.get('11'), ['S', ''])
})
