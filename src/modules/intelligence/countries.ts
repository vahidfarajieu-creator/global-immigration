import { and, asc, eq } from "drizzle-orm";
import { authorities, countries, immigrationRoutes, routeVersions } from "@/db/schema";
import type { DbLike } from "@/modules/identity/types";

export async function listCountries(db: DbLike) {
  return db
    .select({
      isoCode: countries.isoCode,
      region: countries.region,
      verificationStatus: countries.verificationStatus,
      lastReviewedAt: countries.lastReviewedAt,
      adviceEnabled: countries.adviceEnabled,
    })
    .from(countries)
    .orderBy(asc(countries.sortOrder), asc(countries.isoCode));
}

/** Country detail for public pages: only VERIFIED authorities and PUBLISHED route versions are returned. */
export async function getCountryPublic(db: DbLike, iso: string) {
  const [c] = await db.select().from(countries).where(eq(countries.isoCode, iso.toUpperCase())).limit(1);
  if (!c) return null;
  const auth = await db
    .select({ name: authorities.name, officialUrl: authorities.officialUrl, lastReviewedAt: authorities.lastReviewedAt })
    .from(authorities)
    .where(and(eq(authorities.countryId, c.id), eq(authorities.verificationStatus, "verified")));
  const routes = await db
    .select({ slug: immigrationRoutes.slug, category: immigrationRoutes.category, officialName: immigrationRoutes.officialName, verifiedAt: routeVersions.verifiedAt })
    .from(immigrationRoutes)
    .innerJoin(routeVersions, eq(routeVersions.id, immigrationRoutes.currentVersionId))
    .where(and(eq(immigrationRoutes.countryId, c.id), eq(immigrationRoutes.isActive, true), eq(routeVersions.status, "published")));
  return { country: c, authorities: auth, routes };
}

/** Routes whose current version is published AND verified (outdated ones are left out of the sitemap). */
export async function listPublishedRoutesForSitemap(db: DbLike) {
  return db
    .select({ isoCode: countries.isoCode, slug: immigrationRoutes.slug, verifiedAt: routeVersions.verifiedAt })
    .from(immigrationRoutes)
    .innerJoin(countries, eq(countries.id, immigrationRoutes.countryId))
    .innerJoin(routeVersions, eq(routeVersions.id, immigrationRoutes.currentVersionId))
    .where(and(eq(immigrationRoutes.isActive, true), eq(routeVersions.status, "published"), eq(routeVersions.verificationStatus, "verified")));
}
