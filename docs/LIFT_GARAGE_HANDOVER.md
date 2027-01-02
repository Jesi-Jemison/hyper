## LIFT Garage Lab | 30 December 2026

14-page design, references 2, 3 and 6. LIFT serves the Garage and guides. Hyper owns all private records through Life Reset v1 and revision-checked change(). Deploy both public asset sets with their respective HTML. Preserve the original A-E codes. Hyper incorporates reset.html from draft #21 at 7611735, including editable goals and Data Mage. Includes the draft synthetic checks, updated for the named workouts. Reconcile the draft before any further merge.

The guide catalogue supplies primary and supporting roles. Radar counts unmodified mapped working sets, distinct Sydney days and mean recorded RIR. Lower RIR increases dot size. Modified records are excluded because the old checkbox does not identify a replacement. Plan is the original programme. Load remains exercise and setup specific. Live sauna stores liftHeat intervals until completion, then a Recovery item with heat metadata. Times use milliseconds internally and seconds for recovery totals. No schema migration. Never restore an older workspace to roll back UI. Revert both web deployments together and retain new record fields.

Local Chromium 390 and 1440 device-mode smoke checks covered search, modes, logging, planned radar selection, sauna break and return, finish and reload. Vercel preview rendered in device mode. Synthetic account tests passed for isolated active heat records, goals, all programmes, 43 guides and revision conflicts. Real signed-in writes and physical-device review remain unverified. Roadmap: refine the garage framing and responsive controls against the PDF, expand skill tree and avatar options, review target anchors, add explicit substitutions, complete timer and check-in preferences and verify corrections. No production records used for QA.
## Rick’s Gym | 30 December 2026 | release candidate

Base releases LIFT #2 a2d55f3 and Hyper #23 16086e9 served over HTTPS on lift.jesicat.online and hyper.jesicat.online. Supersedes the outstanding list above. Branch release/lift-lifeforms. Hyper #21 remains draft. Its analytics regression tests were recovered separately.

Train offers a one-set-per-slot short queue, including activation. Full completion still requires every original slot. Swap exercise applies to one regular gym set with a catalogue match, filtered by equipment and an optional exclusion. Assistance, tests and holds retain their original protocols. plannedExercise counts towards the slot, exercise identifies the performed movement. Edit sets and assessments in Field Notes on the selected date. No schema changes or backfills.

Adventure stores scanner appearance, frame and gamification display in Life Reset config. Skills derive from recorded bests. Recharge Chamber stores optional reminders, quick log ordering, duration and prompt visibility. Reload to refresh another session. Conflicts require a reload. No background notification service. Short mode and an unlogged swap are temporary. Data Mage compares unmodified, unannotated results on matching equipment and equal reps for loads. Radar session means selected date and programme. Effort reports rated sets.

Design references 2, 3, 5, 6, 9 to 12. Use garage.css, the existing prop sheet and scanner base. Hyper uses portrait crops from page 6. Preserve accessible names, recessed adjustable inputs, cyan focus, lime selection, labelled skill states and manual position changes with reduced motion.

Acceptance at candidate creation: 15 focused Node tests passed, plus scripts/lift-check.cjs with 43 guides, 37 programme movements, synthetic account reload, isolation, swap undo and conflict checks. Signed-in baseline Train opened at 320, 390, 768, 1024 and 1440 px. Candidate deployment review, real-device sync, screen reader and full visual sign-off pending. Revert only web code on rollback, retain workspace records.


## Production verification | 30 December 2026 Sydney

- [lift #3](https://github.com/Jesi-Jemison/lift/pull/3) merged 248b3bd3697d1d50fcf0a19d8561f5b29bce777e. Production dpl_EAyXjotHszT9wMC9fM3RXm2bqsTR served the exact tested HTML over HTTPS.
- [hyper #25](https://github.com/Jesi-Jemison/hyper/pull/25) merged 1fdd96c9e5c14f726dac6d61ef0ffd3738e80883. Production dpl_E5nSTN149GJhNT7fUxmwWZLAzKMC served the exact tested HTML over HTTPS.
- Start workout opened a private Hyper account. Train, Adventure avatar editor and Data Mage history opened. Two signed-in tabs verified a labelled modified warm-up, correction, reload and deletion by ID. Both returned to zero logged sets. No existing workout was edited. Sync is reload-based.
- Vercel build and Hyper TypeScript, targeted ESLint rules, 15 focused Node tests and synthetic workspace checks passed. Preview widths 320, 390, 768, 1024 and 1440 px showed no horizontal page overflow across all four modes. Search, empty results, short queue, swap, edit, reload and undo passed in preview. Two asynchronous message-channel errors around preview reload did not recur during the signed-in production smoke check.
- Remaining acceptance includes independent-device sync, a fresh sign-in callback, physical phone, full screen reader and zoom testing, complete sauna workflow and visual sign-off across all 14 reference pages. The layout adapts the illustrated design. Scanner shows both views together. Explicit swaps cover eligible gym movements. Hyper draft #21 overlaps newer training code and needs separate reconciliation. No new database, auth or DNS changes.

## Movement Lab | 30 December 2026

The Garage catalogue selects exercises locally. Continue to setup passes only catalogue indices in a URL fragment. Keep the two catalogue orders aligned. Hyper consumes and clears the fragment without writing until Save routine. The Train library supports named routines, editing, duplication, ordering, optional load, reps or hold seconds and rest targets. Saved routines are under Life Reset config.mlRoutines, keyed by UUID. Repeated sessions use the selected Sydney day. Set Custom records retain the routine ID, name and exercise, count in Data Mage and Muscle Radar day/range totals and never complete an A–E slot. Deleting a template preserves logs. Existing Workout A–C editors remain separate. No migration. Unsaved selections are temporary.

Run node scripts/lift-check.cjs and node --test tests/life-reset.test.mjs tests/lift-analytics.test.mjs in Hyper. Verify search, intersecting filters, position replay and no-match reset. Check an ordered handoff, save, reload, edit and log using an isolated account.

## Current handover | 30 December 2026 | illustration checkpoint

Owner requested a pause, safe consolidation on main, and transfer to another account. The released library remains the default. LIFT #5 c9c7022 and Hyper #27 ccf7cb5 delivered search, filters, cards and private routine building. https://lift.jesicat.online/#library hands off to https://hyper.jesicat.online/reset.html?mode=train#library. No auth, user records, DNS or database edits in this checkpoint.

**Start in https://github.com/Jesi-Jemison/lift/tree/main/docs/movement-lab**. This is the only source for the unfinished second illustration pass. plates.js contains 43 movement-specific cue records, joint layouts, equipment, arrows, contact markers, static character options, neutral model replay and placement insets. plates.css styles the draft. With sibling repositories, run `node docs/movement-lab/preview.cjs ../hyper` from LIFT. It syntax checks both pages, generates all 79 positions across four visual variants and prints temporary preview paths. Use synthetic device data only. No production page loads these draft assets.

First visual pass inspected all default poses together. This is not final technique or safety sign-off. Prioritise seated leg curl versus extension, adductor versus abductor, chest and overhead grips, kneeling pull-up pad, leg press footplate, hip thrust belt, kickback and cable direction. Recheck hand occlusion, raised heels, head clearance, support contact, side-on Pallof press and compatibility with different machines. Check the new insets and all character variants in-browser. Finish the unimplemented manual zoom/single-position control and make selected character and reduced motion states clear. Keep illustrated static options separate from generic replay. No third-party exercise photos or episode frames are required.

Next, integrate the reviewed code and CSS in both apps, retire unused old pose data only after checking tests, and retain exercise IDs, catalogue order, routine history, Hyper revision checks and scanner artwork. Run Hyper's node scripts/lift-check.cjs and node --test tests/life-reset.test.mjs tests/lift-analytics.test.mjs. Check real rendered guides and saved-routine cards at 320, 390, 768, 1024 and 1440 px. Test handoff, timed holds, keyboard, screen reader labels, saved routines and log integrity. Validate supported equipment against manufacturer instructions. Use isolated fixtures. Preview, safely merge, verify both production SHAs and signed-in functionality, update both ledgers. The older overlapping Hyper draft #21 is outside this checkpoint. Preserve unrelated work.

Reference material for verification includes ACE exercise library (leg press 154, chest press 188, lat pulldown 158, bridge 49), Booty Builder selectorised hip thrust machine and Wabash College fitness equipment guide. Confirm specific machine variants before release.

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


## Train routine controls · 30 December 2026

- Merged in PR #34 at dca7b578a168e3175f496d0cfeaa4a6436615bdb. Booked A–E sessions appear first in Train, with alternate guided workout cards and saved custom routines. Train offers the custom routine builder directly.
- Guided and custom routines show completed exercises against planned exercises. Available eight-frame guides play in sequence with Play and Pause controls. Post-save rest can be set for an exercise or applied across that routine for the current date. The timer remains visible during custom training.
- The change uses Hyper’s existing reset.html, account revision checked persistence, exercise guide map and workout log. No schema or deployment secrets changed.
- Local node --check passed. jsdom interaction smoke checks covered routine cards, frame playback, saved-set progress, custom routine selection and creation, and per-exercise and all-session rest. Chrome visual testing was unavailable in this runtime. GitHub Actions and Vercel are the release checks.
- Verify the default Garage and /?mode=train on phone, tablet and desktop. Confirm the booked suggestion, switching routines, new routine builder, exercise and set progress, frames, per-exercise rest, Apply to all this session, timer during routine, reload persistence and set history. Fix failures before calling acceptance complete.

## Phone-first set logging | 2 January 2027 | review branch, not released

- Branch `feature/mobile-logging` (on top of `feature/video-hook-reconciled`). Exercise name and set come first; dial rows; Reps left buttons 0-4 plus 5-10; Log set directly under the inputs; View guide and Undo beside it; note, rest presets, coaching and debrief folded.
- New setting `config.liftPrefill`: reps/seconds start from the last logged set (default) or the planned target. Reps left is never prefilled.
- Fixed: custom-routine cards crushed their buttons at phone width; a hold test now keeps its exercise card at the top.
- Checked: lift-check, 173 tests, typecheck, lint, build; Chromium device mode at 320/390/768/1024/1440. Not checked: real phone, signed-in sync.
