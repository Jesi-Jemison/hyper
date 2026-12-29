# Life Reset | Hyper checkpoint

## Start
Open /reset.html from the sidebar. Check the workspace label first. Sign in through Hyper before opening Reset for account storage. Device mode stays separate. Enter personal targets under Feed or restore a trusted v1 export on a fresh profile. Restore replaces Reset only. Back up first and keep that file private. Close the tab before switching accounts. Reload other Hyper tabs before editing.

Plan day captures priorities and appointments. Edit beside a habit to move, skip or partially complete it. Choose a date after refresh, which defaults to Sydney today or the active timer date. Timer stacks use comma-separated labels and count elapsed time once. Finish explicitly. Check off the corresponding routine separately. Lift lets you change a week, edit exercises and log a set. Feed takes totals for each consumed portion. Meal plans stay separate. This Week shows planned ingredients and a manual shopping checklist. Review displays lifetime credits and raw history.

## Ledger and ownership
1. Checked standards, Hyper roadmap, workspace validation, protected live origin, existing Feed kitchen, Bullet, Tempus, Hire Me and Habitat. No separate Lift repository visible. No new automation, Actions workflow, paid service or schema required for this slice.
2. Hyper owns routines and scheduling here. The v1 envelope lives in user_preferences[0].life_reset_v1 in the existing revision-checked private workspace. No DDL. Device storage uses hyper.reset.v1. No automatic merge. Export before switching. Stale saves fail and require reload.
3. Lift training and wellness and Feed daily logs are provisional modules. Feed remains authoritative for recipes and batch inventory. No stock mutation. Tempus scheduling, Bullet history, Hire Me opportunities and Habitat listings remain with their owners. Manual links only. Personal configuration supplied separately.
4. Chromium 360px synthetic scenarios passed for routine, fluids, stacked timer recovery, date boundary, rescheduling and kcal, previous set and meals. Mock account reads, task preservation and rejected stale user write passed. No live account acceptance. Production root returned Vercel Login. Lift host unreachable. No release claim.

## Next session
Verify current head and deployment for /reset.html. Preserve protection. Test two authorised accounts and two devices, conflict recovery, private exports, stale tabs and RLS. Check sibling workspace writers preserve the envelope. Validate import schema more deeply and add automated coverage. Use the private brief to continue Phase 1 before expanding.
- Reconcile Lift hosting and private typed tables, equipment, assessment protocols and progress charts. XP is a basic daily credit log only.
- Connect Feed recipe IDs, Australian composition references and label yields, supplement duplication review, stock and shopping generation. No verified recipe nutrition yet.
- Add scheduling constraints, treatment conflicts, time budgets, daily briefings, history stamps and pipeline reads. Keep existing watches. For now use phone alarms and calendar, start music, lights and TV manually. Test each device individually before grouping actions into a native Home routine.
- Confirm hours, commute, sleep, session frequency, devices and product labels with owner. Keep private data out of Git.

## 20 December follow-up (supersedes earlier acceptance status)
Verified signed-in production read and save on the previous release. Confirmed revision advance without fabricated logs. Rollback-only RLS check returned no workspace for a synthetic unrelated subject. Fresh authentication, second physical device and multi-user sign-out still need acceptance. Re-run browser tests for repeated meals, stale saves, invalid imports, previous sets, and Lift entry links before changes.
Release checks passed 118 Node tests, typecheck, lint with existing warning, production build, Chromium 360px device and mock workspace flows. Added /reset.html?mode=train, adventure, data or feed. Private settings stay in the existing workspace. Repeat meal creates plans only. Use Log planned once to record consumption. Recovery credits never multiply with duration.

Rebased with concurrent Habitat work. Combined suite passed 119 tests. Lift production alias is lift-weld-ten.vercel.app until external DNS resolves.

Feed bridge: authenticated GET /api/workspace?feed=1 from same origin or the production Feed origin. Only Feed may submit save-kitchen with kitchen id and revision. Provider RPCs enforce owner and version. No new table, token transfer or inventory mutation when planning. Test sign-out, browser selection, cross-user rejection and stale kitchen revisions. Deployment check pending.

Production acceptance: Shared kitchen opened from Feed Vault. Refresh retained account. Scaled a recipe in preview without changing original. Verified private recipe save. Feed 15 tests, Hyper 122 combined tests, lint, types and builds passed. A synthetic unrelated authenticated subject returned zero kitchen rows, records and Habitat workspaces in a rollback transaction.
Agenda: GET /api/workspace?reset-agenda=1 requires a same-origin browser read. Owner RPC returns workspace, projected to active totals, applications and scheduled visits. No inbox or contact fields. Daily career section references Hyper tasks only, not the server-only Hire Me application table.

## Grocery and training follow-up
Feed → recipe → Nutrition & cost per serving stores personal label values and a price against the Feed item ID, in the existing private Reset workspace. A missing value leaves that metric unknown. Logged meals snapshot the editable portion totals. Nutrition covers structured ingredients only. This Week groups unlogged Feed plans from Sydney today forward within the selected week. It subtracts recorded compatible lots after reservations, excluding questionable and past-date lots. No inventory writes or automatic purchases. Manual notes stay separate. Check dates and stock before using. Each workout's set count is scoped to its session letter. The inspection list shows every upcoming slot in the window.
Local acceptance passed for label entry, scale, groceries, tick persistence and consumption at 360px with synthetic data. Verify against private Feed without inventing label values.

Search the Feed section by recipe or ingredients. Plan from Feed supports 1–31 dates from the selected day, skipping existing plans for that recipe. Synthetic mobile tests verified 3 servings, stock subtraction, reload and removal of a consumed portion. 126 tests passed.


## 28 December daily execution follow-up (release approved)
The client validates explicit account/device access before displaying records or switching scope. Device writes recheck the server mode and compare the loaded local-storage snapshot. Stale or ambiguous saves fail closed with a visible Reload records action; no automatic merge or retry. Timer finish records the activity and recovery credit against the timer's original date even when another day is selected. Export attaches its link and revokes the temporary URL later. Existing private v1 envelope and sibling collections are unchanged.

Local synthetic Chromium checks: plan day, routine partial/skip/complete, paused/resumed stacked timer, reload and explicit finish on another selected date, one original-day recovery credit, untouched sibling task/preference, account 409 and reload, export and cancelled restore, device persistence, account/device separation and scope change detected before device save, 320/390/430/768/1440 widths. All data were synthetic. No new targets, provider changes, schema, inventory/messaging changes or real account writes. Browser scripts and exact release gate are in [daily execution checkpoint](DAILY_EXECUTION_SPRINT_2026-12-28.md). Actual protected preview and two real authorized accounts/physical devices still require acceptance.

Owner authorized code release after backup on 28 December. The private logical backup includes the existing Life Reset envelope and project attachment, with no live writes. Vercel login still prevents fresh actual-account smoke; do not mark real user/device acceptance as passed. See [PR #11](https://github.com/Jesi-Jemison/hyper/pull/11) for exact production deployment status and the daily sprint checkpoint for rollback.

## 29 December · signed-in owner production acceptance (supersedes login blocker)

Production Life Reset opened in the verified private Hyper account on desktop. Today, selected date, weekly view, Review, Lift, Feed recipe projection, routine sections and Plan day form (cancel without changes) rendered. With explicit owner authorization and the fresh private HYPER-only revision-430 database backup, tested a neutral temporary stopwatch on an existing empty day: start, pause, reload, resume, explicitly finish, exactly one log entry, reload persistence and Undo. Final revision 436 (from 431 following task cleanup), no remaining QA log or timer; complete Life Reset envelope and all sibling collections identical to revision 431, attachment unchanged. No fabricated health/routine/meal credits, private details, schema changes, or unrelated writes.

Exact latest-main success for 57279207250cdc07b40f9bcc973965be2ace4666: [Vercel receipt](https://vercel.com/jesicat/hyper/7y3ML1QNgBdZeZBGDt4bKUQbL6WA). The prior Vercel-login blocker is resolved for this desktop session. Real signed-in timer persistence and Undo are accepted; separate physical-device, independent authorized account, sign-out/switching, restore preview, routine and plan mutations, Lift/Feed writes, cross-date recovery credit and further new-feature permutations remain open. See [daily execution acceptance evidence](DAILY_EXECUTION_SPRINT_2026-12-28.md).

### 29 December · physical-device continuation

Owner reports signed in on phone; desktop authenticated Life Reset loaded with Sydney day and timer available. Server read-only check confirmed no active timer. Previous desktop timer/Undo acceptance and cleanup remain valid; no new Life Reset record written. Await confirmed current private in-app backup and coordinated neutral stopwatch test across phone/desktop (start/pause on phone, reload/resume/finish on desktop, verify exactly one entry on phone, Undo, then verify absence and no remaining timer on server). No routine, meal, fitness or recovery credit test is needed for this sync check. Independent-account and physical-device acceptance remain pending, not inferred from account sign-in. Preserve latest Side Quests/Lift releases.

## Lift analytics candidate · 29 December

A read-only first Data Mage analytics slice is in review. It preserves the existing workspace and exposes selected-period sets, inferred programme-days, repetitions, recovery entries, equipment-separated recorded volume, exercise history and primary-guide muscle counts. Limitations, test evidence, exact baseline and next steps are in [the Lift training intelligence ledger](LIFT_TRAINING_INTELLIGENCE_2026-12-29.md). This does not represent a production release or complete the full training intelligence sprint.

Phone follow-up: owner reported backup exported and test task saved, but current signed-in desktop and targeted production record checks did not find the phone sync test marker. Await verification of phone account/device storage and persistence after refresh before starting a cross-device Life Reset timer. No active timer was found; no new Life Reset records written. Do not mark physical-device acceptance complete.

29 December follow-up: owner confirms phone shows Account workspace and the temporary task persists after refresh. This does not resolve the prior absent desktop/server marker at revision 443. Compare exact origin, account identity and server revision before a cross-device neutral stopwatch. No further owner Life Reset mutation is authorised by inference from that discrepancy. See the [physical device and cleanup checklist](HYPER_ACCESSIBILITY_LAB.md).

### Lift goal candidate

Data Mage can create and edit a goal with an optional baseline and target, and record dated manual results; these remain in the existing Reset envelope and backups. Results are manual and do not automatically match workout records. The push-up target is 20. This candidate requires preview, authenticated and release acceptance; see the Lift ledger.

The Lift candidate also supports manually specified milestones and editing individual dated results. Milestones reflect recorded values, with undated baseline milestones clearly marked. They do not imply automated workout matching. Desktop Hyper revision 443 was independently observed; the earlier phone discrepancy is still being investigated.

Phone and desktop subsequently reported the same account and revision 443. Phone board refresh and exact test-task visibility remain to be confirmed. Synthetic preview goal create/edit/reload passed; native delete confirmation stalled and is being replaced by an in-page confirmation before retrying cleanup.

30 December: the owner confirmed the old phone test task disappeared after the phone board refreshed. A fresh, explicitly labelled phone save-and-refresh retest was requested; account sync remains unverified until observed across devices. In the device-only Lift preview, goal creation, result editing, milestone display, reload and both delete confirmation paths passed; the synthetic goal was removed and its absence verified after reload.
