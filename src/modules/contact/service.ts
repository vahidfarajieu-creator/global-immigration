import { z } from "zod";
import { contactEnquiries } from "@/db/schema";
import { sha256Hex } from "@/lib/crypto";
import type { DbLike } from "@/modules/identity/types";

export const CONTACT_TOPICS = ["general", "individual", "family", "employer", "professional", "complaint"] as const;

export const contactInput = z.object({
  name: z.string().trim().min(2).max(200),
  email: z.email().max(320),
  phone: z.string().trim().max(32).regex(/^[+0-9 ()-]*$/).optional().or(z.literal("")),
  topic: z.enum(CONTACT_TOPICS),
  destinationCountry: z.string().length(2).regex(/^[A-Z]{2}$/).optional().or(z.literal("")),
  message: z.string().trim().min(10).max(5000),
  consentPrivacy: z.literal(true),
  locale: z.string().max(10),
  /** Honeypot: real users never fill this hidden field. */
  website: z.string().max(0).optional().or(z.literal("")),
});
export type ContactInput = z.input<typeof contactInput>;

export async function submitEnquiry(db: DbLike, input: ContactInput, meta: { ip?: string | null; privacyPolicyVersion?: string | null }) {
  const d = contactInput.parse(input);
  // Not using .returning(): the anonymous role may insert but not read enquiries (RLS).
  await db.insert(contactEnquiries).values({
    name: d.name,
    email: d.email.toLowerCase(),
    phone: d.phone || null,
    topic: d.topic,
    destinationCountry: d.destinationCountry || null,
    message: d.message,
    locale: d.locale,
    consentPrivacy: d.consentPrivacy,
    privacyPolicyVersion: meta.privacyPolicyVersion ?? null,
    ipHash: meta.ip ? sha256Hex(`contact:${meta.ip}`) : null,
  });
}
