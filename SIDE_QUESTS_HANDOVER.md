# Side Quests implementation checkpoint

Date: 18 December 2026 (Sydney). Feature scope: quick personal capture inside Hyper.

Data contract: additive optional checklist item fields and a single `quest_settings` collection record with stable ID `side-quests`. Old backups default to empty settings. No Supabase migration or new auth: both device storage and `hyper_workspaces` revision-checked account snapshots use existing validation. Never expose personal lists via sibling-app endpoints without a new explicit permission. Bullet receives only the original granted quick/Mistress fields.

Pacing is opt-in; a plan snapshots unfinished, estimated daily tasks. Expected effort accrues one minute per active minute, capped at planned effort; HP is 100 minus lag as a proportion of planned effort. Completed effort is weighted by estimate. Blocked tasks are excluded; pausing and a break freeze pacing, and Replan takes a new snapshot. Focus timers save an absolute end time or paused remaining time; record completion is explicit and idempotent. Timer is not an OS background alarm. A completed focus session counts toward today's focus minutes.

Verification: run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `node scripts/smoke-registration.mjs`. Browser smoke: add items, presets, edit deadline, reorder, complete, reload, navigate, restart/pause timer, verify mobile. Account acceptance: sign in on two devices, make a synthetic quest, confirm revision-safe sync and delete the synthetic quest. Do not test against real private records without owner authorization.

Next: direct cross-app imports, history analytics, richer project tracker and recurring tasks. No separate app or service key.
