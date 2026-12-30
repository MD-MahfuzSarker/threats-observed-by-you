import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, (error, key) => (error ? reject(error) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(":").map((part) => Buffer.from(part, "hex"));
  const actual = await derive(password, salt);
  return actual.length === key.length && timingSafeEqual(actual, key);
}

export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Session tokens and API keys are random, so a plain fast hash is enough for them. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
