import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Chip, PageTitle } from "@/components/admin/ui";
import { formatDate, formatMoney } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { clientIp } from "@/lib/server/session";
import { clientFile } from "@/modules/platform/records";
import { staffPage } from "../../access";

export default async function ClientFilePage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const p = await staffPage(locale, "client:read:any");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ip = await clientIp();
  const c = await asCurrentUser((tx) => clientFile(tx, p, id, ip));
  if (!c) notFound();
  const t = await getTranslations("ops");
  const tc = await getTranslations("cases");
  const td = await getTranslations("documents");
  const tb = await getTranslations("billing");
  const tr = await getTranslations("records");
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const facts: [string, React.ReactNode][] = [
    ["Email", <bdi key="e" dir="ltr">{c.email}</bdi>], [t("clients.phone"), <bdi key="p" dir="ltr">{c.phone ?? "—"}</bdi>],
    [t("clients.nationality"), c.nationalities.map((n) => region.of(n) ?? n).join("، ") || "—"], [t("clients.residence"), c.residence ? region.of(c.residence) ?? c.residence : "—"],
    [t("clients.occupation"), c.occupation ?? "—"], [t("clients.marital"), c.maritalStatus ? (tr.has(`marital.${c.maritalStatus}`) ? tr(`marital.${c.maritalStatus}`) : c.maritalStatus) : "—"], [t("clients.since"), formatDate(c.createdAt, locale)],
  ];
  const list = "divide-y divide-line text-sm";
  const row = "flex flex-wrap items-center justify-between gap-3 py-3";
  const empty = <p className="text-sm text-muted">{t("none")}</p>;
  return (
    <div className="space-y-6">
      <a href={`/${locale}/admin/clients`} className="text-sm text-gold-deep underline underline-offset-4">{t("clients.back")}</a>
      <PageTitle title={c.name || [c.givenName, c.familyName].filter(Boolean).join(" ") || c.email} lead={t("clients.logged")} />
      <dl className="grid gap-4 rounded-[var(--radius-md)] border border-line bg-paper p-5 text-sm shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k === "Email" ? tb("desk.email") : k}</dt><dd className="mt-1 break-words font-medium">{v}</dd></div>)}
      </dl>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("nav.cases")}>{c.cases.length ? <ul className={list}>{c.cases.map((k) => <li key={k.id} className={row}><a href={`/${locale}/admin/cases/${k.id}`} className="font-mono text-gold-deep underline" dir="ltr">{k.reference}</a><span>{region.of(k.iso) ?? k.iso} · {tc(`status.${k.status}`)}</span></li>)}</ul> : empty}</Section>
        <Section title={t("clients.appointments")}>{c.appointments.length ? <ul className={list}>{c.appointments.map((a) => <li key={a.id} className={row}><span>{formatDate(a.startsAt, locale, { dateStyle: "medium", timeStyle: "short" })}</span><span>{tb(`appointmentStatus.${a.status}`)}</span></li>)}</ul> : empty}</Section>
        <Section title={t("clients.documents")}>{c.documents.length ? <ul className={list}>{c.documents.map((d) => <li key={d.id} className={row}><a href={`/${locale}/files/${d.id}`} className="text-gold-deep underline">{d.title}</a><span className="text-muted">{td(`types.${d.type}`)}</span><Chip>{td(`status.${d.status}`)}</Chip></li>)}</ul> : empty}</Section>
        <Section title={t("clients.invoices")}>{c.invoices.length ? <ul className={list}>{c.invoices.map((i) => <li key={i.id} className={row}><span className="font-mono" dir="ltr">{i.number}</span><span>{formatMoney(i.total, i.currency, locale)} · {tb(`status.${i.status}`)}</span></li>)}</ul> : empty}</Section>
      </div>
    </div>
  );
}
