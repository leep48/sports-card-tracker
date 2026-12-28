import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useAuthModal } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listSets } from "@/server/catalog";

export const Route = createFileRoute("/sets/")({
  loader: () => listSets(),
  head: () => ({
    meta: [
      { title: "Sets — Sports Card Tracker" },
      {
        name: "description",
        content:
          "Browse tracked sports card sets, rookie checklists, parallels, and Topps pack odds.",
      },
    ],
  }),
  component: SetsIndexPage,
});

function SetsIndexPage() {
  const sets = Route.useLoaderData();
  const { authState } = useAuthModal();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Sets</h1>
        <p className="text-sm text-muted-foreground">
          Choose a set to browse tracked rookie cards, parallels, and pack odds.
        </p>
      </div>

      {sets.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No sets have been seeded yet. Run{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
              npm run db:seed:local
            </code>{" "}
            to load 2026-27 Topps NBA Flagship.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sets.map((set) => (
            <Link
              key={set.id}
              to="/sets/$slug"
              params={{ slug: set.slug }}
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Card className="h-full transition-colors group-hover:border-primary/60">
                <CardHeader className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary">{set.season}</Badge>
                    <Badge variant="outline">{set.sport}</Badge>
                    <Badge variant="outline">{set.manufacturer}</Badge>
                  </div>
                  <CardTitle className="text-lg">{set.name}</CardTitle>
                  <CardDescription>
                    {set.cardCount} {set.cardCount === 1 ? "card" : "cards"} ·{" "}
                    {set.subsetCount}{" "}
                    {set.subsetCount === 1 ? "subset" : "subsets"}
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto flex items-center justify-between border-t border-border/60 pt-4 text-sm">
                  <span className="text-muted-foreground tabular-nums">
                    {authState.user
                      ? `${set.ownedCount} owned`
                      : "Browse checklist"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-foreground group-hover:translate-x-0.5 transition-transform">
                    Open
                    <ArrowRight className="size-4" />
                  </span>
                </CardFooter>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
