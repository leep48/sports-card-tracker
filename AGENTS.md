<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Commands

```bash
npm run dev     # start dev server (Turbopack) at http://localhost:3000
npm run build   # production build; also runs the TypeScript check
npm run lint    # ESLint (flat config, eslint-config-next)
npm run start   # serve the production build
```

There is no test suite configured in this repo (no Jest/Vitest/Playwright in `package.json`). Do not assume one exists.

## Reusable Infrastructure

This repo has been reset to a minimal Next.js 16 App Router shell (`app/layout.tsx`, `app/page.tsx`, `app/globals.css`) while keeping server-only service integrations ready to build on:

- **eBay Browse API** (`lib/ebay.ts`): guarded with `import "server-only"`. Caches an OAuth `client_credentials` token in memory and exports `searchActiveListings()` (returns active asking-price listings as `EbayListing[]`). Requires `EBAY_CLIENT_ID` and `EBAY_CLIENT_SECRET`.
- **Auth0** (`lib/auth0.ts`, `proxy.ts`): guarded with `import "server-only"`. Exposes the Auth0 v4 server client wired into Next.js 16's `proxy.ts` middleware.
- **Supabase** (`lib/supabase.ts`): guarded with `import "server-only"`. Exports a singleton service-role admin client (`getSupabaseAdmin()`). Because the service-role key bypasses Row Level Security, callers are responsible for scoping every query to the authenticated user.

See `.env.local.example` for the expected environment variable names. Never reference server-only credentials or modules from Client Components.

## Conventions

- **Path alias**: `@/*` maps to the repo root (`tsconfig.json`), e.g. `@/lib/ebay`.
- **Styling**: Tailwind CSS v4, configured CSS-first via `@import "tailwindcss"` in `app/globals.css` (no `tailwind.config.js`).
- **ESLint React Hooks rules**: `eslint-config-next`'s `core-web-vitals` pulls in `eslint-plugin-react-hooks` v7, which enables `react-hooks/set-state-in-effect` and `react-hooks/set-state-in-render` as hard errors.

## Important

This project pins **Next.js 16.2.10**, newer than most training data — check `node_modules/next/dist/docs/` before assuming an API or convention from an older Next.js version still applies.
