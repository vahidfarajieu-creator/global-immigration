# Country information: how it gets from draft to public

`src/data/country-drafts/` holds one file per country, in Persian and English, written for Iranian citizens. AI researched and wrote the texts from official pages. Every text, requirement and fee names its source and the date of the copy that was read. **Nobody has verified them yet**, so the site does not show them to visitors.

## 1. Load the drafts

The author can't approve their own work (the database enforces this), so use a separate account as the author, not the reviewer's.

```bash
STAFF_PASSWORD='...' DATABASE_MIGRATION_URL=... npx tsx scripts/create-user.ts drafts@your-domain platform_admin
DATABASE_URL=... npm run content:countries -- drafts@your-domain          # all 19 countries
DATABASE_URL=... npm run content:countries -- drafts@your-domain DE FR    # only these
```

On the server, use `./node/bin/node ops/load-country-drafts.mjs drafts@your-domain` in the release folder, with `DATABASE_URL` from the settings file.

The command is safe to run again. It adds what is missing and never changes an existing route, authority, summary or verified country. To change a text after loading, edit it in the staff area.

## 2. What happens to each route

- **No open points:** the route goes to the review queue.
- **Open points** (a page with no date, a missing fee, a rule to confirm): the route stays a draft. The change note lists what to settle. After settling it, submit the route for review.

## 3. What a qualified person approves

For each route, a person with the compliance role who knows that country's rules:

1. opens every source and compares each figure and condition with it;
2. marks each source as verified or rejected;
3. checks the points for Iranian citizens: closed or limited visa sections, entry limits, sanctions;
4. publishes the route.

Then they verify the country itself, which makes the summary public, and its authorities.

## 4. Keep it current

Fees, salary limits and embassy services change often, and several changed during 2026. Recheck each country at least every three months, and the points for Iranian citizens every month.

## Photos

`public/images/countries/` has one photo per country in two sizes. Authors, licences and links are in `src/data/country-photos.ts` and appear under the photo on the country page. The licences allow commercial use and require that credit, so keep it visible.
