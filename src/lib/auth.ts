import { env } from "cloudflare:workers";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getDb } from "@/db";
import * as schema from "@/db/schema";

export function createAuth() {
  const db = getDb(env.DB);
  const baseURL: string = env.BETTER_AUTH_URL;
  const isLocalDev =
    baseURL.startsWith("http://localhost") ||
    baseURL.startsWith("http://127.0.0.1");
  const googleClientId = env.GOOGLE_CLIENT_ID;
  const googleClientSecret = env.GOOGLE_CLIENT_SECRET;

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: (request) => {
      const origins = new Set<string>([baseURL]);
      if (!isLocalDev) {
        return Array.from(origins);
      }

      origins.add("http://localhost:*");
      origins.add("http://127.0.0.1:*");
      origins.add("http://[::1]:*");

      if (request) {
        try {
          origins.add(new URL(request.url).origin);
        } catch {}

        const forwardedHost = request.headers
          .get("x-forwarded-host")
          ?.split(",")[0]
          ?.trim();
        const host = forwardedHost || request.headers.get("host")?.trim();
        const proto =
          request.headers
            .get("x-forwarded-proto")
            ?.split(",")[0]
            ?.trim() || "http";

        if (host && !host.includes("/") && !host.includes(" ")) {
          origins.add(`${proto}://${host}`);
          if (forwardedHost) {
            origins.add(`https://${forwardedHost}`);
          }
        }
      }

      return Array.from(origins);
    },
    emailAndPassword: {
      enabled: true,
      sendResetPassword: async ({ url }) => {
        if (isLocalDev) {
          console.log(
            JSON.stringify({
              level: "info",
              event: "auth_password_reset_dev",
              url,
            })
          );
          return;
        }
        console.warn(
          JSON.stringify({
            level: "warn",
            event: "auth_password_reset_email_unconfigured",
          })
        );
      },
    },
    ...(googleClientId && googleClientSecret
      ? {
          socialProviders: {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
            },
          },
        }
      : {}),
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
    plugins: [tanstackStartCookies()],
  });
}
