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
          "Browse Topps checklists, inspect parallel odds, check active eBay listings, and organize your raw card collection.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const summary = Route.useLoaderData();
  const { openAuthModal } = useAuthModal();
  const isSignedIn = Boolean(summary.user);

  return (
    <div className="md:pt-12 md:pb-4">
      <div
        className={`flex flex-col md:flex-row md:items-center md:justify-between md:gap-8 lg:gap-16 ${
          isSignedIn ? "gap-4" : "gap-[22px]"
        }`}
      >
        {/* Left column: Hero copy + Desktop CTA or Signed-in summary */}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-4 md:gap-6">
          <section className="flex w-full flex-col items-start gap-3 px-2 sm:px-0 md:gap-4">
            <h1 className="text-[28px] leading-[32px] font-semibold tracking-[-0.65px] text-foreground md:text-[36px] md:leading-[40px] md:tracking-[-0.9px]">
              Track your sports card collection
            </h1>
            <p className="max-w-[576px] text-base leading-[22px] text-muted-foreground md:leading-[26px]">
              Browse Topps checklists, inspect parallel odds, check active eBay
              listings, and organize your raw card collection.
            </p>

            {!isSignedIn && (
              <div className="hidden pt-2 md:block">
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
            <div className="w-full px-2 sm:px-0 md:max-w-[448px]">
              <Card className="w-full gap-1 py-3 shadow-none md:gap-2 md:py-6">
                <CardHeader className="gap-1.5">
                  <CardDescription className="text-sm leading-5">
                    Welcome back, {summary.user.name}
                  </CardDescription>
                  <CardTitle className="text-sm leading-5 font-medium text-muted-foreground">
                    Cards Owned
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl leading-10 font-semibold tracking-[-0.9px] tabular-nums">
                    {summary.ownedCount}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>

        {/* Mobile card showcase (full-bleed right-edge crop, zero horizontal overflow) */}
        {isSignedIn ? (
          <div className="relative -mx-4 h-[428px] w-[calc(100%+2rem)] overflow-hidden sm:-mx-6 sm:w-[calc(100%+3rem)] md:hidden">
            <div className="pointer-events-none absolute inset-0 [perspective:900px]">
              <div className="absolute top-0 right-[-16px] aspect-[300/422] h-[426px] w-[302.71px] [transform:translateZ(4.16px)_rotateX(12deg)_rotateY(-14deg)]">
                <img
                  src="/images/hero-card.webp"
                  alt="AJ Dybantsa 2026-27 Topps Rookie Photo Shoot Autograph card"
                  width={303}
                  height={426}
                  fetchPriority="high"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="relative -mx-4 h-[496px] w-[calc(100%+2rem)] overflow-hidden sm:-mx-6 sm:w-[calc(100%+3rem)] md:hidden">
            <div className="pointer-events-none absolute inset-0 [perspective:900px]">
              <div className="absolute top-0 right-[-25.68px] aspect-[300/422] h-[493.51px] w-[350.68px] [transform:translateZ(4.16px)_rotateX(12deg)_rotateY(-14deg)]">
                <img
                  src="/images/hero-card.webp"
                  alt="AJ Dybantsa 2026-27 Topps Rookie Photo Shoot Autograph card"
                  width={351}
                  height={494}
                  fetchPriority="high"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
            <div className="absolute top-[148px] left-[22px] z-10 rounded-[10px] bg-background p-[2px]">
              <Button
                type="button"
                onClick={() => openAuthModal({ googleCallbackURL: "/" })}
                className="h-12 w-[104px] rounded-lg px-6 text-sm font-medium"
              >
                Sign in
              </Button>
            </div>
          </div>
        )}

        {/* Desktop card showcase */}
        <div className="relative hidden h-[420px] w-[300px] shrink-0 [perspective:900px] md:block lg:h-[480px] lg:w-[360px]">
          <div className="absolute top-[24px] left-[18px] aspect-[300/422] h-[372px] w-[264px] [transform:rotateX(12deg)_rotateY(-14deg)] lg:top-[29px] lg:left-[30px] lg:h-[422px] lg:w-[300px]">
            <img
              src="/images/hero-card.webp"
              alt="AJ Dybantsa 2026-27 Topps Rookie Photo Shoot Autograph card"
              width={300}
              height={422}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
