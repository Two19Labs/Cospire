import type { NextConfig } from "next";

// Sent on every response. The audit found none of these present, which left the
// sign-in page embeddable in a frame on any site.
const securityHeaders = [
  // Clickjacking: `frame-ancestors` is the modern rule and X-Frame-Options is
  // kept for older browsers. The other three stop injected markup from moving
  // relative links, posting a form elsewhere or loading a plugin, and nothing in
  // the app uses any of them. No `script-src`: Next.js inline scripts need a
  // per-request nonce, which would make every page dynamic.
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "X-Frame-Options", value: "DENY" },

  // Stops a browser second-guessing a declared Content-Type, which is how a
  // served file gets treated as script.
  { key: "X-Content-Type-Options", value: "nosniff" },

  // Keeps full URLs, which will carry attempt and submission ids, out of the
  // Referer header on cross-origin requests.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },

  // Nothing in this product records from a camera or microphone (Annexure B), so
  // both are denied everywhere and an injected script cannot use them either.
  // The one exception is below: a check without recording, agreed on 30 Dec 2026.
  { key: "Permissions-Policy", value: "camera=(), microphone=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The set-up check before a proctored mock shows the student their own
      // camera picture. Later rules win. A header belongs to the document that
      // was loaded, so the page is reached by a full page load.
      {
        source: "/student/mocks/:id/check",
        headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(self)" }],
      },
    ];
  },
};

export default nextConfig;
