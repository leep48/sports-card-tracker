import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "sports-card-tracker",
    entrypoint: "@tanstack/react-start/server-entry",
    compatibilityDate: "2026-12-23",
    compatibilityFlags: ["nodejs_compat"],
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
    env: {
      DB: bindings.d1({
        name: "sports-card-tracker-db",
        id: "ab5c45a0-2e61-4690-9cc2-a7157c808e47",
      }),
      CARD_PHOTOS: bindings.r2({
        name: "sports-card-tracker-photos",
      }),
      APP_CACHE: bindings.kv({
        id: "12df417412764ebe9799e08a144cb80f",
      }),
      BETTER_AUTH_URL: bindings.text("http://localhost:3000"),
      BETTER_AUTH_SECRET: bindings.secret(),
      // Switch back to bindings.secret() when enabling Google OAuth in production
      GOOGLE_CLIENT_ID: bindings.text(""),
      GOOGLE_CLIENT_SECRET: bindings.text(""),
      EBAY_CLIENT_ID: bindings.secret(),
      EBAY_CLIENT_SECRET: bindings.secret(),
    },
  },
});
