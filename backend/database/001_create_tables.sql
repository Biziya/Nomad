-- Nomad schedule tables. Kept simple: one row per real thing.
-- departments 1─* teams 1─* employees 1─* schedule_entries *─1 shift_codes

CREATE TABLE departments (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        text    NOT NULL UNIQUE CHECK (btrim(name) <> ''),
  sort_order  integer NOT NULL DEFAULT 0
);

CREATE TABLE teams (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  department_id  integer NOT NULL REFERENCES departments (id),
  name           text    NOT NULL CHECK (btrim(name) <> ''),
  UNIQUE (department_id, name)
);

-- Removing an employee sets archived_at, so their past schedule stays.
CREATE TABLE employees (
  id           integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  team_id      integer     NOT NULL REFERENCES teams (id),
  surname      text        NOT NULL CHECK (btrim(surname) <> ''),
  given_name   text        NOT NULL CHECK (btrim(given_name) <> ''),
  register_no  text        NOT NULL UNIQUE CHECK (btrim(register_no) <> ''),
  work_phone   text,
  archived_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX employees_team_id ON employees (team_id);

CREATE TABLE shift_codes (
  code        text    PRIMARY KEY CHECK (btrim(code) <> ''),
  name_mn     text    NOT NULL,
  name_en     text    NOT NULL,
  color       text    NOT NULL CHECK (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order  integer NOT NULL DEFAULT 0
);

-- One row per filled cell. An empty cell has no row. Works for any year.
CREATE TABLE schedule_entries (
  employee_id  integer     NOT NULL REFERENCES employees (id),
  work_date    date        NOT NULL,
  code         text        NOT NULL REFERENCES shift_codes (code) ON UPDATE CASCADE,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   text        NOT NULL,
  PRIMARY KEY (employee_id, work_date)
);
CREATE INDEX schedule_entries_work_date ON schedule_entries (work_date);
