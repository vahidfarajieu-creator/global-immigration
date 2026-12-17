-- Development-only uploads without a virus scanner are marked "skipped" (never "clean").
ALTER TYPE "public"."scan_status" ADD VALUE IF NOT EXISTS 'skipped';