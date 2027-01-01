import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageTitle } from "@/components/admin/ui";
import { Icon } from "@/components/ui/icon";
import { formatNumber } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { asCurrentUser } from "@/lib/server/db-context";
import { requireStaff } from "@/lib/server/session";
import { workQueue } from "@/modules/platform/reports";

const ICON: Record<string, string> = { enquiries: "mail", support: "chat", openCases: "briefcase", overdueDeadlines: "alert", appointments: "calendar", documents: "source", professionals: "scales", organisations: "home", contentReview: "news", routeReview: "globe", aiReview: "star", dataRequests: "passport", unpaid: "coins", refunds: "refresh", incidents: "shield" };
const URGENT = new Set(["overdueDeadlines", "incidents"]);

/** All figures are live database counts, and each role only sees the work it can do. */
export default async function AdminHome({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("ops");
  const p = await requireStaff(locale);
  const queue = await asCurrentUser((tx) => workQueue(tx, p));
  return (
    <div className="space-y-8">
      <PageTitle title={t("home.title")} lead={t("home.lead")} />
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        {queue.map((q) => (
          <li key={q.key}>
            <a href={`/${locale}/admin${q.href}`} className="flex h-full flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-paper p-4 shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:p-5 transition hover:border-gold hover:shadow-md">
              <Icon name={ICON[q.key] ?? "info"} className={`h-11 w-11 shrink-0 rounded-xl p-2.5 ${q.n > 0 ? (URGENT.has(q.key) ? "bg-danger/10 text-danger" : "bg-ink text-gold") : "bg-sky text-muted"}`} />
              <span className="min-w-0"><span className="block text-2xl font-bold">{formatNumber(q.n, locale)}</span><span className="block text-sm text-muted">{t(`home.queue.${q.key}`)}</span></span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
