"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { contactAction, type ContactState } from "./actions";

const TOPICS = ["general", "individual", "family", "employer", "professional", "complaint"] as const;

export function ContactForm({ locale, countries }: { locale: string; countries: { iso: string; name: string }[] }) {
  const t = useTranslations("contact");
  const [state, action, pending] = useActionState<ContactState, FormData>(contactAction, {});
  if (state.ok) {
    return <p role="status" className="rounded-[var(--radius-sm)] border border-success/30 bg-success/5 p-4">{t("success")}</p>;
  }
  const v = state.values ?? {};
  const err = (f: string) => (state.fields?.includes(f) ? t(`errors.${f}`) : undefined);
  return (
    <form key={state.attempt ?? 0} action={action} className="grid gap-5 md:grid-cols-2" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <div aria-hidden className="absolute -start-[9999px]">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <Field label={t("name")} name="name" defaultValue={v.name} required autoComplete="name" error={err("name")} />
      <Field label={t("email")} name="email" defaultValue={v.email} type="email" required autoComplete="email" dir="ltr" error={err("email")} />
      <Field label={t("phone")} name="phone" defaultValue={v.phone} type="tel" autoComplete="tel" dir="ltr" error={err("phone")} />
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("topic")}
        <select name="topic" className="h-11 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-base" defaultValue={v.topic || "general"}>
          {TOPICS.map((x) => <option key={x} value={x}>{t(`topics.${x}`)}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium md:col-span-2">
        {t("destination")}
        <select name="destinationCountry" className="h-11 rounded-[var(--radius-sm)] border border-line bg-paper px-3 text-base" defaultValue={v.destinationCountry ?? ""}>
          <option value="">{t("noDestination")}</option>
          {countries.map((c) => <option key={c.iso} value={c.iso}>{c.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium md:col-span-2">
        {t("message")}
        <textarea name="message" defaultValue={v.message} rows={6} required minLength={10} maxLength={5000} aria-invalid={Boolean(err("message"))}
          className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-base focus:border-gold aria-[invalid=true]:border-danger" />
        {err("message") && <span className="text-xs text-danger">{err("message")}</span>}
      </label>
      <label className="flex items-start gap-3 text-sm md:col-span-2">
        <input type="checkbox" name="consentPrivacy" required className="mt-1 size-4 accent-[var(--color-gold-deep)]" />
        <span>
          {t.rich("consent", { link: (chunks) => <a href={`/${locale}/legal/privacy`} className="underline underline-offset-4" target="_blank">{chunks}</a> })}
          {err("consentPrivacy") && <span className="block text-xs text-danger">{err("consentPrivacy")}</span>}
        </span>
      </label>
      {state.error === "rate_limited" && <p role="alert" className="text-sm text-danger md:col-span-2">{t("errors.rate_limited")}</p>}
      <p className="text-xs text-muted md:col-span-2">{t("notAdvice")}</p>
      <div className="md:col-span-2"><Button type="submit" disabled={pending}>{pending ? t("sending") : t("send")}</Button></div>
    </form>
  );
}
