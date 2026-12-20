-- The code each person has had so far (AMNS062, INTERN-0001) is their
-- worker ID. Register No is a different, optional number: exactly 10
-- letters and digits (like УБ90010112): Latin or Mongolian capitals and digits, unique.

ALTER TABLE employees RENAME COLUMN register_no TO worker_id;
ALTER TABLE employees RENAME CONSTRAINT employees_register_no_key TO employees_worker_id_key;
ALTER TABLE employees RENAME CONSTRAINT employees_register_no_check TO employees_worker_id_check;

ALTER TABLE employees ADD COLUMN register_no text
  CHECK (register_no ~ '^[0-9A-ZА-ЯЁӨҮ]{10}$');
CREATE UNIQUE INDEX employees_register_no_key ON employees (register_no) WHERE register_no IS NOT NULL;
