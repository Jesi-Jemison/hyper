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

Implemented in the feature branch:
- Personal drawer across Hyper's main workspace views, including mobile layout; existing quick and Mistress checklists share the same records.
- Quick capture, per-list custom presets, routine loading, drag ordering and keyboard/touch reorder buttons.
- Daily quests, blockers, purchases, groceries, IRL projects and brain dump; optional estimate, deadline, priority, quantity, notes, steps and daily inclusion without copying.
- Persistent focus/break timer and explicit completed-session logging; weighted pacing with pause/replan and optional pixel HP display.
- Existing private revision-aware account and local workspace storage, including backups. Bullet retains its original explicit two-list sharing boundary.

Follow-up: cross-app Feed Me and This, Please import actions, Tempus scheduling, richer IRL material/expense/gallery records, recurring tasks, notifications, and longer-term productivity analytics. Do not mark live until deployment and account acceptance are verified.

### Play With integration
Scoped shared-account adapter for Play With: verified Hyper session, owner-scoped progress snapshots and revision-aware writes, and explicit guitar-practice quest creation (one per Sydney day). No general Hyper read/write access or notes sharing. Live signed-in acceptance pending.

## Life Reset

See [implementation ledger and acceptance gaps](docs/LIFE_RESET.md). Private configuration is separate. Initial signed-in read and save verified. Follow-up includes repeated plans, training charts and Lift modes. Still open: physical device handoff, typed records, Feed kitchen link and deeper assessments.

## 28 December daily execution sprint (release approved)

- Isolated branch: `sprint/hyper-daily-work-20261228`, based on `00c3b94279ffc5d4935a8b7ca9fd26a639402790`.
- Implemented P0 workflow and P1 Life Reset/client accessibility changes: account hydration gate and retry, grouped Sydney-day project priorities, existing completion/reopen path, checkpoint evidence and Resume Pack identifiers, stale record edit/delete/move guard and serialized client writes.
- 133 Node tests; successful local synthetic browser checks on Command Centre, backup and Life Reset at 320/390/430/768/1440 widths. Protected preview and independent authenticated account/physical-device acceptance remain open.
- Owner approved production merge/deploy on 28 December; pre-release code rollback branch and private HYPER-only logical data/attachment backup verified. Release status and exact deployment receipt are tracked in [PR #11](https://github.com/Jesi-Jemison/hyper/pull/11).
- Next: fresh signed-in read-only production smoke, two independent authorized accounts and physical-device handoff remain open (Vercel login blocked browser access). P2 proposals remain deferred until acceptance. Repeat the browser scripts in the [sprint checkpoint](docs/DAILY_EXECUTION_SPRINT_2026-12-28.md). No shared interfaces or owner records changed.
