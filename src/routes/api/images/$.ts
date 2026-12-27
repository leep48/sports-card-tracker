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
        headers.set("Cache-Control", "public, max-age=3600");
        if (object.httpEtag) {
          headers.set("ETag", object.httpEtag);
        }

        return new Response(object.body, { headers });
      },
    },
  },
});
