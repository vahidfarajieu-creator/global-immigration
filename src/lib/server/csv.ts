import "server-only";

/** A CSV download that is never cached: the files hold people's data. */
export function csvResponse(name: string, body: string) {
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name.replace(/[^\w.-]/g, "_")}.csv"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
