import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    // No third-party origins: fonts and assets are self-hosted so the site works on Iranian networks.
    value: "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://payment.zarinpal.com https://sandbox.zarinpal.com",
  },
];

const config: NextConfig = {
  output: "standalone", // self-hosted Node server / Docker on the Iranian host
  poweredByHeader: false,
  // Document uploads go through server actions; 20 MB files plus form overhead.
  experimental: { serverActions: { bodySizeLimit: "21mb" } },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Document downloads: never rendered as a page, so the browser gets a fully sandboxed policy.
      { source: "/:locale/files/:id", headers: [{ key: "Content-Security-Policy", value: "sandbox; default-src 'none'" }] },
    ];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(config);
