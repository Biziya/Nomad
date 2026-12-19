# Timesheet import

The Import page takes one department timesheet (.xlsx), the file each department fills in for a
period such as `20261121-20261231_GEOS_.xlsx`, and saves the staff, every day's code and the code
legend from it. Nothing is found by position; everything is found by its header text.

## How the file is read

| Step | Code | What happens |
| ---- | ---- | ------------ |
| Main sheet | `TimesheetLayout` | The first sheet with a header row (rows 1–20) holding both **Name/Нэр** and **Employee Code/Ажилтны код**, in Latin or Mongolian, any case. Job title and № are optional. Merged header cells count as one column. |
| Days | `TimesheetLayout`, `TimesheetReader` | Under the header, the longest run of day numbers 1–31. The first date in the header row (G8) dates the first column; each next column is a day on, so 30 → 1 moves to the next month. Weekday letters above the numbers must match. A later header date (Q8) ends the part the allowances count; otherwise a month from the start, less a day. |
| Staff | `TimesheetRows`, `TimesheetNames` | From under the day numbers to the first row with no name or a footer line (Daily Manhours, НЭМЭЛТ ТАЙЛБАР, Prepared/Checked/Approved by). Values are trimmed, codes are upper case without spaces. Names are taken as written: the part in CAPITALS is the surname; when that isn't clear the whole name is the given name, with no surname (migration 009). Nothing warns about names. |
| Legend | `CodeLegend` | The sheet named Тайлбар (or any other sheet with a **Code** header): code, Mongolian meaning, English description. |
| File name | `TimesheetReader` | `YYYYMMDD-YYYYMMDD` is the period (a warning if the sheet differs); the word after it is the department. |
| Edits | `TimesheetEdits` | The user's preview edits (employee code, name, job title, day codes, by Excel row), put over the rows read. The file is never changed. |
| Database | `TimesheetCheck`, `TimesheetPeople` | Who is new, updated or unchanged, what changes, and every problem. A row with no employee code is an intern: matched by name among interns, else given the next internal ID (`INTERN-0001`). An intern who later comes with a real code is matched by name and the ID is replaced by that code. |

Not imported: the Мэдээлэл sheet, the legend printed at the top of the main sheet, notes,
signatures, the footer and the allowance columns themselves.

**Errors** block the save: no Name and Employee Code columns, no day numbers, dates or weekdays
that don't fit, an employee code used twice, a code belonging to a removed person, a name edited to nothing.
**Warnings** don't: a code not in any list (saved as an "unknown code"), a job title that
changes, allowance totals that differ from the file's, a file name period that differs. A
missing employee code and the way a name splits never warn. All checks run again on every edit
in the preview, so an error such as a duplicate code can be fixed there.

## Allowance rules

`appsettings.json` → `Timesheet:Allowances`, one rule per allowance column, copied from the
COUNTIF formulas in the department files:

```json
{ "Name": "UB meal", "Header": [ "UB meal allowance" ], "Codes": [ "UB", "UB+T", "WW+T", "D", "D+T" ] }
```

`Codes` are the day codes the rule counts over the counted part of the period (21 Nov – 20 Dec in
the example). `Header` lists words that must all appear in the file's column header, so the
preview can show the file's own value next to the app's and warn when they differ. Change a rule
here and restart the API. (The blank template keeps the department file's own formulas, below.)

## The blank template

**Excel template** on the Import page downloads `GET /api/import/timesheet/template?start=yyyy-MM-dd`
(by default the coming 21st). It is the GEOS department file itself, `blank-timesheet.xlsx`
(embedded in the build), with every staff value removed: names, job titles, employee codes, day
codes, cached formula values, the period-only note above the days, and the file's SharePoint
metadata. Everything else is the file's: colours and borders, the code legend at the top, the
Тайлбар and Мэдээлэл sheets, the 57 numbered rows, the allowance columns and their formulas,
the colour rules, Daily Manhours, Comments and the signatures.

`TimesheetTemplate` fits it to the period: day columns are added or removed (periods are 39–42
days; the file has 41), the weekday letters, day numbers and the three date blocks above them
are written, weekend columns get the file's grey, each allowance formula counts from the first
day to the last counted day on every row, Daily Manhours adds up all 57 rows, and one dropdown
from the legend covers every day cell. To change the layout, edit `blank-timesheet.xlsx` in Excel
(keep it empty of real people) and check `TimesheetTemplateTests` still pass.

## What a save does

One transaction (`Data/Repositories/TimesheetImportRepository.cs`), with the preview edits put
over the file again: new legend codes are added and
changed descriptions updated (no code is deleted); the chosen department and its General team are
made if missing; people are matched by employee code (existing: name and job title updated, team
kept; new: the chosen department, team General); every day of the file's range is saved for every
person in it, an empty cell clearing that day, while other dates and other people are untouched.
A day equal to the person's roster stores nothing, as with every other save. Last, a row in
`timesheet_imports` records the file, who, when, the counts and what changed.

**Undo** (`TimesheetUndo.cs`) puts back the latest import's days, people, codes and any
department or team it made. It is refused, and nothing changes, once anyone has edited one of
its days or people since.

## Tests

`tests/Nomad.Tests/TimesheetSample.cs` builds a workbook in the department layout with made-up
people. To also run the checks on a real file, which is never committed, point
`NOMAD_TIMESHEET_SAMPLE` at it before `dotnet test`.
