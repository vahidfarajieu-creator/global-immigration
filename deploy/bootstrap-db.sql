-- Run ONCE per environment as a PostgreSQL superuser / DBA, before migrations.
-- Replace the passwords with values from your secret manager. Never commit real passwords.
--   psql -v owner_pw="'...'" -v app_pw="'...'" -v db=gi_prod -f scripts/bootstrap-db.sql
CREATE ROLE gi_owner LOGIN PASSWORD :owner_pw;          -- runs migrations, owns tables
CREATE ROLE gi_app   LOGIN PASSWORD :app_pw NOBYPASSRLS; -- used by the web app and workers
CREATE DATABASE :db OWNER gi_owner;
\c :db
CREATE EXTENSION IF NOT EXISTS pgcrypto;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO gi_owner;
