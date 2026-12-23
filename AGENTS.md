# Sports Card Tracker (`v2-cloudflare`)

Minimal **TanStack Start** + **Cloudflare Workers** foundation built with local-first Cloudflare CLI (`cf`) bindings (`D1`, `R2`, `KV`), **Drizzle ORM**, **Better Auth**, **Tailwind CSS v4**, and **shadcn/ui**.

## Commands

```bash
npm run dev              # Start local Vite dev server inside workerd (http://localhost:3000)
npm run build            # Build client + Worker bundle (dist/)
npm run preview          # Preview the built Worker locally
npm run typecheck        # Run TypeScript check (tsc --noEmit)
npm run cf-typegen       # Regenerate .cloudflare/types/index.d.ts from cloudflare.config.ts
npm run db:generate      # Generate Drizzle SQL migrations into drizzle/
npm run db:migrate:local # Apply migrations to local Cloudflare D1 database
npm run db:migrate:remote # Apply migrations to remote Cloudflare D1 database
npm run deploy           # Build and deploy to Cloudflare Workers via cf
```

There is no test suite configured yet. Do not assume one exists.

## Stack & Bindings

- **Runtime:** Cloudflare Workers configured in `cloudflare.config.ts` (`nodejs_compat` enabled, `entrypoint: "@tanstack/react-start/server-entry"`).
- **Bindings:** Access via `import { env } from "cloudflare:workers"` in server-side code only:
  - `env.DB` — Cloudflare D1 (`sports-card-tracker-db`)
  - `env.CARD_PHOTOS` — Cloudflare R2 (`sports-card-tracker-photos`)
  - `env.APP_CACHE` — Cloudflare KV (`sports-card-tracker-cache`)
- **Types:** Never hand-write a duplicate `Env` interface for Cloudflare bindings. Run `npm run cf-typegen` after changing `cloudflare.config.ts` (Vite also regenerates `.cloudflare/types/index.d.ts` during dev/build).
- **Secrets:** Copy `.dev.vars.example` to `.dev.vars` (gitignored) for local dev. In production, upload secrets with `cf deploy --secrets-file <path>` (or `npx wrangler secret put <NAME> --name sports-card-tracker`). Never commit or log secret values.

## Architecture

- **Auth (`src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/routes/api/auth/$.ts`):** Better Auth with Drizzle SQLite adapter on D1 and `tanstackStartCookies()`. Always construct auth and Drizzle instances per request (`createAuth()` / `getDb(env.DB)`), never as module-level singletons. Supports email/password (dev reset links logged to console) and Google OAuth (enabled when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set).
- **Database (`src/db/schema.ts`, `src/db/index.ts`):** Drizzle ORM targeting SQLite/D1. Currently contains Better Auth tables (`user`, `session`, `account`, `verification`). MVP domain tables will be added next.
- **eBay Browse API (`src/lib/ebay.ts`):** Server-side helper exporting `searchActiveListings()` (active asking prices, not sold comps). Caches the OAuth `client_credentials` token in `env.APP_CACHE` (KV) instead of module-level memory.
- **Card Photos (`src/lib/r2.ts`):** Helper for the 2-slot (`front` / `back`) R2 photo layout.
- **Styling (`src/styles/app.css`, `src/components/ui/`):** Tailwind CSS v4 (CSS-first via `@tailwindcss/vite`) + shadcn/ui (`components.json`). Path alias `@/*` maps to `./src/*`.

## Conventions

- Keep server-only modules (`cloudflare:workers`, `src/lib/auth.ts`, `src/lib/ebay.ts`, `src/lib/r2.ts`, `src/db/`) out of client bundles.
- Use `src/styles/app.css` CSS variables as the source of truth for theme tokens when iterating on Figma designs.
- Do not touch `.cloudflare/` or `.wrangler/` manually; `vite.config.ts` ignores them to prevent HMR loops during local D1 writes.
