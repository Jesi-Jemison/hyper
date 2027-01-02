# Hyper roadmap

## Available in 0.1

- Project list and grid, task capture, Kanban, priority and follow-up queues, and quick checklists.
- Timeline for tasks, features, milestones and releases with dependencies and schedule warnings.
- Project files and icons, activity and checkpoints, and a Markdown Resume Pack.
- Local-first workspace with reviewed backup imports, export and optional private Jesicat account sync.
- Isolated sibling-app integration routes and GitHub registration code.

## In progress

- Finish the project lifecycle across discovery, design, build, verification, release and maintenance.
- Reconcile repository metadata and releases using durable project identities, reviewed manifests and explicit verification evidence.
- Improve cross-project release grouping, dependency navigation, tagged filters and mobile continuity.
- Align shared JesicatOS account recovery and permission checks with the portfolio standards.
- Refine the integration register and shared data references so owners can see what is available, verified or waiting on a provider.
- Exercise backup recovery and account isolation against representative workspaces.

Follow the canonical [JesicatOS standards](https://github.com/Jesi-Jemison/jesicat-standards) for project kickoff, approvals, evidence and handover.

## Side Quests

Implemented in the existing release:
- Personal drawer across Hyper's main workspace views, including mobile layout; existing quick and Mistress checklists share the same records.
- Quick capture, per-list custom presets, routine loading, drag ordering and keyboard/touch reorder buttons.
- Daily quests, blockers, purchases, groceries, IRL projects and brain dump; optional estimate, deadline, priority, quantity, notes, steps and daily inclusion without copying.
- Persistent focus/break timer and completed-session logging; weighted pacing with pause/replan and optional pixel HP display.
- Existing private revision-aware account and local workspace storage, including backups. Bullet retains its original explicit two-list sharing boundary.

Follow-up: explicit cross-app Feed Me and This, Please import actions into personal lists, Tempus scheduling, richer IRL material/expense/gallery records, notifications, and longer-term productivity analytics. Do not mark live until deployment and account acceptance are verified.

### 29 December Side Quests continuation (review branch)
- Recurrence is opt-in per checklist item. Daily creates the next instance on the next Sydney calendar day after completion; weekly after seven calendar days. When Hyper is open or next opened, a single fresh instance is created, even after missed days. Completed history remains, estimate/notes/steps carry forward, and deadline, blocked flag and step completion reset.
- Expired running focus timers are recorded at their original finish timestamp, exactly once; expired breaks clear without focus credit. Paused timers do not auto-complete. A failed save exposes retry, with existing account scope and revision checks. No OS-level alarm.
- Earlier completed items are collapsed by default in the drawer and can be revealed. Weekly milestones derive from retained records; no additional permissions or database changes.
- Local verification: 136 tests, typecheck, lint (one existing Bullet hook warning), Next build, 13 registration smoke checks and Lift script passed. New loopback browser smoke scripted but could not launch in this environment (Chromium executable absent). Browser and authorised account acceptance remain open, and production needs version-specific owner approval. See scripts/smoke-side-quests.cjs.
- Base main: 8c9ed26ff3d691fdc877b9f7d7f2bbe868063406. Rollback: revert the review commit; do not delete checklist/history records.

### Play With integration
Scoped shared-account adapter for Play With: verified Hyper session, owner-scoped progress snapshots and revision-aware writes, and explicit guitar-practice quest creation (one per Sydney day). No general Hyper read/write access or notes sharing. Live signed-in acceptance pending.

## Life Reset

See [implementation ledger and acceptance gaps](docs/LIFE_RESET.md). Private configuration is separate. Initial signed-in read and save verified. Follow-up includes repeated plans, training charts and Lift modes. Still open: physical device handoff, typed records, Feed kitchen link and deeper assessments.

## 28 December daily execution sprint (release approved)

- Isolated branch: `sprint/hyper-daily-work-20261228`, based on `00c3b94279ffc5d4935a8b7ca9fd26a639402790`.
- Implemented P0 workflow and P1 Life Reset/client accessibility changes: account hydration gate and retry, grouped Sydney-day project priorities, existing completion/reopen path, checkpoint evidence and Resume Pack identifiers, stale record edit/delete/move guard and serialized client writes.
- 133 Node tests; successful local synthetic browser checks on Command Centre, backup and Life Reset at 320/390/430/768/1440 widths. Protected preview and independent authenticated account/physical-device acceptance remain open.
- Owner approved production merge/deploy on 28 December; pre-release code rollback branch and private HYPER-only logical data/attachment backup verified. Release status and exact deployment receipt are tracked in [PR #11](https://github.com/Jesi-Jemison/hyper/pull/11).
- Signed-in desktop acceptance completed in the 28–29 December follow-up below; independent authorized accounts and physical-device handoff remain open. Repeat the browser scripts in the [sprint checkpoint](docs/DAILY_EXECUTION_SPRINT_2026-12-28.md). No shared interfaces or pre-existing owner records changed during the final cleanup.

## Lift · guided training

1. Implemented in this branch. A/B/C gym sessions (45 min, flexible C), D/E home sessions (20 min), activation and optional shorter starts. Existing custom sessions remain accessible.
2. Implemented. Alternate paired sets, one-tap navigation, prior loads, reps in reserve, undo and 60/90/120-second rest countdowns.
3. Implemented. Timed hold tests with persisted start, pause, resume and editable seconds, per-side results and assisted pull-up ladder. Record assistance, not lifted load.
4. In verification. Existing life_reset_v1 account write with revision checks. Device mode is separate. Explicit Bullet Quick completion requires existing connection and Quick consent. Only the dated session title and checklist state go to Bullet. No automatic sharing of notes or metrics.
5. Implemented. Save a machine label and smallest increment. Guidance compares the last matching session and requires manual acceptance. Modified sets, inconsistent loads, notes, missing effort scores or low readiness pause increases. Pull-up assistance decreases.
6. Implemented. Progress & recovery includes per-side timed goals, manual baseline entries, dated history, previous and current monthly bests, rep milestones and assisted pull-ups. Mark substitutions before saving.
7. Implemented. Check in as Ready, Take it easy or Rest. Log EMS area and mode, sauna, rest, mobility, minutes and notes. Seven-day totals are private. No automated treatment advice.

8. Strength trends, weekly muscle coverage and training volume.
9. Feed nutrition integration, Hyper streaks, rewards and schedule conflicts.
10. Investigate Apple Health consent, supported device integration and minimal data sync.

Run node scripts/lift-check.cjs from repository root. Synthetic workspace checks cover all five selectors, persistence, hold recovery, Quick sharing, isolated fixtures and conflict handling. Full preview b56b03ae passed lint, typecheck, 133 repository tests, scripts/lift-check.cjs and Next build. All five workout sequences exercised with the real workspace validator and Bullet scope filter on synthetic fixtures. Verified live hyper_workspaces SELECT, INSERT and UPDATE policies are restricted to auth.uid() = user_id. Production device-only test verified timer persistence across reload and discard. Stages 5–7 preview passed typecheck, suite, expanded scripts/lift-check.cjs, Next build and lint with one pre-existing Bullet hook warning. Remaining acceptance covers mobile layout, signed-in persistence, concurrent tabs, account change, sign-out and Bullet refresh. Preserve existing records. Roll back UI by reverting the guided training patch without deleting logs.

## Movement and kitchen notebook

- Today and Lift provide a 20-minute Stretch sequence, a short optional Yin sequence, joint-position diagrams, movement and muscle search, and the existing activity timer. Yin opens on its own domain. Shared playlists and activity sync are future integration work.
- Feed in Hyper adds private defaults, repeat shopping with clipboard export, monthly Sunday planning, dated freezer portions and stock use. Shopping ticks survive across dates until reset. Existing account settings take precedence. No store checkout or external account writes.
- Next steps include cross-app exercise IDs, apparatus illustrations, optional full Yin programme import and shared kitchen inventory in Feed. Maintain explicit account consent for any cross-app data.
- Acceptance: run node scripts/lift-check.cjs, verify search and timer state, preserve routine lists and existing recipes. Reverting UI code must leave private records intact.

### Lift verification · 29 December 2026 · PR #15

- Preview a09a474d passed lint (one existing warning), typecheck, 133 tests, expanded Lift checks and Next build. Same-day sets stop new load prompts. Previous bests separate equipment and assisted movements.
- Synthetic checks cover modified sets, per-machine increments, assisted progression, side-specific current and prior monthly bests, recovery persistence and Bullet filtering. Separate fixture checks also passed stale writes, duplicate prevention and completion permissions.
- Live signed-in browser unavailable. Still verify authorised save/reload, Bullet Quick refresh and sign-out across devices without adding demo records.

### Takeover checkpoint · 29 December 2026 (PR #16, draft)
- Production Play With Connect recognised the already authorised shared Jesicat account; Hyper Settings showed account sync enabled. Both existing previews loaded in device/guest mode. No real owner workspace mutations were performed.
- P0: Play With identity verification now rejects anonymous identities, and synthetic regressions exercise concurrent revision conflict, retry, same-Sydney-day duplicate suppression and private-note omission.
- Live Jesicat Platform policy metadata confirms RLS enabled on both workspace tables; SELECT/INSERT/UPDATE are owner-only, and the Play With delete policy is owner-only. No database or permission change.
- Existing local build and lint/typecheck passed; the scripted browser acceptance could not launch because the installed Chromium wrapper points to an absent executable. Keep release approval, real two-account mutation/recovery and browser acceptance open. Follow [the takeover checkpoint](docs/HYPER_PLAYWITH_TAKEOVER_2026-12-29.md).
- Next: independent synthetic account acceptance; complete browser smoke; then daily planning/rollover and task-specific focus history. Continue scoped integrations in separate reviewed batches. Do not merge until version-specific approval and applicable checks.

## 29 December 2026 · Release and daily execution continuation

- **Released:** PR #16 merged at `737b0604d26f18faf8f054bbca426ed1c223f45c`; [Vercel production receipt](https://vercel.com/jesicat/hyper/FPkquhGKzAUWw4LAmaWSqv6Uxj4m). Signed-in production Settings and Side Quests opened successfully without modifying personal data.
- **Next review:** Sydney-date planning (today, overdue, upcoming, completed), independent plan and deadline dates, one-click rollover, idempotent quick-preset routine loading, per-task focus shortcut with retained actual versus estimated minutes. Existing recurring tasks and XP remain; no schema change. See [handover](docs/HYPER_PLAYWITH_TAKEOVER_2026-12-29.md).
- **After release:** morning/end-of-day review, notification feasibility, configurable routine groups, personal bests/streaks, optional boss quests, project materials/budgets; then review each sibling-app integration scope separately. Physical-device and fresh account/password reset checks and record-level reconciliation still open.

## 29 December · Owner production acceptance (daily execution / Life Reset)

- Signed-in desktop production: account sync, hydration, all five priority groups, project list/detail, checkpoint/Resume Pack controls, Kanban, feature roadmap, timeline and Side Quests daily planning verified. A temporary task was created exactly once, retained on reload, completed, reopened, edited, and a stale second-tab save was rejected while preserving the first edit.
- Life Reset: signed-in Today, This Week, Review, Lift, Feed and planning dialog opened. Neutral temporary stopwatch start/pause/reload/resume/finish, single log/reload and Undo passed. Full database comparison confirms no Life Reset or sibling collection changes remain.
- Recovery: private revision-430 HYPER-only database snapshot saved; original task removed via narrow owner/revision/checksum-guarded cleanup after the browser's native confirmation timed out. The complete remaining workspace and project file matched the snapshot minus only that task. Final revision 436, zero temporary records; no restore, schema or shared-app changes.
- Latest examined main: 57279207250cdc07b40f9bcc973965be2ace4666 (PR #17); Vercel [successful production receipt](https://vercel.com/jesicat/hyper/7y3ML1QNgBdZeZBGDt4bKUQbL6WA). See [daily execution acceptance evidence](docs/DAILY_EXECUTION_SPRINT_2026-12-28.md) and [Life Reset ledger](docs/LIFE_RESET.md).
- Open: real UI task delete confirmation (automation timeout, do not mark passed), second physical device and independent authorized test account, fresh sign-out/account switching, specific routine/plan edits, original-date timer boundary/credit, export/restore and additional PR #15–17 workflow permutations on isolated or separately approved test data. Existing synthetic acceptance remains valid for its tested revisions, not blanket proof of later code. Do not overwrite actual history or test with personal health logs.

## 29 December 2026 — daily execution release + review sprint

- **Released:** daily quest planning and linked focus, PR #17 merged at `57279207250cdc07b40f9bcc973965be2ace4666`; [production Vercel receipt](https://vercel.com/jesicat/hyper/7y3ML1QNgBdZeZBGDt4bKUQbL6WA), live signed-in date filters observed. Play With PR #11 merged at `10c9ce9870220d8b6cb5bed6a1b615f4d81f42b8` ([production receipt](https://vercel.com/jesicat/playwith/HsinyYusnq7n4ZtKexy4AuJJfsij)). Both existing Hyper project checkpoints updated and save confirmed.
- **Daily review candidate:** morning top-three priorities, estimated effort vs optional available focus time, intention, editable morning plan until explicit closure; end-of-day completion/focus/priority snapshot, optional reflection and selected carry-forward (real deadlines unchanged). Ends pacing; active or paused timer remains intact. Recent saved-day history.
- **Next:** gamification sprint as a distinct reviewed change; optional progression, meaningful milestones, personal bests, rest-aware streaks, boss quests using existing steps and private history, weekly summary. Keep HP/XP explainable and opt-out. Notifications, groups/templates, project materials/budget and cross-app scopes are separate work.

### Lift exercise guides · 29 December 2026
- 43 searchable guides, covering all 37 distinct movements across A–E with setup, targets, alternative, position diagrams and replay for dynamic exercises. Best by equipment and side. Legacy plan display filters excluded moves without rewriting history.
- Local node scripts/lift-check.cjs passed, including full coverage and assistance ordering. Vercel preview 711b008f READY with lint, typecheck, tests, Lift check and build chained. Preview-only build override removed. No authenticated log writes or Bullet round-trip claimed.

### Side Quests accessibility gate (29 December 2026)

- Automated touch and accessibility candidate: baseline defects fixed; Chromium accessibility-tree, keyboard, live status, revision-conflict and five emulated touch viewport checks passed, zero applicable axe rule violations. See [acceptance ledger and physical checklist](docs/SIDE_QUESTS_ACCESSIBILITY_2026-12-29.md).
- Physical iOS/Android and native screen-reader verification, plus independent authorized account acceptance, remain open. Emulation is not physical acceptance. Keep gamification implementation on hold at the owner's request until actual device/screen-reader verification and remediation are complete.
- Candidate release requires exact owner approval and successful preview. No workspace, schema or gamification changes.

**Production release:** Owner approved exact PR #20 candidate `09984c22f5fb7007db59a260da4552d48cd83b17`. Merged at `338b243b236645acc05473bd1b893dab416f1992` with the identical tested Git tree; [Vercel production receipt](https://vercel.com/jesicat/hyper/6hHMhtapKMX3P7Rw8gz2G6XTfKEo) successful. Live [Hyper](https://hyper.jesicat.online) signed-in read-only review controls measured 44px, dialog labelling and status regions present, and closing returned focus to opener. Existing Hyper build checkpoint saved and verified. Owner confirmed iOS and Android hardware availability and chose iPhone/iPad VoiceOver first. Await observed native-device results; gamification remains on hold.

### Physical-device acceptance checkpoint · 29 December 2026

- Owner reports phone signed in. Desktop Kanban and Life Reset confirmed in verified account mode, Sydney date, no active timer; physical-device write receipt still pending. Latest examined main 338b243b236645acc05473bd1b893dab416f1992; [Vercel success](https://vercel.com/jesicat/hyper/6hHMhtapKMX3P7Rw8gz2G6XTfKEo). Preserve all intervening Side Quests and Lift work.
- Database read-only verification: RLS enabled on both Hyper tables, authenticated SELECT/INSERT/UPDATE workspace and ALL project-file policies are owner-only; no schema or policy changes. Prior QA markers absent; this is policy evidence, not independent-account browser acceptance.
- Next: owner saves a private in-app backup, creates one unassigned neutral QA task on phone, desktop observes it after refresh, desktop edits it, phone verifies change and deletes only that test task; confirm absence on desktop and server. Then neutral Life Reset timer handoff (phone start/pause, desktop resume/finish, phone verifies one log, Undo, server confirms no marker or timer). Pause if a real timer or concurrent owner change exists. Do not test real fitness/routine/meal entries or restore over existing data. See sprint handover for current acceptance.

- Phone acceptance follow-up: owner confirmed private backup export and test-task save, but refreshed desktop account and targeted production query both show no matching phone test marker. Root cause unverified; inspect phone Storage mode, correct origin/account, Kanban persistence after refresh and save feedback before retry. Distinguish intentional device-only storage from account-sync failure. Keep physical-device and gamification/accessibility acceptance gates open; no new test records or app changes until storage scope is established.

### 29 December | Accessibility takeover and account sync
- Latest verified production baseline: main `701619c`, PR #20 merged and deployed. Native Apple and Android screen-reader acceptance remains blocked on isolated authenticated lab activation. Gamification stays deferred.
- Prepared a synthetic-only accessibility fixture, bidirectional backup-mixing guard, visible lab marker, and read-only server revision diagnostic. See [lab setup and physical acceptance checklist](docs/HYPER_ACCESSIBILITY_LAB.md). Dedicated verified test identity and actual cross-account acceptance still pending.
- Owner phone reports Account workspace and persistent test task, but desktop and scoped server marker checks disagree. Do not declare sync passed or start cross-device Life Reset mutations until identity, origin and revision match. Previous desktop Life Reset stopwatch and cleanup remain verified.

PR #22 has now been merged and deployed. The synthetic fixture and server-revision diagnostic are available in production; verify live lab activation and device acceptance separately. [Release evidence](docs/HYPER_ACCESSIBILITY_LAB.md#release-evidence).

## 30 December · Habitat search and daily delivery

Scoped membership, personal reviews, master profile and scheduled report support. See [release handover](docs/HABITAT_RELEASE.md) for verification and remaining live checks.


## LIFT Garage Lab | 30 December 2026

14-page design, references 2, 3 and 6. LIFT serves the Garage and guides. Hyper owns all private records through Life Reset v1 and revision-checked change(). Deploy both public asset sets with their respective HTML. Preserve the original A-E codes. Hyper incorporates reset.html from draft #21 at 7611735, including editable goals and Data Mage. Includes the draft synthetic checks, updated for the named workouts. Reconcile the draft before any further merge.

The guide catalogue supplies primary and supporting roles. Radar counts unmodified mapped working sets, distinct Sydney days and mean recorded RIR. Lower RIR increases dot size. Modified records are excluded because the old checkbox does not identify a replacement. Plan is the original programme. Load remains exercise and setup specific. Live sauna stores liftHeat intervals until completion, then a Recovery item with heat metadata. Times use milliseconds internally and seconds for recovery totals. No schema migration. Never restore an older workspace to roll back UI. Revert both web deployments together and retain new record fields.

Local Chromium 390 and 1440 device-mode smoke checks covered search, modes, logging, planned radar selection, sauna break and return, finish and reload. Vercel preview rendered in device mode. Synthetic account tests passed for isolated active heat records, goals, all programmes, 43 guides and revision conflicts. Real signed-in writes and physical-device review remain unverified. Roadmap: refine the garage framing and responsive controls against the PDF, expand skill tree and avatar options, review target anchors, add explicit substitutions, complete timer and check-in preferences and verify corrections. No production records used for QA.

### Rick’s Gym release candidate | 30 December 2026

Scanner skins, skill stages, regular gym swaps, short sessions, corrections, comparable trends and recovery settings implemented. See [acceptance and remaining verification](docs/LIFT_GARAGE_HANDOVER.md).


**Released 30 December 2026** via LIFT #3 and Hyper #25. Both production hosts and reload-based two-tab create, edit and deletion passed. [Verification, SHAs, deployments and outstanding acceptance](docs/LIFT_GARAGE_HANDOVER.md#production-verification--30-december-2026-sydney).

### Movement Lab | 30 December 2026 | paused by owner

- Live via LIFT #5 and Hyper #27. Exercise cards, filters, custom routine saving and set logging.
- Saved for review in [LIFT main](https://github.com/Jesi-Jemison/lift/tree/main/docs/movement-lab). Second-pass diagrams for 43 exercises, 79 positions, machine close-ups, static cast variants and coaching cues. Default public guides unchanged.
- Next: review contact geometry and teaching accuracy, finish manual enlargement, validate responsive layouts, integrate both sites, regression test and release. See [current handover](docs/LIFT_GARAGE_HANDOVER.md#current-handover--30-december-2026--illustration-checkpoint).

## Movement Lab | 30 December 2026 | Interactive guides

The illustration pass is now integrated in both catalogue and workout HTML. The source of the shared renderer is lift/docs/movement-lab/plates.js and plates.css. Keep both embedded copies identical. From lift run `node docs/movement-lab/preview.cjs ../hyper` against sibling checkouts. Review the output before changing either public page. Hold exercises have one plate. Two-position guides have a manual selector and optional training model replay. Static cast selection stays local to each guide.

Chromium emulation covered 320, 390, 768, 1024 and 1440 px, keyboard pose selection, cast changes, replay, reduced motion and filtering. All four styles fit SVG bounds for 79 positions across 43 guides in both apps. Isolated Hyper checks covered ordered build import, save, edit, reload, opening the saved guide, rest, custom log and routine deletion with history retained. Hyper lift-check and 15 focused Node tests passed. No workspace migration. Preserve catalogue order, identifiers and the Set Custom boundary.

Check production against the merged PRs for feature/movement-plates-v2. Verify the Leg curl guide on lift.jesicat.online/#library and hyper.jesicat.online/reset.html?mode=train#library. Keep physical phone and machine-specific review open. Illustrations show example equipment configurations. The separate 100-exercise catalogue and analytics drafts remain independent. Roll back only this interface change if necessary.

## Movement Lab 100 | 30 December 2026

Release branch feature/lift-100-neon. Ported the 57 proposed guides from LIFT draft #6 at 2ac1960 onto the current illustrated catalogue. Preserve original positions 0–42 and append positions 43–99. The cross-site builder sends these zero-based positions. Existing programme exclusions stay in place. Dead bug and Bird dog are optional catalogue entries only. Farmer carry uses seconds. No schema migration or changes to workout history. Release Hyper before LIFT. Older Hyper code cannot read saved routines containing new names, so roll forward with the full catalogue if a presentation fix is needed.

- Public https://lift.jesicat.online/#library and private https://hyper.jesicat.online/reset.html?mode=train#library
- Both public/neon folders contain identical files 01–20. The original 43 use illustrated Schwifty plates or a Neon training model. New guides show the available sheet or a written guide with Muscle Radar. Artwork selection uses device storage per origin. Keep the same name-to-file map in both pages and lift/docs/movement-lab/plates.js. Add later strips by verified name, preserving catalogue order. Art numbers 01–57 correspond to the expansion and 58–100 to the original 43. For commissioned Schwifty sheets add a separate manifest, preserving legacy cast choices.
- Step-up panel four is withheld because the trailing foot must descend while the lead foot stays on the box. See ACE Step-Up exercise 28. Check the walking lunge transition and obscured bar path on bench press before final art approval. Await Neon 21–57 and four-panel Schwifty artwork. Confirm actual machine variants and run physical phone acceptance.
- Run Python Playwright check.py from the parent of sibling lift and hyper checkouts with Chromium installed. Chromium emulation passed widths 320, 390, 768, 1024 and 1440 in both apps. Tests cover style persistence, frame focus, reduced motion, all 20 image decodes, mapped muscle anchors, mixed custom routines, reload, rest and history retention. Hyper scripts/lift-check.cjs and 15 focused tests passed. Preview generator verifies 100 names and original 79 positions. Physical form accuracy is separate from software checks.

## Neon batch 21–30 | 30 December 2026

30 supplied Neon sheets now mapped. The next missing sheet is 31. Retain the 100 catalogue positions. Cable Rope Face Pull maps to Face pull. The cable lateral raise depicts the near hand and the face pull depicts a high pulley. The previous Step-up frame 4 hold remains. Test all 30 files and verify frames 1–4 in the new ten guides on both sites. No private data changes.


## LIFT continuation | 30 December 2026

- Exclude timed records from external-load volume even if a record also contains both load and repetitions. Existing workout records remain unchanged. Regression coverage includes a weighted timed hold.
- Checked current main at `9a3c30c97197a809b59d67f268b150059311c403`: 100 exercises and Neon sheets 01–30 are integrated. LIFT main at `7d1627495d14447ea5b461a3b0a7c1989ba52455` has the matching expansion. The leg-curl guide was opened on the public site; this is not full machine or technique sign-off.
- Hyper draft #21 remains open. Its goal validation and UI block matches current main; current analytics also have custom-routine and planned-exercise handling. Complete a full comparison and signed-in acceptance before closing it. LIFT draft #6 remains open; the 57 additions have been ported, but reconcile its remaining notes and linked draft artwork before closure.
- Remaining: inspect all exercise positions and machine variants against authoritative guidance; finish/review the remaining illustrations, including Neon 31–57 and the original 43 where needed; verify both apps and saved workouts at all requested sizes, accessibility, signed-in persistence, real-device sync and sauna. Do not treat the 100-entry count or successful software tests as technique approval.
- Verification for the timed-hold fix: `node scripts/lift-check.cjs`, all 161 Node tests, typecheck and production build passed; lint passed with one pre-existing Bullet hook warning. The local Playwright acceptance script could not launch because the installed Chromium wrapper lacks its browser executable. No database or user data changes.


## LIFT draft reconciliation | 30 December 2026

- Hyper #21's goal validation, milestone and manual-result interface are present in main. Current analytics extend the draft for custom sets, substitutions and timed-volume exclusion. Six goal tests and the historical training intelligence ledger have been recovered from the draft; this does not establish that all remaining user acceptance is complete. The draft remains open pending full review, isolated signed-in goal lifecycle, account isolation, stale writes, physical-device sync and final decision on its disposition.
- Against LIFT #6's draft data, all 43 original records match current LIFT and Hyper exactly and the two current 100-record catalogues match. Of the 57 proposed names, 56 match exactly; draft `Sissy squat` appears as `Supported sissy squat` in both current catalogues. Retain catalogue order and review technique, artwork and that rename before closing the draft.
- Connected-browser check on the public leg-curl guide: selecting Start and Finish displayed one position; at 320, 390, 768, 1024 and 1440 CSS pixels the Finish view had no measured page or modal horizontal overflow. This single-guide smoke test does not establish overall responsive, accessibility, saved-workout or exercise-technique acceptance. The local automated Chromium binary was not available.
- Six recovered goal tests plus 15 existing focused tests passed, as did `node scripts/lift-check.cjs` (100 guides / 37 programmed movements). Original concept artwork links from LIFT #6 were not visible to the connected Library account; do not treat those drafts as recovered or approved. No user workout data was modified.


## Train routine flow

- Merged PR #34 to add the booked workout suggestion, alternative routine cards, direct routine creation, exercise completion, movement frame playback, and per-exercise or session rest controls in Hyper Train.
- Local syntax and jsdom interaction checks passed. Visual mobile and desktop acceptance remains to be confirmed in the live deployment.


## Editable workouts | 31 December 2026

LIFT #14 (4f200127) and Hyper #35 (a69e16ce) deployed successfully. Lateral raise v1 verified live, including original Workout C, controls, 375 px layout in LIFT and history access in Hyper. Second review compares 79, 95, 80, 96, 97, 89, shared 23/82, 69, 73 and 68. Publish 95 and 80 with original portrait proportions. See LIFT artwork/eight-panel/register.csv for paths and remaining corrections.

Next ten unreviewed guides in editable then guided order are 74, 72, 71, 98, 99, 77, 100, 78, 49, 70. Recheck current data before continuing. Keep the Step-up fourth frame withheld. No account data changes.

### Habitat transit address reliability | 31 December 2026 (release candidate)
Building-first compact query strips apartment/unit identifiers by default, allows unique explicit number-range containment only after exact match, preserves street/suburb and address identity, and retains quota and fail-closed ambiguity. Release candidate 340f5ee: all 171 unit tests passed (14 transport/endpoint), typecheck and Next production build passed, lint 0 errors / 2 pre-existing warnings, 13 synthetic registration smoke checks passed. Vercel preview READY. Owner approved release and missing-transit sweep; verify production deployment and authorised results before marking backfill complete.

## Lift mobile redesign | 2 January 2027

- [ ] Phase 1, logging a set: built on `feature/mobile-logging`, awaiting owner preview approval.
- [ ] Phase 2, recovery (follow design PDF pages 11-12).
- [ ] Phase 3, navigation and library: confirm the phone bar (four buttons approved; design PDF page 1 shows five).
- [ ] Phase 4, LIFT home.
