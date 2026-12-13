import "server-only";
import { cache } from "react";
import * as cms from "@/modules/content/service";
import { asPublic } from "./db-context";

export const getPublishedCached = cache((type: cms.ArticleType, slug: string, locale: string) =>
  asPublic((tx) => cms.getPublished(tx, type, slug, locale)),
);
export const publishedLocalesCached = cache((type: cms.ArticleType, slug: string) => asPublic((tx) => cms.publishedLocales(tx, type, slug)));
