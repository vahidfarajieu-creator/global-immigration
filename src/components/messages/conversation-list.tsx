import { getTranslations } from "next-intl/server";
import { Chip } from "@/components/admin/ui";
import { Icon } from "@/components/ui/icon";
import { formatDate, formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import type { listConversations } from "@/modules/messaging/service";

const ICON = { case: "briefcase", support: "chat", enquiry: "help", employer: "home" } as const;
type Row = Awaited<ReturnType<typeof listConversations>>[number];

export async function ConversationList({ rows, locale, base }: { rows: Row[]; locale: Locale; base: string }) {
  const t = await getTranslations("msgs");
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-md)] border border-line bg-paper shadow-sm">
      {rows.map((c) => {
        const who = c.kind === "enquiry" ? c.professionalName : c.kind === "employer" ? c.orgName : c.kind === "case" ? c.caseRef : c.starterName;
        return (
          <li key={c.id}>
            <a href={`/${locale}${base}/${c.id}`} className={`flex items-center gap-4 p-4 hover:bg-sky/50 ${c.closedAt ? "opacity-70" : ""}`}>
              <Icon name={ICON[c.kind as keyof typeof ICON] ?? "chat"} className={`h-10 w-10 shrink-0 rounded-full p-2.5 ${c.unread > 0 ? "bg-ink text-gold" : "bg-sky text-ink"}`} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate ${c.unread > 0 ? "font-bold" : "font-medium"}`} dir="auto">{c.subject ?? c.caseRef}</span>
                <span className="block truncate text-xs text-muted">{t(`kind.${c.kind}`)}{who ? <> · <bdi>{who}</bdi></> : null}</span>
              </span>
              <span className="shrink-0 space-y-1 text-end text-xs text-muted">
                <span className="block">{c.lastMessageAt ? formatDate(c.lastMessageAt, locale, { dateStyle: "medium" }) : ""}</span>
                {c.unread > 0 ? <Chip tone="todo">{t("unread", { n: formatNumber(c.unread, locale) })}</Chip> : c.closedAt ? <Chip>{t("closed")}</Chip> : null}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
