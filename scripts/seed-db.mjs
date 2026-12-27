import { execFileSync } from "node:child_process";
import {
  CARDS,
  PACK_FORMATS,
  PLAYERS,
  RELIC_PARALLELS,
  SET_DATA,
  SUBSETS,
} from "../seed/catalog.mjs";

const DB_ID = "00000000-0000-4000-8000-000000000000";
const args = process.argv.slice(2);
const isLocal = args.includes("--local") || !args.includes("--remote");

function parseDenominator(oddsText) {
  const parts = oddsText.split(":");
  if (parts.length !== 2) {
    throw new Error(`Invalid odds format: ${oddsText}`);
  }
  const value = Number(parts[1].replace(/,/g, "").trim());
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Invalid odds denominator in: ${oddsText}`);
  }
  return value;
}

const statements = [];

// IMPORTANT: Always use ON CONFLICT(...) DO UPDATE SET ... instead of INSERT OR REPLACE.
// SQLite implements REPLACE as DELETE + INSERT, which triggers ON DELETE CASCADE and wipes user_cards.

statements.push({
  sql: `INSERT INTO sets (id, slug, name, season, manufacturer, sport)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          slug = excluded.slug,
          name = excluded.name,
          season = excluded.season,
          manufacturer = excluded.manufacturer,
          sport = excluded.sport`,
  params: [
    SET_DATA.id,
    SET_DATA.slug,
    SET_DATA.name,
    SET_DATA.season,
    SET_DATA.manufacturer,
    SET_DATA.sport,
  ],
});

const packFormatIdBySlug = new Map();
for (const pf of PACK_FORMATS) {
  packFormatIdBySlug.set(pf.slug, pf.id);
  statements.push({
    sql: `INSERT INTO pack_formats (id, set_id, slug, name, sort_order)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            set_id = excluded.set_id,
            slug = excluded.slug,
            name = excluded.name,
            sort_order = excluded.sort_order`,
    params: [pf.id, SET_DATA.id, pf.slug, pf.name, String(pf.sortOrder)],
  });
}

for (const sub of SUBSETS) {
  statements.push({
    sql: `INSERT INTO subsets (id, set_id, slug, name, category)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            set_id = excluded.set_id,
            slug = excluded.slug,
            name = excluded.name,
            category = excluded.category`,
    params: [sub.id, SET_DATA.id, sub.slug, sub.name, sub.category],
  });
}

for (const ply of PLAYERS) {
  statements.push({
    sql: `INSERT INTO players (id, slug, name)
          VALUES (?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            slug = excluded.slug,
            name = excluded.name`,
    params: [ply.id, ply.slug, ply.name],
  });
}

for (const card of CARDS) {
  statements.push({
    sql: `INSERT INTO cards (id, set_id, subset_id, player_id, card_number, team, is_rookie, front_image_key, back_image_key)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            set_id = excluded.set_id,
            subset_id = excluded.subset_id,
            player_id = excluded.player_id,
            card_number = excluded.card_number,
            team = excluded.team,
            is_rookie = excluded.is_rookie,
            front_image_key = COALESCE(excluded.front_image_key, cards.front_image_key),
            back_image_key = COALESCE(excluded.back_image_key, cards.back_image_key)`,
    params: [
      card.id,
      SET_DATA.id,
      card.subsetId,
      card.playerId,
      card.cardNumber,
      card.team,
      card.isRookie ? "1" : "0",
      card.frontImageKey,
      card.backImageKey,
    ],
  });
}

let parallelCount = 0;
let oddsCount = 0;

for (const sub of SUBSETS) {
  for (const par of RELIC_PARALLELS) {
    const parallelId = `par_${sub.prefix}_${par.slug.replace(/-/g, "_")}`;
    parallelCount += 1;
    statements.push({
      sql: `INSERT INTO parallels (id, subset_id, name, print_run, color_hex, sort_order)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              subset_id = excluded.subset_id,
              name = excluded.name,
              print_run = excluded.print_run,
              color_hex = excluded.color_hex,
              sort_order = excluded.sort_order`,
      params: [
        parallelId,
        sub.id,
        par.name,
        par.printRun === null ? null : String(par.printRun),
        par.colorHex,
        String(par.sortOrder),
      ],
    });

    for (const [pfSlug, oddsText] of Object.entries(par.odds)) {
      const packFormatId = packFormatIdBySlug.get(pfSlug);
      if (!packFormatId) {
        throw new Error(`Unknown pack format slug: ${pfSlug}`);
      }
      const oddsId = `odd_${sub.prefix}_${par.slug.replace(/-/g, "_")}_${pfSlug.replace(/-/g, "_")}`;
      const denominator = parseDenominator(oddsText);
      oddsCount += 1;
      statements.push({
        sql: `INSERT INTO parallel_odds (id, parallel_id, pack_format_id, odds_text, odds_denominator)
              VALUES (?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                parallel_id = excluded.parallel_id,
                pack_format_id = excluded.pack_format_id,
                odds_text = excluded.odds_text,
                odds_denominator = excluded.odds_denominator`,
        params: [oddsId, parallelId, packFormatId, oddsText, String(denominator)],
      });
    }
  }
}

// Convert parameterized objects into safe SQL literals for `cf d1 raw --batch`
// (ensures null values stay SQL NULL rather than stringified).
function toSqlLiteral(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
}

function inlineSql(sql, params) {
  let idx = 0;
  return sql.replace(/\?/g, () => {
    const val = params[idx++];
    return toSqlLiteral(val);
  });
}

const CHUNK_SIZE = 40;
const cfArgsBase = ["cf", "d1", "raw", DB_ID];
if (isLocal) {
  cfArgsBase.push("--local");
}

for (let i = 0; i < statements.length; i += CHUNK_SIZE) {
  const chunk = statements.slice(i, i + CHUNK_SIZE).map((s) => ({
    sql: inlineSql(s.sql, s.params),
  }));
  const cfArgs = [...cfArgsBase, "--batch", JSON.stringify(chunk)];
  execFileSync("npx", cfArgs, { stdio: ["ignore", "pipe", "inherit"] });
}

console.log(
  `Seeded ${isLocal ? "local" : "remote"} D1: 1 set, ${PACK_FORMATS.length} pack formats, ${SUBSETS.length} subsets, ${PLAYERS.length} players, ${CARDS.length} cards, ${parallelCount} parallels, ${oddsCount} odds rows.`
);
