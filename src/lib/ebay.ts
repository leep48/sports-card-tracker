import { env } from "cloudflare:workers";
import type { EbayListingItem } from "@/lib/types";

const TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token";
const SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search";
const TOKEN_CACHE_KEY = "ebay:oauth_token";
const REQUEST_TIMEOUT_MS = 8000;

export function isEbayConfigured(): boolean {
  return Boolean(
    env.EBAY_CLIENT_ID?.trim() && env.EBAY_CLIENT_SECRET?.trim()
  );
}

export function buildEbaySearchUrl(query: string): string {
  const url = new URL("https://www.ebay.com/sch/212/i.html");
  url.searchParams.set("_nkw", query);
  return url.toString();
}

function normalizeHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "http:") {
      parsed.protocol = "https:";
    }
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

async function getAccessToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    const cached = await env.APP_CACHE.get(TOKEN_CACHE_KEY);
    if (cached) {
      return cached;
    }
  }

  const clientId = env.EBAY_CLIENT_ID;
  const clientSecret = env.EBAY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing EBAY_CLIENT_ID / EBAY_CLIENT_SECRET environment variables."
    );
  }

  const credentials = btoa(`${clientId}:${clientSecret}`);

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: "https://api.ebay.com/oauth/api_scope",
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`eBay OAuth token request failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) {
    throw new Error("eBay OAuth response did not include an access_token.");
  }

  const expiresInSeconds = data.expires_in ?? 0;
  // Refresh a little early to avoid edge-of-expiry failures.
  // Workers KV requires expirationTtl >= 60.
  const ttl = Math.max(60, expiresInSeconds - 60);
  await env.APP_CACHE.put(TOKEN_CACHE_KEY, data.access_token, {
    expirationTtl: ttl,
  });

  return data.access_token;
}

export interface EbaySearchOptions {
  limit?: number;
  categoryIds?: string;
}

export interface EbaySearchResult {
  total: number;
  listings: EbayListingItem[];
}

function parseListingSummary(item: unknown): EbayListingItem | null {
  const summary = item as Record<string, unknown>;
  const safeUrl = normalizeHttpsUrl(summary.itemWebUrl);
  if (!safeUrl) return null;

  const price = (summary.price ?? summary.currentBidPrice) as
    | { value?: string; currency?: string }
    | undefined;
  const value = price?.value ? Number(price.value) : NaN;
  if (!Number.isFinite(value) || value <= 0) return null;

  const thumbnailImages = summary.thumbnailImages as
    | Array<{ imageUrl?: unknown }>
    | undefined;
  const image = summary.image as { imageUrl?: unknown } | undefined;
  const candidateImageUrl =
    thumbnailImages?.[0]?.imageUrl ?? image?.imageUrl;

  const buyingOptions = Array.isArray(summary.buyingOptions)
    ? summary.buyingOptions.filter(
        (opt): opt is string => typeof opt === "string"
      )
    : [];

  return {
    itemId: String(summary.itemId ?? safeUrl),
    title: String(summary.title ?? ""),
    price: value,
    currency: price?.currency ?? "USD",
    url: safeUrl,
    imageUrl: normalizeHttpsUrl(candidateImageUrl) ?? undefined,
    buyingOptions,
  };
}

// Searches active eBay listings via the Browse API. Note: this returns
// current asking prices, not completed/sold prices — the Marketplace
// Insights API (true sold data) is restricted and unavailable to
// independent developers as of this writing.
export async function searchActiveListings(
  query: string,
  { limit = 25, categoryIds = "212" }: EbaySearchOptions = {}
): Promise<EbaySearchResult> {
  const url = new URL(SEARCH_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(limit));
  if (categoryIds) {
    url.searchParams.set("category_ids", categoryIds); // Default: Sports Trading Cards
  }

  const doSearch = (token: string) =>
    fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

  let token = await getAccessToken();
  let response = await doSearch(token);

  if (response.status === 401) {
    await env.APP_CACHE.delete(TOKEN_CACHE_KEY);
    token = await getAccessToken(true);
    response = await doSearch(token);
  }

  if (!response.ok) {
    throw new Error(`eBay Browse search failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    total?: unknown;
    itemSummaries?: unknown[];
  };
  const itemSummaries = Array.isArray(data.itemSummaries)
    ? data.itemSummaries
    : [];

  const listings = itemSummaries
    .map(parseListingSummary)
    .filter((comp): comp is EbayListingItem => comp !== null);

  const rawTotal = typeof data.total === "number" ? data.total : NaN;
  const total =
    Number.isFinite(rawTotal) && rawTotal >= 0
      ? rawTotal
      : itemSummaries.length;

  return { total, listings };
}
