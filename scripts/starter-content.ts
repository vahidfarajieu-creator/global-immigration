/**
 * Saves the starter texts (src/data/starter-content.ts) as CMS drafts. Existing pages are left untouched.
 * Usage: DATABASE_MIGRATION_URL=... npm run content:starter -- editor@example.com
 * The drafts are NOT public: someone with publishing rights reads and publishes each one.
 */
import postgres from "postgres";
import { STARTER_CONTENT } from "../src/data/starter-content";

const url = process.env.DATABASE_MIGRATION_URL;
const email = process.argv[2];
if (!url || !email) throw new Error("Usage: DATABASE_MIGRATION_URL=... content:starter <editor email>");
const sql = postgres(url, { max: 1, onnotice: () => {} });
const [author] = await sql`select id from users where email = ${email.toLowerCase()}`;
if (!author) throw new Error(`No user with the email ${email}`);
let added = 0;
await sql.begin(async (tx) => {
  for (const a of STARTER_CONTENT) {
    const [row] = await tx`insert into articles (type, slug, author_id) values (${a.type}, ${a.slug}, ${author.id}) on conflict do nothing returning id`;
    if (!row) continue;
    for (const locale of ["fa", "en"] as const) {
      const t = a[locale];
      await tx`insert into article_versions (article_id, locale, version_number, status, title, summary, body, seo, created_by)
               values (${row.id}, ${locale}, 1, 'draft', ${t.title}, ${t.summary}, ${sql.json({ format: "markdown", text: t.body })}, ${sql.json({ title: null, description: t.summary })}, ${author.id})`;
    }
    added++;
  }
});
console.log(`Starter texts: ${added} added as drafts, ${STARTER_CONTENT.length - added} already there`);
await sql.end();
