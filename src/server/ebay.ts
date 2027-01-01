import { env } from "cloudflare:workers";
import { createServerFn } from "@tanstack/react-start";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { cards, parallels, players, sets, subsets } from "@/db/schema";
import {
  buildEbaySearchUrl,
  isEbayConfigured,
  searchActiveListings,
} from "@/lib/ebay";
import type { CardEbayListingsOk, CardEbayListingsResult } from "@/lib/types";

const LISTINGS_CACHE_PREFIX = "ebay:listings:v1:";
const CACHE_TTL_WITH_HITS_SECONDS = 1800; // 30 minutes
const CACHE_TTL_EMPTY_SECONDS = 300; // 5 minutes
const BROWSE_LIMIT = 25;
const MAX_RETURNED_LISTINGS = 5;

function computeMedian(sortedPrices: number[]): number | null {
  const n = sortedPrices.length;
  if (n === 0) return null;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) return sortedPrices[mid];
  return (sortedPrices[mid - 1] + sortedPrices[mid]) / 2;
}

export const getCardEbayListings = createServerFn({ method: "GET" })
  .validator((input: { cardId: string; parallelId: string }) => {
    const cardId =
      typeof input?.cardId === "string" ? input.cardId.trim() : "";
    const parallelId =
      typeof input?.parallelId === "string" ? input.parallelId.trim() : "";
    if (!cardId || !parallelId) {
      throw new Error("A valid cardId and parallelId are required.");
    }
    return { cardId, parallelId };
  })
  .handler(async ({ data }): Promise<CardEbayListingsResult> => {
    const db = getDb(env.DB);

    const [cardRow] = await db
      .select({
        id: cards.id,
        subsetId: cards.subsetId,
        cardNumber: cards.cardNumber,
        season: sets.season,
        manufacturer: sets.manufacturer,
        subsetName: subsets.name,
        playerName: players.name,
      })
      .from(cards)
      .innerJoin(sets, eq(cards.setId, sets.id))
      .innerJoin(subsets, eq(cards.subsetId, subsets.id))
      .innerJoin(players, eq(cards.playerId, players.id))
      .where(eq(cards.id, data.cardId))
      .limit(1);

    const [parallelRow] = await db
      .select({
        id: parallels.id,
        subsetId: parallels.subsetId,
        name: parallels.name,
      })
      .from(parallels)
      .where(eq(parallels.id, data.parallelId))
      .limit(1);

    if (!cardRow || !parallelRow || parallelRow.subsetId !== cardRow.subsetId) {
      throw new Error("Card variant not found.");
    }

    const isBase = parallelRow.name.trim().toLowerCase() === "base";
    const cardQuery = `${cardRow.season} ${cardRow.manufacturer} ${cardRow.playerName} ${cardRow.cardNumber}`;
    const primaryQuery = isBase
      ? cardQuery
      : `${cardQuery} ${parallelRow.name}`;
    const broadCardQuery = `${cardRow.manufacturer} ${cardRow.playerName} ${cardRow.cardNumber}`;

    if (!isEbayConfigured()) {
      return {
        status: "unconfigured",
        query: primaryQuery,
        ebaySearchUrl: buildEbaySearchUrl(primaryQuery),
        fetchedAt: Date.now(),
        cached: false,
      };
    }

    const cacheKey = `${LISTINGS_CACHE_PREFIX}${data.cardId}:${data.parallelId}`;
    const cached = await env.APP_CACHE.get<CardEbayListingsOk>(
      cacheKey,
      "json"
    );
    if (cached && cached.status === "ok") {
      return { ...cached, cached: true };
    }

    try {
      let usedQuery = primaryQuery;
      let matchScope: "variant" | "card" = "variant";
      let result = await searchActiveListings(primaryQuery, {
        limit: BROWSE_LIMIT,
        categoryIds: "212",
      });

      if (result.listings.length === 0 && !isBase) {
        usedQuery = cardQuery;
        matchScope = "card";
        result = await searchActiveListings(cardQuery, {
          limit: BROWSE_LIMIT,
          categoryIds: "212",
        });
      }

      if (result.listings.length === 0) {
        usedQuery = broadCardQuery;
        matchScope = "card";
        result = await searchActiveListings(broadCardQuery, {
          limit: BROWSE_LIMIT,
          categoryIds: "212",
        });
      }

      const usdListings = result.listings.filter(
        (listing) => listing.currency === "USD"
      );
      const priced = usdListings.length > 0 ? usdListings : result.listings;
      const currency = priced[0]?.currency ?? "USD";
      const sortedPrices = priced
        .map((listing) => listing.price)
        .sort((a, b) => a - b);

      const lowestPrice = sortedPrices.length > 0 ? sortedPrices[0] : null;
      const highestPrice =
        sortedPrices.length > 0
          ? sortedPrices[sortedPrices.length - 1]
          : null;
      const medianPrice = computeMedian(sortedPrices);

      const payload: CardEbayListingsOk = {
        status: "ok",
        query: usedQuery,
        matchScope,
        ebaySearchUrl: buildEbaySearchUrl(usedQuery),
        totalListings: Math.max(result.total, result.listings.length),
        sampleSize: priced.length,
        currency,
        lowestPrice,
        medianPrice,
        highestPrice,
        listings: result.listings.slice(0, MAX_RETURNED_LISTINGS),
        fetchedAt: Date.now(),
        cached: false,
      };

      await env.APP_CACHE.put(cacheKey, JSON.stringify(payload), {
        expirationTtl:
          payload.listings.length > 0
            ? CACHE_TTL_WITH_HITS_SECONDS
            : CACHE_TTL_EMPTY_SECONDS,
      });

      return payload;
    } catch (err) {
      console.error(
        "eBay Browse lookup failed:",
        err instanceof Error ? err.message : "unknown error"
      );
      return {
        status: "error",
        message: "Could not reach eBay Browse API right now.",
        query: primaryQuery,
        ebaySearchUrl: buildEbaySearchUrl(primaryQuery),
        fetchedAt: Date.now(),
        cached: false,
      };
    }
  });
