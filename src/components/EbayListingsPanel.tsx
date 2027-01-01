import { ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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

function buildFallbackEbaySearchUrl(query: string): string {
  const url = new URL("https://www.ebay.com/sch/212/i.html");
  url.searchParams.set("_nkw", query);
  return url.toString();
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
  const activeVariantKeyRef = useRef(variantKey);
  const panelRef = useRef<HTMLElement>(null);
  const headerLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    activeVariantKeyRef.current = variantKey;
  }, [variantKey]);

  const result = resultsByKey[variantKey];
  const isLoading = loadingKey === variantKey;

  const statusAnnouncement =
    !result || isLoading
      ? ""
      : result.status === "unconfigured"
        ? "eBay API credentials are not configured in this environment."
        : result.status === "ok"
          ? result.listings.length === 0
            ? "No active eBay listings found."
            : `Found ${result.totalListings.toLocaleString("en-US")} active eBay listings. Lowest ${formatPrice(result.lowestPrice, result.currency)}, median ${formatPrice(result.medianPrice, result.currency)}.`
          : "";

  function restoreFocusIfLost(requestKey: string, hadFocusInside: boolean) {
    if (!hadFocusInside || activeVariantKeyRef.current !== requestKey) return;
    requestAnimationFrame(() => {
      if (
        activeVariantKeyRef.current === requestKey &&
        (!document.activeElement || document.activeElement === document.body)
      ) {
        headerLinkRef.current?.focus();
      }
    });
  }

  async function handleCheckListings() {
    const requestKey = variantKey;
    const hadFocusInside = Boolean(
      panelRef.current?.contains(document.activeElement)
    );
    setLoadingKey(requestKey);
    try {
      const response = await getCardEbayListings({
        data: { cardId, parallelId },
      });
      setResultsByKey((prev) => ({ ...prev, [requestKey]: response }));
      restoreFocusIfLost(requestKey, hadFocusInside);
    } catch {
      const fallbackQuery = `${cardNumber} ${parallelName}`;
      setResultsByKey((prev) => ({
        ...prev,
        [requestKey]: {
          status: "error",
          message: "Could not reach eBay Browse API right now.",
          query: fallbackQuery,
          ebaySearchUrl: buildFallbackEbaySearchUrl(fallbackQuery),
          fetchedAt: Date.now(),
          cached: false,
        },
      }));
      restoreFocusIfLost(requestKey, hadFocusInside);
    } finally {
      setLoadingKey((current) => (current === requestKey ? null : current));
    }
  }

  return (
    <section
      ref={panelRef}
      className="min-w-0 space-y-3 rounded-lg border border-border bg-muted/20 p-3.5"
    >
      <p role="status" aria-live="polite" className="sr-only">
        {statusAnnouncement}
      </p>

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
                <Loader2 className="size-3.5 motion-safe:animate-spin" />
                Checking...
              </>
            ) : (
              "Check eBay listings"
            )}
          </Button>
        ) : (
          <a
            ref={headerLinkRef}
            href={result.ebaySearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-7 items-center gap-1 rounded-sm px-1 text-xs font-medium text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            View on eBay
            <span className="sr-only"> (opens in a new tab)</span>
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
        <p className="text-xs text-muted-foreground">
          eBay API credentials are not configured in this environment.
        </p>
      )}

      {result?.status === "error" && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 text-xs"
        >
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
              <dl className="grid grid-cols-3 gap-2 rounded-md border border-border bg-background p-2.5 text-xs">
                <div>
                  <dt className="text-muted-foreground">Lowest</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                    {formatPrice(result.lowestPrice, result.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Median</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                    {formatPrice(result.medianPrice, result.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Active</dt>
                  <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                    {result.totalListings.toLocaleString("en-US")}
                  </dd>
                </div>
              </dl>

              <ul className="divide-y divide-border overflow-clip rounded-md border border-border bg-background">
                {result.listings.map((listing) => {
                  const isAuctionOnly =
                    listing.buyingOptions.includes("AUCTION") &&
                    !listing.buyingOptions.includes("FIXED_PRICE");

                  return (
                    <li key={listing.itemId}>
                      <a
                        href={listing.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 items-center gap-2.5 p-2.5 text-xs transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      >
                        {listing.imageUrl && (
                          <img
                            src={listing.imageUrl}
                            alt=""
                            width={40}
                            height={40}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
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
                          <span className="sr-only"> (opens in a new tab)</span>
                          <ExternalLink className="size-3.5 text-muted-foreground" />
                        </div>
                      </a>
                    </li>
                  );
                })}
              </ul>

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
