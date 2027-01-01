import { getTranslations, setRequestLocale } from "next-intl/server";
import { Chip, DataTable, Hidden, inputClass, OpsFlash, PageTitle, Tabs, type ChipTone } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { allAppointments } from "@/modules/appointments/service";
import { staffPage } from "../access";
import { appointmentAction } from "../ops-actions";

const TONE: Record<string, ChipTone> = { requested: "todo", confirmed: "ok", completed: "info", cancelled: "warn", no_show: "warn" };

export default async function StaffAppointmentsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string; view?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  await staffPage(locale, "appointment:manage");
  const t = await getTranslations("ops");
  const tb = await getTranslations("billing");
  const now = new Date();
  const past = q.view === "past";
  const all = await asCurrentUser((tx) => allAppointments(tx, past ? {} : { from: now }));
  const rows = past ? all.filter((a) => a.endsAt < now).reverse() : all;
  const act = (id: string, status: string, label: string, primary = false) => (
    <form key={status} action={appointmentAction} className="flex items-center gap-2"><Hidden locale={locale} back="admin/appointments" id={id} status={status} />
      {status === "confirmed" && <input name="meetingUrl" type="url" dir="ltr" placeholder={t("appointments.link")} aria-label={t("appointments.link")} className={`${inputClass} !h-9 w-44`} />}
      <Button size="sm" variant={primary ? "primary" : "secondary"}>{label}</Button></form>
  );
  const title = (v: unknown) => { const m = (v ?? {}) as Record<string, string>; return m[locale] || m.fa || t("appointments.general"); };
  return (
    <div className="space-y-6">
      <OpsFlash q={q} />
      <PageTitle title={t("appointments.title")} lead={t("appointments.lead")} />
      <Tabs items={[{ href: `/${locale}/admin/appointments`, label: t("appointments.upcoming"), on: !past }, { href: `/${locale}/admin/appointments?view=past`, label: t("appointments.past"), on: past }]} />
      <DataTable empty={t("none")} head={[t("appointments.when"), t("appointments.client"), t("appointments.professional"), t("appointments.service"), t("status"), ""]}
        rows={rows.map((a) => ({ key: a.id, cells: [
          formatDate(a.startsAt, locale, { dateStyle: "medium", timeStyle: "short" }), <bdi key="c" dir="ltr">{a.clientEmail ?? "—"}</bdi>, a.professionalName ?? a.professionalSlug, title(a.serviceTitle),
          <Chip key="s" tone={TONE[a.status]}>{tb(`appointmentStatus.${a.status}`)}</Chip>,
          <div key="a" className="flex flex-wrap justify-end gap-2">
            {a.status === "requested" && act(a.id, "confirmed", t("appointments.confirm"), true)}
            {a.status === "confirmed" && a.startsAt < now && <>{act(a.id, "completed", t("appointments.complete"), true)}{act(a.id, "no_show", t("appointments.noShow"))}</>}
            {(a.status === "requested" || a.status === "confirmed") && act(a.id, "cancelled", t("appointments.cancel"))}
          </div>,
        ] }))} />
    </div>
  );
}
