-- Creates every Nomad table in an EMPTY database, the same way the API does on its first start.
-- Run it once on TeamPlaningDev (pgAdmin Query Tool, or psql with -v ON_ERROR_STOP=1).
-- Each script runs in its own transaction and is recorded in schema_versions, so the API
-- later sees it as done. Made from backend/database/001-010 on 2026-12-20.

CREATE TABLE IF NOT EXISTS schema_versions (
  script      text        PRIMARY KEY,
  applied_at  timestamptz NOT NULL DEFAULT now()
);

-- ===== 001_create_tables.sql =====
BEGIN;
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

INSERT INTO schema_versions (script) VALUES ('001_create_tables.sql');
COMMIT;

-- ===== 002_seed_shift_codes.sql =====
BEGIN;
-- Shift codes, copied from the frontend's list in src/data.ts.
-- Re-running is safe: existing codes are left as they are.
INSERT INTO shift_codes (code, name_mn, name_en, color, sort_order) VALUES
  ('UB', 'Улаанбаатарт ажилласан өдрүүд', 'Ulaanbaatar office', '#ffe0a1', 10),
  ('UB+T', 'Улаанбаатарт ажиллаад орой нь галт тэргээр зорчсон өдрүүд', 'Train after work in Ulaanbaatar', '#ffbe73', 20),
  ('S', 'Сайт дээр ажилласан өдрүүд', 'Site work', '#bcf0cf', 30),
  ('S+T', 'Сайт дээр ажиллаад орой нь галт тэргээр зорчсон өдрүүд', 'Train after site work', '#79dea5', 40),
  ('R', 'Нөхөн амарсан өдрүүд', 'Recuperation', '#c9dcfa', 50),
  ('R+T', 'Нөхөн амраад орой нь галт тэргээр зорчсон өдрүүд', 'Train after recuperation', '#bcb7f5', 60),
  ('W+T', 'Ажлын бус өдрийн орой галт тэргээр зорчсон тохиолдол', 'Train on a day off', '#dde2ea', 70),
  ('WW+T', 'Ажлын бус өдөр ажиллаад орой нь галт тэргээр зорчсон тохиолдол', 'Train after working on a day off in Ulaanbaatar', '#cbd3dd', 80),
  ('SSH', 'Сайншандад ажилласан өдрүүд', 'Sainshand office', '#f8cdd2', 90),
  ('SSH+T', 'Сайншандад ажиллаад орой нь галт тэргээр зорчсон өдрүүд', 'Train after work in Sainshand', '#ffa9af', 100),
  ('CT', 'Автомашинаар УБ-ДГ/ДГ-УБ чиглэлд зорчсон өдрүүд', 'By car between Ulaanbaatar and Dornogobi', '#d1d5ec', 110),
  ('UPL', 'Цалингүй чөлөөтэй байсан өдрүүд', 'Unpaid leave', '#dfc2ed', 120),
  ('UPL+T', 'Цалингүй чөлөөтэй байсан өдрийн орой галт тэргээр зорчсон тохиолдол', 'Train after unpaid leave', '#cca6dc', 130),
  ('AL', 'Ээлжийн амралттай байсан өдрүүд', 'Annual leave', '#fff2a5', 140),
  ('AL+T', 'Ээлжийн амралттай байсан өдрийн орой галт тэргээр зорчсон тохиолдол', 'Train after annual leave', '#ffe27c', 150),
  ('PL', 'Цалинтай чөлөөтэй байсан өдрүүд', 'Paid leave', '#ebd8f5', 160),
  ('PL+T', 'Цалинтай чөлөөтэй байсан өдрийн орой нь галт тэргээр зорчсон тохиолдол', 'Train after paid leave', '#ddbcee', 170),
  ('SL', 'Өвчтэй байсан өдрүүд', 'Sick leave', '#dae594', 180),
  ('M', 'Гадаадад томилолтоор ажилласан өдрүүд', 'Work trip abroad', '#cce9a8', 190),
  ('D', 'Гэрээс буюу зайнаас ажилласан өдрүүд', 'Remote work', '#adf1ef', 200),
  ('D+T', 'Гэрээс буюу зайнаас ажилласан өдрийн орой галт тэргээр зорчсон өдрүүд', 'Train after remote work', '#80e5e6', 210),
  ('OTH', 'Бусад', 'Other', '#dae1f4', 220),
  ('OA+T', 'Дорноговь аймгаас бусад аймаг руу томилолтоор ажиллахаар зорчсон өдөр', 'Travel to another province', '#e4f3da', 230),
  ('OA', 'Дорноговь аймгаас бусад аймагт томилолтоор ажилласан өдрүүд', 'Work in another province', '#d8ecc7', 240),
  ('TL', 'Автомашинаар сайтаас аймаг сум руу зорчсон', 'Drive from site to soum', '#90d4fb', 250),
  ('TS', 'Автомашинаар аймаг сумаас сайт руу зорчсон', 'Drive from soum to site', '#a4ccff', 260),
  ('NS', 'Шөнийн ээлж', 'Night shift', '#81d8bf', 270),
  ('V', 'ОУ-ын нислэг', 'International flight', '#ffddd0', 280)
ON CONFLICT (code) DO NOTHING;

INSERT INTO schema_versions (script) VALUES ('002_seed_shift_codes.sql');
COMMIT;

-- ===== 003_archive_teams.sql =====
BEGIN;
-- Removing a team or department archives it, like removing a person: rows
-- that point at it stay valid, and an archived name can be used again.

ALTER TABLE departments ADD COLUMN archived_at timestamptz;
ALTER TABLE teams ADD COLUMN archived_at timestamptz;

-- Names only need to be unique among active departments and teams.
ALTER TABLE departments DROP CONSTRAINT departments_name_key;
CREATE UNIQUE INDEX departments_active_name ON departments (name) WHERE archived_at IS NULL;

ALTER TABLE teams DROP CONSTRAINT teams_department_id_name_key;
CREATE UNIQUE INDEX teams_active_name ON teams (department_id, name) WHERE archived_at IS NULL;

INSERT INTO schema_versions (script) VALUES ('003_archive_teams.sql');
COMMIT;

-- ===== 004_employee_rosters.sql =====
BEGIN;
-- Each person can follow a roster: 14/14 (14 days on site, 14 at rest) or
-- 5/4 (35 days on site, 28 at rest). cycle_start is the first site day of
-- the cycle the rotation is counted from; moving it shifts the rest.
-- Both are empty for people without a roster.

ALTER TABLE employees
  ADD COLUMN roster      text CHECK (roster IN ('14/14', '5/4')),
  ADD COLUMN cycle_start date,
  ADD CONSTRAINT employees_roster_with_start CHECK ((roster IS NULL) = (cycle_start IS NULL));

INSERT INTO schema_versions (script) VALUES ('004_employee_rosters.sql');
COMMIT;

-- ===== 005_app_users.sql =====
BEGIN;
-- Who may use Nomad. People sign in with their Windows account
-- (DOMAIN\name); the first visit adds them here as Guest (read only).
-- A Manager or Developer role is given with nomad-db.ps1 -SetRole.
--   Guest      reads the schedule
--   Developer  also edits and saves shifts
--   Manager    also edits people and teams and imports Excel

CREATE TABLE app_users (
  account       text        PRIMARY KEY CHECK (btrim(account) <> ''),
  display_name  text        NOT NULL,
  role          text        NOT NULL DEFAULT 'Guest'
                            CHECK (role IN ('Guest', 'Developer', 'Manager')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen     timestamptz NOT NULL DEFAULT now()
);

-- Windows account names are not case-sensitive.
CREATE UNIQUE INDEX app_users_account_key ON app_users (lower(account));

INSERT INTO schema_versions (script) VALUES ('005_app_users.sql');
COMMIT;

-- ===== 006_change_log.sql =====
BEGIN;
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

INSERT INTO schema_versions (script) VALUES ('006_change_log.sql');
COMMIT;

-- ===== 007_roster_periods.sql =====
BEGIN;
-- Rosters make the schedule. Each person's days come from their roster
-- (14/14: 14 days S then 14 R; 5/4: 35 S then 28 R), counted from the start
-- of the roster period that covers the day. schedule_entries now holds only
-- exceptions: days that differ from the roster. A NULL code is a day left
-- empty on purpose where the roster would put S or R.

ALTER TABLE schedule_entries ALTER COLUMN code DROP NOT NULL;

-- One row per (re)start: a new cycle start or a new roster begins a new
-- period, and earlier periods keep their days. roster NULL means no roster
-- from that day on.
CREATE TABLE roster_periods (
  employee_id  integer NOT NULL REFERENCES employees (id),
  starts_on    date    NOT NULL,
  roster       text    CHECK (roster IN ('14/14', '5/4')),
  PRIMARY KEY (employee_id, starts_on)
);

INSERT INTO roster_periods (employee_id, starts_on, roster)
SELECT id, cycle_start, roster FROM employees WHERE roster IS NOT NULL;

-- The roster's code for one person on one day: 'S', 'R', or NULL when no
-- roster covers that day. The API and nomad-db.ps1 both use this, so there
-- is one rule.
CREATE FUNCTION nomad_roster_code(p_person integer, p_day date) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT CASE
           WHEN p.roster IS NULL THEN NULL
           WHEN (p_day - p.starts_on) % (k.site + k.rest) < k.site THEN 'S'
           ELSE 'R'
         END
    FROM (SELECT roster, starts_on
            FROM roster_periods
           WHERE employee_id = p_person AND starts_on <= p_day
           ORDER BY starts_on DESC
           LIMIT 1) AS p
   CROSS JOIN LATERAL (
         SELECT CASE p.roster WHEN '14/14' THEN 14 WHEN '5/4' THEN 35 END AS site,
                CASE p.roster WHEN '14/14' THEN 14 WHEN '5/4' THEN 28 END AS rest) AS k
$$;

INSERT INTO schema_versions (script) VALUES ('007_roster_periods.sql');
COMMIT;

-- ===== 008_timesheet_imports.sql =====
BEGIN;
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

INSERT INTO schema_versions (script) VALUES ('008_timesheet_imports.sql');
COMMIT;

-- ===== 009_empty_surname.sql =====
BEGIN;
-- Timesheet names are taken as written: a name that can't be split into
-- given name and SURNAME is kept whole as the given name, with no surname.
ALTER TABLE employees DROP CONSTRAINT employees_surname_check;

INSERT INTO schema_versions (script) VALUES ('009_empty_surname.sql');
COMMIT;

-- ===== 010_worker_id.sql =====
BEGIN;
-- The code each person has had so far (AMNS062, INTERN-0001) is their
-- worker ID. Register No is a different, optional number: exactly 10
-- letters and digits (like УБ90010112): Latin or Mongolian capitals and digits, unique.

ALTER TABLE employees RENAME COLUMN register_no TO worker_id;
ALTER TABLE employees RENAME CONSTRAINT employees_register_no_key TO employees_worker_id_key;
ALTER TABLE employees RENAME CONSTRAINT employees_register_no_check TO employees_worker_id_check;

ALTER TABLE employees ADD COLUMN register_no text
  CHECK (register_no ~ '^[0-9A-ZА-ЯЁӨҮ]{10}$');
CREATE UNIQUE INDEX employees_register_no_key ON employees (register_no) WHERE register_no IS NOT NULL;

INSERT INTO schema_versions (script) VALUES ('010_worker_id.sql');
COMMIT;

SELECT script, applied_at FROM schema_versions ORDER BY script;
