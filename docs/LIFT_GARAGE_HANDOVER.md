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
