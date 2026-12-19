-- Department timesheet imports (Import page). A timesheet carries each
-- person's job title, so employees get a column for it. Each saved import
-- leaves one row: what was read, by whom, the counts, and what it changed
-- (undo), so the last import can be put back while nobody has edited since.

ALTER TABLE employees ADD COLUMN job_title text;

CREATE TABLE timesheet_imports (
  id                bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  file_name         text        NOT NULL,
  sheet_name        text        NOT NULL,
  department        text        NOT NULL,
  first_day         date        NOT NULL,
  last_day          date        NOT NULL CHECK (last_day >= first_day),
  imported_by       text        NOT NULL,
  imported_at       timestamptz NOT NULL DEFAULT now(),
  people_added      integer     NOT NULL,
  people_updated    integer     NOT NULL,
  people_unchanged  integer     NOT NULL,
  people_skipped    integer     NOT NULL,
  days_saved        integer     NOT NULL,
  warnings          integer     NOT NULL,
  -- People, days and codes before and after the import (TimesheetUndo).
  undo              jsonb       NOT NULL,
  undone_at         timestamptz,
  undone_by         text
);
CREATE INDEX timesheet_imports_imported_at ON timesheet_imports (imported_at DESC);
