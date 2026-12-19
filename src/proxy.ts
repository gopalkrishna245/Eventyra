import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "@/lib/security-headers";

export function proxy(request: NextRequest) {
  const nonce = randomBytes(18).toString("base64");
  const production = process.env.VERCEL_ENV === "production";
  const checkout = process.env.PAYMENTS_ENABLED === "true" && !production;
  const csp = contentSecurityPolicy(nonce, {
    checkout,
    development: process.env.NODE_ENV === "development",
  });
  const headers = new Headers(request.headers);
  // Next derives its rendering nonce from this request header.
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(process.env.CSP_REPORT_ONLY === "true" && !production ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", csp);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  if (checkout) response.headers.set("Permissions-Policy", 'camera=(self), microphone=(), geolocation=(), payment=(self "https://api.razorpay.com" "https://checkout.razorpay.com")');
  return response;
}

export const config = { matcher: ["/((?!api/|_next/static|_next/image|images/|favicon.ico|robots.txt).*)"] };
