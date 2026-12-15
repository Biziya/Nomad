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
