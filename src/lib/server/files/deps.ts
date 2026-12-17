import "server-only";
import { serverEnv } from "@/lib/env/server";
import type { FileDeps } from "@/modules/documents/service";
import { clamScan } from "./clamav";
import { objectStore } from "./storage";

/**
 * Storage and virus scanning as configured on this server. Without ClamAV, uploads are refused, except in development
 * when DEV_SKIP_VIRUS_SCAN=true, where files are marked "skipped" (never "clean").
 */
export function fileDeps(): FileDeps {
  const env = serverEnv();
  return {
    store: objectStore(),
    scan: env.CLAMAV_HOST ? (data) => clamScan(data, { host: env.CLAMAV_HOST!, port: env.CLAMAV_PORT }) : null,
    allowUnscanned: env.DEV_SKIP_VIRUS_SCAN === "true" && env.APP_ENV !== "production",
  };
}
