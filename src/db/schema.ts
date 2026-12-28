import { sql } from "drizzle-orm";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// ============================================================================
// Better Auth tables
// ============================================================================

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .default(false)
    .notNull(),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)]
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("account_userId_idx").on(table.userId)]
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
);

// ============================================================================
// Shared Catalog tables (seeded from Topps Checklist + Odds PDFs)
// ============================================================================

export const sets = sqliteTable("sets", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  season: text("season").notNull(),
  manufacturer: text("manufacturer").notNull(),
  sport: text("sport").notNull(),
});

export const packFormats = sqliteTable(
  "pack_formats",
  {
    id: text("id").primaryKey(),
    setId: text("set_id")
      .notNull()
      .references(() => sets.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (table) => [
    uniqueIndex("pack_formats_set_slug_idx").on(table.setId, table.slug),
  ]
);

export const subsets = sqliteTable(
  "subsets",
  {
    id: text("id").primaryKey(),
    setId: text("set_id")
      .notNull()
      .references(() => sets.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    category: text("category", {
      enum: ["base", "insert", "autograph", "relic"],
    }).notNull(),
  },
  (table) => [uniqueIndex("subsets_set_slug_idx").on(table.setId, table.slug)]
);

export const players = sqliteTable("players", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const cards = sqliteTable(
  "cards",
  {
    id: text("id").primaryKey(),
    setId: text("set_id")
      .notNull()
      .references(() => sets.id, { onDelete: "cascade" }),
    subsetId: text("subset_id")
      .notNull()
      .references(() => subsets.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    cardNumber: text("card_number").notNull(),
    team: text("team").notNull(),
    isRookie: integer("is_rookie", { mode: "boolean" })
      .default(false)
      .notNull(),
  },
  (table) => [
    uniqueIndex("cards_subset_number_idx").on(
      table.subsetId,
      table.cardNumber
    ),
    index("cards_setId_idx").on(table.setId),
    index("cards_playerId_idx").on(table.playerId),
  ]
);

export const parallels = sqliteTable(
  "parallels",
  {
    id: text("id").primaryKey(),
    subsetId: text("subset_id")
      .notNull()
      .references(() => subsets.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    printRun: integer("print_run"),
    colorHex: text("color_hex").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (table) => [
    uniqueIndex("parallels_subset_name_idx").on(table.subsetId, table.name),
  ]
);

export const parallelOdds = sqliteTable(
  "parallel_odds",
  {
    id: text("id").primaryKey(),
    parallelId: text("parallel_id")
      .notNull()
      .references(() => parallels.id, { onDelete: "cascade" }),
    packFormatId: text("pack_format_id")
      .notNull()
      .references(() => packFormats.id, { onDelete: "cascade" }),
    oddsText: text("odds_text").notNull(),
    oddsDenominator: integer("odds_denominator").notNull(),
  },
  (table) => [
    uniqueIndex("parallel_odds_parallel_pack_idx").on(
      table.parallelId,
      table.packFormatId
    ),
  ]
);

export const cardVariantImages = sqliteTable(
  "card_variant_images",
  {
    id: text("id").primaryKey(),
    cardId: text("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    parallelId: text("parallel_id")
      .notNull()
      .references(() => parallels.id, { onDelete: "cascade" }),
    frontThumbKey: text("front_thumb_key"),
    frontImageKey: text("front_image_key"),
    backThumbKey: text("back_thumb_key"),
    backImageKey: text("back_image_key"),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("card_variant_images_card_parallel_idx").on(
      table.cardId,
      table.parallelId
    ),
    index("card_variant_images_cardId_idx").on(table.cardId),
  ]
);

// ============================================================================
// Personal Collection table (1 row = 1 physical card copy)
// ============================================================================

export const userCards = sqliteTable(
  "user_cards",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    cardId: text("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    parallelId: text("parallel_id")
      .notNull()
      .references(() => parallels.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
      .notNull(),
  },
  (table) => [
    index("user_cards_userId_idx").on(table.userId),
    index("user_cards_user_card_parallel_idx").on(
      table.userId,
      table.cardId,
      table.parallelId
    ),
  ]
);
