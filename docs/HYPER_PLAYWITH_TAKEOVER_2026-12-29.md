# Hyper and Play With takeover checkpoint

29 December 2026 (Sydney). Phase 1 reconciled, Phase 2 in progress. Preserve both draft PRs and current production.

| App | Main verified at takeover | Draft PR / original review SHA |
| --- | --- | --- |
| Hyper | 8c9ed26ff3d691fdc877b9f7d7f2bbe868063406 | #16 / 27784eff121b1406d69bd5cb04e943c9b29fb847 |
| Play With | 6c52c7027f11ac5c6956c9b34a6b9f884a822d3e | #10 / 0743b3b2d0937cf7c1b1170a696a6876b7d2542d |

GitHub reported both open, draft, mergeable and unmerged. Vercel commit checks were successful. Both review URLs rendered guest/device views; production Play With Connect recognised the already authorised account and Hyper Settings showed active account sync. This is real read-only acceptance, not evidence for fresh password login, recovery, two-account writes, cross-device sync or candidate production readiness. No private record contents were collected or committed.

Shared Supabase Jesicat Platform ref ajznuoleavjrvzyfucvs ACTIVE_HEALTHY. Metadata-only inspection of hyper_workspaces and playwith_workspaces confirmed row-level security and owner predicates (auth.uid() = user_id); update also has WITH CHECK. Exact production Play With origin and single scoped action remain mandatory. Vercel preview domains are intentionally outside the credentialed allowlist; do not wildcard CORS or weaken cookies to test previews.

## Implemented in this continuation
- Hyper: deny anonymous provider identities in scoped Play With adapter.
- Test unauthorised/mismatched/anonymous identity, stale write and retry, retained single practice task on the Sydney date, bounded title/estimate and no private notes.
- Play With companion PR #10: explicit preview account boundary, receipt must confirm exact next version, suppress stale account responses, actionable session-expiry feedback, cloud load difference counts and account-local recovery copy and download. Failed restore rolls back both storage keys where possible.

## Verification and open gates
- Hyper baseline: 136 Node tests, production build, TypeScript, ESLint (one existing Bullet hook warning), registration smoke (13 checks) and Lift check passed. Chromium script attempted using the installed launcher but browser binary is missing; automated browser acceptance remains open.
- Candidate tests: see PR conversation receipt for exact updated HEAD, tests, Vercel and build results.
- Play With candidate: 22 Node tests and all source modules syntax checked, including synthetic storage rollback and account-tagged recovery.
- No actual owner mutation, migration, environment change or GitHub Actions dispatch. Commits skip CI per owner constraints; local verification is not owner approval.
- Need authorised disposable test identities and a working Chromium environment for synthetic full integration smoke, real browser two-account save/reload/version conflict, password reset, cross-device handoff, real task create/retry, phone and screen-reader acceptance.
- Approval: leave both draft branches preview-only until exact candidate version-specific owner approval and required verification. Roll back by leaving main untouched or reverting the review commit; never delete private records.

## Next batches
1. Finish account acceptance and conflict review at record level, including explicit reconciliation and deletion semantics.
2. Hyper daily execution: date groups, routine templates, planning/review, one-click rollover and task-specific focus duration. Preserve existing checklist, local-first and revision controls.
3. IRL materials/budgets/photos, shopping categories/baskets, personal bests/streaks, optional boss quests and weekly summaries.
4. Inspect Feed, This Please, Tempus, Bullet, Lift, Yin, Hire Me and Habitat contracts before adding each scoped integration. Use existing service and owner fields. Link source records rather than duplicate; use no blanket permission.
5. Play With assessment inventory, evidence distinctions, corrective drills, guitar/keyboard, rhythm accuracy and browser/mobile checks. No instrument expansion until guitar pathway meets acceptance.

Canonical operational project records belong in Hyper; reconcile existing records rather than create duplicates.
