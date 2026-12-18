-- Each person can follow a roster: 14/14 (14 days on site, 14 at rest) or
-- 5/4 (35 days on site, 28 at rest). cycle_start is the first site day of
-- the cycle the rotation is counted from; moving it shifts the rest.
-- Both are empty for people without a roster.

ALTER TABLE employees
  ADD COLUMN roster      text CHECK (roster IN ('14/14', '5/4')),
  ADD COLUMN cycle_start date,
  ADD CONSTRAINT employees_roster_with_start CHECK ((roster IS NULL) = (cycle_start IS NULL));
