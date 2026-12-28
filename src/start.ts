import { createMiddleware, createStart } from "@tanstack/react-start";

const securityHeadersMiddleware = createMiddleware({ type: "request" }).server(
  async ({ request, next }) => {
    const result = await next();
    const headers = new Headers(result.response.headers);

    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("X-Frame-Options", "DENY");
    headers.set("Content-Security-Policy", "frame-ancestors 'none'");
    headers.set(
      "Permissions-Policy",
      "camera=(), geolocation=(), microphone=()"
    );
    headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");

    const url = new URL(request.url);
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    if (url.protocol === "https:" || forwardedProto === "https") {
      headers.set(
        "Strict-Transport-Security",
        "max-age=300; includeSubDomains"
      );
    }

    return {
      ...result,
      response: new Response(result.response.body, {
        status: result.response.status,
        statusText: result.response.statusText,
        headers,
      }),
    };
  }
);

export const startInstance = createStart(() => ({
  requestMiddleware: [securityHeadersMiddleware],
}));
