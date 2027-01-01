// Made-up people and records for browser tests and demos. Test databases only: it writes as the database owner.
import { createHash, randomBytes, randomUUID } from "node:crypto";

export async function sampleData(sql, run = Date.now().toString(36)) {
  const id = Object.fromEntries(["admin", "compliance", "finance", "caseworker", "editor", "platform", "client", "pro", "hr", "employee"].map((k) => [k, randomUUID()]));
  const names = { admin: "مدیر نمونه", compliance: "ناظر نمونه", finance: "مالی نمونه", caseworker: "کارشناس نمونه", editor: "ویراستار نمونه", platform: "مدیر سامانهٔ نمونه", client: "سارا نمونه", pro: "مشاور نمونه", hr: "منابع انسانی نمونه", employee: "امیر نمونه" };
  const role = { admin: "super_admin", compliance: "compliance_admin", finance: "finance_manager", caseworker: "caseworker", editor: "content_editor", platform: "platform_admin", client: "client", pro: "immigration_professional", hr: "client", employee: "client" };
  const proId = randomUUID(), orgId = randomUUID(), caseId = randomUUID(), empCase = randomUUID();
  const cookies = {};
  const [ca] = await sql`select id from countries where iso_code = 'CA'`;
  for (const k of Object.keys(id)) {
    await sql`insert into users (id, email, password_hash, status, email_verified_at, preferred_locale) values (${id[k]}, ${`${k}-${run}@example.test`}, 'x', 'active', now(), 'fa')`;
    await sql`insert into profiles (user_id, given_name, family_name, display_name) values (${id[k]}, ${names[k].split(" ")[0]}, 'نمونه', ${names[k]})`;
  }
  await sql`insert into professionals (id, user_id, slug, status, is_published, verified_at, verified_by, specialisms, bio) values (${proId}, ${id.pro}, ${`sample-${run}`}, 'verified', true, now(), ${id.compliance}, ${sql.json(["work", "study"])}, ${sql.json({ fa: "این نمایه نمونه است.", en: "This is a sample profile." })})`;
  for (const k of Object.keys(id)) {
    await sql`insert into user_roles (user_id, role_id) select ${id[k]}, id from roles where key = ${role[k]} on conflict do nothing`;
    const token = randomBytes(32).toString("base64url");
    await sql`insert into sessions (user_id, token_hash, mfa_passed, expires_at) values (${id[k]}, ${createHash("sha256").update(token).digest("hex")}, true, now() + interval '2 days')`;
    cookies[k] = token;
  }
  const client = {};
  for (const k of ["client", "hr", "employee"]) [client[k]] = await sql`insert into clients (user_id) values (${id[k]}) returning id`;
  const [reg] = await sql`insert into registrations (professional_id, country_code, regulator_name, registration_number, valid_to) values (${proId}, 'CA', 'Sample regulator', ${`SAMPLE-${run}`}, current_date + 200) returning id`;
  await sql`insert into professional_jurisdictions (professional_id, country_id, registration_id, verified_at, verified_by, valid_to) values (${proId}, ${ca.id}, ${reg.id}, now(), ${id.compliance}, current_date + 200)`;
  for (const wd of [1, 2, 3, 4, 5, 6, 7]) await sql`insert into availability (professional_id, weekday, start_time, end_time, timezone) values (${proId}, ${wd}, '09:00', '17:00', 'Asia/Tehran')`;
  const [svc] = await sql`insert into professional_services (professional_id, title, price, currency, duration_minutes) values (${proId}, ${sql.json({ fa: "مشاورهٔ نمونه", en: "Sample consultation" })}, 15000000, 'IRR', 60) returning id`;
  await sql`insert into appointments (professional_id, client_id, starts_at, ends_at, status, professional_service_id) values (${proId}, ${client.client.id}, date_trunc('day', now()) + interval '2 days 8 hours', date_trunc('day', now()) + interval '2 days 9 hours', 'confirmed', ${svc.id})`;
  await sql`insert into organisations (id, type, legal_name, status, country_code) values (${orgId}, 'employer', 'شرکت نمونه', 'verified', 'IR')`;
  const members = await sql`insert into organisation_members (organisation_id, user_id, member_role, employee_sharing_consent_at) values (${orgId}, ${id.hr}, 'owner', null), (${orgId}, ${id.employee}, 'employee', now()) returning id, user_id`;
  await sql`insert into employee_permits (organisation_id, member_id, permit_type, country_code, expires_on, created_by) values (${orgId}, ${members.find((m) => m.user_id === id.employee).id}, 'work_permit', 'CA', current_date + 45, ${id.hr})`;
  await sql`insert into cases (id, reference, client_id, destination_country_id, status, organisation_id) values (${caseId}, ${`GI-${run.toUpperCase()}-1`}, ${client.client.id}, ${ca.id}, 'document_collection', null), (${empCase}, ${`GI-${run.toUpperCase()}-2`}, ${client.employee.id}, ${ca.id}, 'document_collection', ${orgId})`;
  await sql`insert into case_assignments (case_id, user_id, assignment_role) values (${caseId}, ${id.caseworker}, 'caseworker'), (${caseId}, ${id.pro}, 'immigration_professional')`;
  await sql`insert into case_deadlines (case_id, label, due_at) values (${caseId}, 'مهلت نمونه', now() + interval '12 days')`;
  await sql`insert into document_requests (case_id, requested_from_client_id, document_type, requested_by, status, due_at) values (${caseId}, ${client.client.id}, 'passport', ${id.caseworker}, 'requested', now() + interval '9 days'), (${empCase}, ${client.employee.id}, 'passport', ${id.caseworker}, 'requested', now() + interval '9 days')`;
  const invoices = [];
  for (const [n, c, o, st, paid] of [["A", client.client.id, null, "issued", 0], ["B", client.client.id, null, "paid", 25000000], ["C", null, orgId, "issued", 0]]) {
    const [inv] = await sql`insert into invoices (number, client_id, organisation_id, status, currency, subtotal, total, amount_paid, issued_at, due_at) values (${`INV-${run}-${n}`}, ${c}, ${o}, 'draft', 'IRR', 25000000, 25000000, 0, null, now() + interval '14 days') returning id`;
    await sql`insert into invoice_items (invoice_id, description, quantity, unit_amount, amount) values (${inv.id}, 'خدمات نمونه', 1, 25000000, 25000000)`;
    await sql`update invoices set status = 'issued', issued_at = now() where id = ${inv.id}`;
    if (paid) await sql`update invoices set status = ${st}, amount_paid = ${paid} where id = ${inv.id}`;
    if (paid) await sql`insert into payments (invoice_id, provider, provider_reference, amount, currency, status, idempotency_key, verified_at) values (${inv.id}, 'test', ${`T-${run}`}, ${paid}, 'IRR', 'succeeded', ${randomUUID()}, now())`;
    invoices.push(inv.id);
  }
  const conv = {};
  for (const [k, kind, cols, by, text] of [["case", "case", { case_id: caseId }, id.client, "سلام، مدارک نمونه را بارگذاری کردم."], ["support", "support", {}, id.client, "یک پرسش نمونه دارم."], ["enquiry", "enquiry", { professional_id: proId }, id.client, "پرسش نمونه از مشاور"], ["employer", "employer", { organisation_id: orgId }, id.hr, "پیام نمونهٔ کارفرما"]]) {
    const [c] = await sql`insert into conversations ${sql({ kind, subject: `گفتگوی نمونه ${kind}`, created_by: by, ...cols })} returning id`;
    await sql`insert into messages (conversation_id, sender_id, body) values (${c.id}, ${by}, ${text})`;
    conv[k] = c.id;
  }
  return { run, id, names, cookies, proId, orgId, caseId, caseRef: `GI-${run.toUpperCase()}-1`, slug: `sample-${run}`, clientId: client.client.id, invoices, conv };
}
