---
paths:
  - "resources/**/sql/*.sql"
  - "resources/**/resource/server/**/*.ts"
  - "packages/mysql/**"
---

# Database (MariaDB, @aicore8/mysql)

Load the `aicore-mysql` skill before any SQL work. These are the project-specific rules.

- Our own engine, no oxmysql on the server (owner decision). ai-* resources use `import { mysql } from "@aicore8/mysql"` (`query`, `single`, `scalar`, `insert`, `update`, `prepare`, `rawExecute`, `transaction`, `startTransaction`, `awaitConnection`); each resource runs its own small pool in-process (`ai_mysql_pool_size`, default 5; ai-core 10 via `ai_core_pool_size`), no export hop per query.
- `@aicore8/mysql` is `sideEffects: false`: a resource that never touches the database bundles none of mysql2 (server bundle ~40 KB instead of ~1 MB, builds in a second). Keep it so: no module of it may do work at import that a caller relies on.
- Typed access: the build runs `aicore-db-types`, which writes `resource/server/tables.ts` (row types `Tables`, insert shapes `TableInserts`) from `sql/main.sql`; a resource keeps `export const db = tables<Tables, TableInserts>()` in `resource/server/db.ts` and writes simple queries as `db.select(table, columns, where, { orderBy, limit })`, `db.first`, `db.insert`, `db.update(table, set, where)`, `db.remove(table, where)` (equality filters; update and delete refuse an empty filter). Joins, ranges, upserts and bulk statements stay `mysql.query<Pick<Tables["t"], "a" | "b">[]>(...)`, typed from the same file. Never edit `tables.ts`; change the SQL and build.
- Bulk writes are one statement per chunk (500-1000 rows): multi-row `INSERT`, and for updates of many rows `UPDATE t JOIN (SELECT ? AS id, ? AS v UNION ALL SELECT ?, ? ...) v ON t.id = v.id SET ...`; never one statement per row in a loop.
- Third-party scripts reach the database through `ai-mysql`, which stands in for oxmysql (`provide 'oxmysql'`, oxmysql's exports and `lib/MySQL.lua`). Never install oxmysql next to it.
- Every ai-* resource that uses the database needs `add_convar_permission <resource> read mysql_connection_string` in `env.cfg` (and `env.example.cfg`); without it the pool cannot read the connection string.
- While the database cannot be reached, queries wait (as with oxmysql) and the pool retries the connection every 2 s up to 30 s; a resource never has to retry a query itself for that.
- After the first connection, a query that fails with a connection-class error (lost / refused connection, no answer within `ai_mysql_query_timeout`, default 60 s, schema changes exempt) starts `mysql.health`'s probe: `isUp()`, `whenUp()`, `onChange(fn)`, `lostSince(ms)`, `isConnectionError(error)`. Writes of memory-first data go through lib `WriteQueue` (it keeps such a write and runs it again once the database answers; other errors are logged and skipped) or wait on `whenUp()` themselves (ai-core's money writer); never drop a write because the connection failed. A timed-out statement may still land (mysql2's timeout does not cancel it; its connection is destroyed so it never pins the pool), so a retried write must be absolute (upsert / set) or carry a marker: the money writer inserts a batch id into `ai_core_money_batches` and checks it after a failure before sending again. WriteQueue reports a task that times out 3 times while the probe answers.
- Every pool keeps its own statistics (queries, time, slow ones, last queries without values); `collectQueryStats()` gathers them from every resource on demand (admin tools, `aicore_db`). `mysql_debug` (`true` or a JSON list of resources) prints every query.
- `mysql.query` / `single` / `scalar` / `insert` / `update` / `prepare` reject on failure (the message names the resource and the query); `transaction` and `startTransaction` resolve false after a rollback and print the error.
- Each resource installs its own tables from `sql/main.sql` with `createDatabaseTables(ResourceName, "sql/main.sql")` (waits for the connection itself). It only applies `CREATE TABLE IF NOT EXISTS`, creates missing tables and adds missing columns; it never drops, renames, modifies columns or adds keys to existing tables. Plan indexes before the first release; a later index needs an explicit, idempotent migration step.
- Table names are prefixed with the resource (`ai_core_...`, `ai_<name>_...`). Every table: PRIMARY KEY, `ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`. The one exception: ai-core's ESX / QB projections (`players`, `users`, `jobs`, `job_grades`) for external multichars, marked by their table comment and never created over a table without that mark (`docs/compat/multichar.md`).
- A trigger sent through the engine is one statement without `DELIMITER` (an `IF ... END IF` body needs no `BEGIN`); `CREATE TRIGGER IF NOT EXISTS` needs MySQL 8.0.29+, so create triggers with their table. `TRUNCATE` fires no delete trigger.
- Anything queried, filtered, aggregated or updated atomically is a real column or table. JSON columns only for free-form bags (metadata). No "everything in one player row as JSON".
- Money as integer (or `DECIMAL`), never FLOAT; times as UTC `DATETIME`; booleans `TINYINT(1)`; ids from the game as sized `VARCHAR`.
- Placeholders for every value (`?`, or `@name` / `:name` with an object); identifiers only from a fixed whitelist. `IN (?)` with an empty array is invalid SQL: return early.
- `prepare` returns one row for SELECT; use `query` for lists. Result types (same as oxmysql): `DATETIME`/`DATE` as epoch milliseconds, `DECIMAL` as string, `TINYINT(1)` as boolean through `query` but number through `prepare`, binary BLOB as a byte array, TEXT as string.
- A change to the engine (`packages/mysql`) is checked against oxmysql's behaviour: the `ai-mysql` stand-in must keep every oxmysql script working.
