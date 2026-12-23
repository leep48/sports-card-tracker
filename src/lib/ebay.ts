import { env } from "cloudflare:workers";

const TOKEN_URL = "https://api.ebay.com/identity/v1/oauth2/token";
const SEARCH_URL = "https://api.ebay.com/buy/browse/v1/item_summary/search";
const TOKEN_CACHE_KEY = "ebay:oauth_token";

async function getAccessToken(): Promise<string> {
  const cached = await env.APP_CACHE.get(TOKEN_CACHE_KEY);
  if (cached) {
    return cached;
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

export interface EbayListing {
  title: string;
  price: number;
  currency: string;
  url: string;
  imageUrl?: string;
}

export interface EbaySearchOptions {
  limit?: number;
  categoryIds?: string;
}

// Searches active eBay listings via the Browse API. Note: this returns
// current asking prices, not completed/sold prices — the Marketplace
// Insights API (true sold data) is restricted and unavailable to
// independent developers as of this writing.
export async function searchActiveListings(
  query: string,
  { limit = 50, categoryIds = "212" }: EbaySearchOptions = {}
): Promise<EbayListing[]> {
  const token = await getAccessToken();

  const url = new URL(SEARCH_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", String(limit));
  if (categoryIds) {
    url.searchParams.set("category_ids", categoryIds); // Default: Sports Trading Cards
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
    },
  });

  if (!response.ok) {
    throw new Error(`eBay Browse search failed: ${response.status}`);
  }

  const data = (await response.json()) as { itemSummaries?: unknown[] };
  const itemSummaries = data.itemSummaries ?? [];

  return itemSummaries
    .map((item): EbayListing | null => {
      const summary = item as Record<string, unknown>;
      const price = summary.price as
        | { value?: string; currency?: string }
        | undefined;
      const value = price?.value ? Number(price.value) : NaN;
      if (Number.isNaN(value)) return null;

      const image = summary.image as { imageUrl?: string } | undefined;

      return {
        title: String(summary.title ?? ""),
        price: value,
        currency: price?.currency ?? "USD",
        url: String(summary.itemWebUrl ?? ""),
        imageUrl: image?.imageUrl,
      };
    })
    .filter((comp): comp is EbayListing => comp !== null);
}
