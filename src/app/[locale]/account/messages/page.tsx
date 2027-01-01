import { getTranslations, setRequestLocale } from "next-intl/server";
import { Section, TextArea } from "@/components/admin/inputs";
import { Hidden, OpsFlash, PageTitle } from "@/components/admin/ui";
import { ConversationList } from "@/components/messages/conversation-list";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/notice";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { startAction } from "@/lib/server/message-actions";
import { requireUser } from "@/lib/server/session";
import { listConversations } from "@/modules/messaging/service";

export default async function MessagesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  const t = await getTranslations("msgs");
  const rows = await asCurrentUser((tx) => listConversations(tx, p.userId));
  return (
    <div className="space-y-8">
      <OpsFlash q={q} />
      <PageTitle title={t("title")} lead={t("lead")} />
      {rows.length ? <ConversationList rows={rows} locale={locale} base="/account/messages" /> : <EmptyState icon="chat" title={t("none")}>{t("noneLead")}</EmptyState>}
      <Section title={t("new")}>
        <form action={startAction} className="space-y-4">
          <Hidden locale={locale} back="account/messages" kind="support" />
          <Field label={t("subject")} name="subject" required minLength={2} maxLength={200} />
          <TextArea label={t("body")} name="body" required maxLength={8000} rows={5} hint={t("safety")} />
          <Button>{t("send")}</Button>
        </form>
      </Section>
    </div>
  );
}
