import { RotateCw, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface CardLightboxProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  playerName: string;
  cardNumber: string;
  parallelName?: string;
  printRun?: number | null;
  frontImageKey: string | null;
  backImageKey: string | null;
  side: "front" | "back";
  onSideChange: (side: "front" | "back") => void;
}

function formatPrintRun(printRun?: number | null) {
  if (printRun === 1) return "1/1";
  if (printRun) return `/${printRun}`;
  return null;
}

export function CardLightbox({
  open,
  onOpenChange,
  playerName,
  cardNumber,
  parallelName,
  printRun,
  frontImageKey,
  backImageKey,
  side,
  onSideChange,
}: CardLightboxProps) {
  const canFlip = Boolean(frontImageKey && backImageKey);
  const activeKey =
    side === "back" && backImageKey ? backImageKey : frontImageKey;
  const printRunLabel = formatPrintRun(printRun);

  if (!activeKey) {
    return null;
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-xs data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          data-slot="card-lightbox"
          className="fixed left-1/2 top-1/2 z-[60] flex max-h-[94vh] w-fit max-w-[94vw] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="flex w-full min-w-[min(280px,90vw)] items-center justify-between gap-4 rounded-full bg-background/95 px-4 py-2 text-foreground shadow-lg backdrop-blur">
            <DialogPrimitive.Title className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium">
              <span className="truncate font-semibold">{playerName}</span>
              <span className="font-mono text-xs text-muted-foreground">
                {cardNumber}
              </span>
              {parallelName && (
                <Badge variant="secondary" className="text-xs">
                  {parallelName}
                </Badge>
              )}
              {printRunLabel && (
                <Badge variant="outline" className="font-mono text-xs">
                  {printRunLabel}
                </Badge>
              )}
              <span className="text-xs text-muted-foreground capitalize">
                ({side})
              </span>
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Full-screen inspection view of {playerName} {cardNumber}. Press
              Escape or click outside to return.
            </DialogPrimitive.Description>

            <div className="flex shrink-0 items-center gap-1.5">
              {canFlip && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onSideChange(side === "front" ? "back" : "front")
                  }
                >
                  <RotateCw className="size-3.5" />
                  <span>{side === "front" ? "Show Back" : "Show Front"}</span>
                </Button>
              )}
              <DialogPrimitive.Close asChild>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  aria-label="Close full-screen card view"
                >
                  <X className="size-4" />
                </Button>
              </DialogPrimitive.Close>
            </div>
          </div>

          <img
            src={`/api/images/${activeKey}`}
            alt={`${playerName} ${cardNumber} (${side})`}
            decoding="async"
            className="h-auto max-h-[82vh] w-auto max-w-[92vw] rounded-xl object-contain shadow-2xl"
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
