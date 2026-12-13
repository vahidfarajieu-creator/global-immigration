import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const isProd = process.env.APP_ENV === "production";
  return {
    rules: isProd ? [{ userAgent: "*", allow: "/", disallow: ["/api/", "/*/design-system", "/*/status"] }] : [{ userAgent: "*", disallow: "/" }],
    sitemap: `${base}/sitemap.xml`,
  };
}
