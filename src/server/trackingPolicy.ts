import { createHmac, timingSafeEqual } from "node:crypto";

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// Nexulex signs the original bytes, not a reserialized JSON body.
export function verifyNexulex(raw: Buffer, timestamp: string, signature: string, secret: string, now = Date.now()): boolean {
  if (secret.length < 24 || !/^\d{1,12}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const mac = createHmac("sha256", secret).update(timestamp + ".").update(raw).digest("hex");
  return safeEqual("v1=" + mac, signature);
}

export function fechaValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date = new Date(s + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === s;
}

export const AVISOS_PLAZO = [7, 3, 1, 0] as const;
