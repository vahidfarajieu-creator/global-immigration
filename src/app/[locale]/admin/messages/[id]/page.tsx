import { notFound, redirect } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { OpsFlash } from "@/components/admin/ui";
import { Thread } from "@/components/messages/thread";
import type { Locale } from "@/i18n/locales";
import { can } from "@/lib/rbac/permissions";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireCaseWorker } from "@/lib/server/session";
import { getConversation, markRead } from "@/modules/messaging/service";

export default async function StaffThreadPage({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { locale, id } = await params;
  const q = await searchParams;
  setRequestLocale(locale);
  const p = await requireCaseWorker(locale);
  // Professionals read their case threads in their own account area.
  if (!can(p.roles, "case:read:any") && !can(p.roles, "appointment:manage")) redirect(`/${locale}/account/messages/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const c = await asCurrentUser(async (tx) => {
    const c = await getConversation(tx, id);
    if (c) await markRead(tx, p.userId, id);
    return c;
  });
  if (!c) notFound();
  return <><OpsFlash q={{ error: q.error }} /><Thread c={c} me={p.userId} locale={locale} back={`admin/messages/${id}`} canClose /></>;
}
