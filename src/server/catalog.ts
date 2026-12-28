import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { asc, eq, inArray } from "drizzle-orm";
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
  PackOddsEntry,
  ParallelWithOdds,
  SetCardItem,
  SetDetailData,
  SetListItem,
  VariantImageKeys,
} from "@/lib/types";

export const listSets = createServerFn({ method: "GET" }).handler(
  async (): Promise<SetListItem[]> => {
    const db = getDb(env.DB);
    const session = await createAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    const allSets = await db.select().from(sets).orderBy(asc(sets.name));
    const allCards = await db
      .select({ id: cards.id, setId: cards.setId })
      .from(cards);
    const allSubsets = await db
      .select({ id: subsets.id, setId: subsets.setId })
      .from(subsets);

    const cardCountBySet = new Map<string, number>();
    const cardToSet = new Map<string, string>();
    for (const c of allCards) {
      cardCountBySet.set(c.setId, (cardCountBySet.get(c.setId) ?? 0) + 1);
      cardToSet.set(c.id, c.setId);
    }

    const subsetCountBySet = new Map<string, number>();
    for (const s of allSubsets) {
      subsetCountBySet.set(s.setId, (subsetCountBySet.get(s.setId) ?? 0) + 1);
    }

    const ownedCountBySet = new Map<string, number>();
    if (session) {
      const ownedRows = await db
        .select({ cardId: userCards.cardId })
        .from(userCards)
        .where(eq(userCards.userId, session.user.id));

      for (const row of ownedRows) {
        const setId = cardToSet.get(row.cardId);
        if (setId) {
          ownedCountBySet.set(setId, (ownedCountBySet.get(setId) ?? 0) + 1);
        }
      }
    }

    return allSets.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      season: s.season,
      manufacturer: s.manufacturer,
      sport: s.sport,
      cardCount: cardCountBySet.get(s.id) ?? 0,
      subsetCount: subsetCountBySet.get(s.id) ?? 0,
      ownedCount: ownedCountBySet.get(s.id) ?? 0,
    }));
  }
);

export const getSetDetail = createServerFn({ method: "GET" })
  .validator((input: { slug: string }) => {
    if (!input || typeof input.slug !== "string" || !input.slug.trim()) {
      throw new Error("A valid set slug is required.");
    }
    return { slug: input.slug.trim() };
  })
  .handler(async ({ data }): Promise<SetDetailData | null> => {
    const db = getDb(env.DB);
    const [setRow] = await db
      .select()
      .from(sets)
      .where(eq(sets.slug, data.slug))
      .limit(1);

    if (!setRow) return null;

    const session = await createAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    const setSubsets = await db
      .select({
        id: subsets.id,
        slug: subsets.slug,
        name: subsets.name,
        category: subsets.category,
      })
      .from(subsets)
      .where(eq(subsets.setId, setRow.id))
      .orderBy(asc(subsets.name));

    const setCards = await db
      .select({
        id: cards.id,
        setId: cards.setId,
        subsetId: cards.subsetId,
        subsetName: subsets.name,
        subsetSlug: subsets.slug,
        subsetCategory: subsets.category,
        playerId: cards.playerId,
        playerName: players.name,
        cardNumber: cards.cardNumber,
        team: cards.team,
        isRookie: cards.isRookie,
      })
      .from(cards)
      .innerJoin(subsets, eq(cards.subsetId, subsets.id))
      .innerJoin(players, eq(cards.playerId, players.id))
      .where(eq(cards.setId, setRow.id))
      .orderBy(asc(players.name), asc(cards.cardNumber));

    const subsetIds = setSubsets.map((s) => s.id);
    const parallelsBySubset: Record<string, ParallelWithOdds[]> = {};

    if (subsetIds.length > 0) {
      const parallelRows = await db
        .select()
        .from(parallels)
        .where(inArray(parallels.subsetId, subsetIds))
        .orderBy(asc(parallels.sortOrder));

      const parallelIds = parallelRows.map((p) => p.id);
      const oddsByParallel = new Map<string, PackOddsEntry[]>();

      if (parallelIds.length > 0) {
        const oddsRows = await db
          .select({
            parallelId: parallelOdds.parallelId,
            oddsText: parallelOdds.oddsText,
            oddsDenominator: parallelOdds.oddsDenominator,
            packFormatName: packFormats.name,
            packFormatSlug: packFormats.slug,
            sortOrder: packFormats.sortOrder,
          })
          .from(parallelOdds)
          .innerJoin(
            packFormats,
            eq(parallelOdds.packFormatId, packFormats.id)
          )
          .where(inArray(parallelOdds.parallelId, parallelIds))
          .orderBy(asc(packFormats.sortOrder));

        for (const row of oddsRows) {
          const list = oddsByParallel.get(row.parallelId) ?? [];
          list.push({
            packFormatName: row.packFormatName,
            packFormatSlug: row.packFormatSlug,
            oddsText: row.oddsText,
            oddsDenominator: row.oddsDenominator,
          });
          oddsByParallel.set(row.parallelId, list);
        }
      }

      for (const p of parallelRows) {
        const allOdds = oddsByParallel.get(p.id) ?? [];
        const hobby = allOdds.find((o) => o.packFormatSlug === "hobby");
        const list = parallelsBySubset[p.subsetId] ?? [];
        list.push({
          id: p.id,
          subsetId: p.subsetId,
          name: p.name,
          printRun: p.printRun,
          colorHex: p.colorHex,
          sortOrder: p.sortOrder,
          hobbyOdds: hobby?.oddsText ?? null,
          allOdds,
        });
        parallelsBySubset[p.subsetId] = list;
      }
    }

    const imagesByVariant: Record<string, VariantImageKeys> = {};
    if (setCards.length > 0) {
      const cardIds = setCards.map((c) => c.id);
      const imageRows = await db
        .select({
          cardId: cardVariantImages.cardId,
          parallelId: cardVariantImages.parallelId,
          frontThumbKey: cardVariantImages.frontThumbKey,
          frontImageKey: cardVariantImages.frontImageKey,
          backThumbKey: cardVariantImages.backThumbKey,
          backImageKey: cardVariantImages.backImageKey,
        })
        .from(cardVariantImages)
        .where(inArray(cardVariantImages.cardId, cardIds));

      for (const row of imageRows) {
        if (
          !row.frontThumbKey &&
          !row.frontImageKey &&
          !row.backThumbKey &&
          !row.backImageKey
        ) {
          continue;
        }
        imagesByVariant[`${row.cardId}:${row.parallelId}`] = {
          frontThumbKey: row.frontThumbKey,
          frontImageKey: row.frontImageKey,
          backThumbKey: row.backThumbKey,
          backImageKey: row.backImageKey,
        };
      }
    }

    const cardsWithCover: SetCardItem[] = setCards.map((card) => {
      const subsetParallels = parallelsBySubset[card.subsetId] ?? [];
      let coverImage: VariantImageKeys | null = null;

      const baseParallel = subsetParallels.find(
        (p) => p.name.toLowerCase() === "base"
      );
      if (baseParallel) {
        const baseImg = imagesByVariant[`${card.id}:${baseParallel.id}`];
        if (baseImg && (baseImg.frontImageKey || baseImg.frontThumbKey)) {
          coverImage = baseImg;
        }
      }

      if (!coverImage) {
        for (const par of subsetParallels) {
          const parImg = imagesByVariant[`${card.id}:${par.id}`];
          if (parImg && (parImg.frontImageKey || parImg.frontThumbKey)) {
            coverImage = parImg;
            break;
          }
        }
      }

      return {
        ...card,
        coverImage,
      };
    });

    const ownedByVariant: Record<string, number> = {};
    if (session && setCards.length > 0) {
      const cardIds = setCards.map((c) => c.id);
      const ownedRows = await db
        .select({
          cardId: userCards.cardId,
          parallelId: userCards.parallelId,
        })
        .from(userCards)
        .where(eq(userCards.userId, session.user.id));

      const cardIdSet = new Set(cardIds);
      for (const row of ownedRows) {
        if (!cardIdSet.has(row.cardId)) continue;
        const key = `${row.cardId}:${row.parallelId}`;
        ownedByVariant[key] = (ownedByVariant[key] ?? 0) + 1;
      }
    }

    return {
      set: setRow,
      subsets: setSubsets,
      cards: cardsWithCover,
      parallelsBySubset,
      imagesByVariant,
      ownedByVariant,
    };
  });
