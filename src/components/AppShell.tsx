import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { Layers, LogOut, User } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AuthForm } from "@/components/AuthForm";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import type { AuthState } from "@/lib/types";
import { cn } from "@/lib/utils";

interface AuthModalOptions {
  title?: string;
  description?: string;
  googleCallbackURL?: string;
  initialMode?: "sign-in" | "sign-up";
  onSuccess?: () => Promise<void> | void;
}

interface AuthModalContextValue {
  openAuthModal: (options?: AuthModalOptions) => void;
  authState: AuthState;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function useAuthModal() {
  const ctx = useContext(AuthModalContext);
  if (!ctx) {
    throw new Error("useAuthModal must be used inside AppShell.");
  }
  return ctx;
}

interface AppShellProps {
  authState: AuthState;
  children: ReactNode;
}

const NAV_LINKS = [
  { to: "/", label: "Homepage", shortLabel: "Home", matchExact: true },
  { to: "/sets", label: "Sets", shortLabel: "Sets", matchExact: false },
  {
    to: "/collection",
    label: "My Collection",
    shortLabel: "Collection",
    matchExact: false,
  },
] as const;

export function AppShell({ authState, children }: AppShellProps) {
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [modalOptions, setModalOptions] = useState<AuthModalOptions>({});
  const onSuccessRef = useRef<AuthModalOptions["onSuccess"]>(undefined);
  const [signingOut, setSigningOut] = useState(false);

  const openAuthModal = useCallback((options: AuthModalOptions = {}) => {
    onSuccessRef.current = options.onSuccess;
    setModalOptions(options);
    setModalOpen(true);
  }, []);

  async function handleAuthenticated() {
    const callback = onSuccessRef.current;
    onSuccessRef.current = undefined;
    setModalOpen(false);
    await router.invalidate();
    if (callback) {
      await callback();
      await router.invalidate();
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      await router.invalidate();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <AuthModalContext.Provider value={{ openAuthModal, authState }}>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md focus:ring-2 focus:ring-ring"
        >
          Skip to main content
        </a>
        <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 sm:gap-6">
              <Link
                to="/"
                className="flex shrink-0 items-center gap-2 rounded-md text-sm font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <Layers className="size-4" />
                </span>
                <span className="sr-only sm:not-sr-only">Sports Card Tracker</span>
              </Link>

              <nav
                className="flex items-center gap-0.5 sm:gap-1"
                aria-label="Primary navigation"
              >
                {NAV_LINKS.map((link) => {
                  const isActive = link.matchExact
                    ? pathname === link.to
                    : pathname === link.to ||
                      pathname.startsWith(`${link.to}/`);
                  return (
                    <Link
                      key={link.to}
                      to={link.to}
                      className={cn(
                        "whitespace-nowrap rounded-md px-2 py-2 text-xs font-medium transition-colors sm:px-2.5 sm:py-1.5 sm:text-sm",
                        isActive
                          ? "bg-secondary text-foreground"
                          : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                      )}
                    >
                      {link.shortLabel === link.label ? (
                        link.label
                      ) : (
                        <>
                          <span className="sm:hidden">{link.shortLabel}</span>
                          <span className="hidden sm:inline">{link.label}</span>
                        </>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {authState.user ? (
                <>
                  <span className="hidden items-center gap-1.5 text-xs text-muted-foreground md:inline-flex">
                    <User className="size-3.5" />
                    <span className="max-w-[140px] truncate font-medium text-foreground">
                      {authState.user.name}
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={signingOut}
                    onClick={handleSignOut}
                  >
                    <LogOut className="size-3.5" />
                    <span>Sign out</span>
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    openAuthModal({
                      googleCallbackURL: pathname,
                    })
                  }
                >
                  Sign in
                </Button>
              )}
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"
        >
          {children}
        </main>

        <footer className="border-t border-border/60 px-4 py-5 text-center text-xs text-muted-foreground">
          2026-27 Topps NBA Flagship MVP · Cloudflare Workers, D1 &amp; R2
        </footer>
      </div>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>
              {modalOptions.title ?? "Sign in to Sports Card Tracker"}
            </DialogTitle>
            <DialogDescription>
              {modalOptions.description ??
                "Use email and password or Google to track your collection."}
            </DialogDescription>
          </DialogHeader>
          <AuthForm
            googleAuthConfigured={authState.googleAuthConfigured}
            googleCallbackURL={modalOptions.googleCallbackURL ?? pathname}
            initialMode={modalOptions.initialMode}
            onAuthenticated={handleAuthenticated}
          />
        </DialogContent>
      </Dialog>
    </AuthModalContext.Provider>
  );
}
