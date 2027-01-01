import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import {
  CARDS,
  RELIC_PARALLELS,
  SET_DATA,
  SUBSETS,
} from "../seed/catalog.mjs";

const BUCKET_NAME = "sports-card-tracker-photos";
const DB_ID = "ab5c45a0-2e61-4690-9cc2-a7157c808e47";
const IMAGES_DIR = path.resolve("seed/images");

// Cards whose base back scan is shared across all parallels unless a parallel
// provides its own dedicated back.<ext> file.
const SHARED_BASE_BACK_CARDS = new Set(["card_2627_ro_ag"]);

const args = process.argv.slice(2);
const isLocal = args.includes("--local") || !args.includes("--remote");

const SUPPORTED_EXTS = new Set([".webp", ".png", ".jpg", ".jpeg"]);

// Build lookup maps from seed/catalog.mjs to validate paths before upload
const cardByPath = new Map();
for (const card of CARDS) {
  const cardSlug = card.cardNumber.toLowerCase();
  cardByPath.set(`${SET_DATA.slug}/${cardSlug}`, {
    cardId: card.id,
    subsetId: card.subsetId,
    setSlug: SET_DATA.slug,
    cardSlug,
  });
}

const parallelBySubsetAndSlug = new Map();
for (const sub of SUBSETS) {
  for (const par of RELIC_PARALLELS) {
    const parallelSlug = par.slug.toLowerCase();
    parallelBySubsetAndSlug.set(`${sub.id}:${parallelSlug}`, {
      parallelId: `par_${sub.prefix}_${par.slug.replace(/-/g, "_")}`,
      parallelSlug,
    });
  }
}

function collectImages(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectImages(fullPath, baseDir));
      continue;
    }
    if (entry.name.toLowerCase() === "readme.md") continue;

    const ext = path.extname(entry.name).toLowerCase();
    if (!SUPPORTED_EXTS.has(ext)) {
      console.warn(`Skipping unsupported file: ${path.relative(baseDir, fullPath)}`);
      continue;
    }

    const rel = path.relative(baseDir, fullPath).split(path.sep);
    // Expected layout: <set-slug>/<card-number>/<parallel-slug>/(front|back).<ext>
    if (rel.length !== 4) {
      console.warn(
        `Skipping unrecognized path layout (expected <set-slug>/<card-number>/<parallel-slug>/(front|back).<ext>): ${rel.join("/")}`
      );
      continue;
    }

      const [rawSetSlug, rawCardSlug, rawParallelSlug, filename] = rel;
      const setSlug = rawSetSlug.toLowerCase();
      const cardSlug = rawCardSlug.toLowerCase();
      const parallelSlug = rawParallelSlug.toLowerCase();
      const side = path.basename(filename, path.extname(filename)).toLowerCase();

      if (side !== "front" && side !== "back") {
        console.warn(
          `Skipping unrecognized side (expected front or back): ${rel.join("/")}`
        );
        continue;
      }

        const cardMeta = cardByPath.get(`${setSlug}/${cardSlug}`);
        if (!cardMeta) {
          console.warn(
            `Skipping unknown set/card "${setSlug}/${cardSlug}": ${rel.join("/")}`
          );
          continue;
        }

          const parallelMeta = parallelBySubsetAndSlug.get(
            `${cardMeta.subsetId}:${parallelSlug}`
          );
          if (!parallelMeta) {
            console.warn(
              `Skipping unknown parallel "${parallelSlug}" for ${cardSlug}: ${rel.join("/")}`
            );
            continue;
          }

          results.push({
            fullPath,
            side,
            ...cardMeta,
            ...parallelMeta,
          });
        }
        return results;
      }

        function toSqlLiteral(value) {
          if (value === null || value === undefined) return "NULL";
          if (typeof value === "number") return String(value);
          return `'${String(value).replace(/'/g, "''")}'`;
        }

          function inlineSql(sql, params) {
            let idx = 0;
            return sql.replace(/\?/g, () => toSqlLiteral(params[idx++]));
          }

          function uploadToR2(key, filePath) {
            const cfArgs = [
              "cf",
              "r2",
              "objects",
              "put",
              key,
              "--bucket-name",
              BUCKET_NAME,
              "--file",
              filePath,
              "--content-type",
              "image/webp",
            ];
            if (isLocal) {
              cfArgs.push("--local");
            }
            execFileSync("npx", cfArgs, { stdio: ["ignore", "pipe", "inherit"] });
          }

          const discovered = collectImages(IMAGES_DIR);
          if (discovered.length === 0) {
            console.log(
              `No valid catalog images found in ${IMAGES_DIR}. Add images per seed/images/README.md when ready.`
            );
            process.exit(0);
          }

          // Group sides by (cardId, parallelId)
          const variants = new Map();
          for (const item of discovered) {
            const variantKey = `${item.cardId}:${item.parallelId}`;
            const existing = variants.get(variantKey) ?? {
              cardId: item.cardId,
              parallelId: item.parallelId,
              setSlug: item.setSlug,
              cardSlug: item.cardSlug,
              parallelSlug: item.parallelSlug,
              frontThumbKey: null,
              frontImageKey: null,
              backThumbKey: null,
              backImageKey: null,
              files: {},
            };
            existing.files[item.side] = item.fullPath;
            variants.set(variantKey, existing);
          }

          const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sct-seed-images-"));
          const envLabel = isLocal ? "local" : "remote";
          let uploadedCount = 0;

          try {
            for (const variant of variants.values()) {
              for (const side of ["front", "back"]) {
                const sourcePath = variant.files[side];
                if (!sourcePath) continue;

                const thumbKey = `catalog/${variant.setSlug}/${variant.cardSlug}/${variant.parallelSlug}/${side}-400w.webp`;
                const fullKey = `catalog/${variant.setSlug}/${variant.cardSlug}/${variant.parallelSlug}/${side}-1000w.webp`;

                const thumbPath = path.join(
                  tmpDir,
                  `${variant.cardSlug}-${variant.parallelSlug}-${side}-400w.webp`
                );
                const fullPath = path.join(
                  tmpDir,
                  `${variant.cardSlug}-${variant.parallelSlug}-${side}-1000w.webp`
                );

                await sharp(sourcePath)
                  .rotate()
                  .resize({ width: 400, withoutEnlargement: true })
                  .webp({ quality: 82 })
                  .toFile(thumbPath);

                await sharp(sourcePath)
                  .rotate()
                  .resize({ width: 1000, withoutEnlargement: true })
                  .webp({ quality: 85 })
                  .toFile(fullPath);

                const thumbKB = (fs.statSync(thumbPath).size / 1024).toFixed(1);
                const fullKB = (fs.statSync(fullPath).size / 1024).toFixed(1);

                uploadToR2(thumbKey, thumbPath);
                uploadToR2(fullKey, fullPath);
                uploadedCount += 2;

                console.log(
                  `Uploaded ${envLabel} R2: ${thumbKey} (${thumbKB} KB), ${fullKey} (${fullKB} KB)`
                );

                if (side === "front") {
                  variant.frontThumbKey = thumbKey;
                  variant.frontImageKey = fullKey;
                } else {
                  variant.backThumbKey = thumbKey;
                  variant.backImageKey = fullKey;
                }
              }
            }

            // Reuse base back scan across all parallels for configured cards
            for (const card of CARDS) {
              if (!SHARED_BASE_BACK_CARDS.has(card.id)) continue;
              const baseMeta = parallelBySubsetAndSlug.get(
                `${card.subsetId}:base`
              );
              if (!baseMeta) continue;
              const baseVariant = variants.get(
                `${card.id}:${baseMeta.parallelId}`
              );
              if (!baseVariant?.backThumbKey || !baseVariant?.backImageKey) {
                continue;
              }
              for (const par of RELIC_PARALLELS) {
                const parallelMeta = parallelBySubsetAndSlug.get(
                  `${card.subsetId}:${par.slug.toLowerCase()}`
                );
                if (!parallelMeta) continue;
                const key = `${card.id}:${parallelMeta.parallelId}`;
                const entry = variants.get(key) ?? {
                  cardId: card.id,
                  parallelId: parallelMeta.parallelId,
                  setSlug: SET_DATA.slug,
                  cardSlug: card.cardNumber.toLowerCase(),
                  parallelSlug: parallelMeta.parallelSlug,
                  frontThumbKey: null,
                  frontImageKey: null,
                  backThumbKey: null,
                  backImageKey: null,
                  files: {},
                };
                if (!entry.backThumbKey && !entry.backImageKey) {
                  entry.backThumbKey = baseVariant.backThumbKey;
                  entry.backImageKey = baseVariant.backImageKey;
                }
                variants.set(key, entry);
              }
            }

            // Upsert all processed variants into D1 card_variant_images
            const now = Date.now();
            const statements = [];
            for (const variant of variants.values()) {
              const id = `cvi_${variant.cardId}_${variant.parallelId}`;
              const sql = `INSERT INTO card_variant_images (id, card_id, parallel_id, front_thumb_key, front_image_key, back_thumb_key, back_image_key, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(card_id, parallel_id) DO UPDATE SET
                   front_thumb_key = COALESCE(excluded.front_thumb_key, card_variant_images.front_thumb_key),
                   front_image_key = COALESCE(excluded.front_image_key, card_variant_images.front_image_key),
                   back_thumb_key = COALESCE(excluded.back_thumb_key, card_variant_images.back_thumb_key),
                   back_image_key = COALESCE(excluded.back_image_key, card_variant_images.back_image_key),
                   updated_at = excluded.updated_at`;
              const params = [
                id,
                variant.cardId,
                variant.parallelId,
                variant.frontThumbKey,
                variant.frontImageKey,
                variant.backThumbKey,
                variant.backImageKey,
                now,
              ];
              statements.push({ sql: inlineSql(sql, params) });
            }

            const cfArgsBase = ["cf", "d1", "raw", DB_ID];
            if (isLocal) {
              cfArgsBase.push("--local");
            }

            const CHUNK_SIZE = 40;
            for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
              const chunk = statements.slice(i, i + CHUNK_SIZE);
              execFileSync(
                "npx",
                [...cfArgsBase, "--batch", JSON.stringify(chunk)],
                { stdio: ["ignore", "pipe", "inherit"] }
              );
            }

            console.log(
              `Synced ${variants.size} card variant(s) (${uploadedCount} WebP object(s)) to ${envLabel} R2 & D1.`
            );
          } finally {
            fs.rmSync(tmpDir, { recursive: true, force: true });
          }
