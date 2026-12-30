> Historical ledger recovered from Hyper draft #21. The release and acceptance statuses below describe past checkpoints; see the current roadmap and LIFT handover for present status.

# Lift training intelligence: implementation ledger

## Baseline and release status

Initially recovered from the exact Hyper `main` tree for `dc8d9de871d996aa55fe849c6876d50c5ceb2ba5` (tree `d81bd2ac8bcce667c127a8c7df6c44a38d34633f`) and Lift main `f07ef2a6f193111946a500f175e443e720148745`. Hyper PR #19 and Lift PR #1 were merged. GitHub reports Vercel success for both exact commits: [Hyper](https://vercel.com/jesicat/hyper/7AvXeDhtpeTtPE7aEFFfQTiLLBgz), [Lift](https://vercel.com/jesicat/lift/9NazkPaXdFvzpUqN1St4Jxx9xzB6). Successful commit status alone does not prove current domain alias. Lift's Vercel URL displayed 43 guides and a search for hamstrings returned seven. `lift.jesicat.online` failed DNS. Hyper Data Mage opened in an authenticated workspace read-only. No owner records were modified.

This branch is a partial training analytics candidate, **not a production release**. Synthetic preview smoke passed; broader browser, accessibility and signed-in acceptance remain pending. Production requires explicit approval of the tested candidate. Concurrent Hyper main changes through `d6686cad76aa86cc8816ed1df7cb9e23d0d7ce90` were reconciled; check main again before merge. Do not transplant a stale full file over other changes.

## Audit matrix

| Check | Status | Evidence / remaining work |
|---|---|---|
| Guides and programme coverage | Passed in synthetic code | `node scripts/lift-check.cjs` reports 43 guides and 37 distinct programme movements, resolves each guide and tests exclusion and rendering. Live Lift search sampled once. |
| Anatomical accuracy of diagrams | Not tested | Requires movement-by-movement expert review, not established by SVG rendering. |
| Timer recovery, navigation, PB and assistance progression | Passed in synthetic tests | `scripts/lift-check.cjs` tests all five plans, timer recovery, per-side history, modified sets, machine setup, readiness and lower assistance; complete manual verification remains open. |
| Owner isolation, conflict handling and Bullet consent | Passed in synthetic tests only | Same script exercises synthetic accounts, rejected stale revision and opt-in Quick projection. Live two-account/RLS and multi-tab verification not performed here. |
| Signed-in workout persistence | Not tested | Existing historical acceptance in `LIFE_RESET.md` concerns a timer, not this sprint's workout records. Use an authorised isolated test account and synthetic data. |
| Mobile layouts, screen readers, physical devices | Partial | Preview at 390px showed no page-level horizontal overflow; no screen-reader or physical-device claim. |
| Source catalogue synchronisation | Not tested | Definitions are duplicated between applications; canonical stable IDs and sync remain future work. |
| Existing app URLs | Partial | Lift Vercel URL renders; custom Lift domain DNS failed. Hyper Reset/Data Mage opens. Deployment statuses are confirmed; alias-to-commit mapping remains unverified. |

## Implemented analytics slice

Data Mage reads `life_reset_v1` through the existing workspace and makes no writes. Date ranges use Sydney's current calendar date with inclusive endpoints; custom dates are inclusive. A programme-day counts once per date and programme only when all current planned exercise counts are present, including activation. The record format cannot distinguish multiple same-programme sessions on one date, nor reconstruct historical plan revisions. It is an approximation, not a definitive count of completed sessions. A repeated record ID counts once.

Working sets are `Set A`–`Set E` records excluding exercises identified as `Warm` in the current corresponding plan. Unmapped custom exercises count as working; historical changes to activation cannot be inferred. Repetitions sum recorded nonnegative values, excluding holds without repetitions; missing values do not become performance records. Recovery counts logged Recovery entries and named recovery Activity entries; routine checkboxes are not included.

External-load volume is recorded repetitions multiplied by recorded external load, grouped by exact exercise and equipment label. Assisted exercises, holds and missing load or repetition values are excluded. A recorded zero is zero external load, not an estimate of body mass. No total is aggregated across machines; unspecified equipment remains explicitly labelled, not verified comparable. Dumbbell records may be per hand; no doubling or mass inference is performed. Muscle coverage is a count of working sets assigned to the guide's primary group; secondary involvement is not calculated, unmapped exercises are omitted, and this is not measured muscle activation. Exercise history preserves exact exercise labels and side identities and displays assistance, RIR and modified status where recorded.

## Verification and outstanding work

- `npm test`: 148 passed after reconciliation; focused `node --test tests/lift-analytics.test.mjs`: 4 passed.
- `node scripts/lift-check.cjs`: passed (43 / 37); `npm run typecheck`: passed; `npm run lint`: no errors, existing Bullet hook warning; `npm run build`: passed after copying the already-installed dependencies inside the isolated checkout; `git diff --check`: passed.
- Browser: live Lift search and Hyper read-only views checked. Candidate preview `3d4b718593d45aaf8f2ccf23fbc1ea434d4f2b70` opened in device-only mode. Logged a synthetic activation set and a 20 kg × 10 working set, verified 1 working set, 10 repetitions, 200 kg-reps and primary Glutes count, changed the date filter, checked 390px for page-level overflow, and undid both test sets (zero logged). No account records changed. No physical device or screen-reader acceptance.
- No migration, database change, new permissions, exercise data rewrite, live data mutation, demo insertion or integration change.
- Not implemented: reliable workout durations, chart visualisations, secondary muscles, planned vs actual coverage, PB timeline, configurable goals, additional progression changes, Adventure skill trees, integrations, canonical catalogue. Distinguish unknown from zero when adding these.

## Next actions and rollback

1. Run a synthetic browser acceptance at 320/390/768/1440px, keyboard and screen reader; test filter changes, stored records, empty state, modified/assisted/missing-load rows and cross-tab conflicts. Validate candidate preview and signed-in isolation with an authorised isolated account.
2. Extend tests to numeric edge cases and verify event/session model, historical plan versioning and side/variation handling before presenting completion or longitudinal comparisons as definitive. Add configurable goals and transparent progression without automatic weight changes.
3. Reconcile current Hyper main, repeat test/build checks, update this ledger and request approval for the exact preview before merging. Then verify exact live version and routes; restore prior Vercel deployment or revert the release commit if needed. No schema rollback is required for this read-only slice.

## Reconciliation checkpoint | 29 December 2026

Merged main `285e088abc8fb0ecf1428003f9a2f091ec262ce3` into the analytics candidate locally, preserving both concurrent sync and accessibility documentation and the Lift ledger. The merged candidate passed 151 Node tests, including four analytics tests, and the synthetic Lift check reported 43 guides and 37 programmed movements. These are local synthetic checks, not authenticated persistence or independent-account proof. The offline dependency installation failed because the npm cache does not contain all packages; lint, typecheck and production build were not rerun at this checkpoint. DNS lookup for `lift.jesicat.online` returned no address in this environment; this does not establish the provider configuration. Live sign-in, RLS isolation, exact preview, physical-device acceptance and release approval remain open. The active phone/account sync discrepancy in Hyper remains unresolved; do not use owner workout data for tests.

## Verification continuation | 29 December 2026

Reconciled candidate `c88cc6dbcff7a8dc6779a713944690b54d554eaf` was retested after installing locked dependencies. All 151 Node tests passed; the Lift synthetic check passed with 43 guides and 37 programmed movements. Typecheck and production build passed. Lint passed with the existing Bullet hook warning. Read-only live database policy inspection confirmed RLS enabled on `public.hyper_workspaces` and `public.hyper_project_files`, with authenticated owner predicates on workspace SELECT, INSERT and UPDATE and file ALL policies. This is policy inspection, not a two-account isolation test. Signed-in synthetic workout persistence, live independent-account verification, exact preview acceptance and physical-device screen readers remain unverified. Production merge remains gated on the outstanding acceptance checks. No owner workout data was changed.

## Goal tracking continuation | 29 December 2026

Adds an optional goals section in Data Mage using `config.liftGoals` within the existing revision-checked Life Reset envelope. Each goal has a user-entered name, unit, direction, optional baseline, target, optional date and equipment/variation label. User-entered dated results are retained in a history and progress is calculated only where a baseline and directionally consistent target exist. Existing workout and assessment records are not automatically matched; no baseline, milestone or workout is invented. Edits retain the result history and changing its equipment or unit after a baseline or result is recorded requires a new goal. Numeric values, real dates, record bounds and duplicate goal IDs are checked on import/save. Backups contain the optional field; older backups without it remain valid. The guided push-up target and quest progress now use the requested 20 reps. No training records, shared account system, policies or migrations changed.

Automated coverage verifies unknown versus zero, date validation, goal-history roundtrip and decreasing assistance. Synthetic mocked-account test checks goal persistence and a separate account. Full authenticated acceptance, explicit goal milestones, edit/delete for individual results, automatic matching against exercise assessments, wider browser/device checks and the outstanding cross-device account sync issue remain open. Do not use production owner health records to test. Candidate changes must be reviewed and approved before release.

Candidate `319c7e4c601b9f78c3b3c3ad4f2d07fc319f8a90` received a successful Vercel preview build, but interactive goal testing was blocked when the connected browser stalled. Source goal and account tests are synthetic only. The previous 390px analytics preview did not exercise goal entry. Hyper main `80dfd9589a0361250c965e94fe581b67fbba2d8b` has additional Habitat changes; the continuation reconciles them without changing their files. Repeat browser acceptance on the resulting exact preview.

## Milestones and sync follow-up

The Data Mage goal form now accepts up to ten user-defined, distinct milestones in the goal's existing unit. It shows the first date a manually entered result reaches each threshold, or states that an already-reached baseline has no recorded date. Individual dated goal results can be edited; no workout data is automatically matched. Old goal objects without milestones continue to validate. A synthetic validation test covers milestone dates and decreasing assistance. No change to workspace ownership, sharing or schema.

Desktop Hyper Settings showed account workspace and server revision 443, consistent with the previous checkpoint. This alone cannot establish phone sync: the reported phone task was not in the desktop/server workspace at that checkpoint. The phone's exact origin, account and refreshed revision remain necessary to distinguish device-only, another identity/origin, stale state or a failed save. Do not claim a root cause or overwrite either workspace. Export or preserve local data before any migration, compare exact account and revision first, and use isolated neutral records for further acceptance.

The previously deployed Data Mage preview was opened in device-only mode. The Add training goal form rendered its fields and cancelled without writing. The new milestone/result-edit controls still need interactive preview testing, followed by dedicated test-account persistence and physical-device checks.

Follow-up local verification: 162 Node tests, the 43-guide / 37-movement Lift synthetic suite, typecheck, lint (one pre-existing Bullet hook warning) and production build passed. No actual account data was used for the new goal tests. The last desktop revision observation and unresolved phone mismatch remain diagnostic evidence, not proof of a specific defect.

A goal and its manual result history can also be deleted after an explicit confirmation; this does not delete workout records. Keep an exported backup if that history is needed later.

Preview `264347eb736f0ad7486e3ac280bc22f2bccc5e3f` device-only acceptance: created a clearly labelled synthetic assisted-pull-up goal, added a result, verified milestones, edited the result, and reloaded successfully. Native browser confirmation stalled while deleting the synthetic goal, so cleanup is pending on that preview browser profile. The delete confirmation is being replaced with an in-page confirmation before repeating the cleanup. No owner-account goal or workout was created.

Phone follow-up: owner confirmed account workspace, the same signed-in email, and revision 443 after refreshing sync status, matching desktop. This narrows but does not establish the cause; confirmation of the temporary task's visibility after a full board refresh is still needed. No production workspace was changed.

The replacement in-page delete confirmation and goal milestone code passed 163 Node tests and the Lift synthetic suite. The build passed after the in-page control change; the added automated confirmation test was run afterwards. Verify delete/cancel and removal of the synthetic preview goal on the exact new preview.

### Preview and sync continuation · 30 December

The owner confirmed that the earlier phone task was no longer visible after refreshing the phone board. Both devices report the same account and revision 443. The earlier phone task was not present in the account workspace at the time of the previous checks; why it was absent remains unverified. A new clearly labelled unassigned phone task was requested for a controlled save, refresh and cross-device check. Do not claim sync fixed until the task is observed on both devices, and remove only that test task after it has served its purpose.

On the device-only preview for `975ce66130d4bb0645aac16c2d641913ae1c7f9a`, synthetic goal creation, decreasing-assistance result entry, milestone display, result editing and reload persistence were verified. The new in-page delete confirmation was tested in both cancel and confirm paths. The synthetic goal was removed and remained absent after reload. No production account goal or workout was changed. Physical-device, screen-reader and independent-account acceptance remain open.
