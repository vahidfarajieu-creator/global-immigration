import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { OpsFlash } from "@/components/admin/ui";
import { Thread } from "@/components/messages/thread";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireUser } from "@/lib/server/session";
import { getConversation, markRead } from "@/modules/messaging/service";

export default async function ThreadPage({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { locale, id } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await requireUser(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const c = await asCurrentUser(async (tx) => {
    const c = await getConversation(tx, id);
    if (c) await markRead(tx, p.userId, id);
    return c;
  });
  if (!c) notFound();
  const canClose = c.kind !== "case" && (c.createdBy === p.userId || c.professionalUserId === p.userId);
  return <><OpsFlash q={{ error: q.error }} /><Thread c={c} me={p.userId} locale={locale} back={`account/messages/${id}`} canClose={canClose} /></>;
}
