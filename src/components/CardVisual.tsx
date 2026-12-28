import { RotateCw } from "lucide-react";
import { useState } from "react";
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
  frontImageKey: string | null;
  backImageKey: string | null;
  parallelName?: string;
  printRun?: number | null;
  colorHex?: string;
  allowFlip?: boolean;
  className?: string;
}

export function CardVisual({
  playerName,
  team,
  cardNumber,
  subsetName,
  subsetCategory,
  isRookie,
  frontImageKey,
  backImageKey,
  parallelName,
  printRun,
  colorHex = "#71717A",
  allowFlip = false,
  className,
}: CardVisualProps) {
  const [side, setSide] = useState<"front" | "back">("front");
  const activeKey = side === "back" && backImageKey ? backImageKey : frontImageKey;
  const canFlip = allowFlip && Boolean(frontImageKey && backImageKey);

  const printRunLabel =
    printRun === 1 ? "1/1" : printRun ? `/${printRun}` : null;

  if (activeKey) {
    return (
      <div
        className={cn(
          "relative aspect-[5/7] w-full overflow-hidden rounded-xl border border-border bg-muted shadow-sm",
          className
        )}
        style={{
          borderColor: colorHex,
        }}
      >
        <img
          src={`/api/images/${activeKey}`}
          alt={`${playerName} ${cardNumber} (${side})`}
          width={500}
          height={700}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
        {parallelName && (
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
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
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur hover:bg-background"
          >
            <RotateCw className="size-3" />
            {side === "front" ? "Back" : "Front"}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex aspect-[5/7] w-full flex-col justify-between overflow-hidden rounded-xl border-2 bg-card p-3.5 shadow-sm transition-colors",
        className
      )}
      style={{
        borderColor: colorHex,
        backgroundImage: `linear-gradient(155deg, color-mix(in srgb, ${colorHex} 14%, transparent) 0%, transparent 48%, color-mix(in srgb, ${colorHex} 10%, transparent) 100%)`,
      }}
    >
      {/* Top stripe / metadata */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {isRookie && (
            <Badge className="px-1.5 py-0 text-[10px] font-semibold tracking-wider uppercase">
              RC
            </Badge>
          )}
          <Badge
            variant="outline"
            className="bg-background/80 px-1.5 py-0 text-[10px] uppercase tracking-wider"
          >
            {subsetCategory}
          </Badge>
        </div>
        <span className="font-mono text-[11px] font-semibold text-muted-foreground">
          {cardNumber}
        </span>
      </div>

      {/* Center relic swatch motif */}
      <div className="my-auto flex flex-col items-center justify-center py-4 text-center">
        <div
          className="flex h-16 w-20 items-center justify-center rounded-md border border-dashed bg-background/70 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground"
          style={{
            borderColor: colorHex,
          }}
        >
          {subsetCategory === "relic" ? "Relic" : "Card"}
        </div>
        <div className="mt-3 text-[11px] font-medium text-muted-foreground line-clamp-2">
          {subsetName}
        </div>
      </div>

      {/* Bottom nameplate */}
      <div className="space-y-1.5 border-t border-border/70 pt-2.5">
        <div>
          <div className="text-sm font-semibold leading-tight tracking-tight text-foreground">
            {playerName}
          </div>
          <div className="text-xs text-muted-foreground truncate">{team}</div>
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
