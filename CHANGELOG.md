# Changelog

## Unreleased — 28 December 2026

- Gate workspace views and capture on verified account/device hydration instead of displaying zero-filled placeholders; separate unavailable/retry from a genuinely empty workspace.
- Group existing project tasks on Command Centre by Sydney-day due/overdue, blocked, waiting and next status; navigate to existing project, complete and reopen the original task.
- Include exact project and latest checkpoint IDs in Resume Packs and distinguish missing verification from completed evidence.
- Reject stale reviewed record edits/deletes/task moves before saving; serialize document-level workspace writes, and retain the original scope when switching accounts.
- Added three focused automated regressions. Browser and protected-preview release acceptance pending. No production deployment or shared service changes.
