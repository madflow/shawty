#!/bin/bash
set -euo pipefail

psql --set=ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<'SQL'
\getenv app_password DB_PASSWORD
CREATE ROLE shawty LOGIN PASSWORD :'app_password';
CREATE DATABASE shawty OWNER shawty;
REVOKE ALL ON DATABASE shawty FROM PUBLIC;
SQL
