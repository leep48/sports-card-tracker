import { ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CardEbayListingsResult } from "@/lib/types";
import { getCardEbayListings } from "@/server/ebay";

interface EbayListingsPanelProps {
  cardId: string;
  parallelId: string;
  parallelName: string;
  cardNumber: string;
}

function formatPrice(value: number | null, currency: string) {
  if (value === null) return "—";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: value >= 100 ? 0 : 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

export function EbayListingsPanel({
  cardId,
  parallelId,
  parallelName,
  cardNumber,
}: EbayListingsPanelProps) {
  const variantKey = `${cardId}:${parallelId}`;
  const [resultsByKey, setResultsByKey] = useState<
    Record<string, CardEbayListingsResult>
  >({});
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  const result = resultsByKey[variantKey];
  const isLoading = loadingKey === variantKey;

  async function handleCheckListings() {
    const requestKey = variantKey;
    setLoadingKey(requestKey);
    try {
      const response = await getCardEbayListings({
        data: { cardId, parallelId },
      });
      setResultsByKey((prev) => ({ ...prev, [requestKey]: response }));
    } catch {
      const fallbackQuery = `${cardNumber} ${parallelName}`;
      setResultsByKey((prev) => ({
        ...prev,
        [requestKey]: {
          status: "error",
          message: "Could not reach eBay Browse API right now.",
          query: fallbackQuery,
          ebaySearchUrl: `https://www.ebay.com/sch/212/i.html?_nkw=${encodeURIComponent(fallbackQuery)}`,
          fetchedAt: Date.now(),
          cached: false,
        },
      }));
    } finally {
      setLoadingKey((current) => (current === requestKey ? null : current));
    }
  }

  return (
    <section
      aria-label="Active eBay listings"
      className="min-w-0 space-y-3 rounded-lg border border-border bg-muted/20 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Active eBay Listings
          </h3>
          <Badge variant="outline" className="text-[11px] font-normal">
            Asking prices
          </Badge>
        </div>

        {!result ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isLoading}
            onClick={handleCheckListings}
          >
            {isLoading ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Checking...
              </>
            ) : (
              "Check eBay listings"
            )}
          </Button>
        ) : (
          <a
            href={result.ebaySearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            View on eBay
            <ExternalLink className="size-3" />
          </a>
        )}
      </div>

      {!result && !isLoading && (
        <p className="text-xs text-muted-foreground">
          Check live asking prices on eBay for{" "}
          <span className="font-medium text-foreground">{parallelName}</span> (
          <span className="font-mono">{cardNumber}</span>).
        </p>
      )}

      {isLoading && !result && (
        <p className="text-xs text-muted-foreground">
          Querying eBay Browse API...
        </p>
      )}

      {result?.status === "unconfigured" && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            eBay API credentials are not configured in this environment.
          </span>
          <a
            href={result.ebaySearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-2"
          >
            Search on eBay
            <ExternalLink className="size-3" />
          </a>
        </div>
      )}

      {result?.status === "error" && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-destructive">{result.message}</span>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isLoading}
              onClick={handleCheckListings}
            >
              <RefreshCw className="size-3" />
              Try again
            </Button>
          </div>
        </div>
      )}

      {result?.status === "ok" && (
        <div className="min-w-0 space-y-3">
          {result.matchScope === "card" && (
            <p className="text-xs text-muted-foreground">
              No exact &ldquo;{parallelName}&rdquo; matches — showing listings
              for <span className="font-mono text-foreground">{cardNumber}</span>
              .
            </p>
          )}

          {result.listings.length === 0 ? (
            <div className="space-y-1 text-xs text-muted-foreground">
              <p className="break-words">
                No active listings found for{" "}
                <span className="font-mono text-foreground">
                  {result.query}
                </span>
                .
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-background p-2.5 text-xs">
                <div>
                  <div className="text-muted-foreground">Lowest</div>
                  <div className="mt-0.5 text-sm font-semibold tabular-nums">
                    {formatPrice(result.lowestPrice, result.currency)}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Median</div>
                  <div className="mt-0.5 text-sm font-semibold tabular-nums">
                    {formatPrice(result.medianPrice, result.currency)}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">Active</div>
                  <div className="mt-0.5 text-sm font-semibold tabular-nums">
                    {result.totalListings.toLocaleString("en-US")}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-border overflow-hidden rounded-md border border-border bg-background">
                {result.listings.map((listing) => {
                  const isAuctionOnly =
                    listing.buyingOptions.includes("AUCTION") &&
                    !listing.buyingOptions.includes("FIXED_PRICE");

                  return (
                    <a
                      key={listing.itemId}
                      href={listing.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-w-0 items-center gap-2.5 p-2.5 text-xs transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      {listing.imageUrl && (
                        <img
                          src={listing.imageUrl}
                          alt=""
                          loading="lazy"
                          className="size-10 shrink-0 rounded border border-border object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="line-clamp-2 break-words font-medium leading-snug text-foreground">
                          {listing.title}
                        </div>
                        {isAuctionOnly && (
                          <Badge
                            variant="secondary"
                            className="px-1.5 py-0 text-[10px] font-normal"
                          >
                            Auction
                          </Badge>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-foreground">
                        <span>
                          {formatPrice(listing.price, listing.currency)}
                        </span>
                        <ExternalLink className="size-3.5 text-muted-foreground" />
                      </div>
                    </a>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span>
                  eBay Browse API · Active asking prices (not sold comps)
                </span>
                <span className="font-mono">
                  {result.cached ? "Cached" : "Live"}
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
