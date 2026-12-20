ALTER TABLE employees
  ALTER COLUMN worker_id DROP NOT NULL,
  DROP CONSTRAINT employees_worker_id_key,
  DROP CONSTRAINT employees_worker_id_check;

UPDATE employees SET worker_id = NULL WHERE btrim(worker_id) = '';
CREATE UNIQUE INDEX employees_worker_id_key ON employees (worker_id) WHERE worker_id IS NOT NULL;
