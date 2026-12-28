import { Maximize2, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { CardLightbox } from "@/components/CardLightbox";
import { Badge } from "@/components/ui/badge";
import type { SubsetCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CardVisualProps {
  playerName: string;
  team: string;
  cardNumber: string;
  subsetName: string;
  subsetCategory: SubsetCategory;
  isRookie: boolean;
  frontThumbKey?: string | null;
  frontImageKey: string | null;
  backThumbKey?: string | null;
  backImageKey: string | null;
  parallelName?: string;
  printRun?: number | null;
  colorHex?: string;
  allowFlip?: boolean;
  allowLightbox?: boolean;
  loadingPriority?: "lcp" | "eager" | "lazy";
  sizes?: string;
  className?: string;
}

const DEFAULT_SIZES =
  "(max-width: 640px) 46vw, (max-width: 768px) 30vw, 240px";

export function CardVisual({
  playerName,
  team,
  cardNumber,
  subsetName,
  subsetCategory,
  isRookie,
  frontThumbKey = null,
  frontImageKey,
  backThumbKey = null,
  backImageKey,
  parallelName,
  printRun,
  colorHex = "#71717A",
  allowFlip = false,
  allowLightbox = false,
  loadingPriority = "lazy",
  sizes = DEFAULT_SIZES,
  className,
}: CardVisualProps) {
  const [side, setSide] = useState<"front" | "back">("front");
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const hasFront = Boolean(frontImageKey || frontThumbKey);
  const hasBack = Boolean(backImageKey || backThumbKey);
  const canFlip = allowFlip && hasFront && hasBack;

  // Reset side to front if the active parallel changes to one without a back scan
  useEffect(() => {
    if (!hasBack && side === "back") {
      setSide("front");
    }
  }, [hasBack, side]);

  const activeThumbKey =
    side === "back" && hasBack ? backThumbKey : frontThumbKey;
  const activeFullKey =
    side === "back" && hasBack
      ? (backImageKey ?? backThumbKey)
      : (frontImageKey ?? frontThumbKey);
  const activeSrcKey = activeThumbKey ?? activeFullKey;

  const srcSet =
    activeThumbKey && activeFullKey && activeThumbKey !== activeFullKey
      ? `/api/images/${activeThumbKey} 400w, /api/images/${activeFullKey} 1000w`
      : undefined;

  const printRunLabel =
    printRun === 1 ? "1/1" : printRun ? `/${printRun}` : null;

  if (activeSrcKey && activeFullKey) {
    const imgElement = (
      <img
        src={`/api/images/${activeSrcKey}`}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={`${playerName} ${cardNumber} (${side})`}
        width={500}
        height={700}
        loading={loadingPriority === "lazy" ? "lazy" : undefined}
        fetchPriority={loadingPriority === "lcp" ? "high" : undefined}
        decoding="async"
        className="h-full w-full object-contain"
      />
    );

    return (
      <>
        <div
          className={cn(
            "relative aspect-[5/7] w-full overflow-hidden rounded-xl border border-border bg-muted shadow-sm",
            className
          )}
          style={{
            borderColor: colorHex,
          }}
        >
          {allowLightbox ? (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={`Inspect ${playerName} ${cardNumber} full screen`}
              className="group/zoom relative block h-full w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              {imgElement}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-2 top-2 inline-flex size-7 items-center justify-center rounded-full bg-background/85 text-foreground opacity-0 shadow-sm backdrop-blur transition-opacity group-hover/zoom:opacity-100 group-focus-visible/zoom:opacity-100"
              >
                <Maximize2 className="size-3.5" />
              </span>
            </button>
          ) : (
            imgElement
          )}

          {parallelName && (
            <div className="pointer-events-none absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: colorHex }}
                />
                <span className="truncate">{parallelName}</span>
              </span>
              {printRunLabel && (
                <Badge variant="secondary" className="font-mono shadow-sm">
                  {printRunLabel}
                </Badge>
              )}
            </div>
          )}

          {canFlip && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSide((prev) => (prev === "front" ? "back" : "front"));
              }}
              className="absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RotateCw className="size-3" />
              {side === "front" ? "Back" : "Front"}
            </button>
          )}
        </div>

        {allowLightbox && (
          <CardLightbox
            open={lightboxOpen}
            onOpenChange={setLightboxOpen}
            playerName={playerName}
            cardNumber={cardNumber}
            parallelName={parallelName}
            printRun={printRun}
            frontImageKey={frontImageKey ?? frontThumbKey ?? null}
            backImageKey={backImageKey ?? backThumbKey ?? null}
            side={side}
            onSideChange={setSide}
          />
        )}
      </>
    );
  }

  return (
    <div
      className={cn(
        "relative flex aspect-[5/7] w-full flex-col justify-between overflow-hidden rounded-xl border-2 bg-card p-2.5 shadow-sm transition-colors sm:p-3.5",
        className
      )}
      style={{
        borderColor: colorHex,
        backgroundImage: `linear-gradient(155deg, color-mix(in srgb, ${colorHex} 14%, transparent) 0%, transparent 48%, color-mix(in srgb, ${colorHex} 10%, transparent) 100%)`,
      }}
    >
      {/* Top stripe / metadata */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex flex-wrap items-center gap-1">
          {isRookie && (
            <Badge className="px-1 py-0 text-[9px] font-semibold tracking-wider uppercase sm:px-1.5 sm:text-[10px]">
              RC
            </Badge>
          )}
          <Badge
            variant="outline"
            className="bg-background/80 px-1 py-0 text-[9px] uppercase tracking-wider sm:px-1.5 sm:text-[10px]"
          >
            {subsetCategory}
          </Badge>
        </div>
        <span className="shrink-0 whitespace-nowrap font-mono text-[10px] font-semibold text-muted-foreground sm:text-[11px]">
          {cardNumber}
        </span>
      </div>

      {/* Center relic swatch motif */}
      <div className="my-auto flex flex-col items-center justify-center py-1 text-center sm:py-3">
        <div
          className="flex h-10 w-14 items-center justify-center rounded-md border border-dashed bg-background/70 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground sm:h-16 sm:w-20 sm:text-[10px]"
          style={{
            borderColor: colorHex,
          }}
        >
          {subsetCategory === "relic" ? "Relic" : "Card"}
        </div>
        <div className="mt-1.5 line-clamp-2 text-[10px] font-medium leading-tight text-muted-foreground sm:mt-3 sm:text-[11px]">
          {subsetName}
        </div>
      </div>

      {/* Bottom nameplate */}
      <div className="space-y-1 border-t border-border/70 pt-1.5 sm:space-y-1.5 sm:pt-2.5">
        <div>
          <div className="truncate text-xs font-semibold leading-tight tracking-tight text-foreground sm:text-sm">
            {playerName}
          </div>
          <div className="truncate text-[11px] text-muted-foreground sm:text-xs">
            {team}
          </div>
        </div>
        {(parallelName || printRunLabel) && (
          <div className="flex items-center justify-between gap-1.5 pt-0.5">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-foreground">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: colorHex }}
              />
              <span className="truncate">{parallelName ?? "Base"}</span>
            </span>
            {printRunLabel && (
              <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                {printRunLabel}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
