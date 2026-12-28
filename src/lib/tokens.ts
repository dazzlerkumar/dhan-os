import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_PREFIX = "dos_";
const TOKEN_RANDOM_BYTES = 32;

export function generateApiToken(): string {
  return `${TOKEN_PREFIX}${randomBytes(TOKEN_RANDOM_BYTES).toString("base64url")}`;
}

export function hashApiToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyTokenHash(
  providedHashHex: string,
  storedHashHex: string,
): boolean {
  if (!/^[a-f0-9]{64}$/.test(providedHashHex)) {
    return false;
  }
  if (!/^[a-f0-9]{64}$/.test(storedHashHex)) {
    return false;
  }
  const a = Buffer.from(providedHashHex, "hex");
  const b = Buffer.from(storedHashHex, "hex");
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export function extractBearerToken(
  authorizationHeader: string | null,
): string | null {
  if (!authorizationHeader) {
    return null;
  }
  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return null;
  }
  const token = parts[1];
  if (!token || token.length < 16) {
    return null;
  }
  return token;
}
