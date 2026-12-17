-- One-time setup, run as the postgres superuser. It creates:
--   nomad_app   the login the API uses (not a superuser)
--   nomad       the real database
--   nomad_test  a throwaway database the tests may wipe
--
-- Run it from PowerShell in the Nomad repository root:
--   & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -f database\setup.sql
-- psql asks for the postgres password, then twice for a new nomad_app
-- password of your choice (typing is hidden).
--
-- The API creates the tables itself on first start (database/0*.sql).

CREATE ROLE nomad_app LOGIN;
\password nomad_app
CREATE DATABASE nomad OWNER nomad_app TEMPLATE template0 ENCODING 'UTF8';
CREATE DATABASE nomad_test OWNER nomad_app TEMPLATE template0 ENCODING 'UTF8';
REVOKE ALL ON DATABASE nomad, nomad_test FROM PUBLIC;
