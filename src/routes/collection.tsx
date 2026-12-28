import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { LayoutGrid, Minus, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useAuthModal } from "@/components/AppShell";
import { AuthForm } from "@/components/AuthForm";
import { CardVisual } from "@/components/CardVisual";
import { ParallelOddsList } from "@/components/ParallelOddsList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { CollectionItem } from "@/lib/types";
import {
  addCardToCollection,
  getMyCollection,
  removeAllCopiesFromCollection,
  removeOneCopyFromCollection,
} from "@/server/collection";

export const Route = createFileRoute("/collection")({
  loader: () => getMyCollection(),
  head: () => ({
    meta: [
      { title: "My Collection — Sports Card Tracker" },
      {
        name: "description",
        content:
          "Manage your raw sports cards, track duplicate copies, and inspect parallel pack odds.",
      },
    ],
  }),
  component: CollectionPage,
});

function formatPrintRun(printRun: number | null) {
  if (printRun === 1) return "1/1";
  if (printRun) return `/${printRun}`;
  return null;
}

function CollectionPage() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const { authState } = useAuthModal();

  const [query, setQuery] = useState("");
  const [parallelFilter, setParallelFilter] = useState<string>("all");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const parallelNames = useMemo(() => {
    return Array.from(new Set(data.items.map((item) => item.parallelName)));
  }, [data.items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.items.filter((item) => {
      if (parallelFilter !== "all" && item.parallelName !== parallelFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.playerName.toLowerCase().includes(q) ||
        item.team.toLowerCase().includes(q) ||
        item.cardNumber.toLowerCase().includes(q) ||
        item.subsetName.toLowerCase().includes(q) ||
        item.parallelName.toLowerCase().includes(q)
      );
    });
  }, [data.items, query, parallelFilter]);

  const selectedItem: CollectionItem | null = useMemo(() => {
    if (!selectedKey) return null;
    return data.items.find((item) => item.key === selectedKey) ?? null;
  }, [data.items, selectedKey]);

  // Inline Sign-In Gate when logged out
  if (!data.authenticated) {
    return (
      <div className="mx-auto flex max-w-md flex-col justify-center py-8 sm:py-14">
        <Card>
          <CardHeader className="text-center">
            <h1
              data-slot="card-title"
              className="text-xl leading-none font-semibold"
            >
              Sign in to view your collection
            </h1>
            <CardDescription>
              Create a free account with email and password or sign in with
              Google to start tracking your cards.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AuthForm
              googleAuthConfigured={authState.googleAuthConfigured}
              googleCallbackURL="/collection"
              onAuthenticated={() => router.invalidate()}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  async function handleAddOne(item: CollectionItem) {
    setBusyKey(item.key);
    try {
      await addCardToCollection({
        data: { cardId: item.cardId, parallelId: item.parallelId },
      });
      await router.invalidate();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRemoveOne(item: CollectionItem) {
    setBusyKey(item.key);
    try {
      await removeOneCopyFromCollection({
        data: { cardId: item.cardId, parallelId: item.parallelId },
      });
      await router.invalidate();
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRemoveAll(item: CollectionItem) {
    setBusyKey(item.key);
    try {
      await removeAllCopiesFromCollection({
        data: { cardId: item.cardId, parallelId: item.parallelId },
      });
      setSelectedKey(null);
      await router.invalidate();
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            My Collection
          </h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            <span className="font-semibold text-foreground">
              {data.totalCopies}
            </span>{" "}
            {data.totalCopies === 1 ? "card owned" : "cards owned"}
            {data.items.length > 0 && (
              <>
                {" "}
                · {data.items.length}{" "}
                {data.items.length === 1 ? "unique variant" : "unique variants"}
              </>
            )}
          </p>
        </div>

        <Button asChild>
          <Link to="/sets">
            <LayoutGrid className="size-4" />
            Browse Sets
          </Link>
        </Button>
      </div>

      {/* Filters (only when user owns cards) */}
      {data.items.length > 0 && (
        <search
          aria-label="Filter owned cards"
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="collection-card-search"
              name="collectionSearch"
              type="search"
              aria-label="Search owned cards by player, parallel, or card number"
              enterKeyHint="search"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="none"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search player, parallel, card #..."
              className="pl-9"
            />
          </div>

          {parallelNames.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={parallelFilter === "all" ? "default" : "outline"}
                onClick={() => setParallelFilter("all")}
              >
                All parallels
              </Button>
              {parallelNames.map((name) => (
                <Button
                  key={name}
                  type="button"
                  size="sm"
                  variant={parallelFilter === name ? "default" : "outline"}
                  onClick={() => setParallelFilter(name)}
                >
                  {name}
                </Button>
              ))}
            </div>
          )}
        </search>
      )}

      {/* Empty State or Card Grid */}
      {data.items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
            <h2 className="text-lg font-medium">Your collection is empty</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Head over to 2026-27 Topps NBA Flagship to browse rookie cards and
              add your first card.
            </p>
            <Button asChild className="mt-2">
              <Link to="/sets/$slug" params={{ slug: "2026-27-nba-flagship" }}>
                Browse 2026-27 NBA Flagship
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
          No owned cards match your search or parallel filter.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {filteredItems.map((item, index) => {
            const busy = busyKey === item.key;
            const printRunLabel = formatPrintRun(item.printRun);

            return (
              <div key={item.key} className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedKey(item.key)}
                  className="group relative rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <CardVisual
                    playerName={item.playerName}
                    team={item.team}
                    cardNumber={item.cardNumber}
                    subsetName={item.subsetName}
                    subsetCategory={item.subsetCategory}
                    isRookie={item.isRookie}
                    frontThumbKey={item.frontThumbKey}
                    frontImageKey={item.frontImageKey}
                    backThumbKey={item.backThumbKey}
                    backImageKey={item.backImageKey}
                    parallelName={item.parallelName}
                    printRun={item.printRun}
                    colorHex={item.colorHex}
                    loadingPriority={
                      index === 0 ? "lcp" : index < 4 ? "eager" : "lazy"
                    }
                    className="transition-transform group-hover:-translate-y-0.5"
                  />
                  <Badge className="absolute right-2 top-2 font-mono shadow-sm">
                    ×{item.quantity}
                  </Badge>
                </button>

                <div className="flex items-start justify-between gap-2 px-0.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">
                      {item.playerName}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {item.parallelName}
                      {printRunLabel ? ` · ${printRunLabel}` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-7"
                      disabled={busy}
                      aria-label={`Remove one ${item.playerName} ${item.parallelName}`}
                      onClick={() => handleRemoveOne(item)}
                    >
                      <Minus className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="size-7"
                      disabled={busy}
                      aria-label={`Add one ${item.playerName} ${item.parallelName}`}
                      onClick={() => handleAddOne(item)}
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Owned Card Detail Dialog */}
      <Dialog
        open={Boolean(selectedItem)}
        onOpenChange={(open) => {
          if (!open) setSelectedKey(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          {selectedItem && (
            <div className="space-y-5">
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span>{selectedItem.playerName}</span>
                  <Badge variant="outline" className="font-mono">
                    {selectedItem.cardNumber}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  {selectedItem.subsetName} · {selectedItem.team} ·{" "}
                  {selectedItem.setName}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-6 sm:grid-cols-[190px_minmax(0,1fr)]">
                <div className="mx-auto w-full max-w-[190px]">
                  <CardVisual
                    playerName={selectedItem.playerName}
                    team={selectedItem.team}
                    cardNumber={selectedItem.cardNumber}
                    subsetName={selectedItem.subsetName}
                    subsetCategory={selectedItem.subsetCategory}
                    isRookie={selectedItem.isRookie}
                    frontThumbKey={selectedItem.frontThumbKey}
                    frontImageKey={selectedItem.frontImageKey}
                    backThumbKey={selectedItem.backThumbKey}
                    backImageKey={selectedItem.backImageKey}
                    parallelName={selectedItem.parallelName}
                    printRun={selectedItem.printRun}
                    colorHex={selectedItem.colorHex}
                    loadingPriority="eager"
                    sizes="190px"
                    allowFlip
                    allowLightbox
                  />
                </div>

                <div className="flex flex-col gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="size-2.5 rounded-full border border-border/50"
                        style={{ backgroundColor: selectedItem.colorHex }}
                      />
                      <span className="text-sm font-medium">
                        {selectedItem.parallelName}
                      </span>
                      {formatPrintRun(selectedItem.printRun) && (
                        <Badge variant="secondary" className="font-mono">
                          {formatPrintRun(selectedItem.printRun)}
                        </Badge>
                      )}
                      <Badge variant="outline">Raw</Badge>
                    </div>
                    <ParallelOddsList
                      hobbyOdds={selectedItem.hobbyOdds}
                      allOdds={selectedItem.allOdds}
                      contextLabel={selectedItem.parallelName}
                      defaultExpanded
                    />
                  </div>

                  <div className="mt-auto space-y-3 border-t border-border pt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">
                        Copies owned
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="size-8"
                          disabled={busyKey === selectedItem.key}
                          aria-label={`Remove one ${selectedItem.playerName} ${selectedItem.parallelName}`}
                          onClick={() => handleRemoveOne(selectedItem)}
                        >
                          <Minus className="size-3.5" />
                        </Button>
                        <span className="min-w-[2ch] text-center font-mono text-sm font-semibold tabular-nums">
                          {selectedItem.quantity}
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="size-8"
                          disabled={busyKey === selectedItem.key}
                          aria-label={`Add one ${selectedItem.playerName} ${selectedItem.parallelName}`}
                          onClick={() => handleAddOne(selectedItem)}
                        >
                          <Plus className="size-3.5" />
                        </Button>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="w-full"
                      disabled={busyKey === selectedItem.key}
                      onClick={() => handleRemoveAll(selectedItem)}
                    >
                      <Trash2 className="size-3.5" />
                      Remove all copies
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
