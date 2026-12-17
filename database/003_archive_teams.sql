-- Removing a team or department archives it, like removing a person: rows
-- that point at it stay valid, and an archived name can be used again.

ALTER TABLE departments ADD COLUMN archived_at timestamptz;
ALTER TABLE teams ADD COLUMN archived_at timestamptz;

-- Names only need to be unique among active departments and teams.
ALTER TABLE departments DROP CONSTRAINT departments_name_key;
CREATE UNIQUE INDEX departments_active_name ON departments (name) WHERE archived_at IS NULL;

ALTER TABLE teams DROP CONSTRAINT teams_department_id_name_key;
CREATE UNIQUE INDEX teams_active_name ON teams (department_id, name) WHERE archived_at IS NULL;
