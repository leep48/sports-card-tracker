import { createFileRoute } from "@tanstack/react-router";
import { getCardPhoto } from "@/lib/r2";

const VALID_KEY_PATTERN = /^catalog\/[a-zA-Z0-9/_.-]+$/;

export const Route = createFileRoute("/api/images/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const rawKey = url.pathname.slice("/api/images/".length);
        let key: string;
        try {
          key = decodeURIComponent(rawKey);
        } catch {
          return new Response("Invalid image key", { status: 400 });
        }

        if (
          !VALID_KEY_PATTERN.test(key) ||
          key.includes("..") ||
          key.includes("\\") ||
          key.includes("//")
        ) {
          return new Response("Invalid image key", { status: 400 });
        }

        const object = await getCardPhoto(key);
        if (!object) {
          return new Response("Image not found", { status: 404 });
        }

        const headers = new Headers();
        headers.set(
          "Content-Type",
          object.httpMetadata?.contentType ?? "application/octet-stream"
        );
        headers.set("X-Content-Type-Options", "nosniff");
        headers.set(
          "Cache-Control",
          "public, max-age=86400, stale-while-revalidate=604800"
        );
        if (object.httpEtag) {
          headers.set("ETag", object.httpEtag);
          const ifNoneMatch = request.headers.get("if-none-match");
          if (ifNoneMatch) {
            const normalize = (tag: string) =>
              tag.trim().replace(/^W\//i, "");
            const target = normalize(object.httpEtag);
            const matches = ifNoneMatch
              .split(",")
              .some((part) => normalize(part) === target || part.trim() === "*");
            if (matches) {
              await object.body?.cancel();
              return new Response(null, { status: 304, headers });
            }
          }
        }

        return new Response(object.body, { headers });
      },
    },
  },
});
