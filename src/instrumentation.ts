import type { Instrumentation } from "next";

/** Server errors are kept for the security page: where it happened and the message, never the visitor's data. */
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const e = err as Error & { digest?: string };
  // Redirects and "not found" are normal answers, not errors.
  if (e.digest?.startsWith("NEXT_")) return;
  try {
    const { recordError } = await import("@/lib/server/record-error");
    await recordError({ path: request.path, method: request.method, message: e.message ?? String(err), digest: e.digest });
  } catch (x) {
    console.error("error log failed", x instanceof Error ? x.message : x);
  }
};
