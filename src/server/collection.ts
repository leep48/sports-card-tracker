import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  cardVariantImages,
  cards,
  packFormats,
  parallelOdds,
  parallels,
  players,
  sets,
  subsets,
  userCards,
} from "@/db/schema";
import { createAuth } from "@/lib/auth";
import type {
  AuthUserSummary,
  CollectionItem,
  PackOddsEntry,
} from "@/lib/types";

export const getHomepageSummary = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    user: AuthUserSummary | null;
    ownedCount: number;
    setCount: number;
    googleAuthConfigured: boolean;
  }> => {
    const db = getDb(env.DB);
    const session = await createAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    const [setCountRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(sets);

    let ownedCount = 0;
    if (session) {
      const [ownedRow] = await db
        .select({ count: sql<number>`count(*)` })
        .from(userCards)
        .where(eq(userCards.userId, session.user.id));
      ownedCount = Number(ownedRow?.count ?? 0);
    }

    return {
      user: session
        ? {
            id: session.user.id,
            name: session.user.name,
            email: session.user.email,
            image: session.user.image ?? null,
          }
        : null,
      ownedCount,
      setCount: Number(setCountRow?.count ?? 0),
      googleAuthConfigured: Boolean(
        env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ),
    };
  }
);

export const getMyCollection = createServerFn({ method: "GET" }).handler(
  async (): Promise<{
    authenticated: boolean;
    items: CollectionItem[];
    totalCopies: number;
  }> => {
    const session = await createAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    if (!session) {
      return {
        authenticated: false,
        items: [],
        totalCopies: 0,
      };
    }

    const db = getDb(env.DB);
    const rows = await db
      .select({
        userCardId: userCards.id,
        createdAt: userCards.createdAt,
        cardId: cards.id,
        cardNumber: cards.cardNumber,
        team: cards.team,
        isRookie: cards.isRookie,
        frontThumbKey: cardVariantImages.frontThumbKey,
        frontImageKey: cardVariantImages.frontImageKey,
        backThumbKey: cardVariantImages.backThumbKey,
        backImageKey: cardVariantImages.backImageKey,
        playerName: players.name,
        setName: sets.name,
        setSlug: sets.slug,
        subsetName: subsets.name,
        subsetCategory: subsets.category,
        parallelId: parallels.id,
        parallelName: parallels.name,
        printRun: parallels.printRun,
        colorHex: parallels.colorHex,
      })
      .from(userCards)
      .innerJoin(cards, eq(userCards.cardId, cards.id))
      .innerJoin(players, eq(cards.playerId, players.id))
      .innerJoin(sets, eq(cards.setId, sets.id))
      .innerJoin(subsets, eq(cards.subsetId, subsets.id))
      .innerJoin(parallels, eq(userCards.parallelId, parallels.id))
      .leftJoin(
        cardVariantImages,
        and(
          eq(cardVariantImages.cardId, userCards.cardId),
          eq(cardVariantImages.parallelId, userCards.parallelId)
        )
      )
      .where(eq(userCards.userId, session.user.id))
      .orderBy(desc(userCards.createdAt));

    const parallelIds = Array.from(new Set(rows.map((r) => r.parallelId)));
    const oddsByParallel = new Map<string, PackOddsEntry[]>();

    if (parallelIds.length > 0) {
      const oddsRows = await db
        .select({
          parallelId: parallelOdds.parallelId,
          oddsText: parallelOdds.oddsText,
          oddsDenominator: parallelOdds.oddsDenominator,
          packFormatName: packFormats.name,
          packFormatSlug: packFormats.slug,
        })
        .from(parallelOdds)
        .innerJoin(packFormats, eq(parallelOdds.packFormatId, packFormats.id))
        .where(inArray(parallelOdds.parallelId, parallelIds))
        .orderBy(asc(packFormats.sortOrder));

      for (const odd of oddsRows) {
        const list = oddsByParallel.get(odd.parallelId) ?? [];
        list.push({
          packFormatName: odd.packFormatName,
          packFormatSlug: odd.packFormatSlug,
          oddsText: odd.oddsText,
          oddsDenominator: odd.oddsDenominator,
        });
        oddsByParallel.set(odd.parallelId, list);
      }
    }

    const grouped = new Map<string, CollectionItem>();
    for (const row of rows) {
      const key = `${row.cardId}:${row.parallelId}`;
      const existing = grouped.get(key);
      const addedMs =
        row.createdAt instanceof Date
          ? row.createdAt.getTime()
          : Number(row.createdAt);

      if (existing) {
        existing.quantity += 1;
        if (addedMs > existing.latestAddedAt) {
          existing.latestAddedAt = addedMs;
        }
        continue;
      }

      const allOdds = oddsByParallel.get(row.parallelId) ?? [];
      const hobby = allOdds.find((o) => o.packFormatSlug === "hobby");

      grouped.set(key, {
        key,
        cardId: row.cardId,
        parallelId: row.parallelId,
        quantity: 1,
        cardNumber: row.cardNumber,
        team: row.team,
        isRookie: row.isRookie,
        frontThumbKey: row.frontThumbKey,
        frontImageKey: row.frontImageKey,
        backThumbKey: row.backThumbKey,
        backImageKey: row.backImageKey,
        playerName: row.playerName,
        setName: row.setName,
        setSlug: row.setSlug,
        subsetName: row.subsetName,
        subsetCategory: row.subsetCategory,
        parallelName: row.parallelName,
        printRun: row.printRun,
        colorHex: row.colorHex,
        hobbyOdds: hobby?.oddsText ?? null,
        allOdds,
        latestAddedAt: addedMs,
      });
    }

    const items = Array.from(grouped.values()).sort(
      (a, b) => b.latestAddedAt - a.latestAddedAt
    );

    return {
      authenticated: true,
      items,
      totalCopies: rows.length,
    };
  }
);

function validateVariantInput(input: { cardId: string; parallelId: string }) {
  if (
    !input ||
    typeof input.cardId !== "string" ||
    !input.cardId.trim() ||
    typeof input.parallelId !== "string" ||
    !input.parallelId.trim()
  ) {
    throw new Error("Invalid card or parallel identifier.");
  }
  return {
    cardId: input.cardId.trim(),
    parallelId: input.parallelId.trim(),
  };
}

export const addCardToCollection = createServerFn({ method: "POST" })
  .validator(validateVariantInput)
  .handler(async ({ data }) => {
    const session = await createAuth().api.getSession({
      headers: getRequestHeaders(),
    });
    if (!session) {
      throw new Error("Sign in required to add cards to your collection.");
    }

    const db = getDb(env.DB);
    const [cardRow] = await db
      .select({ id: cards.id, subsetId: cards.subsetId })
      .from(cards)
      .where(eq(cards.id, data.cardId))
      .limit(1);

    const [parallelRow] = await db
      .select({ id: parallels.id, subsetId: parallels.subsetId })
      .from(parallels)
      .where(eq(parallels.id, data.parallelId))
      .limit(1);

    if (!cardRow || !parallelRow || cardRow.subsetId !== parallelRow.subsetId) {
      throw new Error("That parallel does not belong to the selected card.");
    }

    const id = crypto.randomUUID();
    await db.insert(userCards).values({
      id,
      userId: session.user.id,
      cardId: data.cardId,
      parallelId: data.parallelId,
    });

    return { id, cardId: data.cardId, parallelId: data.parallelId };
  });

export const removeOneCopyFromCollection = createServerFn({ method: "POST" })
  .validator(validateVariantInput)
  .handler(async ({ data }) => {
    const session = await createAuth().api.getSession({
      headers: getRequestHeaders(),
    });
    if (!session) {
      throw new Error("Sign in required.");
    }

    const db = getDb(env.DB);
    const [latestRow] = await db
      .select({ id: userCards.id })
      .from(userCards)
      .where(
        and(
          eq(userCards.userId, session.user.id),
          eq(userCards.cardId, data.cardId),
          eq(userCards.parallelId, data.parallelId)
        )
      )
      .orderBy(desc(userCards.createdAt))
      .limit(1);

    if (!latestRow) {
      return { deleted: false };
    }

    await db
      .delete(userCards)
      .where(
        and(
          eq(userCards.id, latestRow.id),
          eq(userCards.userId, session.user.id)
        )
      );

    return { deleted: true, id: latestRow.id };
  });

export const removeAllCopiesFromCollection = createServerFn({ method: "POST" })
  .validator(validateVariantInput)
  .handler(async ({ data }) => {
    const session = await createAuth().api.getSession({
      headers: getRequestHeaders(),
    });
    if (!session) {
      throw new Error("Sign in required.");
    }

    const db = getDb(env.DB);
    await db
      .delete(userCards)
      .where(
        and(
          eq(userCards.userId, session.user.id),
          eq(userCards.cardId, data.cardId),
          eq(userCards.parallelId, data.parallelId)
        )
      );

    return { ok: true };
  });
