import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { serverEnv } from "@/lib/env/server";

/** Private object storage. Objects are already encrypted by us before they arrive here. */
export interface ObjectStore {
  kind: "s3" | "local";
  put(key: string, body: Buffer): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

const KEY_RE = /^[a-z0-9/-]{10,200}$/;
function checkKey(key: string) {
  if (!KEY_RE.test(key) || key.includes("..")) throw new Error("invalid object key");
}

class S3Store implements ObjectStore {
  kind = "s3" as const;
  constructor(private client: S3Client, private bucket: string) {}
  async put(key: string, body: Buffer) {
    checkKey(key);
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: body, ContentType: "application/octet-stream" }));
  }
  async get(key: string) {
    checkKey(key);
    const r = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  }
  async remove(key: string) {
    checkKey(key);
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

export class LocalStore implements ObjectStore {
  kind = "local" as const;
  constructor(private root: string) {}
  private file(key: string) {
    checkKey(key);
    return path.join(this.root, ...key.split("/"));
  }
  async put(key: string, body: Buffer) {
    const f = this.file(key);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, body, { mode: 0o600 });
  }
  get(key: string) {
    return readFile(this.file(key));
  }
  async remove(key: string) {
    await unlink(this.file(key)).catch(() => {});
  }
}

let cached: ObjectStore | null | undefined;
/** The configured store, or null when document storage is not connected (neither S3 nor a local folder). */
export function objectStore(): ObjectStore | null {
  if (cached !== undefined) return cached;
  const env = serverEnv();
  if (env.S3_ENDPOINT && env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY) {
    cached = new S3Store(
      new S3Client({
        endpoint: env.S3_ENDPOINT,
        region: env.S3_REGION,
        forcePathStyle: true, // MinIO and most Iranian S3-compatible services
        credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
      }),
      env.S3_BUCKET,
    );
  } else if (env.LOCAL_STORAGE_DIR) {
    // A folder on the server's own disk. Files are encrypted before they are written (file-crypto.ts) and backed up nightly.
    cached = new LocalStore(env.LOCAL_STORAGE_DIR);
  } else {
    cached = null;
  }
  return cached;
}
