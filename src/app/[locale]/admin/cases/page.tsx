import { asc, eq } from "drizzle-orm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section, Select } from "@/components/admin/inputs";
import { ResultFlash } from "@/components/admin/result-flash";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { countries, immigrationRoutes } from "@/db/schema";
import { formatDate } from "@/i18n/format";
import { LOCALES, type Locale } from "@/i18n/locales";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { CASE_STATUSES, listCases, PRIORITIES, type CaseStatus } from "@/modules/cases/service";
import { openCaseAction } from "../case-actions";
import { caseErrors, requireCaseStaff } from "./access";

export default async function CasesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string; status?: string; mine?: string }> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const p = await requireCaseStaff(locale);
  const t = await getTranslations("cases");
  const tp = await getTranslations("people");
  const manager = can(p.roles, "case:assign");
  const status = (CASE_STATUSES as readonly string[]).includes(sp.status ?? "") || sp.status === "all" ? (sp.status as CaseStatus | "all") : "open";
  const { rows, countryList, routes } = await asCurrentUser(async (tx) => ({
    rows: await listCases(tx, { status, mine: sp.mine ? p.userId : undefined }),
    countryList: manager ? await tx.select({ iso: countries.isoCode }).from(countries).orderBy(asc(countries.sortOrder), asc(countries.isoCode)) : [],
    routes: manager ? await tx.select({ id: immigrationRoutes.id, name: immigrationRoutes.officialName, iso: countries.isoCode }).from(immigrationRoutes).innerJoin(countries, eq(countries.id, immigrationRoutes.countryId)).where(eq(immigrationRoutes.isActive, true)).orderBy(asc(countries.isoCode), asc(immigrationRoutes.officialName)) : [],
  }));
  const region = new Intl.DisplayNames([LOCALES[locale].intl], { type: "region" });
  const base = `/${locale}/admin/cases`;
  const q = (o: Record<string, string | undefined>) => {
    const u = new URLSearchParams(Object.entries({ status: sp.status, mine: sp.mine, ...o }).filter(([, v]) => v) as [string, string][]);
    return u.size ? `${base}?${u}` : base;
  };
  const now = Date.now();
  return (
    <div className="space-y-6">
      <ResultFlash ok={sp.ok} error={sp.error} errors={await caseErrors()} savedText={tp("saved")} />
      <div>
        <h1 className="font-[family-name:var(--font-display)] text-3xl">{t("staffTitle")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">{manager ? t("staffIntroManager") : t("staffIntroWorker")}</p>
      </div>

      {manager && (
        <Section title={t("openTitle")}>
          <form action={openCaseAction} className="grid gap-4 md:grid-cols-2">
            <input type="hidden" name="back" value={base} /><input type="hidden" name="locale" value={locale} />
            <Field label={t("clientEmail")} hint={t("clientEmailHint")} name="clientEmail" type="email" required dir="ltr" />
            <Select label={t("destination")} name="countryIso" required defaultValue="">
              <option value="">{t("choose")}</option>
              {countryList.map((c) => <option key={c.iso} value={c.iso}>{region.of(c.iso) ?? c.iso}</option>)}
            </Select>
            <Select label={t("route")} name="routeId" defaultValue="">
              <option value="">{t("routeLater")}</option>
              {routes.map((r) => <option key={r.id} value={r.id}>{r.iso} · {r.name}</option>)}
            </Select>
            <Select label={t("priority")} name="priority" defaultValue="normal">
              {PRIORITIES.map((x) => <option key={x} value={x}>{t(`priorities.${x}`)}</option>)}
            </Select>
            <div className="md:col-span-full"><Button>{t("openSubmit")}</Button></div>
          </form>
        </Section>
      )}

      <div className="flex flex-wrap items-center gap-3 text-sm">
        {(["open", "all", ...CASE_STATUSES] as const).map((x) => (
          <a key={x} href={q({ status: x === "open" ? undefined : x })} className={`rounded-full border px-3 py-1 ${status === x ? "border-gold bg-gold/10" : "border-line"}`}>{x === "open" ? t("filterOpen") : x === "all" ? t("filterAll") : t(`status.${x}`)}</a>
        ))}
        {manager && <a href={q({ mine: sp.mine ? undefined : "1" })} className={`rounded-full border px-3 py-1 ${sp.mine ? "border-gold bg-gold/10" : "border-line"}`}>{t("filterMine")}</a>}
      </div>

      {rows.length === 0 ? <p className="text-muted">{manager ? t("noneManager") : t("noneWorker")}</p> : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-line bg-paper">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-start text-muted">
              <tr>{["reference", "client", "destination", "statusLabel", "priority", "nextDeadline", "opened"].map((h) => <th key={h} className="p-3 text-start font-medium">{t(`cols.${h}`)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="p-3"><a className="font-semibold text-gold-deep underline underline-offset-4" href={`${base}/${c.id}`}><bdi dir="ltr">{c.reference}</bdi></a></td>
                  <td className="p-3">{c.clientName ?? <bdi dir="ltr">{c.clientEmail}</bdi>}</td>
                  <td className="p-3">{region.of(c.countryIso) ?? c.countryIso}</td>
                  <td className="p-3">{t(`status.${c.status}`)}</td>
                  <td className={`p-3 ${c.priority === "urgent" || c.priority === "high" ? "font-semibold text-danger" : ""}`}>{t(`priorities.${c.priority}`)}</td>
                  <td className={`p-3 ${c.nextDeadline && c.nextDeadline.getTime() < now ? "font-semibold text-danger" : ""}`}>{c.nextDeadline ? formatDate(c.nextDeadline, locale) : "—"}</td>
                  <td className="p-3 text-muted">{formatDate(c.openedAt, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
