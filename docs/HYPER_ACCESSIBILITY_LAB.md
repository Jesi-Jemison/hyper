# Hyper Accessibility Lab | physical acceptance

29 December 2026, Australia/Sydney. Status: synthetic fixture and import guard prepared; dedicated authenticated identity, live fixture import and physical acceptance still pending.

## Why a separate account

Hyper uses one workspace row per authenticated user ID, not a multi-workspace selector. Existing authenticated RLS restricts workspace select, insert and update, and project files, to the verified owner. This lab uses the same JesicatOS authentication, deployment, application and database, with a different verified account. Do not use the real owner's identity. No roles, RLS policies, schemas, scheduled jobs or sibling-app scopes have been changed. The fixture contains no integrations, attachment records, permissions, real project data or enabled sharing preferences. Its import guard rejects merging it with a populated unrelated workspace in either direction; the guard is not a substitute for RLS.

## Set up once

1. Keep the private owner backup off this lab account. Finish the outstanding owner phone sync check first, then use a separate browser profile when possible.
2. Open https://hyper.jesicat.online/settings and sign in using a dedicated verified JesicatOS test identity. If one does not exist, use Create account and confirm its email through the existing authentication flow. The platform may restrict signup to approved addresses. Never share a password.
3. Verify the displayed email is the dedicated test account, not the real account, and that the workspace is empty. If it is not empty, stop. Open https://hyper.jesicat.online/testing/hyper-accessibility-lab.json and save the JSON file. In Settings choose Review Hyper backup, select the file, then verify the preview shows one project, three tasks and five checklist records only. Import new records. No private backup is needed or permitted in the lab.
4. Open https://hyper.jesicat.online/projects and select Hyper Accessibility Lab. The test banner should appear on main workspace views. Use the same test identity on both devices. Keep real names, attachments and data out of the account; do not enable Bullet, Play With, Feed, imports from other apps or notifications.
5. To dispose, sign out and leave the synthetic account unused. For a fresh day use a new isolated test identity or individually delete the synthetic records with their normal controls; backup import is additive, not a destructive reset. Do not bulk wipe, delete an auth user, or remove any real workspace. A managed reset is not implemented.

A separate test account must be verified before any production fixture writes. Account switching, cross-account direct project URL denial, revision and cleanup should be checked with the lab and real accounts on distinct profiles. If the true account has no fixture marker, no lab records must be visible. Before switching back, sign out of the lab; confirm the real account email and ensure the lab project/banner are absent. The independent synthetic role/RLS baseline was previously verified; this specific account has not yet been provisioned or exercised.

## Native test checklist

On iPhone or iPad, open Settings > Accessibility > VoiceOver, then turn it on and return to Safari. Swipe right or left to move focus; double-tap to activate. For Android use Settings > Accessibility > TalkBack, enable it, then open Chrome. Swipe right or left and double-tap. Screen reader wording varies; confirm the meaning, not the exact phrasing. Record device model, operating system, browser, screen reader and observed behaviour. Run each row on both devices, recording Pass or Fail and a short note.

| Test | Action | Expected spoken, focus and visual result | Apple | Android | Notes |
|---|---|---|---|---|---|
| 1 | Open Dashboard and navigate to Projects, Kanban, Settings | Current page and named navigation controls; logical order, no hidden controls or sideways scrolling | | | |
| 2 | Open lab project; search LAB, then a nonexistent name; clear filters | Project and task titles, selected filter and meaningful empty state; focus remains useful; no real records | | | |
| 3 | Capture a task without title, then give it the title LAB: new test | Field name, required/invalid state and error; after save, new record visible and success announced | | | |
| 4 | Edit that task, mark complete, reopen and delete it | Task status and action names; confirmation consequence understandable, dismissal restores useful focus, only test task removed | | | |
| 5 | Open Side Quests, Morning plan; select three priorities, try fourth, enter intention, save then edit/cancel | Dialog heading, checkbox title/state/estimate, limit and saved feedback; focus moves to review summary; focus remains within modal | | | |
| 6 | Open End-of-day review, select only LAB: carry me forward, close day; reload | Carry checkbox and blocked state, explicit closure, retained review; selected quest moves next Sydney day; others unchanged | | | |
| 7 | Start linked focus; inspect timer and pacing; pause and cancel | Named progress and values, no continuous disruptive speech, correctly announced controls | | | |
| 8 | Increase text size and zoom, rotate portrait/landscape, dark/light, try reduced-motion setting | Controls remain usable and visible, text does not clip, contrast and non-colour status indicators meaningful; motion does not interfere | | | |
| 9 | Open another device with lab identity; refresh sync status, edit a test task and refresh other device | Same email, same server revision after successful read, same task, correct stale-save rejection rather than overwriting other edit | | | |
| 10 | Sign out, sign in to real owner account in a separate profile, open lab project URL read-only | Lab records absent, project not found, real workspace unchanged; return to lab account before doing writes | | | |

For repeated morning/evening tests on the same Sydney day use separately isolated test identities if the day was already closed. Do not reset actual owner days. Capture only synthetic data in screenshots; no account emails, real tasks or tokens. Record browser and build receipt. Any failure blocks the corresponding acceptance item; native VoiceOver and TalkBack are not established by Chromium emulation or axe results. Gamification remains held.

## Existing owner sync and Life Reset

Phone reports Account workspace and temporary task survives refresh. The desktop and prior scoped database check found no matching marker at revision 443. This mismatch is unresolved; no phone record has been removed. Compare exact live origin, signed-in email and server revision (Settings, Refresh sync status) on both devices. Do not export another private backup or create more test records. Once both see the same marker, verify edit propagation and delete only that marker, then verify it is absent on both devices.

Desktop Life Reset neutral stopwatch start/pause/reload/resume/finish/log/Undo previously passed with clean final state. After task sync is verified, use a neutral stopwatch on a disposable test identity or approved otherwise empty day: start/pause phone, refresh and resume/finish desktop, reload phone to confirm one entry, Undo and verify no active timer or remaining test log on both. Do not enter real health details or award routine/meal/fitness/recovery credit. Structured plan/routine, Lift/Feed writes, restore preview and separate account device acceptance remain open. 

## Release evidence

PR #22 candidate `b9f283a949aae6e20ffe18bc8e05c4f868e2e2fc`: 147/147 local Node tests; GitHub [Verify Hyper run 115](https://github.com/Jesi-Jemison/hyper/actions/runs/52438156532) passed install, lint, TypeScript, unit tests, production build and registration smoke. [Vercel preview](https://vercel.com/jesicat/hyper/6wi7TeKc2aKmrCLg8Cs91aTnNuMQ) succeeded. Squash merged to main `5f4299896a5043fdb72a44e7a20deca65f660c75`, verified Git tree identical to candidate `8b3c22b094bb14bb41101b73351679bc57047ad3`; [production receipt](https://vercel.com/jesicat/hyper/52ySs1NVyhnGmxHD6LYKvtwmEXn5) succeeded. No real records or database policies changed. A repeated scoped owner marker check returned revision 443 and zero matching tasks/checklist items. The lab fixture is released but not yet imported into a verified isolated account. Physical screen-reader and phone task/Life Reset sync acceptance remain open. Roll back via a revert of PR #22 if necessary; do not reset or delete real workspaces.
