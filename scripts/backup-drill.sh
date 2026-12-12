#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
project_dir="$PWD"
umask 077
pg_bin="${PG_BIN:-$(pg_config --bindir)}"
port="${DAYFOLD_DRILL_PORT:-55446}"
drill="$(mktemp -d /tmp/dayfold-backup-drill.XXXXXX)"
source_db=dayfold_backup_source_test
restore_db=dayfold_backup_restore_test
"$pg_bin/initdb" -D "$drill/data" -U dayfold -A trust --no-locale -E UTF8 >/dev/null
"$pg_bin/pg_ctl" -D "$drill/data" -l "$drill/postgres.log" -o "-h 127.0.0.1 -p $port -k $drill" start >/dev/null
trap '"$pg_bin/pg_ctl" -D "$drill/data" stop -m fast >/dev/null' EXIT
export DATABASE_URL="postgresql://dayfold@127.0.0.1:$port/$source_db"
export NODE_ENV=test EMAIL_PROVIDER=capture BETTER_AUTH_URL=http://localhost:3000 WEB_ORIGINS=http://localhost:5173 WEB_APP_ORIGIN=http://localhost:5173
export BETTER_AUTH_SECRET="$(openssl rand -hex 32)"
"$pg_bin/createdb" -h 127.0.0.1 -p "$port" -U dayfold "$source_db"
"$pg_bin/createdb" -h 127.0.0.1 -p "$port" -U dayfold "$restore_db"
mkdir -p "$drill/baseline/prisma/migrations"
ln -s "$project_dir/node_modules" "$drill/baseline/node_modules"
cp apps/api/prisma.config.ts "$drill/baseline/"
cp apps/api/prisma/schema.prisma "$drill/baseline/prisma/"
cp apps/api/prisma/migrations/migration_lock.toml "$drill/baseline/prisma/migrations/"
for migration in apps/api/prisma/migrations/2026120* apps/api/prisma/migrations/2026121[01]*; do
  cp -r "$migration" "$drill/baseline/prisma/migrations/"
done
(
  cd "$drill/baseline"
  "$project_dir/node_modules/.bin/prisma" migrate deploy
)
"$pg_bin/psql" -X --quiet --set=ON_ERROR_STOP=1 "$DATABASE_URL" <<'SQL'
INSERT INTO "User" (id, name, email, "emailVerified", "updatedAt")
VALUES ('drill-owner', 'Synthetic owner', 'backup-fixture@example.invalid', true, now());
INSERT INTO "UserPreference" ("userId", timezone) VALUES ('drill-owner','Europe/London');
INSERT INTO "PlannerSeries" (id,"userId") VALUES ('10000000-0000-4000-8000-000000000001','drill-owner');
INSERT INTO "SeriesVersion" ("seriesId","effectiveOn","startDate",frequency,weekdays)
VALUES ('10000000-0000-4000-8000-000000000001','2026-12-01','2026-12-01','daily',ARRAY[]::integer[]);
INSERT INTO "SeriesState" ("seriesId",date,status,"changedAt")
VALUES ('10000000-0000-4000-8000-000000000001','2026-12-08','completed',now());
INSERT INTO "Task" (id,"userId","seriesId",title)
VALUES ('10000000-0000-4000-8000-000000000002','drill-owner','10000000-0000-4000-8000-000000000001','Recurring fixture');
INSERT INTO "MoneyEntry" (id,"userId",kind,title,date,currency,"amountMinor")
VALUES ('10000000-0000-4000-8000-000000000003','drill-owner','bill','Fixture bill','2026-12-01','GBP',1025);
INSERT INTO "BillPayment" ("entryId",date,title,currency,"amountMinor","source")
VALUES ('10000000-0000-4000-8000-000000000003','2026-12-01','Historical bill label','GBP',900,'Fixture source');
INSERT INTO "Notebook" (id,"userId",title)
VALUES ('10000000-0000-4000-8000-000000000004','drill-owner','Fixture notebook');
INSERT INTO "NotebookPage" (id,"notebookId",title,document,"searchText","updatedAt")
VALUES ('10000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000004','Fixture page','{"type":"doc","content":[{"type":"paragraph"}]}','',now());
INSERT INTO "Notification" (id,"userId",title,"occurrenceDate","automaticKey")
VALUES ('10000000-0000-4000-8000-000000000006','drill-owner','Fixture notification','2026-12-12','fixture:notice');
INSERT INTO "AssistancePreference" ("userId",enabled,"inApp",email,push)
VALUES ('drill-owner',true,true,false,false);
INSERT INTO "AssistanceDispatch" (id,"userId",key,channel,"expiresAt")
VALUES ('10000000-0000-4000-8000-000000000007','drill-owner','fixture:delivery','email',now() + interval '1 hour');
SQL
npm run db:deploy
npm run db:prepare:queues
node --input-type=module <<'JS'
import { PgBoss } from 'pg-boss'
const boss = new PgBoss({connectionString: process.env.DATABASE_URL})
await boss.start()
try {
  await boss.send('assistance-email', { id: '10000000-0000-4000-8000-000000000007' })
} finally {
  await boss.stop({graceful: false})
}
JS
snapshot() {
  "$pg_bin/psql" -XAt --set=ON_ERROR_STOP=1 "$1" <<'SQL'
SELECT jsonb_build_object(
  'migrations',(SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL),
  'account',(SELECT jsonb_build_array(id,"emailVerified") FROM "User"),
  'timezone',(SELECT timezone FROM "UserPreference"),
  'task',(SELECT title FROM "Task"),
  'recurrence',(SELECT frequency FROM "SeriesVersion"),
  'state',(SELECT status FROM "SeriesState"),
  'money',(SELECT jsonb_build_array(title,"amountMinor"::text,source) FROM "BillPayment"),
  'note',(SELECT jsonb_build_array(title,document,revision) FROM "NotebookPage"),
  'notification',(SELECT title FROM "Notification"),
  'preferences',(SELECT jsonb_build_array(enabled,email,push,"detailedEmailBriefings") FROM "AssistancePreference"),
  'dispatch',(SELECT channel FROM "AssistanceDispatch"),
  'work',(SELECT jsonb_agg(data ORDER BY id) FROM pgboss.job WHERE name='assistance-email')
);
SQL
}
snapshot "$DATABASE_URL" > "$drill/source.json"
"$pg_bin/pg_dump" -Fc --no-owner --no-privileges "$DATABASE_URL" -f "$drill/dayfold.dump"
restore_url="postgresql://dayfold@127.0.0.1:$port/$restore_db"
restore_start="$(date +%s%3N)"
"$pg_bin/pg_restore" --exit-on-error --no-owner --no-privileges -d "$restore_url" "$drill/dayfold.dump"
restore_end="$(date +%s%3N)"
snapshot "$restore_url" > "$drill/restored.json"
cmp "$drill/source.json" "$drill/restored.json"
node --input-type=module - "$drill/restored.json" <<'JS'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const data = JSON.parse(readFileSync(process.argv[2], 'utf8'))
assert.equal(data.account[0], 'drill-owner')
assert.deepEqual(data.money, ['Historical bill label','900','Fixture source'])
assert.equal(data.recurrence, 'daily')
assert.equal(data.state, 'completed')
assert.equal(data.preferences[3], false)
assert.equal(data.work.length, 1)
assert.equal(data.work[0].id, '10000000-0000-4000-8000-000000000007')
JS
printf 'Verified seeded upgrade and restore in %s ms. Synthetic drill files: %s\n' "$((restore_end - restore_start))" "$drill"
