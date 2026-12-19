import { boundedBody } from "@/server/payment-http";

// Deliberately discard URLs, script samples, IPs and user content. Log only allowlisted directives.
const directives = new Set(["script-src", "script-src-elem", "script-src-attr", "style-src", "style-src-elem", "style-src-attr",
  "frame-src", "frame-ancestors", "connect-src", "img-src", "font-src", "object-src", "base-uri", "form-action", "worker-src", "media-src", "default-src"]);
let windowStart = 0;
let count = 0;
export async function POST(request: Request) {
  try {
    const raw = await boundedBody(request, 16_384);
    const parsed = JSON.parse(new TextDecoder().decode(raw));
    const directive = parsed?.["csp-report"]?.["effective-directive"];
    if (typeof directive === "string" && directives.has(directive)) {
      const current = Math.floor(Date.now() / 60_000);
      if (current !== windowStart) { windowStart = current; count = 0; }
      if (count < 20) { count++; console.warn("Eventyra CSP violation: " + directive); }
    }
  } catch { /* Untrusted reports are discarded. */ }
  return new Response(null, { status: 204 });
}
