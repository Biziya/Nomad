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
