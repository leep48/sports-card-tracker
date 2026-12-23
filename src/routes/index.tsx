import { createFileRoute, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { sql } from "drizzle-orm";
import { CheckCircle2, XCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getDb } from "@/db";
import { createAuth } from "@/lib/auth";
import { authClient } from "@/lib/auth-client";

const getScaffoldStatus = createServerFn({ method: "GET" }).handler(
  async () => {
    let d1Ok = false;
    try {
      await getDb(env.DB).run(sql`SELECT 1`);
      d1Ok = true;
    } catch {
      d1Ok = false;
    }

    const session = await createAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    return {
      bindings: {
        d1: d1Ok,
        r2: Boolean(env.CARD_PHOTOS),
        kv: Boolean(env.APP_CACHE),
      },
      integrations: {
        googleAuth: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
        ebayApi: Boolean(env.EBAY_CLIENT_ID && env.EBAY_CLIENT_SECRET),
      },
      user: session
        ? {
            name: session.user.name,
            email: session.user.email,
          }
        : null,
    };
  }
);

export const Route = createFileRoute("/")({
  loader: () => getScaffoldStatus(),
  component: HomePage,
});

function StatusRow({ label, ready, detail }: { label: string; ready: boolean; detail: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 py-2.5 last:border-b-0">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{detail}</div>
      </div>
      {ready ? (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="size-4" />
          Ready
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <XCircle className="size-4" />
          Not configured
        </span>
      )}
    </div>
  );
}

function HomePage() {
  const status = Route.useLoaderData();
  const router = useRouter();

  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const result =
        mode === "sign-up"
          ? await authClient.signUp.email({ name, email, password })
          : await authClient.signIn.email({ email, password });

      if (result.error) {
        setError(result.error.message ?? "Authentication failed.");
        return;
      }

      setPassword("");
      await router.invalidate();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setError(null);
    setSubmitting(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: "/",
      });
    } catch {
      setError("Could not start Google sign-in.");
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    setError(null);
    setSubmitting(true);
    try {
      await authClient.signOut();
      await router.invalidate();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center gap-6 px-6 py-12">
      <header className="space-y-2">
        <div className="inline-flex items-center rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
          TanStack Start · Cloudflare Workers
        </div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Sports Card Tracker
        </h1>
        <p className="text-sm text-muted-foreground">
          Minimal `v2-cloudflare` stack scaffold verified locally with D1, R2,
          KV, Better Auth, Tailwind CSS v4, and shadcn/ui.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Stack Status</CardTitle>
            <CardDescription>
              Local Cloudflare bindings and optional integrations.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <StatusRow
              label="Cloudflare D1 (DB)"
              ready={status.bindings.d1}
              detail="SQLite database via Drizzle ORM"
            />
            <StatusRow
              label="Cloudflare R2 (CARD_PHOTOS)"
              ready={status.bindings.r2}
              detail="Object storage for front/back photos"
            />
            <StatusRow
              label="Cloudflare KV (APP_CACHE)"
              ready={status.bindings.kv}
              detail="Caches eBay OAuth access token"
            />
            <StatusRow
              label="eBay Browse API"
              ready={status.integrations.ebayApi}
              detail="Active asking-price lookup helper"
            />
            <StatusRow
              label="Google OAuth"
              ready={status.integrations.googleAuth}
              detail="Set GOOGLE_CLIENT_ID / SECRET in .dev.vars"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Auth Test</CardTitle>
            <CardDescription>
              Better Auth backed directly by local D1.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {status.user ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                  <div className="font-medium">{status.user.name}</div>
                  <div className="text-muted-foreground">
                    {status.user.email}
                  </div>
                </div>
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={submitting}
                  onClick={handleSignOut}
                >
                  Sign out
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={mode === "sign-in" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => {
                      setMode("sign-in");
                      setError(null);
                    }}
                  >
                    Sign in
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={mode === "sign-up" ? "default" : "outline"}
                    className="flex-1"
                    onClick={() => {
                      setMode("sign-up");
                      setError(null);
                    }}
                  >
                    Create account
                  </Button>
                </div>

                <form className="space-y-3" onSubmit={handleSubmit}>
                  {mode === "sign-up" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Collector"
                      />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                    />
                  </div>
                  {error && (
                    <p className="text-xs text-destructive" role="alert">
                      {error}
                    </p>
                  )}
                  <Button className="w-full" type="submit" disabled={submitting}>
                    {mode === "sign-up" ? "Create account" : "Sign in"}
                  </Button>
                </form>

                <div className="space-y-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={submitting || !status.integrations.googleAuth}
                    onClick={handleGoogleSignIn}
                  >
                    Continue with Google
                  </Button>
                  {!status.integrations.googleAuth && (
                    <p className="text-center text-xs text-muted-foreground">
                      Add Google OAuth credentials to `.dev.vars` to enable.
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
