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
      // Local-first placeholder UUID v4 — replace when provisioning remote Cloudflare resources
      DB: bindings.d1({
        name: "sports-card-tracker-db",
        id: "00000000-0000-4000-8000-000000000000",
      }),
      CARD_PHOTOS: bindings.r2({
        name: "sports-card-tracker-photos",
      }),
      APP_CACHE: bindings.kv({
        id: "00000000-0000-0000-0000-000000000000",
      }),
      BETTER_AUTH_URL: bindings.text("http://localhost:3000"),
      BETTER_AUTH_SECRET: bindings.secret(),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      EBAY_CLIENT_ID: bindings.secret(),
      EBAY_CLIENT_SECRET: bindings.secret(),
    },
  },
});
