import "server-only";
import { getTranslations } from "next-intl/server";
import { ACTION_ERRORS } from "@/lib/action-errors";

/** Error texts for ActionForm on pages that use the shared action codes. */
export async function actionErrors(): Promise<Record<string, string>> {
  const t = await getTranslations("ops.errors");
  return Object.fromEntries(ACTION_ERRORS.map((k) => [k, t(k)]));
}
