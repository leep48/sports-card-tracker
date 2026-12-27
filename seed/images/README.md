# Catalog Card Images

Drop optional front/back card scans in this folder, then run:

```bash
npm run seed:images:local   # upload to local R2 (Miniflare)
npm run seed:images:remote  # upload to remote Cloudflare R2
```

Supported file layouts (`.webp`, `.png`, `.jpg`, `.jpeg`):

- Nested: `seed/images/<set-slug>/<card-number-lowercase>/front.webp` (or `back.webp`)
  - Example: `seed/images/2026-27-nba-flagship/rrr-ad/front.webp`
- Flat (defaults to `2026-27-nba-flagship`): `seed/images/rrr-ad-front.webp`

Each uploaded image is stored in R2 at `catalog/<set-slug>/<card-slug>/<side>.<ext>` and served from `/api/images/catalog/...`. When you add a photo for a card, set its `frontImageKey` (or `backImageKey`) in `seed/catalog.mjs` and re-run `npm run db:seed:local`.
