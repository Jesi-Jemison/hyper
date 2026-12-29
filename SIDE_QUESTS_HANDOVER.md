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

## Morning and end-of-day review continuation — 29 December 2026

Production daily-plan release: PR #17, 57279207250cdc07b40f9bcc973965be2ace4666, [Vercel](https://vercel.com/jesicat/hyper/7y3ML1QNgBdZeZBGDt4bKUQbL6WA). Signed-in date filters observed read-only. Production receipt saved in existing Hyper project checkpoint.

The next candidate stores optional `quest_settings[0].reviews` (maximum 3660 unique Sydney dates) with morning revision, saved time, up to three selected checklist IDs, estimate snapshot, unknown estimates, optional capacity and intention; evening holds saved-time metrics, selected moved IDs and optional reflection. No new database/table or service. Older backups omit reviews and default empty. Existing backup validation rejects malformed and duplicate daily reviews; record-level review conflict rejection complements existing workspace conditional writes. A review belongs only to the active owner/device scope and is not included in scoped Bullet/Play With responses.

Morning selections are prioritisation only, not deadline or planned-date mutations. Completed same-day priorities can be retained during edits. End-of-day can be saved without a morning plan; it snapshots retained completion/focus evidence at save, optionally moves selected eligible unfinished items to tomorrow, and ends pacing. Deadline, status and unselected items unchanged; an elapsed timer is reconciled at its true end time, a running/paused one remains. A closed daily review is a fixed snapshot; ordinary checklist operations still work. No missed-day backfill, no implied timer minutes from estimated effort, no automatic notification. Historical IDs may show Removed quest if the item was later deleted; only latest seven saved dates appear in the drawer, all retained dates in normal backup. At the history cap the app reports the limit rather than silently discarding data.

Verification run: unit tests, production build, typecheck, lint, registration/Lift checks and synthetic loopback browser scripts. See candidate PR for exact results, SHA and deployment. Remaining: real fresh login/reset, physical device acceptance, screen-reader audit; notification feasibility, reusable routine groups, gamification in separate sprint. Never use personal tasks or notes as test fixtures.

Verification for this candidate: 144 Node tests passed (4 new review regressions); Next production build, TypeScript, lint (one pre-existing Bullet hook warning), registration smoke and Lift check passed. Chromium loopback checks for Daily Review (conflict/retry, reload, completion, selective rollover, deadline preservation, 320/390/768/1440 layouts), Side Quests, Daily Work and Life Reset passed. The first Daily Review test used immediate checkbox state verification for an async save; the harness was corrected to await the rendered saved checkbox, and the rerun passed. No real owner records used in tests.

## Approved production release — PR #18

Owner approved PR #18's exact functional candidate on 29 December 2026 (Sydney). Concurrent documentation-only changes were reconciled; approved app/test blob hashes unchanged and fresh Vercel preview successful. Released at `952053019940083cfe569e881928d4cc6fc19d39`; [production Vercel receipt](https://vercel.com/jesicat/hyper/Ewt4YdEhkbzWfMzSKFUh9rCn5ja1). Signed-in live account sync and both review panels verified read-only. Existing Hyper project checkpoint saved and verified. 144 unit tests and all four synthetic browser checks passed before release. Physical-device/independent-account and screen-reader acceptance remain open; next is gamification.

## 29 December accessibility follow-up

The [acceptance ledger](docs/SIDE_QUESTS_ACCESSIBILITY_2026-12-29.md) records the 18 failing baseline assertions and fixes, the zero-failure Chromium replay, and actual-device/VoiceOver/TalkBack checklist. Candidate changes presentation/focus/announcements only. Do not mark it deployed until the exact candidate has been approved, merged and production checked. Physical device/native screen reader acceptance is **open**; gamification must not begin until the owner-requested gate is closed.

**Production release:** Owner approved exact PR #20 candidate `09984c22f5fb7007db59a260da4552d48cd83b17`. Merged at `338b243b236645acc05473bd1b893dab416f1992` with the identical tested Git tree; [Vercel production receipt](https://vercel.com/jesicat/hyper/6hHMhtapKMX3P7Rw8gz2G6XTfKEo) successful. Live [Hyper](https://hyper.jesicat.online) signed-in read-only review controls measured 44px, dialog labelling and status regions present, and closing returned focus to opener. Existing Hyper build checkpoint saved and verified. Owner confirmed iOS and Android hardware availability and chose iPhone/iPad VoiceOver first. Await observed native-device results; gamification remains on hold.

## Accessibility takeover continuation, 29 December 2026

The existing account-per-workspace isolation is the intended lab boundary, not the fixture banner. [Setup, synthetic fixture, Apple and Android acceptance checklist and open gates](docs/HYPER_ACCESSIBILITY_LAB.md). No native hardware results yet. Gamification remains on hold. Owner phone task sync mismatch must be resolved before cross-device Life Reset timer checks.
