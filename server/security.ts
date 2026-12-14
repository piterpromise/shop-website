import crypto from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

export const IS_PROD = process.env.NODE_ENV === "production";

// Ephemeral fallback secret if SESSION_SECRET is not provided, combined with DATABASE_URL salt
const BOOT_SECRET = crypto.randomBytes(32).toString("hex");
function getSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || "").trim();
  if (envSecret.length >= 16) return envSecret;
  const dbSalt = (process.env.DATABASE_URL || "maison-incandescence-local").slice(0, 32);
  return crypto.createHash("sha256").update(`${BOOT_SECRET}:${dbSalt}`).digest("hex");
}
const SESSION_SECRET = getSessionSecret();

export type SessionPayload = {
  id: string;
  email: string;
  role: "cliente" | "couturiere" | "admin";
  exp: number;
};

/* ------------------------------------------------------------------ */
/* 1. Security Headers & HTTPS Enforcement                            */
/* ------------------------------------------------------------------ */
export function applySecurityHeaders(req: IncomingMessage, res: ServerResponse): void {
  res.removeHeader("X-Powered-By");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");

  const isHttps =
    String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase() === "https";
  if (IS_PROD || isHttps) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https:",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
    ].join("; ")
  );
}

export function enforceHttpsInProduction(req: IncomingMessage, res: ServerResponse): boolean {
  if (!IS_PROD) return false;
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (!proto || proto === "https") return false;
  if (!host || host.startsWith("127.0.0.1") || host.startsWith("localhost")) return false;
  res.writeHead(301, { Location: `https://${host}${req.url || "/"}` });
  res.end();
  return true;
}

/* ------------------------------------------------------------------ */
/* 2. Restricted CORS                                                 */
/* ------------------------------------------------------------------ */
export function checkAndApplyCors(req: IncomingMessage, res: ServerResponse): boolean {
  const origin = String(req.headers.origin || "").trim();
  if (!origin) return true;

  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  const allowedList = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const sameOriginHttp = host ? `http://${host}` : "";
  const sameOriginHttps = host ? `https://${host}` : "";
  const isDevLocal =
    !IS_PROD &&
    (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) || origin === sameOriginHttp);

  const isAllowed =
    origin === sameOriginHttps ||
    origin === sameOriginHttp ||
    allowedList.includes(origin) ||
    isDevLocal;

  if (!isAllowed) {
    return false;
  }

  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token");
  return true;
}

/* ------------------------------------------------------------------ */
/* 3. Signed HttpOnly Session Cookies & CSRF Tokens                   */
/* ------------------------------------------------------------------ */
export function parseCookies(req: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {};
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function signData(data: string): string {
  return crypto.createHmac("sha256", SESSION_SECRET).update(data).digest("base64url");
}

export function createSessionToken(user: { id: string; email: string; role: SessionPayload["role"] }): string {
  const payload: SessionPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = signData(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = signData(encoded);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8")) as SessionPayload;
    if (!parsed.id || !parsed.role || !parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: IncomingMessage): SessionPayload | null {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies["maison_session"]);
}

export function setAuthCookies(
  req: IncomingMessage,
  res: ServerResponse,
  user: { id: string; email: string; role: SessionPayload["role"] }
): string {
  const token = createSessionToken(user);
  const csrf = crypto.randomBytes(24).toString("hex");
  const isHttps =
    IS_PROD ||
    String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase() === "https";
  const secureFlag = isHttps ? "; Secure" : "";
  const maxAge = 7 * 24 * 60 * 60;

  res.setHeader("Set-Cookie", [
    `maison_session=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${secureFlag}`,
    `maison_csrf=${encodeURIComponent(csrf)}; Path=/; SameSite=Lax; Max-Age=${maxAge}${secureFlag}`,
  ]);
  return csrf;
}

export function clearAuthCookies(req: IncomingMessage, res: ServerResponse): void {
  const isHttps =
    IS_PROD ||
    String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase() === "https";
  const secureFlag = isHttps ? "; Secure" : "";
  res.setHeader("Set-Cookie", [
    `maison_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`,
    `maison_csrf=; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`,
  ]);
}

export function verifyCsrfIfSessionPresent(req: IncomingMessage): boolean {
  const method = (req.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const cookies = parseCookies(req);
  const hasSession = Boolean(cookies["maison_session"]);
  const csrfCookie = cookies["maison_csrf"] || "";
  if (!hasSession || !csrfCookie) return true;
  const csrfHeader = String(req.headers["x-csrf-token"] || "").trim();
  if (!csrfHeader || csrfHeader.length !== csrfCookie.length) return false;
  return crypto.timingSafeEqual(Buffer.from(csrfHeader), Buffer.from(csrfCookie));
}

/* ------------------------------------------------------------------ */
/* 4. Sliding-Window Rate Limiter (10k+ user safe, bounded memory)     */
/* ------------------------------------------------------------------ */
type RateBucket = { count: number; resetAt: number };
const rateBuckets = new Map<string, RateBucket>();
let lastPrune = Date.now();

export function getClientIp(req: IncomingMessage): string {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket.remoteAddress || "unknown";
}

export function checkRateLimit(
  req: IncomingMessage,
  bucketPrefix: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (now - lastPrune > 60_000 || rateBuckets.size > 25_000) {
    lastPrune = now;
    for (const [k, b] of rateBuckets) {
      if (b.resetAt <= now) rateBuckets.delete(k);
    }
  }

  const key = `${bucketPrefix}:${getClientIp(req)}`;
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= limit) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/* ------------------------------------------------------------------ */
/* 5. XSS Sanitization & Input Validation                             */
/* ------------------------------------------------------------------ */
export function sanitizeText(input: unknown, maxLen = 2000): string {
  const str = String(input ?? "").trim();
  const cleaned = str
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .replace(/\u0000/g, "");
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
