#!/usr/bin/env bash
# CEFRprep: local test of the SQL files on a throw-away Postgres 16 (no Supabase needed, no secrets).
#
#   tools/sql_test.sh            fresh DB -> files 1-38 (RUN_ORDER.md) -> tools/pending_all.sql twice -> health check
#   SKIP="pay_fix duel live admin_insights" tools/sql_test.sh   leave out not-confirmed files (= live DB without them)
#   tools/sql_test.sh keep       same, but leave the database running afterwards (psql -h $PGDIR -p $PGPORT -U postgres cefr)
#
# Needs: Postgres 16 binaries (/usr/lib/postgresql/16/bin), the old files in $OLD (Islamov's copies,
# default /mnt/project-files/speaking-platform/online-results/). Supabase pieces (roles anon / authenticated /
# service_role, schemas extensions / cron / net / storage) are replaced by small stubs below; pg_cron and pg_net
# are not installed, so "create extension ... pg_cron / pg_net" lines are skipped on the fly (files are not changed).
set -euo pipefail
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}
PGDIR=${PGDIR:-/tmp/pg-sql}
PGPORT=${PGPORT:-5441}
OLD=${OLD:-/mnt/project-files/speaking-platform/online-results}
HERE=$(cd "$(dirname "$0")" && pwd)
DB=cefr
export PGOPTIONS="-c client_min_messages=warning"
PSQL="$BIN/psql -X -q -h $PGDIR -p $PGPORT -U postgres"

# start our own cluster (initdb refuses to run as root -> run as postgres)
as_pg() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
if ! $BIN/pg_isready -q -h $PGDIR -p $PGPORT; then
  mkdir -p $PGDIR; [ "$(id -u)" = 0 ] && chown postgres $PGDIR
  [ -f $PGDIR/data/PG_VERSION ] || as_pg "$BIN/initdb -D $PGDIR/data -A trust -U postgres >/dev/null"
  as_pg "$BIN/pg_ctl -D $PGDIR/data -o '-p $PGPORT -k $PGDIR' -l $PGDIR/log.txt start >/dev/null"
  sleep 1
fi
$PSQL -d postgres -c "drop database if exists $DB" -c "create database $DB"

# ---- Supabase stubs ----
$PSQL -d $DB -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public to anon, authenticated, service_role;
-- like Supabase: new tables / functions in public are granted to the API roles by default (that is why RLS matters)
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
create schema extensions;
create extension pgcrypto with schema extensions;
create schema cron;
create table cron.job (jobid bigserial primary key, jobname text unique, schedule text, command text, active boolean default true);
create table cron.job_run_details (runid bigserial primary key, jobid bigint, status text, return_message text,
  start_time timestamptz, end_time timestamptz);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $f$
  insert into cron.job (jobname, schedule, command) values (n, s, c)
  on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid $f$;
create function cron.unschedule(id bigint) returns boolean language sql as $f$ delete from cron.job where jobid = id returning true $f$;
create function cron.unschedule(n text) returns boolean language sql as $f$ delete from cron.job where jobname = n returning true $f$;
create schema net;
create table net._http_response (id bigserial primary key, status_code int, content text, created timestamptz default now());
create table net.calls (id bigserial primary key, url text, body jsonb, at timestamptz default now());
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}',
  timeout_milliseconds int default 5000) returns bigint language sql as $f$
  insert into net.calls (url, body) values (url, body) returning id $f$;
grant usage on schema net to anon, authenticated, service_role;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint,
  allowed_mime_types text[], created_at timestamptz default now());
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id),
  name text, owner uuid, metadata jsonb, created_at timestamptz default now(), updated_at timestamptz default now(),
  last_accessed_at timestamptz default now());
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $f$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $f$;
create function storage.filename(name text) returns text language sql immutable as $f$ select (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)] $f$;
grant usage on schema storage to anon, authenticated, service_role;
SQL

# run one file as ONE transaction (like the Supabase SQL Editor); pg_cron / pg_net extension lines skipped
run() {
  local f=$1 tmp=$PGDIR/run.sql
  sed -E 's/^[[:space:]]*create extension if not exists (pg_cron|pg_net)[^;]*;/-- (local test: skipped) &/I' "$f" > $tmp
  if ! $PSQL -d $DB -v ON_ERROR_STOP=1 -1 -f $tmp > $PGDIR/out.txt 2>&1; then
    echo "FAIL  $(basename "$f")"; tail -5 $PGDIR/out.txt; exit 1
  fi
  echo "ok    $(basename "$f")"
}

# ---- files 1-38 (15 diagnose_feedback is CEFR ZONE only: skipped) ----
for f in supabase_setup groups_setup groups_patch_1 storage_patch telegram_setup teachers_setup practice_feedback \
         feedback_setup study_plan reading_setup writing_setup premium_setup premium_plans reading_tests_11_30 \
         listening_setup listening_tests_31_50 reading_tests_31_50 reading_tests_51_70 new_features \
         listening_tests_51_70 admin_dashboard account_security admin_insights account_reset bitta_bot sync_and_reset \
         audio_storage grow_features growth_funnel pay_fix weekly_mock duel live; do
  case " ${SKIP:-} " in *" $f "*) echo "skip  $f.sql (SKIP)"; continue;; esac
  run "$OLD/$f.sql"
done
run "$HERE/hw_setup.sql"; run "$HERE/hw_shadow.sql"
run "$HERE/security_fix_1214.sql"; run "$HERE/fix_1214b.sql"

# ---- pending_all twice ----
python3 "$HERE/build_pending.py" >/dev/null
run "$HERE/pending_all.sql"; run "$HERE/pending_all.sql"
echo "--- health check (last statement of pending_all.sql) ---"
tail -4 $PGDIR/out.txt
$PSQL -d $DB -At -c "select count(*) from cron.job" | sed 's/^/cron jobs: /'

# ---- old guarded files must stop at once and change nothing ----
# psql -c "<whole file>" = simple query protocol, one implicit transaction (how the Supabase SQL Editor sends a script)
fp() { $PSQL -d $DB -At -c "select md5(string_agg(p.oid::regprocedure::text || prosrc || coalesce(array_to_string(proacl, ','), ''), '|' order by p.oid::regprocedure::text))
  || md5((select string_agg(tgname, ',' order by tgname) from pg_trigger)) || md5((select string_agg(jobname || schedule, ',' order by jobname) from cron.job))
  from pg_proc p where pronamespace = 'public'::regnamespace"; }
before=$(fp)
for f in "$OLD/reading_setup.sql" "$OLD/account_security.sql" "$OLD/teachers_setup.sql" "$HERE/pay_fix.sql" "$HERE/duel.sql" "$HERE/hw_setup.sql"; do
  if $PSQL -d $DB -c "$(cat "$f")" > $PGDIR/g.txt 2>&1; then echo "GUARD FAILED: $(basename "$f") ran"; exit 1; fi
  echo "guard $(basename "$f"): $(grep -m1 -o 'ERROR: .*' $PGDIR/g.txt)"
done
[ "$before" = "$(fp)" ] && echo "functions / triggers / cron jobs unchanged after the guarded files: yes" || { echo "CHANGED!"; exit 1; }
# a 2-statement string: the first statement succeeds, the second fails -> the first is rolled back too
$PSQL -d $DB -c "create table public.tx_probe (x int); select 1/0;" >/dev/null 2>&1 || true
echo "implicit transaction rolls back earlier statements: $($PSQL -d $DB -At -c "select to_regclass('public.tx_probe') is null")"

[ "${1:-}" = keep ] || as_pg "$BIN/pg_ctl -D $PGDIR/data stop -m fast >/dev/null"
