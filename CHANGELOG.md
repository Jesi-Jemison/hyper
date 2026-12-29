# Changelog

## 29 December 2026 · Side Quests review branch (not released)

- Daily/weekly opt-in repeat after completion, with single catch-up occurrence and retained history.
- Automatic Pomodoro settlement at the actual finish time, with retry and exactly-once credit.
- Collapse earlier completed tasks and show four derived weekly milestones.
- Local verification passed; browser and real-account acceptance pending. No database migration or shared-scope changes.

## 28 December 2026 — approved daily execution release

- Gate workspace views and capture on verified account/device hydration instead of displaying zero-filled placeholders; separate unavailable/retry from a genuinely empty workspace.
- Group existing project tasks on Command Centre by Sydney-day due/overdue, blocked, waiting and next status; navigate to existing project, complete and reopen the original task.
- Include exact project and latest checkpoint IDs in Resume Packs and distinguish missing verification from completed evidence.
- Reject stale reviewed record edits/deletes/task moves before saving; serialize document-level workspace writes, and retain the original scope when switching accounts.
- Life Reset: explicit verified scope, blocked stale/ambiguous saves with reload recovery; device writes recheck scope and storage. Timer completion credits original Sydney date once; safer export download.
- Accessible names for modal fields, including project selection.
- Five new unit regressions across the sprint (133 total) and reproducible loopback-only browser smoke scripts. Local synthetic acceptance passed; protected-preview/real-account acceptance remains pending. Owner-approved merge/deploy receipt is tracked in PR #11; private HYPER-only logical backup and code rollback point verified. No shared service changes.

## 29 December 2026 · Play With scoped reliability continuation (preview only)
- Reject anonymous identities at the existing scoped endpoint.
- Add synthetic retry, concurrent revision, same-day idempotency and private-note exclusion regressions.
- No schema change or new cross-app access. See the takeover checkpoint for environment and acceptance limitations.

## 29 December 2026 · Approved production release

PR #16 merged and Vercel production succeeded at 737b0604d26f18faf8f054bbca426ed1c223f45c. Browser smoke and rollback-only authenticated-role RLS fixtures passed; signed-in production UI confirmed read-only. No migrations.

## 29 December 2026 · Daily execution continuation (review)

- Separate Sydney planned dates from deadlines; show today/overdue/upcoming/completed filters and rollover missed plans without altering deadlines.
- Load a routine from existing quick-add presets in one atomic revision-checked write; skip duplicates, including same-day completions.
- Start linked focus from a task and display retained actual focus minutes alongside estimated minutes.
- Keep recurrence and pacing compatible with pre-existing backups; future planned tasks do not enter today's pacing.

## 29 December 2026 · Daily execution production release

PR #17, live at 57279207250cdc07b40f9bcc973965be2ace4666. Owner approved exact preview; Vercel production passed and real signed-in planning controls observed read-only. Companion Play With PR #11 also live (10c9ce9870220d8b6cb5bed6a1b615f4d81f42b8). Existing Hyper project records updated.

## 29 December 2026 · Morning and end-of-day reviews (released)

- Pick up to three available daily priorities and optionally set focus capacity and intention. Morning review remains editable before day closure.
- Show actual recorded focus, earned completions, estimated completed minutes, saved priorities and unfinished/blocked counts.
- Explicit daily close snapshots the retained evidence, optionally moves only selected unfinished quests to the next Sydney day and ends pacing without cancelling active/paused focus. No deadline changes, forced rollover or fabricated outcomes.
- Recent reviews saved in additive optional private workspace settings; old backups remain compatible. No migrations or cross-app access changes.

Owner approved PR #18's exact functional candidate on 29 December 2026 (Sydney). Concurrent documentation-only changes were reconciled; approved app/test blob hashes unchanged and fresh Vercel preview successful. Released at `952053019940083cfe569e881928d4cc6fc19d39`; [production Vercel receipt](https://vercel.com/jesicat/hyper/Ewt4YdEhkbzWfMzSKFUh9rCn5ja1). Signed-in live account sync and both review panels verified read-only. Existing Hyper project checkpoint saved and verified. 144 unit tests and all four synthetic browser checks passed before release. Physical-device/independent-account and screen-reader acceptance remain open; next is gamification.

### Side Quests accessibility candidate

- Expand review/drawer tap targets, safe-area spacing and input sizing; name the pacing and timer controls; expose selection estimates and blocked state; restore focus and announce successful or failed review actions.
- Add loopback-only synthetic accessibility regression for five emulated phone/tablet layouts, dark/light axe audits, accessibility-tree descriptions, keyboard and conflict recovery. Zero failing assertions after fixes. Actual physical-device and native screen-reader testing remains open; gamification not started.

**Production release:** Owner approved exact PR #20 candidate `09984c22f5fb7007db59a260da4552d48cd83b17`. Merged at `338b243b236645acc05473bd1b893dab416f1992` with the identical tested Git tree; [Vercel production receipt](https://vercel.com/jesicat/hyper/6hHMhtapKMX3P7Rw8gz2G6XTfKEo) successful. Live [Hyper](https://hyper.jesicat.online) signed-in read-only review controls measured 44px, dialog labelling and status regions present, and closing returned focus to opener. Existing Hyper build checkpoint saved and verified. Owner confirmed iOS and Android hardware availability and chose iPhone/iPad VoiceOver first. Await observed native-device results; gamification remains on hold.

## 29 December 2026 | Accessibility lab and sync diagnostic candidate

- Prepared a disposable-account synthetic-only test fixture, visible lab warning, backup mixing protection and Settings server revision readout.
- Added tests for fixture validation, create/edit/complete/delete, selected carry-forward and prohibited mixed backup import. No schema, auth, RLS or integration scope changes.
- Dedicated test identity, actual isolated fixture import, native device acceptance and phone sync remain open.

PR #22 merged and Vercel production succeeded at `5f4299896a5043fdb72a44e7a20deca65f660c75`. Full GitHub Actions verification passed. [Exact evidence and remaining physical gates](docs/HYPER_ACCESSIBILITY_LAB.md#release-evidence).
