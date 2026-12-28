# Side Quests implementation checkpoint

Date: 18 December 2026 (Sydney). Feature scope: quick personal capture inside Hyper.

Data contract: additive optional checklist item fields and a single `quest_settings` collection record with stable ID `side-quests`. Old backups default to empty settings. No Supabase migration or new auth: both device storage and `hyper_workspaces` revision-checked account snapshots use existing validation. Never expose personal lists via sibling-app endpoints without a new explicit permission. Bullet receives only the original granted quick/Mistress fields.

Pacing is opt-in; a plan snapshots unfinished, estimated daily tasks. Expected effort accrues one minute per active minute, capped at planned effort; HP is 100 minus lag as a proportion of planned effort. Completed effort is weighted by estimate. Blocked tasks are excluded; pausing and a break freeze pacing, and Replan takes a new snapshot. Focus timers save an absolute end time or paused remaining time; record completion is explicit and idempotent. Timer is not an OS background alarm. A completed focus session counts toward today's focus minutes.

Verification: run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `node scripts/smoke-registration.mjs`. Browser smoke: add items, presets, edit deadline, reorder, complete, reload, navigate, restart/pause timer, verify mobile. Account acceptance: sign in on two devices, make a synthetic quest, confirm revision-safe sync and delete the synthetic quest. Do not test against real private records without owner authorization.

Next: direct cross-app imports, history analytics, richer project tracker and recurring tasks. No separate app or service key.

## Verification evidence

- Local Node 24: typecheck and production build passed; ESLint passed with one pre-existing dependency warning in the Bullet connection page.
- 93 Node tests passed, including six Side Quests and sharing-isolation tests.
- Registration smoke: 13 synthetic route/security checks passed.
- Headless Chromium at 1440×900 and 390×844: added preset and custom quest, edited estimate/deadline, reordered, started pacing, started/paused timer, added groceries, reloaded, confirmed timer and checklist persisted, checked a quest, checked mobile drawer overflow; no page errors. Existing icon binaries were not materialized locally, but are unchanged in the repository.
- Live signed-in account acceptance remains separate from local verification.

## Play With integration follow-up
Play With may use only the scoped `?playwith=1` endpoint from its exact production origin. The Hyper session is validated by Supabase Auth before returning identity; read/write is confined to the owner's Play With row. Explicit practice handoff creates one quick quest per Sydney date, and never returns a Hyper snapshot. All saves retain conditional revisions. No database migration required.

Side Quests now also derives seven-day completion, estimated effort, recorded focus minutes and optional XP (10 per retained completed daily quest, 5 per recorded focus session). Historical charts exclude deleted/unrecorded completions; no claim of complete time tracking.

## 29 December release and planning continuation

- PR #16 merged at 737b0604d26f18faf8f054bbca426ed1c223f45c ([Vercel](https://vercel.com/jesicat/hyper/FPkquhGKzAUWw4LAmaWSqv6Uxj4m)). The live signed-in drawer opened; no personal tasks were edited.
- Added optional date-only `plannedFor` using Australia/Sydney. Existing deadlines remain timestamps; rollover moves only missed planned dates, never real deadlines. Today's pacing excludes explicitly future planned tasks. Routines are built from current list presets, skip unfinished matching titles and same-day completions, and save atomically. Linked focus uses the estimate or 25 minutes; recorded minutes count completed retained focus sessions, not passive wall-clock or partial sessions.
- Run production build, lint, typecheck, Node tests, registration and Lift checks, and loopback synthetic browser smoke scripts. No real clock manipulation in production; synthetic fixture timer is expired in the intercepted test backend. Recheck mobile and physical device/account handoff; no background notification or separate schedule service added.
