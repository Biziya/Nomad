ALTER TABLE teams ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
ALTER TABLE employees ADD COLUMN sort_order integer NOT NULL DEFAULT 0;

UPDATE departments SET sort_order = id;
UPDATE teams SET sort_order = id;
UPDATE employees SET sort_order = id;
