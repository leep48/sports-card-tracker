# Sports Card Tracker (`v2-cloudflare`)

**TanStack Start** + **Cloudflare Workers** MVP tracking `2026-27 Topps NBA Flagship` rookie relic cards with local-first Cloudflare CLI (`cf`) bindings (`D1`, `R2`, `KV`), **Drizzle ORM**, **Better Auth**, **Tailwind CSS v4**, and **shadcn/ui**.

## Commands

```bash
npm run dev                 # Start local Vite dev server inside workerd (http://localhost:3000)
npm run build               # Build client + Worker bundle (.cloudflare/output/)
npm run preview             # Preview the built Worker locally
npm run typecheck           # Run TypeScript check (tsc --noEmit)
npm run cf-typegen          # Regenerate .cloudflare/types/index.d.ts from cloudflare.config.ts
npm run db:generate         # Generate Drizzle SQL migrations into drizzle/
npm run db:migrate:local    # Apply migrations to local Cloudflare D1 database
npm run db:migrate:remote   # Apply migrations to remote Cloudflare D1 database
npm run db:seed:local       # Idempotently upsert catalog data from seed/catalog.mjs into local D1
npm run db:seed:remote      # Idempotently upsert catalog data into remote D1
npm run seed:images:local   # Upload seed/images/* catalog photos to local R2
npm run seed:images:remote  # Upload seed/images/* catalog photos to remote R2
npm run deploy              # Build and deploy to Cloudflare Workers via cf
```

There is no test suite configured yet. Do not assume one exists.

## Stack & Bindings

- **Runtime:** Cloudflare Workers configured in `cloudflare.config.ts` (`nodejs_compat` enabled, `entrypoint: "@tanstack/react-start/server-entry"`).
- **Bindings:** Access via `import { env } from "cloudflare:workers"` in server-side code only:
  - `env.DB` — Cloudflare D1 (`sports-card-tracker-db`)
  - `env.CARD_PHOTOS` — Cloudflare R2 (`sports-card-tracker-photos`)
  - `env.APP_CACHE` — Cloudflare KV (`sports-card-tracker-cache`)
- **Types:** Never hand-write a duplicate `Env` interface for Cloudflare bindings. Run `npm run cf-typegen` after changing `cloudflare.config.ts`.
- **Secrets:** Copy `.dev.vars.example` to `.dev.vars` (gitignored) for local dev. In production, upload secrets with `cf deploy --secrets-file <path>` (or `npx wrangler secret put <NAME> --name sports-card-tracker`). Never commit or log secret values.

## Architecture

- **Routes (`src/routes/`):**
  - `/` (`index.tsx`) — Public Homepage with personalized `# of Cards Owned` when logged in.
  - `/sets` (`sets.index.tsx`) — Public sets browser (`2026-27 Topps NBA Flagship`).
  - `/sets/$slug` (`sets.$slug.tsx`) — Set detail checklist, parallel preview modal, multi-pack odds breakdown, and 1-click `+ Add` (auto-adds after email/password modal sign-in; Google OAuth returns to the set page).
  - `/collection` (`collection.tsx`) — Inline Sign-In Gate when logged out; grouped `×N` raw card grid with `−`/`+` controls and detail modal when logged in.
  - `/api/auth/$` — Better Auth handler.
  - `/api/images/$` — Streams catalog card photos from R2 (`catalog/...` keys only).
- **Server Functions (`src/server/`):** `auth.ts`, `catalog.ts`, `collection.ts`. Every `user_cards` read/write derives `userId` strictly from the verified Better Auth session on the server.
- **Auth (`src/lib/auth.ts`, `src/lib/auth-client.ts`):** Better Auth with Drizzle SQLite adapter on D1 and `tanstackStartCookies()`. Always construct auth and Drizzle instances per request (`createAuth()` / `getDb(env.DB)`), never as module-level singletons. Email/password sign-up derives `user.name` from the email prefix; Google OAuth enables when credentials are set.
- **Database (`src/db/schema.ts`, `seed/catalog.mjs`, `scripts/seed-db.mjs`):** Better Auth tables (`user`, `session`, `account`, `verification`), catalog tables (`sets`, `pack_formats`, `subsets`, `players`, `cards`, `parallels`, `parallel_odds`, `card_variant_images`), and `user_cards` (1 row = 1 physical copy). Always seed with `ON CONFLICT(...) DO UPDATE SET ...` — never `INSERT OR REPLACE`, which triggers `ON DELETE CASCADE` and wipes `user_cards`.
- **Card Photos (`src/lib/r2.ts`, `seed/images/README.md`, `scripts/seed-images.mjs`):** Hybrid catalog photos from R2 with styled card tile fallback when no `card_variant_images` row exists for that variant.
- **eBay Browse API (`src/lib/ebay.ts`):** Ready for post-MVP price tracking; caches OAuth token in `env.APP_CACHE` (KV).
- **Styling (`src/styles/app.css`, `src/components/ui/`):** Tailwind CSS v4 + shadcn/ui (`components.json`). Use `src/styles/app.css` CSS variables as the source of truth when iterating on Figma designs.

## Conventions

- Keep server-only modules (`cloudflare:workers`, `src/lib/auth.ts`, `src/lib/ebay.ts`, `src/lib/r2.ts`, `src/db/`, `src/server/`) out of client bundles.
- Do not touch `.cloudflare/` or `.wrangler/` manually; `vite.config.ts` ignores them to prevent HMR loops during local D1 writes.
- See `docs/decisions.md` before changing core patterns; only add non-obvious or hard-to-reverse "why" decisions there (not things inferable from code/schema).
