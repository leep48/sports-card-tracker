# Sports Card Tracker

A web app for browsing basketball card checklists, inspecting parallel print runs and pack odds, and tracking your personal raw card collection. Currently built as an MVP around `2026-27 Topps NBA Flagship` rookie relic cards.

## Features

- **Sets & Checklists:** Browse sets, filter by subset, and search by player, team, or card number.
- **Parallels & Pack Odds:** Inspect parallel print runs and pull odds across all 14 Topps pack/box formats.
- **Personal Collection:** Track owned copies (`×N`) with quick add/remove controls, backed by email/password or Google sign-in.

## Tech Stack

- **App:** TanStack Start, React, Tailwind CSS v4, shadcn/ui
- **Platform:** Cloudflare Workers (`D1`, `R2`, `KV`)
- **Data & Auth:** Drizzle ORM, Better Auth

## Running Locally

```bash
npm install
cp .dev.vars.example .dev.vars   # set BETTER_AUTH_SECRET
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

The app runs at `http://localhost:3000`.
