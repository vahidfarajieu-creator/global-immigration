import { getTranslations } from "next-intl/server";
import { Hidden } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatDate } from "@/i18n/format";
import type { Locale } from "@/i18n/locales";
import { closeAction, replyAction } from "@/lib/server/message-actions";
import type { getConversation } from "@/modules/messaging/service";

type Conversation = NonNullable<Awaited<ReturnType<typeof getConversation>>>;

/** One conversation: bubbles, attachments and the reply box. `back` is the page path without the language. */
export async function Thread({ c, me, locale, back, canClose }: { c: Conversation; me: string; locale: Locale; back: string; canClose: boolean }) {
  const t = await getTranslations("msgs");
  const list = back.split("/").slice(0, -1).join("/");
  const name = (m: Conversation["messages"][number]) => (m.senderId === me ? t("you") : m.senderName || (m.fromStaff ? t("team") : t("someone")));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <a href={`/${locale}/${list}`} className="text-sm text-gold-deep underline underline-offset-4">{t("back")}</a>
          <h1 className="mt-3 text-2xl font-bold" dir="auto">{c.subject ?? c.caseRef}</h1>
          <p className="mt-1 text-sm text-muted">{t(`kind.${c.kind}`)}{c.caseRef && <> · <bdi dir="ltr">{c.caseRef}</bdi></>}{c.closedAt && ` · ${t("closed")}`}</p>
        </div>
        {canClose && (
          <form action={closeAction}>
            <Hidden locale={locale} back={back} conversationId={c.id} closed={c.closedAt ? "0" : "1"} />
            <Button size="sm" variant="secondary">{c.closedAt ? t("reopen") : t("close")}</Button>
          </form>
        )}
      </div>
      <ol className="space-y-4" aria-label={t("title")}>
        {c.messages.length === 0 && <li className="text-sm text-muted">{t("first")}</li>}
        {c.messages.map((m) => {
          const mine = m.senderId === me;
          return (
            <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] rounded-[20px] px-5 py-4 md:max-w-[70%] ${mine ? "rounded-ee-[5px] bg-ink text-paper" : "rounded-es-[5px] border border-line bg-paper shadow-sm"}`}>
                <p className={`text-xs font-semibold ${mine ? "text-gold-light" : "text-gold-deep"}`}>{name(m)}</p>
                <p className="mt-1 whitespace-pre-wrap break-words leading-7" dir="auto">{m.body}</p>
                {m.files.map((f) => <a key={f.documentId} href={`/${locale}/files/${f.documentId}`} className={`mt-2 flex items-center gap-2 text-sm underline underline-offset-4 ${mine ? "text-gold-light" : "text-gold-deep"}`}><Icon name="source" className="h-4 w-4" />{f.title}</a>)}
                <p className={`mt-2 text-xs ${mine ? "text-white/70" : "text-muted"}`}>{formatDate(m.createdAt, locale, { dateStyle: "medium", timeStyle: "short" })}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {c.closedAt ? <p className="rounded-[var(--radius-sm)] bg-sky p-4 text-sm">{t("closedNote")}</p> : (
        <form action={replyAction} className="space-y-3 rounded-[var(--radius-md)] border border-line bg-paper p-5 shadow-sm">
          <Hidden locale={locale} back={back} conversationId={c.id} />
          <label className="grid gap-1.5 text-sm font-medium">{t("reply")}<textarea name="body" required maxLength={8000} rows={4} dir="auto" className="rounded-[var(--radius-sm)] border border-line bg-paper p-3 text-base font-normal leading-7 focus:border-gold" /></label>
          {c.attachable.length > 0 && (
            <label className="grid gap-1.5 text-sm font-medium">{t("attach")}
              <select name="documentId" defaultValue="" className="h-11 rounded-[var(--radius-sm)] border border-line bg-paper px-3 font-normal"><option value="">{t("noAttach")}</option>{c.attachable.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
            </label>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-muted">{t("safety")}</p><Button>{t("send")}</Button></div>
        </form>
      )}
    </div>
  );
}
