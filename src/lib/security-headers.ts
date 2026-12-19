export function contentSecurityPolicy(nonce: string, options: { checkout: boolean; development: boolean }) {
  const checkout = options.checkout ? " https://checkout.razorpay.com https://api.razorpay.com https://cdn.razorpay.com" : "";
  return [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + checkout + (options.development ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'" + checkout,
    "img-src 'self' data: blob:" + checkout,
    "font-src 'self' data:",
    "connect-src 'self'" + checkout + (options.development ? " ws: wss:" : ""),
    "media-src 'self' blob:",
    "frame-src " + (options.checkout ? "https://api.razorpay.com https://checkout.razorpay.com" : "'none'"),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'" + (options.checkout ? " https://api.razorpay.com https://checkout.razorpay.com" : ""),
    "frame-ancestors 'none'",
    "report-uri /api/security/csp-report",
  ].join("; ");
}

export const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];
