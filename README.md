# Hyper

Hyper is the JesicatOS command centre for projects, tasks, roadmaps and releases. It brings together the project browser, Kanban board, timeline, attention queue, private project files and resumable build checkpoints.

## Version 0.1

Start with an empty workspace. Use it locally with browser storage, or sign in to sync your own private Jesicat workspace. Export JSON backups and preview imports before saving. Project notes, records, account data and imported documents belong in the workspace.

Hyper is a Next.js application with React and TypeScript. The workspace API checks ownership and uses revision-aware writes. Integrations with sibling apps use scoped actions.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

Open http://localhost:3000. See the [roadmap](ROADMAP.md) and [AI and contributor instructions](AGENTS.md).
