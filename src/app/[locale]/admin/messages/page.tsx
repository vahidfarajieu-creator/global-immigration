import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageTitle, Tabs } from "@/components/admin/ui";
import { ConversationList } from "@/components/messages/conversation-list";
import { EmptyState } from "@/components/ui/notice";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { KINDS, listConversations, type ConversationKind } from "@/modules/messaging/service";
import { staffPage } from "../access";

export default async function StaffMessagesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ kind?: string }> }) {
  const { locale } = await params;
  const { kind } = await searchParams;
  setRequestLocale(locale);
  const p = await staffPage(locale, "case:read:any", "appointment:manage");
  const t = await getTranslations("ops");
  const tm = await getTranslations("msgs");
  const kinds = KINDS.filter((k) => k !== "enquiry");
  const on = kinds.find((k) => k === kind) as ConversationKind | undefined;
  const rows = await asCurrentUser((tx) => listConversations(tx, p.userId, { scope: "all", kind: on }));
  const base = `/${locale}/admin/messages`;
  return (
    <div className="space-y-6">
      <PageTitle title={t("messages.title")} lead={t("messages.lead")} />
      <Tabs items={[{ href: base, label: t("all"), on: !on }, ...kinds.map((k) => ({ href: `${base}?kind=${k}`, label: tm(`kind.${k}`), on: on === k }))]} />
      {rows.length ? <ConversationList rows={rows} locale={locale} base="/admin/messages" /> : <EmptyState icon="chat" title={t("none")} />}
    </div>
  );
}
