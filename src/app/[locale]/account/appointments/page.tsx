import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/forms/action-form";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { listHours, myAppointments } from "@/modules/appointments/service";
import { myProfessionalId } from "@/modules/professionals/service";
import { addHoursAction, appointmentStatusAction, removeHoursAction } from "../billing-actions";
import { billingErrors } from "../billing-errors";

const WEEKDAYS = [6, 7, 1, 2, 3, 4, 5] as const; // Saturday first, as in Iran
const input = "rounded-[var(--radius-sm)] border border-line bg-paper px-3 py-2 text-sm";

export default async function AppointmentsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("billing");
  const errors = await billingErrors();
  const { items, pid, hours } = await asCurrentUser(async (tx) => {
    const pid = await myProfessionalId(tx, p.userId);
    return { items: await myAppointments(tx), pid, hours: pid ? await listHours(tx, pid) : [] };
  });
  const when = (d: Date) => formatDate(d, locale, { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Tehran" });
  const action = (id: string, status: string, label: string, extra?: React.ReactNode) => (
    <ActionForm key={status} action={appointmentStatusAction} submit={label} errors={errors} variant={status === "confirmed" ? "primary" : "secondary"} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="locale" value={locale} /><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} />
      {extra}
    </ActionForm>
  );
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("appointments.title")}</h1>
        {items.length === 0 ? <p className="text-sm text-muted">{t("appointments.none")}</p> : (
          <ul className="space-y-4">
            {items.map((a) => (
              <li key={a.id} className="space-y-3 rounded-[var(--radius-md)] border border-line p-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>{when(a.startsAt)}</strong>
                  <span className="rounded-full border border-line px-3 py-0.5 text-xs">{t(`appointmentStatus.${a.status}`)}</span>
                </div>
                <p className="text-muted">
                  {a.asProfessional ? t("appointments.withClient", { email: a.clientEmail ?? "—" }) : t("appointments.withPro", { name: a.professionalName ?? a.professionalSlug })}
                </p>
                {a.serviceTitle ? <p>{(a.serviceTitle as Record<string, string>)[locale] || (a.serviceTitle as Record<string, string>).fa}</p> : null}
                {(a.status === "confirmed" || a.status === "requested") && <p><a className="text-gold-deep underline underline-offset-4" href={`/${locale}/account/appointments/${a.id}/ics`}>{t("ics")}</a></p>}
                {a.meetingUrl && a.status === "confirmed" && <p><a className="text-gold-deep underline" href={a.meetingUrl} rel="noopener noreferrer" target="_blank">{t("appointments.join")}</a></p>}
                <div className="flex flex-wrap gap-3">
                  {a.asProfessional && a.status === "requested" && action(a.id, "confirmed", t("appointments.confirm"), <input className={input} name="meetingUrl" type="url" placeholder={t("appointments.meetingUrl")} dir="ltr" />)}
                  {a.asProfessional && a.status === "confirmed" && action(a.id, "completed", t("appointments.complete"))}
                  {a.asProfessional && a.status === "confirmed" && action(a.id, "no_show", t("appointments.noShow"))}
                  {(a.status === "requested" || a.status === "confirmed") && action(a.id, "cancelled", t("appointments.cancel"))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {pid && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">{t("hours.title")}</h2>
          <p className="text-sm text-muted">{t("hours.lead")}</p>
          {hours.length > 0 && (
            <ul className="divide-y divide-line border-y border-line text-sm">
              {hours.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{t(`weekday.${h.weekday}`)} · <span dir="ltr">{h.startTime.slice(0, 5)}–{h.endTime.slice(0, 5)}</span></span>
                  <ActionForm action={removeHoursAction} submit={t("hours.remove")} errors={errors} variant="secondary"><input type="hidden" name="id" value={h.id} /></ActionForm>
                </li>
              ))}
            </ul>
          )}
          <ActionForm action={addHoursAction} submit={t("hours.add")} errors={errors} reset className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">{t("hours.day")}<select name="weekday" className={input}>{WEEKDAYS.map((d) => <option key={d} value={d}>{t(`weekday.${d}`)}</option>)}</select></label>
            <label className="grid gap-1 text-sm">{t("hours.from")}<input name="start" type="time" required defaultValue="09:00" className={input} /></label>
            <label className="grid gap-1 text-sm">{t("hours.to")}<input name="end" type="time" required defaultValue="13:00" className={input} /></label>
          </ActionForm>
        </section>
      )}
    </div>
  );
}
