# NOT ACTIVE — Supabase integration deferred

This release runs on browser IndexedDB. Do not configure Supabase credentials or run migrations.

`legacy/0001_dedicated_project_DO_NOT_APPLY_TO_SHARED.sql` was created for a **new, dedicated** Hyper database. It uses unprefixed `public.*` table names and is **not safe to apply to Side Quests**, which may host multiple personal apps. It is included only to preserve earlier work.

Build new app-namespaced migrations after confirming Side Quests architecture, permissions, quotas and backups. See `../docs/SIDE_QUESTS_SHARED_SUPABASE.md`.
