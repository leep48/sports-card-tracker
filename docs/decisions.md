# Architecture & Design Decisions

A lean log of durable "why" decisions behind `sports-card-tracker` (`v2-cloudflare`).

- **Add:** Decisions that are hard to reverse or easy for a future session to accidentally undo, where the code alone doesn't explain *why*.
- **Skip:** Actionable bugs, pre-deploy tasks, and anything easily inferred from reading the code, `package.json`, or `schema.ts`.

## 1. TanStack Start on Cloudflare Workers
- **Decision:** Migrate off Next.js, Vercel, Supabase, and Auth0 onto TanStack Start running on Cloudflare Workers via `cf` (`D1`, `R2`, `KV`).
- **Why:** Consolidates app hosting, relational storage, object storage, and caching onto one platform with local-first `workerd` development and fewer vendor integrations to maintain.

## 2. Better Auth + Drizzle on D1 (per-request instances)
- **Decision:** Store Better Auth tables alongside catalog/collection tables in D1, and instantiate `createAuth()` and `getDb(env.DB)` inside each request rather than as module-level singletons. Email/password sign-up derives `user.name` from the email prefix; Google OAuth enables automatically when credentials are configured.
- **Why:** Avoids a separate auth vendor and prevents cross-request state leaks inside Workers isolates. Deriving `user.name` removes an unnecessary field from sign-up.

## 3. One row per physical copy in `user_cards`
- **Decision:** Store each physical card copy as its own row in `user_cards` and group identical `(cardId, parallelId)` pairs as `×N` in the UI instead of maintaining a `quantity` column.
- **Why:** Future per-copy attributes (grading/slabs, condition, purchase price, user-uploaded front/back scans) attach cleanly to individual rows without a breaking schema migration.

## 4. Idempotent catalog seeding via `ON CONFLICT DO UPDATE`
- **Decision:** All seed upserts in `scripts/seed-db.mjs` and `scripts/seed-images.mjs` use `ON CONFLICT(...) DO UPDATE SET ...`, with `COALESCE(excluded.*, card_variant_images.*)` on the image key columns in `card_variant_images`.
- **Why:** SQLite implements `INSERT OR REPLACE` as `DELETE` + `INSERT`, which fires `ON DELETE CASCADE` and would silently wipe `user_cards`. `COALESCE` ensures uploading one side (e.g. `back`) never clears an existing `front` scan.

## 5. Hybrid catalog visuals & fallback invariant
- **Decision:** Store catalog scans under `catalog/...` in R2 and stream them through `/api/images/$`, which strictly restricts reads to `catalog/` keys and rejects path traversal. Missing photos render a styled `CardVisual` tile accented by `parallel.colorHex`. Exact-parallel views (`/collection` and the parallel preview in `/sets/$slug`'s modal) must **never** fall back to Base's photo, whereas `/sets/$slug` grid cover tiles intentionally fall back (`Base` → lowest `sortOrder` parallel with a photo → styled template).
- **Why:** Keeps checklists usable before scans exist, ensures future private `users/...` uploads are never exposed through the public catalog route, and prevents showing a Base photo pretending to be a numbered parallel.

## 6. Public catalog browsing with deferred auth
- **Decision:** `/`, `/sets`, and `/sets/$slug` are readable without signing in. `/collection` renders an inline sign-in gate when signed out, and `+ Add` on `/sets/$slug` opens an auth modal that auto-adds the selected card after email/password sign-in (Google OAuth returns to the set page). Every `user_cards` read/write derives `userId` strictly from the verified Better Auth session on the server.
- **Why:** Lets visitors explore checklists and pack odds immediately while keeping personal collection mutations authenticated and server-enforced.

## 7. Raw-only MVP scope with full 14-format Topps odds
- **Decision:** Defer grading, condition, and pricing UI to post-MVP, while normalizing `pack_formats` and `parallel_odds` across all 14 official Topps formats from day one.
- **Why:** Keeps the MVP UI small without losing odds granularity or having to reshape catalog data later.
- **Revisit when:** Adding graded slabs, condition filters, or additional sets/years.

## 8. eBay Browse API + two-layer KV caching (active asking prices)
- **Decision:** `src/server/ebay.ts` wires `src/lib/ebay.ts` into the card detail modals on demand, derives search queries strictly from D1 catalog rows (never accepting arbitrary client search strings), and caches both the `client_credentials` OAuth token (`max(60, expires_in - 60)`) and parsed Browse responses (30m for hits, 5m for empty results) in `env.APP_CACHE` (KV).
- **Why:** eBay's Marketplace Insights API (true sold comps) is restricted and unavailable to independent developers, so the UI explicitly labels results as active asking prices. Deriving queries from D1 prevents open-proxy abuse of the Worker, and storing tokens and results in KV works reliably across ephemeral Workers isolates.
- **Revisit when:** Sold-comp access becomes available or an alternative pricing source is chosen.

## 9. Documentation boundaries
- **Decision:** Keep `README.md` strictly visitor-facing, keep `AGENTS.md` limited to high-signal rules/conventions needed on every agent turn, and place durable "why" rationale in `docs/decisions.md`.
- **Why:** Prevents duplicating commands/instructions and avoids bloating always-loaded agent context.

## 10. Per-variant images in `card_variant_images` with explicit thumb/full columns
- **Decision:** Store catalog photos in `card_variant_images` keyed by `UNIQUE (card_id, parallel_id)` with separate `front_thumb_key` / `front_image_key` (and `back_*`) columns instead of deriving `-400w`/`-1000w` suffixes in code or attaching parallels directly to `cards`.
- **Why:** Keeps `parallels` and 14-format odds deduplicated at the subset level, lets each `(card, parallel)` hold its own scan, and avoids locking future upload flows into a filename convention if a single image is uploaded without a separate thumbnail.
- **Revisit when:** Adding moderated community photo submissions (approved rows can upsert straight into `card_variant_images`).

## 11. Local `sharp` WebP pipeline on Cloudflare Free Plan
- **Decision:** Generate `400w`/`1000w` WebP variants locally in `scripts/seed-images.mjs` using `sharp` (`devDependency`) and gitignore raw scans in `seed/images/`, rather than resizing on the fly in Cloudflare.
- **Why:** Stays `$0` on the Cloudflare Free Plan (avoiding paid Cloudflare Image Transformations), keeps native `sharp` out of the Workers runtime (which cannot run it), keeps git lean, and avoids building an admin upload UI for MVP.
- **Revisit when:** Adding an in-app uploader (resize to WebP client-side in the browser before uploading to R2, or enable Cloudflare Image Transformations).

## 12. Baseline security headers in `src/start.ts` (OAuth-safe & staged)
- **Decision:** Enforce low-risk headers in `src/start.ts` (`nosniff`, `Referrer-Policy`, `frame-ancestors 'none'` / `DENY`, `Permissions-Policy`, `COOP: same-origin-allow-popups`, HTTPS-only `HSTS` at `max-age=300`) while deliberately deferring strict `script-src` CSP and Trusted Types.
- **Why:** Tightening `COOP` to `same-origin` breaks Google OAuth popups, a naive `script-src` CSP breaks Vite/TanStack Start hydration scripts without a nonce/reporting pipeline, and a long HSTS `max-age` is risky before a custom production domain is verified.
- **Revisit when:** Deploying to a custom domain (ramp HSTS to 1 year and roll out `Content-Security-Policy-Report-Only`).
