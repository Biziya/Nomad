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
