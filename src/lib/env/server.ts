import { z } from "zod";

/**
 * Server-only configuration. Nothing here may be imported into client components:
 * only variables prefixed NEXT_PUBLIC_ are ever sent to the browser.
 */
const schema = z.object({
  APP_ENV: z.enum(["development", "staging", "production", "test"]).default("development"),
  APP_URL: z.url(),
  DATABASE_URL: z.string().startsWith("postgres"),
  SESSION_SECRET: z.string().min(32),
  /** 32-byte base64 key for application-level field encryption (passport numbers, MFA secrets). */
  FIELD_ENCRYPTION_KEY: z.string().min(40),

  // Object storage: any S3-compatible service (self-hosted MinIO or an Iranian S3-compatible provider).
  S3_ENDPOINT: z.url().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  /** Store uploaded files (encrypted) in this folder on the server when no S3 bucket is configured. */
  LOCAL_STORAGE_DIR: z.string().optional(),
  /** Development only: accept uploads without a virus scan when ClamAV is not configured. Ignored in production. */
  DEV_SKIP_VIRUS_SCAN: z.enum(["true", "false"]).default("false"),
  CLAMAV_HOST: z.string().optional(),
  CLAMAV_PORT: z.coerce.number().default(3310),

  REDIS_URL: z.string().optional(),

  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default("GLOBAL IMMIGRATION <no-reply@localhost>"),
  /** Development only: when SMTP is not configured, emails are written here as JSON files instead of being sent. */
  DEV_MAIL_DIR: z.string().optional(),
  /** Staff must use two-step sign-in. Set "false" only on a local development machine. */
  STAFF_MFA_REQUIRED: z.enum(["true", "false"]).default("true"),
  SMS_PROVIDER: z.enum(["none", "kavenegar", "smsir"]).default("none"),
  SMS_API_KEY: z.string().optional(),

  PAYMENT_PROVIDER: z.enum(["none", "zarinpal"]).default("none"),
  ZARINPAL_MERCHANT_ID: z.string().optional(),
  ZARINPAL_SANDBOX: z.enum(["true", "false"]).default("true"),

  /** Any OpenAI-compatible endpoint (self-hosted model or a reachable provider). Disabled when unset. */
  AI_BASE_URL: z.url().optional(),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
});

export type ServerEnv = z.infer<typeof schema>;
let cached: ServerEnv | undefined;

export function serverEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  if (cached && source === process.env) return cached;
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid server environment: ${fields}`);
  }
  if (source === process.env) cached = parsed.data;
  return parsed.data;
}

/** Feature availability derived from configuration, used to show "pending integration" honestly in the UI. */
export function integrationStatus(env: ServerEnv) {
  return {
    storage: Boolean((env.S3_ENDPOINT && env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY) || env.LOCAL_STORAGE_DIR),
    malwareScan: Boolean(env.CLAMAV_HOST),
    email: Boolean(env.SMTP_URL),
    sms: env.SMS_PROVIDER !== "none" && Boolean(env.SMS_API_KEY),
    payments: env.PAYMENT_PROVIDER !== "none" && Boolean(env.ZARINPAL_MERCHANT_ID),
    ai: Boolean(env.AI_BASE_URL && env.AI_MODEL),
    jobs: Boolean(env.REDIS_URL),
  } as const;
}
