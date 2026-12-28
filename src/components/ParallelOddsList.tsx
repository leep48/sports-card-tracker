import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import type { PackOddsEntry } from "@/lib/types";

interface ParallelOddsListProps {
  hobbyOdds: string | null;
  allOdds: PackOddsEntry[];
  contextLabel?: string;
  defaultExpanded?: boolean;
}

export function ParallelOddsList({
  hobbyOdds,
  allOdds,
  contextLabel,
  defaultExpanded = false,
}: ParallelOddsListProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (allOdds.length === 0) {
    return (
      <span className="text-xs text-muted-foreground">No odds published</span>
    );
  }

  const primaryLabel = hobbyOdds
    ? `Hobby ${hobbyOdds}`
    : `${allOdds[0].packFormatName} ${allOdds[0].oddsText}`;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="font-mono">{primaryLabel}</span>
        {allOdds.length > 1 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={
              contextLabel
                ? `${expanded ? "Hide" : "Show"} all ${allOdds.length} pack odds for ${contextLabel}`
                : undefined
            }
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-0.5 rounded-sm font-medium text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {expanded ? (
              <>
                Hide odds
                <ChevronUp className="size-3.5" />
              </>
            ) : (
              <>
                All {allOdds.length} packs
                <ChevronDown className="size-3.5" />
              </>
            )}
          </button>
        )}
      </div>

      {expanded && (
        <div className="grid gap-1.5 rounded-lg border border-border bg-muted/40 p-2.5 text-xs sm:grid-cols-2">
          {allOdds.map((entry) => (
            <div
              key={entry.packFormatSlug}
              className="flex items-center justify-between gap-2 rounded px-1.5 py-0.5"
            >
              <span className="truncate text-muted-foreground">
                {entry.packFormatName}
              </span>
              <span className="shrink-0 font-mono font-medium text-foreground">
                {entry.oddsText}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
