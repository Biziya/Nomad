> Historical: a review of an early version of the frontend. It does not describe the app as it is today.

# Nomad frontend review

Baseline at 7c616e7. Seven Node tests, strict TypeScript and both local builds passed.

## Priorities

| Priority | Location and risk | Next step |
| --- | --- | --- |
| Critical | App.useStored parses unchecked JSON and replaces entire keys from stale tabs | Validate reads, preserve invalid records and reject stale writes including undo |
| High | App owns navigation, dialogs, settings and the entire grid | Extract sections without changing markup |
| High | useRange and useHistory mix browser handling with untested operations | Test overlapping moves, bounds, failed writes, role changes and 100-step history |
| High | data.ts derives initial worker IDs by row position | Keep sample order fixed and test IDs through edits and transfers |
| High | rules.ts treats two existing R+T starts differently from two new starts | Characterize existing behavior and defer rule changes |
| Medium | App repeats row lookups per cell and validates all visible workers | Measure affected-row validation and isolated rendering |
| Medium | RosterEditor and ManageTeam duplicate checks and inspect markup | Share validation and make creation choices explicit |
| Low | style.css has superseded declarations and unused .new-department rules | Remove proven duplicates and check sticky and narrow layouts |

## Baseline measurements

Synthetic 31-day schedules, four departments, local production builds and headless Chromium.
Interaction times include two animation frames. Medians of five trials except clear and undo
(three). First contentful paint is one observation per size.

| Operation in ms | 67 workers | 500 workers |
| --- | ---: | ---: |
| First contentful paint | 168 | 504 |
| Select cell | 33 | 106 |
| Open picker | 33 | 170 |
| Assign code | 51 | 233 |
| Search | 33 | 52 |
| Clear search | 67 | 334 |
| Extend selection | 33 | 78 |
| Clear six cells | 34 | 133 |
| Undo | 34 | 84 |

A separate single-cell validation benchmark took 3.5 and 35.9 ms respectively.
Proposed targets are under 100 ms for edits and 200 ms for search. Repeat with the same
synthetic workload before adopting additional optimizations.

## Compatibility boundaries

Keep nomad.team (including legacy rosters), nomad.codes, nomad.schedule.2026 and
the session-only nomad.previewRole. The app handles 365 days in 2026. Other years
require a separate migration decision. Keep all roles, confirmations, bilingual codes,
Excel aliases, visual layout and existing exceptions. Never publish local schedules or environment files.

## Follow-up on the merged work

The priorities above describe the original MVP. By 1f6ce20, browser snapshot checks,
history and range tests, component extraction, CSS cleanup, lazy Excel loading,
affected-worker validation, row windowing and the local check script had landed.
The following work builds on that revision. Effort and risk refer to implementing each fix.

| Priority | Finding and impact | Change and benefit | Effort / risk |
| --- | --- | --- | --- |
| Critical | `storage.ts` in `validTeam` accepted a current worker without the teams array. Legacy loading could then replace a stable ID with an edited register. Duplicate IDs share shifts and missing team links hide workers. | Reject incomplete current records and broken links before opening the workspace. Leave stored bytes intact and keep valid legacy loading. | S / Med |
| High | `RosterEditor.tsx` repeated the team lookup after `updateWorker`. Tests covered the individual worker but skipped the final roster change. | Stage the worker and any new team together in `team.ts`. Confirm once, with the original roster unchanged until acceptance. | S / Low |
| Medium | `useRowWindow.ts` expanded every row permanently on the first Tab, even from search. | Keep both ends, the focused row and its neighbors available in `ScheduleTable.tsx`. Preserve full rendering for find and print. | M / Med |

### Reproducing the keyboard measurement

Use an isolated copy of tracked frontend files without local shifts or environment
files. Set each of the four demo counts in `data.ts` to 125 in that copy only.
Build and preview December 2026 in Developer mode on a fresh local origin.
In headless Chromium, reload before each of five trials, wait two animation
frames, dispatch a bubbling Tab keydown on the employee search input and
time through two more animation frames with `performance.now()`.

| 500 workers, 31 days | Before | After |
| --- | ---: | ---: |
| Median keydown to second frame | 369 ms | 33 ms |
| Mounted day buttons before and after Tab | 899 → 15,500 | 930 → 930 |

This isolates the key handler. Separate native Tab and Shift+Tab checks crossed
the first and last row boundaries and Manager name controls. Enter opened the
picker and a beforeprint event restored 15,500 cells. Guest editing was disabled.
A Manager register edit waited for confirmation, then survived undo, redo and
reload. No console errors appeared. These timings do not remeasure the other
operations in the baseline table.

### Local verification in priority order

1. Run `npm run check` in frontend and `dotnet build ../backend/Nomad.slnx`.
   On a disposable origin only, verify a valid legacy roster loads and a damaged
   current roster shows the read error without changing any saved key.
2. As Manager, edit a register and change departments into a new team. Cancel,
   then repeat and confirm. Verify shifts stay with the worker through undo,
   redo and reload. Import the fixture twice and check duplicate rejection.
3. With 500 workers, scroll to the middle, Tab from the toolbar and reverse
   from the footer. Cross rows in both directions, open and dismiss the picker,
   Shift-click a range, move it and Ctrl-drag an overlapping copy. Check sticky
   headers and columns at desktop and phone widths. Check Ctrl+F and print.

Keep the sample order fixed while IDs depend on position. Existing unmatched
travel starts retain their tested exception. The schedule key and calendar
remain limited to 2026. Changing those contracts requires a separate decision.

### Mobile and drag regression results

Tested a production build with 500 demo workers in gstack Chromium. At
320×568, 390×844, 568×320, 667×375, 691×420, 768×1024, 844×390 and
1440×900, scroll to the bottom right. December 31 for worker 500 was
reachable at every size. The header stayed pinned, as did department,
team and name. Register and phone scrolled away only below 691 px.
There was no horizontal page overflow.

- At 568×320 the original 51 px frame hid all shifts behind the header.
  The schedule now keeps at least 150 px. Scroll the page vertically on short
  screens to reach the footer. The settings table keeps its existing sizing.
- With touch emulation at 390×664, tap December 11 on the first row, then
  swipe the selection to December 14. The shift moved without panning.
  Undo and repeat onto December 12. Weekend validation rejected the move.
  Swipes starting outside the selection still scrolled in both directions.
- With dispatched pointer events, set December 2 to AL, Shift-click through
  December 4, then drag left one day. The last source cell cleared. Undo
  and redo restored both states. A Ctrl-drag on the same original range
  retained the last source cell. Out-of-bounds drops left values unchanged.
  Reverse selection covered six cells and pointer cancellation cleared it.
- With dispatched HTML drag events, the Manager drop list at 320 px went
  from 521 px of content in a 286 px panel to 286 px without side scrolling.
  Cancel left the worker in place. Directory transfers excluded the current
  team, highlighted the destination and waited for confirmation. Confirm,
  undo and redo all put the worker in the expected team.

These checks used Chromium emulation and browser events. Physical devices,
Safari and native desktop mouse drags were not tested.
