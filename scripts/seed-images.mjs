import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const BUCKET_NAME = "sports-card-tracker-photos";
const DEFAULT_SET_SLUG = "2026-27-nba-flagship";
const IMAGES_DIR = path.resolve("seed/images");

const args = process.argv.slice(2);
const isLocal = args.includes("--local") || !args.includes("--remote");

const MIME_BY_EXT = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

function collectImages(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectImages(fullPath, baseDir));
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (!(ext in MIME_BY_EXT)) continue;

    const rel = path.relative(baseDir, fullPath).split(path.sep);
    let key = null;

    // Nested: <set-slug>/<card-slug>/(front|back).<ext>
    if (rel.length === 3) {
      const [setSlug, cardSlug, filename] = rel;
      const side = path.basename(filename, path.extname(filename)).toLowerCase();
      if (side === "front" || side === "back") {
        key = `catalog/${setSlug}/${cardSlug.toLowerCase()}/${side}${ext}`;
      }
    }
    // Flat: <card-slug>-(front|back).<ext>
    else if (rel.length === 1) {
      const match = path
        .basename(rel[0], path.extname(rel[0]))
        .toLowerCase()
        .match(/^([a-z0-9-]+)-(front|back)$/);
      if (match) {
        key = `catalog/${DEFAULT_SET_SLUG}/${match[1]}/${match[2]}${ext}`;
      }
    }

    if (key) {
      results.push({ fullPath, key, contentType: MIME_BY_EXT[ext] });
    } else {
      console.warn(`Skipping unrecognized image path: ${rel.join("/")}`);
    }
  }
  return results;
}

const images = collectImages(IMAGES_DIR);
if (images.length === 0) {
  console.log(
    `No catalog images found in ${IMAGES_DIR}. Add images per seed/images/README.md when ready.`
  );
  process.exit(0);
}

for (const img of images) {
  const cfArgs = [
    "cf",
    "r2",
    "objects",
    "put",
    img.key,
    "--bucket-name",
    BUCKET_NAME,
    "--file",
    img.fullPath,
    "--content-type",
    img.contentType,
  ];
  if (isLocal) {
    cfArgs.push("--local");
  }
  execFileSync("npx", cfArgs, { stdio: ["ignore", "pipe", "inherit"] });
  console.log(`Uploaded ${isLocal ? "local" : "remote"} R2: ${img.key}`);
}

console.log(`Uploaded ${images.length} catalog image(s) to ${BUCKET_NAME}.`);
