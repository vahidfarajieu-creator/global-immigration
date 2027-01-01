import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section } from "@/components/admin/inputs";
import { Hidden, inputClass, Labeled, OpsFlash, PageTitle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { getSettings, type SettingKey } from "@/modules/platform/settings";
import { staffPage } from "../access";
import { settingsAction } from "../ops-actions";

const GROUPS: { title: string; lead?: string; keys: SettingKey[] }[] = [
  { title: "contact", lead: "contactLead", keys: ["public.contact_phone", "public.contact_email", "public.address_fa", "public.address_en", "public.hours_fa", "public.hours_en", "public.licence_fa", "public.licence_en"] },
  { title: "notice", lead: "noticeLead", keys: ["public.notice_fa", "public.notice_en"] },
  { title: "switches", keys: ["public.booking_enabled", "public.registration_enabled"] },
  { title: "money", lead: "moneyLead", keys: ["finance.commission_rate", "finance.tax_rate"] },
];

export default async function SettingsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  await staffPage(locale, "settings:manage");
  const t = await getTranslations("ops");
  const v = await asCurrentUser((tx) => getSettings(tx));
  return (
    <div className="space-y-6">
      <OpsFlash q={q} />
      <PageTitle title={t("settings.title")} lead={t("settings.lead")} />
      <form action={settingsAction} className="space-y-6">
      <Hidden locale={locale} back="admin/settings" keys={GROUPS.flatMap((g) => g.keys).join(",")} />
      {GROUPS.map((g) => (
        <Section key={g.title} title={t(`settings.${g.title}`)}>
          {g.lead && <p className="mb-4 text-sm text-muted">{t(`settings.${g.lead}`)}</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {g.keys.map((k) => {
              const short = k.split(".")[1]!;
              const label = t(`settings.k.${short}`);
              const value = v[k];
              if (typeof value === "boolean") return <label key={k} className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" name={k} defaultChecked={value} className="h-5 w-5" /> {label}</label>;
              if (typeof value === "number") return <Labeled key={k} label={label}><input name={k} inputMode="decimal" dir="ltr" defaultValue={String(Math.round(value * 10000) / 100)} className={inputClass} /></Labeled>;
              const ltr = short.endsWith("_en") || short === "contact_phone" || short === "contact_email";
              return <Labeled key={k} label={label}><input name={k} type={short === "contact_email" ? "email" : "text"} dir={ltr ? "ltr" : "rtl"} defaultValue={String(value)} className={inputClass} /></Labeled>;
            })}
          </div>
        </Section>
      ))}
      <Button>{t("save")}</Button>
      </form>
    </div>
  );
}
