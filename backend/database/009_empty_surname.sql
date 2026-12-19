-- Timesheet names are taken as written: a name that can't be split into
-- given name and SURNAME is kept whole as the given name, with no surname.
ALTER TABLE employees DROP CONSTRAINT employees_surname_check;
