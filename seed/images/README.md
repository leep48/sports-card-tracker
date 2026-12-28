# Catalog Card Images

Drop raw front/back card scans (`.png`, `.jpg`, `.jpeg`, or `.webp`) into this folder, then run a single command to resize, upload to R2, and sync D1 automatically:

```bash
npm run seed:images:local   # convert + upload to local R2 & D1
npm run seed:images:remote  # convert + upload to remote Cloudflare R2 & D1
```

> Raw images in `seed/images/` are **gitignored** so large scans stay out of git. Only this `README.md` is tracked; live optimized images live in Cloudflare R2.

## Folder Layout

```text
seed/images/<set-slug>/<card-number>/<parallel-slug>/front.<ext>
seed/images/<set-slug>/<card-number>/<parallel-slug>/back.<ext>
```

Examples for `2026-27 Topps NBA Flagship`:

```text
seed/images/2026-27-nba-flagship/rrr-ad/base/front.png
seed/images/2026-27-nba-flagship/rrr-ad/base/back.png
seed/images/2026-27-nba-flagship/rrr-ad/gold-rainbow/front.jpg
seed/images/2026-27-nba-flagship/ro-ag/rainbow-foilboard/front.webp
```

Valid parallel slugs (from `seed/catalog.mjs` → `RELIC_PARALLELS`):
- `base`
- `rainbow-foilboard`
- `green-rainbow`
- `gold-rainbow`
- `orange-rainbow`
- `black-rainbow`
- `red-rainbow`
- `foilfractor`

## What the Script Does

1. Validates `<set-slug>/<card-number>/<parallel-slug>` against `seed/catalog.mjs` (warns and skips typos).
2. Auto-rotates phone photos (`EXIF`) and encodes **two WebP sizes** with `sharp` (never stretches or upscales):
   - `400w` (`front-400w.webp` / `back-400w.webp`) — fast grid thumbnails
   - `1000w` (`front-1000w.webp` / `back-1000w.webp`) — crisp detail modal / full-screen view
3. Uploads both WebP objects to R2 at `catalog/<set-slug>/<card-number>/<parallel-slug>/<side>-{400w|1000w}.webp`.
4. Upserts the `(card_id, parallel_id)` row into D1 `card_variant_images` using `ON CONFLICT DO UPDATE` (never deletes `user_cards`).
