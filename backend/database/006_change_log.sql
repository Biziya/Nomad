-- Every saved change, one row each, for the History panel: who, when, what.
-- A cell row names the person and day with the code before and after; other
-- rows (people, teams, departments, codes) carry a plain-words summary.
-- Nothing reads this to build the schedule; it only records.

CREATE TABLE change_log (
  id           bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  changed_at   timestamptz NOT NULL DEFAULT now(),
  changed_by   text        NOT NULL,
  what         text        NOT NULL CHECK (what IN ('cell', 'person', 'team', 'department', 'code')),
  employee_id  integer     REFERENCES employees (id),
  work_date    date,
  before       text        NOT NULL DEFAULT '',
  after        text        NOT NULL DEFAULT '',
  summary      text        NOT NULL DEFAULT ''
);
CREATE INDEX change_log_changed_at ON change_log (changed_at DESC);
CREATE INDEX change_log_employee ON change_log (employee_id, work_date);
