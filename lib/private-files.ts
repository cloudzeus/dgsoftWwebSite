/** Files in Bunny storage that only our server can read. The storage zone is public, so the content is encrypted, with one key per file kept in the database. */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function seal(data: Buffer): { body: Buffer; secret: string } {
  const key = randomBytes(32), iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([iv, cipher.update(data), cipher.final()]);
  return { body: Buffer.concat([body, cipher.getAuthTag()]), secret: key.toString("base64") };
}

export function unseal(body: Buffer, secret: string): Buffer {
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(secret, "base64"), body.subarray(0, 12));
  decipher.setAuthTag(body.subarray(-16));
  return Buffer.concat([decipher.update(body.subarray(12, -16)), decipher.final()]);
}

async function bunny(path: string, init: RequestInit) {
  const { BUNNY_STORAGE_API_HOST: host, BUNNY_STORAGE_ZONE: zone, BUNNY_ACCESS_KEY: key } = process.env;
  if (!host || !zone || !key) throw new Error("Bunny storage is not configured");
  const res = await fetch(`${host.includes("://") ? host : `https://${host}`}/${zone}/${path}`, { ...init, headers: { AccessKey: key, "Content-Type": "application/octet-stream" }, cache: "no-store", signal: AbortSignal.timeout(30_000) });
  if (!res.ok && !(init.method === "DELETE" && res.status === 404)) throw new Error(`Bunny storage answered ${res.status}`);
  return res;
}

export async function storePrivate(path: string, data: Buffer): Promise<string> {
  const { body, secret } = seal(data);
  await bunny(path, { method: "PUT", body: new Uint8Array(body) });
  return secret;
}
export const readPrivate = async (path: string, secret: string) => unseal(Buffer.from(await (await bunny(path, {})).arrayBuffer()), secret);
export const removePrivate = async (path: string) => void (await bunny(path, { method: "DELETE" }));
