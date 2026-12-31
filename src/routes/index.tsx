import { createFileRoute } from "@tanstack/react-router";
import { useAuthModal } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getHomepageSummary } from "@/server/collection";

export const Route = createFileRoute("/")({
  loader: () => getHomepageSummary(),
  head: () => ({
    meta: [
      { title: "Sports Card Tracker — 2026-27 Topps NBA Flagship" },
      {
        name: "description",
        content:
          "Browse 2026-27 Topps NBA Flagship rookie checklists, parallel print runs, and pack odds across all 14 formats, and track your raw card collection.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const summary = Route.useLoaderData();
  const { openAuthModal } = useAuthModal();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 py-6 sm:py-12">
      <section className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Track your sports card collection
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
          Browse rookie checklists, inspect parallel print runs and pack odds
          across all 14 Topps formats, and keep your raw cards organized in one
          clean place.
        </p>

        {!summary.user && (
          <div className="pt-2">
            <Button
              type="button"
              size="lg"
              onClick={() => openAuthModal({ googleCallbackURL: "/" })}
            >
              Sign in
            </Button>
          </div>
        )}
      </section>

      {summary.user && (
        <Card className="max-w-md">
          <CardHeader className="pb-2">
            <CardDescription>Welcome back, {summary.user.name}</CardDescription>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Cards Owned
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-semibold tracking-tight tabular-nums">
              {summary.ownedCount}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
