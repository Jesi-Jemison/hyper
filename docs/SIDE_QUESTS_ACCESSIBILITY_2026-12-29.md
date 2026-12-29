# Side Quests accessibility acceptance — 29 December 2026 (Sydney)

## Scope and baseline

Starting source: main `dc8d9de871d996aa55fe849c6876d50c5ceb2ba5`, including the concurrent Lift changes. This patch only changes Side Quests presentation, review accessibility, and its regression coverage; no workspace schema, authentication, integration scopes, gamification, or private records changed.

The baseline synthetic Chromium test reported 18 failed assertions (some repeated across viewports/themes), including undersized touch targets, an unnamed pacing progress bar, missing spoken estimate descriptions, missing selection/success live regions, and focus falling to the page body after saving, edit, cancel, and closing the day. Axe found no applicable rule violations even before the fixes: manual interaction assertions matter.

## Fixes and evidence

- Review summary, selectable rows, form fields and enabled buttons have minimum 44 CSS pixel touch targets. The full label row activates its checkbox. Drawer controls, safe-area padding, visible keyboard focus, mobile 16px fields, and scrolling are improved. Decorative disclosure indicators no longer enter accessible names.
- Native modal labelled by its heading; launcher exposes expanded state and dialog relationship. Escape closes and returns focus. Labelled pacing progress and focus timer (not announced every second).
- Morning checkboxes expose estimated effort and retained completion state; carry-forward checkboxes expose blocked state. Polite selection counts and save/close/cancel feedback. Editing focuses the priority legend; save/cancel/close focus the stable review summary. Save failure focuses inline guidance; failed revision writes preserve the fixture.
- Replay `scripts/smoke-side-quests-accessibility.cjs` only against a loopback production build. Uses Playwright Chromium and axe-core (existing locked transitive dependency; install Playwright in a test-only runtime or provide PLAYWRIGHT_MODULE). Optional CHROMIUM_PATH supplies a local browser binary. No actual workspace/account writes; intercepted fixtures only.

Results: Chromium 158.0.8127.0, axe-core 4.14.1. Zero applicable axe violations in dark open, dark closed and light open drawer states (WCAG 2 A/AA, 2.1 A/AA and 2.2 AA tags). Zero failed accessibility/interaction assertions. Chromium accessibility tree confirmed dialog, native disclosures, progress, timer, names, estimates and blocked status. Keyboard selection, error/retry for both reviews, save/edit/cancel/close, Escape focus restoration and selective rollover passed.

| Emulated CSS viewport | Touch target / no horizontal overflow / whole-row tap |
|---|---|
| 320 × 568 small phone | Pass |
| 390 × 844 iPhone-size portrait | Pass |
| 412 × 915 Android-size portrait | Pass |
| 844 × 390 phone landscape | Pass |
| 768 × 1024 tablet portrait | Pass |

Full regression: 144/144 Node tests, TypeScript, production build, registration smoke, Lift check, and all four existing synthetic browser suites (Daily Review, Side Quests, Daily Work, Life Reset) passed. Lint passed with the one pre-existing Bullet hook dependency warning. Registration smoke initially raced the build and was rerun successfully against the completed build.

Automated checks do not establish WCAG conformance or native device/screen-reader acceptance. No physical device, Safari/WebKit, VoiceOver, TalkBack, NVDA or independent authenticated test account was available in this environment. The Chromium accessibility tree is not a screen reader. Do not claim hardware acceptance from emulation.

## Physical acceptance — still required before starting gamification

Use the approved version on an iPhone/iPad with Safari + VoiceOver and an Android device with Chrome + TalkBack where available; desktop NVDA/Chrome is also useful. Record actual device model, OS/browser, screen reader, build, pass/fail and observed behavior. Choose a fresh disposable local browser profile or authorized isolated test account for writes. Never close a real owner day, create synthetic tasks in their real workspace without consent, change account settings, or include personal data in evidence. On a signed-in real account, perform only read-only checks.

1. Open Side Quests; verify modal title and Close button announced, swipe/tab order stays within drawer, double-tap and Escape/close return focus to launcher. Check portrait/landscape, scroll, device text size, text entry without unwanted zoom, and safe areas.
2. Open Morning plan; confirm status, checkbox title/state, estimate, and selection count announced. On isolated fixtures select three, try fourth, enter capacity/intention, save, edit and cancel. Confirm success announcement and intentional focus location.
3. Open End-of-day review; confirm metrics, carry-forward checkbox state and blocked description, reflection, closure consequence. Only on a disposable fixture choose one and close; verify confirmation, retained focus, saved snapshot, unchanged existing deadlines and unselected quests. Reload to verify.
4. Check active pacing progress name and value, focus timer without repeated speech, screen-reader recovery from a deliberately isolated save conflict, dark/light and increased text size. Cross-device account/revision check is a separate authorized test; do not use real private data.
5. Fix and retest any failure against a new identified candidate. Record actual evidence, then unblock gamification. Until this is done, keep physical device/native screen-reader acceptance open and the gamification sprint on hold.

**Production release:** Owner approved exact PR #20 candidate `09984c22f5fb7007db59a260da4552d48cd83b17`. Merged at `338b243b236645acc05473bd1b893dab416f1992` with the identical tested Git tree; [Vercel production receipt](https://vercel.com/jesicat/hyper/6hHMhtapKMX3P7Rw8gz2G6XTfKEo) successful. Live [Hyper](https://hyper.jesicat.online) signed-in read-only review controls measured 44px, dialog labelling and status regions present, and closing returned focus to opener. Existing Hyper build checkpoint saved and verified. Owner confirmed iOS and Android hardware availability and chose iPhone/iPad VoiceOver first. Await observed native-device results; gamification remains on hold.

## Follow-up lab and native acceptance

See [Hyper Accessibility Lab](HYPER_ACCESSIBILITY_LAB.md) for dedicated-account setup, synthetic fixtures, test matrix and isolation limits. The existing account ownership/RLS boundary remains unchanged. The app marker and backup mixing guard are supplemental safeguards, not proof of database isolation. Physical devices and separate authenticated identity still require observed acceptance.
