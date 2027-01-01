import type { Tree } from "@/modules/platform/translations";

/** The built-in texts of one language, before any change made on the "Texts and translation" page. */
export async function dbMessages(locale: "fa" | "en"): Promise<Tree> {
  return (locale === "fa" ? (await import("../../messages/fa.json")).default : (await import("../../messages/en.json")).default) as unknown as Tree;
}
