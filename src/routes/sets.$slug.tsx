import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Check, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useAuthModal } from "@/components/AppShell";
import { CardVisual } from "@/components/CardVisual";
import { EbayListingsPanel } from "@/components/EbayListingsPanel";
import { ParallelOddsList } from "@/components/ParallelOddsList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ParallelWithOdds, SetCardItem, SubsetCategory } from "@/lib/types";
import { getSetDetail } from "@/server/catalog";
import { addCardToCollection } from "@/server/collection";

export const Route = createFileRoute("/sets/$slug")({
  loader: ({ params }) => getSetDetail({ data: { slug: params.slug } }),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData
          ? `${loaderData.set.name} — Sports Card Tracker`
          : "Set Not Found — Sports Card Tracker",
      },
      {
        name: "description",
        content: loaderData
          ? `Browse ${loaderData.set.name} rookie cards, parallel print runs, and pack odds across all 14 Topps formats.`
          : "Browse tracked sports card sets and rookie checklists.",
      },
    ],
  }),
  component: SetDetailPage,
});

function formatPrintRun(printRun: number | null) {
  if (printRun === 1) return "1/1";
  if (printRun) return `/${printRun}`;
  return null;
}

function SetDetailPage() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const { authState, openAuthModal } = useAuthModal();

  const [query, setQuery] = useState("");
  const [subsetFilter, setSubsetFilter] = useState<string>("all");
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [previewParallelId, setPreviewParallelId] = useState<string | null>(
    null
  );
  const [addingParallelId, setAddingParallelId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const selectedCard: SetCardItem | null = useMemo(() => {
    if (!data || !selectedCardId) return null;
    return data.cards.find((c) => c.id === selectedCardId) ?? null;
  }, [data, selectedCardId]);

  const selectedCardParallels: ParallelWithOdds[] = useMemo(() => {
    if (!data || !selectedCard) return [];
    return data.parallelsBySubset[selectedCard.subsetId] ?? [];
  }, [data, selectedCard]);

  const previewParallel = useMemo(() => {
    if (selectedCardParallels.length === 0) return null;
    return (
      selectedCardParallels.find((p) => p.id === previewParallelId) ??
      selectedCardParallels[0]
    );
  }, [selectedCardParallels, previewParallelId]);

  const previewImage = useMemo(() => {
    if (!data || !selectedCard || !previewParallel) return null;
    return data.imagesByVariant[`${selectedCard.id}:${previewParallel.id}`] ?? null;
  }, [data, selectedCard, previewParallel]);

  const filteredCards = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.cards.filter((card) => {
      if (subsetFilter !== "all" && card.subsetId !== subsetFilter) {
        return false;
      }
      if (!q) return true;
      return (
        card.playerName.toLowerCase().includes(q) ||
        card.team.toLowerCase().includes(q) ||
        card.cardNumber.toLowerCase().includes(q) ||
        card.subsetName.toLowerCase().includes(q)
      );
    });
  }, [data, query, subsetFilter]);

  if (!data) {
    return (
      <div className="space-y-4 py-12 text-center">
        <h1 className="text-2xl font-semibold">Set not found</h1>
        <p className="text-sm text-muted-foreground">
          That set does not exist in the catalog yet.
        </p>
        <Button asChild variant="outline">
          <Link to="/sets">Back to Sets</Link>
        </Button>
      </div>
    );
  }

  function ownedCountForCard(cardId: string) {
    if (!data) return 0;
    let total = 0;
    for (const [key, count] of Object.entries(data.ownedByVariant)) {
      if (key.startsWith(`${cardId}:`)) {
        total += count;
      }
    }
    return total;
  }

  async function performAdd(card: SetCardItem, parallel: ParallelWithOdds) {
    setAddingParallelId(parallel.id);
    setFeedback(null);
    try {
      await addCardToCollection({
        data: { cardId: card.id, parallelId: parallel.id },
      });
      await router.invalidate();
      setFeedback(`Added ${card.playerName} (${parallel.name}) to My Collection.`);
    } finally {
      setAddingParallelId(null);
    }
  }

  function handleAddClick(card: SetCardItem, parallel: ParallelWithOdds) {
    if (authState.user) {
      void performAdd(card, parallel);
      return;
    }

    openAuthModal({
      title: "Sign in to add cards",
      description: `Sign in with email & password to automatically add ${card.playerName} (${parallel.name}) to your collection, or continue with Google to return to this set.`,
      googleCallbackURL: `/sets/${data!.set.slug}`,
      onSuccess: async () => {
        await performAdd(card, parallel);
      },
    });
  }

  const categories = Array.from(
    new Set(data.subsets.map((s) => s.category))
  ) as SubsetCategory[];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          to="/sets"
          activeOptions={{ exact: true }}
          className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" />
          Back to Sets
        </Link>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary">{data.set.season}</Badge>
              <Badge variant="outline">{data.set.manufacturer}</Badge>
              <Badge variant="outline">{data.set.sport}</Badge>
              {categories.map((cat) => (
                <Badge key={cat} variant="outline" className="capitalize">
                  {cat}
                </Badge>
              ))}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {data.set.name}
            </h1>
          </div>
          <div className="text-sm text-muted-foreground tabular-nums">
            {filteredCards.length} of {data.cards.length} cards
          </div>
        </div>
      </div>

      {/* Filters */}
      <search
        aria-label="Filter set cards"
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="set-card-search"
            name="cardSearch"
            type="search"
            aria-label="Search player, team, or card number"
            enterKeyHint="search"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search player, team, card #..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={subsetFilter === "all" ? "default" : "outline"}
            onClick={() => setSubsetFilter("all")}
          >
            All subsets
          </Button>
          {data.subsets.map((subset) => (
            <Button
              key={subset.id}
              type="button"
              size="sm"
              variant={subsetFilter === subset.id ? "default" : "outline"}
              onClick={() => setSubsetFilter(subset.id)}
            >
              {subset.name}
            </Button>
          ))}
        </div>
      </search>

      {/* Card Grid */}
      {filteredCards.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          No cards match your search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {filteredCards.map((card, index) => {
            const totalOwned = ownedCountForCard(card.id);
            const parallelCount = (data.parallelsBySubset[card.subsetId] ?? [])
              .length;

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  setSelectedCardId(card.id);
                  setPreviewParallelId(null);
                  setFeedback(null);
                }}
                className="group flex flex-col gap-2 rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <CardVisual
                  playerName={card.playerName}
                  team={card.team}
                  cardNumber={card.cardNumber}
                  subsetName={card.subsetName}
                  subsetCategory={card.subsetCategory}
                  isRookie={card.isRookie}
                  frontThumbKey={card.coverImage?.frontThumbKey ?? null}
                  frontImageKey={card.coverImage?.frontImageKey ?? null}
                  backThumbKey={card.coverImage?.backThumbKey ?? null}
                  backImageKey={card.coverImage?.backImageKey ?? null}
                  loadingPriority={
                    index === 0 ? "lcp" : index < 4 ? "eager" : "lazy"
                  }
                  className="transition-transform group-hover:-translate-y-0.5"
                />
                <div className="space-y-0.5 px-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium group-hover:underline">
                      {card.playerName}
                    </span>
                    {authState.user && totalOwned > 0 && (
                      <Badge
                        variant="secondary"
                        className="shrink-0 font-mono text-xs"
                      >
                        ×{totalOwned}
                      </Badge>
                    )}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {card.subsetName} · {card.cardNumber}
                  </div>
                  <div className="text-xs font-medium text-muted-foreground">
                    View {parallelCount} parallels →
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Card & Parallels Dialog */}
      <Dialog
        open={Boolean(selectedCard)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedCardId(null);
            setPreviewParallelId(null);
            setFeedback(null);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain p-4 sm:max-w-3xl sm:p-6">
          {selectedCard && (
            <div className="min-w-0 space-y-5">
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span>{selectedCard.playerName}</span>
                  <Badge variant="outline" className="font-mono">
                    {selectedCard.cardNumber}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  {selectedCard.subsetName} · {selectedCard.team} ·{" "}
                  {data.set.name}
                </DialogDescription>
              </DialogHeader>

              {feedback && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/60 px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <Check className="size-3.5 text-emerald-600" />
                    {feedback}
                  </span>
                  <Link
                    to="/collection"
                    className="shrink-0 font-medium underline underline-offset-2"
                  >
                    View Collection
                  </Link>
                </div>
              )}

              <div className="grid gap-6 md:grid-cols-[200px_minmax(0,1fr)]">
                <div className="mx-auto w-full max-w-[200px]">
                  <CardVisual
                    playerName={selectedCard.playerName}
                    team={selectedCard.team}
                    cardNumber={selectedCard.cardNumber}
                    subsetName={selectedCard.subsetName}
                    subsetCategory={selectedCard.subsetCategory}
                    isRookie={selectedCard.isRookie}
                    frontThumbKey={previewImage?.frontThumbKey ?? null}
                    frontImageKey={previewImage?.frontImageKey ?? null}
                    backThumbKey={previewImage?.backThumbKey ?? null}
                    backImageKey={previewImage?.backImageKey ?? null}
                    parallelName={previewParallel?.name}
                    printRun={previewParallel?.printRun}
                    colorHex={previewParallel?.colorHex}
                    loadingPriority="eager"
                    sizes="200px"
                    allowFlip
                    allowLightbox
                  />
                </div>

                <div className="min-w-0 space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Parallels ({selectedCardParallels.length})
                  </h3>
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {selectedCardParallels.map((parallel) => {
                      const variantKey = `${selectedCard.id}:${parallel.id}`;
                      const owned = data.ownedByVariant[variantKey] ?? 0;
                      const printRunLabel = formatPrintRun(parallel.printRun);
                      const isAdding = addingParallelId === parallel.id;
                      const isSelected = previewParallel?.id === parallel.id;

                      return (
                        <li
                          key={parallel.id}
                          className={`space-y-1.5 p-3 transition-colors hover:bg-muted/30 ${
                            isSelected ? "bg-muted/40" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => setPreviewParallelId(parallel.id)}
                              className="flex min-w-0 flex-1 flex-wrap items-center gap-2 rounded-sm py-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <span
                                className="size-2.5 shrink-0 rounded-full border border-border/50"
                                style={{ backgroundColor: parallel.colorHex }}
                              />
                              <span className="text-sm font-medium">
                                {parallel.name}
                              </span>
                              {printRunLabel && (
                                <Badge
                                  variant="secondary"
                                  className="font-mono text-xs"
                                >
                                  {printRunLabel}
                                </Badge>
                              )}
                              {authState.user && owned > 0 && (
                                <Badge className="font-mono text-xs">
                                  ×{owned}
                                </Badge>
                              )}
                            </button>

                            <Button
                              type="button"
                              size="sm"
                              disabled={isAdding}
                              aria-label={`Add ${selectedCard.playerName} ${parallel.name}`}
                              onClick={() =>
                                handleAddClick(selectedCard, parallel)
                              }
                            >
                              <Plus className="size-3.5" />
                              {isAdding ? "Adding..." : "Add"}
                            </Button>
                          </div>

                          <ParallelOddsList
                            hobbyOdds={parallel.hobbyOdds}
                            allOdds={parallel.allOdds}
                            contextLabel={parallel.name}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              {previewParallel && (
                <EbayListingsPanel
                  cardId={selectedCard.id}
                  parallelId={previewParallel.id}
                  parallelName={previewParallel.name}
                  cardNumber={selectedCard.cardNumber}
                />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
