import { getTranslations } from "next-intl/server";
import type { NextRequest } from "next/server";
import { asCurrentUser } from "@/lib/server/db-context";
import { currentPrincipal } from "@/lib/server/session";
import { myAppointments, toIcs } from "@/modules/appointments/service";

export const dynamic = "force-dynamic";

/** Calendar file for one of the caller's own appointments. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale: raw, id } = await params;
  const locale = raw === "en" ? "en" : "fa";
  if (!(await currentPrincipal())) return new Response("Forbidden", { status: 403 });
  const a = (await asCurrentUser((tx) => myAppointments(tx))).find((x) => x.id === id);
  if (!a) return new Response("Not found", { status: 404 });
  const t = await getTranslations({ locale, namespace: "billing" });
  const who = a.asProfessional ? t("appointments.withClient", { email: a.clientEmail ?? "" }) : t("appointments.withPro", { name: a.professionalName ?? a.professionalSlug });
  const title = (a.serviceTitle ?? {}) as Record<string, string>;
  return new Response(toIcs(a, { summary: `${title[locale] || title.fa || t("book.title")} · ${who}`, description: t("book.note") }), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="appointment-${id.slice(0, 8)}.ics"`, "cache-control": "no-store" },
  });
}
