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
