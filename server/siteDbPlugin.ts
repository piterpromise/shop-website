import {
  applySecurityHeaders,
  checkAndApplyCors,
  checkRateLimit,
  clearAuthCookies,
  getClientIp,
  getSessionFromRequest,
  IS_PROD,
  isValidEmail,
  sanitizeText,
  setAuthCookies,
  verifyCsrfIfSessionPresent,
} from "./security";
import type { IncomingMessage, ServerResponse } from "node:http";
import crypto from "node:crypto";
import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { Pool } from "pg";
import nodemailer from "nodemailer";
import { ImapFlow } from "imapflow";

dns.setDefaultResultOrder("ipv4first");

function loadEnvMap(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf-8");
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
        out[key] = val;
      }
    }
  } catch {
    /* ignore */
  }
  return out;
}

function getEnvValue(key: string): string {
  const fromFile = loadEnvMap()[key];
  return (fromFile || process.env[key] || "").trim();
}

function loadDatabaseUrl(): string {
  const raw = getEnvValue("DATABASE_URL");
  if (raw) return raw.split("?")[0];
  return "postgresql://site_admin:site_couture_2026@127.0.0.1:5433/site";
}

let cachedSmtp: { key: string; from: string; transporter: ReturnType<typeof nodemailer.createTransport> } | null = null;

function createSmtpTransporter() {
  const smtpUser = getEnvValue("SMTP_USER");
  const smtpPass = getEnvValue("SMTP_PASS");
  let smtpHost = getEnvValue("SMTP_HOST");
  let smtpPort = Number(getEnvValue("SMTP_PORT") || 0);

  if (!smtpUser || !smtpPass) return null;

  // Raccourci automatique Gmail si l'utilisateur met un compte @gmail.com sans SMTP_HOST
  if (!smtpHost && smtpUser.toLowerCase().endsWith("@gmail.com")) {
    smtpHost = "smtp.gmail.com";
    smtpPort = smtpPort || 465;
  }
  if (!smtpHost) return null;
  if (!smtpPort) smtpPort = 587;

  const key = `${smtpHost}:${smtpPort}:${smtpUser}:${smtpPass}`;
  if (cachedSmtp && cachedSmtp.key === key) {
    return { from: cachedSmtp.from, transporter: cachedSmtp.transporter };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
    auth: { user: smtpUser, pass: smtpPass },
  });
  const from = getEnvValue("SMTP_FROM") || smtpUser;
  cachedSmtp = { key, from, transporter };
  return { from, transporter };
}

type FastMailAttachment = {
  filename: string;
  content?: Buffer | string;
  path?: string;
  cid?: string;
  contentType?: string;
  publicUrl?: string;
};

type FastMailPayload = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  attachments?: FastMailAttachment[];
};

async function sendMailFast(payload: FastMailPayload): Promise<{ ok: boolean; id?: string; error?: string }> {
  const brevoKey = getEnvValue("BREVO_API_KEY");
  if (brevoKey) {
    const senderEmail = getEnvValue("BREVO_SENDER_EMAIL") || getEnvValue("ADMIN_EMAIL") || "maisonincandescence@gmail.com";
    const senderName = getEnvValue("BREVO_SENDER_NAME") || "Maison Incandescence";
    let htmlContent = payload.html;
    const brevoAttachments: { name: string; content: string }[] = [];

    const brevoAllowedExts = new Set([".jpg", ".jpeg", ".png", ".gif", ".bmp", ".pdf"]);
    for (const att of payload.attachments ?? []) {
      const ext = path.extname(att.filename).toLowerCase();
      let buf: Buffer | null = null;
      if (Buffer.isBuffer(att.content)) buf = att.content;
      else if (typeof att.content === "string") buf = Buffer.from(att.content);
      else if (att.path && fs.existsSync(att.path)) buf = fs.readFileSync(att.path);

      if (att.cid) {
        if (att.publicUrl) {
          htmlContent = htmlContent.split(`cid:${att.cid}`).join(att.publicUrl);
        } else if (buf) {
          const b64 = buf.toString("base64");
          const mime =
            att.contentType ||
            (ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg");
          htmlContent = htmlContent.split(`cid:${att.cid}`).join(`data:${mime};base64,${b64}`);
        }
      }
      if (buf && brevoAllowedExts.has(ext)) {
        brevoAttachments.push({ name: att.filename, content: buf.toString("base64") });
      }
    }

    const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: payload.to }],
        ...(payload.replyTo ? { replyTo: { email: payload.replyTo } } : {}),
        subject: payload.subject,
        htmlContent,
        ...(payload.text ? { textContent: payload.text } : {}),
        ...(brevoAttachments.length > 0 ? { attachment: brevoAttachments } : {}),
      }),
    });
    const json = (await resp.json().catch(() => ({}))) as { messageId?: string; message?: string; code?: string };
    if (resp.ok) {
      return { ok: true, id: json.messageId };
    }
    return { ok: false, error: json.message || json.code || `Brevo HTTP ${resp.status}` };
  }

  const resendKey = getEnvValue("RESEND_API_KEY");
  if (resendKey) {
    const from = getEnvValue("RESEND_FROM") || "Maison Incandescence <onboarding@resend.dev>";
    const resendAttachments = (payload.attachments ?? [])
      .map((att) => {
        let buf: Buffer | null = null;
        if (Buffer.isBuffer(att.content)) buf = att.content;
        else if (typeof att.content === "string") buf = Buffer.from(att.content);
        else if (att.path && fs.existsSync(att.path)) buf = fs.readFileSync(att.path);
        if (!buf) return null;
        return {
          filename: att.filename,
          content: buf.toString("base64"),
          ...(att.cid ? { content_id: att.cid } : {}),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        ...(payload.text ? { text: payload.text } : {}),
        ...(payload.replyTo ? { reply_to: payload.replyTo } : {}),
        ...(resendAttachments.length > 0 ? { attachments: resendAttachments } : {}),
      }),
    });
    const json = (await resp.json().catch(() => ({}))) as { id?: string; message?: string; error?: string };
    if (resp.ok) {
      return { ok: true, id: json.id };
    }
    const resendErr = json.message || json.error || `Resend HTTP ${resp.status}`;
    // Si Resend est en mode sandbox (onboarding@resend.dev -> 403 pour d'autres destinataires), tenter fallback SMTP si dispo
    const smtpFallback = createSmtpTransporter();
    if (resp.status === 403 && smtpFallback) {
      try {
        const info = await smtpFallback.transporter.sendMail({
          from: `"Maison Incandescence" <${smtpFallback.from}>`,
          to: payload.to,
          replyTo: payload.replyTo,
          subject: payload.subject,
          text: payload.text,
          html: payload.html,
          attachments: payload.attachments,
        });
        return { ok: true, id: info.messageId };
      } catch {
        // Garde le message Resend clair si SMTP aussi bloqué
      }
    }
    return { ok: false, error: resendErr };
  }

  const smtp = createSmtpTransporter();
  if (!smtp) {
    return { ok: false, error: "Aucun service e-mail configuré (RESEND_API_KEY ou SMTP_USER/SMTP_PASS)." };
  }
  try {
    const info = await smtp.transporter.sendMail({
      from: `"Maison Incandescence" <${smtp.from}>`,
      to: payload.to,
      replyTo: payload.replyTo,
      subject: payload.subject,
      text: payload.text,
      html: payload.html,
      attachments: payload.attachments,
    });
    return { ok: true, id: info.messageId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[site-db] SMTP sendMail error:", msg);
    return { ok: false, error: `SMTP bloqué ou expiré (${msg}). Sur Railway, configurez RESEND_API_KEY.` };
  }
}

let poolInstance: Pool | null = null;
function getPool(): Pool {
  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: loadDatabaseUrl(),
      max: Number(process.env.PG_POOL_MAX || 40),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 8_000,
    });
  }
  return poolInstance;
}

// High-concurrency read cache (absorbs 10,000+ concurrent readers, invalidated on every write)
let dashboardCache: { data: Awaited<ReturnType<typeof fetchFullDashboard>>; expiresAt: number } | null = null;
let healthCache: { counts: Record<string, number>; expiresAt: number } | null = null;
function invalidateReadCaches(): void {
  dashboardCache = null;
  healthCache = null;
}

let schemaInitPromise: Promise<void> | null = null;
async function ensureDatabaseInitialized(pool: Pool): Promise<void> {
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      const check = await pool.query(`SELECT to_regclass('public.users') AS users_table`);
      if (!check.rows[0]?.users_table) {
        const sqlPath = path.resolve(process.cwd(), "prisma", "init-site-db.sql");
        if (fs.existsSync(sqlPath)) {
          const sql = fs.readFileSync(sqlPath, "utf-8");
          await pool.query(sql);
        }
      }
      await pool.query(`
        CREATE TABLE IF NOT EXISTS user_carts (
          user_id TEXT PRIMARY KEY,
          items JSONB NOT NULL DEFAULT '[]'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE TABLE IF NOT EXISTS password_resets (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          used_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_password_resets_expires ON password_resets (expires_at);
      `);
      const envCodes = getEnvValue("ATELIER_ACCESS_CODES");
      if (envCodes) {
        for (const entry of envCodes.split(",")) {
          const raw = entry.trim();
          if (!raw) continue;
          const [codePart, rolePart] = raw.split(":");
          const code = (codePart || "").trim().toUpperCase();
          if (!code) continue;
          const role =
            rolePart === "admin" || code.startsWith("HOST-")
              ? "admin"
              : rolePart === "couturiere" || code.startsWith("COUT-")
                ? "couturiere"
                : null;
          if (!role) continue;
          await pool.query(
            `INSERT INTO access_codes (code, role) VALUES ($1, $2) ON CONFLICT (code) DO NOTHING`,
            [code, role]
          );
        }
      }
    })().catch((err) => {
      schemaInitPromise = null;
      throw err;
    });
  }
  await schemaInitPromise;
}

const MAX_JSON_BODY_BYTES = 2 * 1024 * 1024; // 2 MB max payload size

function readJsonBody(req: IncomingMessage, maxBytes = MAX_JSON_BODY_BYTES): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;
    req.on("data", (c) => {
      if (aborted) return;
      const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        aborted = true;
        req.resume();
        reject(Object.assign(new Error("Payload trop volumineux (limite dépassée)."), { statusCode: 413 }));
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString("utf-8").trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(Object.assign(err instanceof Error ? err : new Error("JSON invalide"), { statusCode: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

async function fetchFullDashboard(pool: Pool) {
  const [creationsRes, ordersRes, fittingsRes, messagesRes, reviewsRes, teamRes, settingsRes] =
    await Promise.all([
      pool.query(
        `SELECT id, title, category, model_ref AS "modelRef", price::float AS price, fabric, hours, image,
                description, fittings, lead_time AS "leadTime", structure_note AS "structureNote",
                colors, sizes, featured, available
         FROM creations ORDER BY created_at DESC`
      ),
      pool.query(
        `SELECT id, ref, client, email, phone, creation, image, model_ref AS "modelRef",
                color_name AS "colorName", size, payment_schedule AS "paymentSchedule",
                payment_method AS "paymentMethod", total::float AS total, deposit::float AS deposit,
                step, status, due_date AS "dueDate",
                COALESCE(delay_days, 0) AS "delayDays",
                COALESCE(delay_reason, '') AS "delayReason",
                notes
         FROM orders ORDER BY created_at DESC`
      ),
      pool.query(
        `SELECT id, client, phone, type, date, time, salon, stylist, status
         FROM fittings ORDER BY date ASC, time ASC`
      ),
      pool.query(
        `SELECT id, name, email, subject, body, date, read, replied, COALESCE(thread, '[]'::jsonb) AS thread
         FROM messages ORDER BY created_at DESC`
      ),
      pool.query(
        `SELECT id, client, model, rating::float AS rating, quote, avatar, published
         FROM reviews ORDER BY created_at DESC`
      ),
      pool.query(
        `SELECT id, name, role, email, avatar
         FROM team_members ORDER BY created_at ASC`
      ),
      pool.query(
        `SELECT profile_name, profile_role, profile_email, profile_phone, profile_avatar,
                atelier_name, show_events_section, show_silhouette_section, satisfaction
         FROM atelier_settings WHERE id = 'default' LIMIT 1`
      ),
    ]);

  const s = settingsRes.rows[0];
  return {
    creations: creationsRes.rows,
    orders: ordersRes.rows,
    fittings: fittingsRes.rows,
    messages: messagesRes.rows,
    reviews: reviewsRes.rows,
    team: teamRes.rows,
    profile: {
      name: s?.profile_name ?? "",
      role: s?.profile_role ?? "",
      email: s?.profile_email ?? "",
      phone: s?.profile_phone ?? "",
      avatar: s?.profile_avatar ?? "",
      atelier: s?.atelier_name ?? "Maison Incandescence",
    },
    satisfaction: Array.isArray(s?.satisfaction) ? s.satisfaction : [0, 0, 0, 0, 0],
    showEventsSection: Boolean(s?.show_events_section),
    showSilhouetteSection: Boolean(s?.show_silhouette_section),
  };
}

async function persistCollection(pool: Pool, key: string, value: unknown) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    if (key === "creations" && Array.isArray(value)) {
      await client.query("DELETE FROM creations");
      for (const c of value) {
        await client.query(
          `INSERT INTO creations
            (id, title, slug, category, model_ref, price, fabric, hours, image,
             description, fittings, lead_time, structure_note, colors, sizes, featured, available, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb,$15::jsonb,$16,$17,NOW())`,
          [
            c.id,
            c.title ?? "",
            `${(c.title ?? "creation").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${c.id}`,
            c.category ?? "wedding",
            c.modelRef ?? "",
            Number(c.price) || 0,
            c.fabric ?? "",
            Number(c.hours) || 0,
            c.image ?? "",
            c.description ?? "",
            c.fittings ?? "",
            c.leadTime ?? "",
            c.structureNote ?? "",
            JSON.stringify(c.colors ?? []),
            JSON.stringify(c.sizes ?? []),
            Boolean(c.featured),
            c.available !== false,
          ]
        );
      }
    } else if (key === "orders" && Array.isArray(value)) {
      await client.query("DELETE FROM orders");
      for (const o of value) {
        await client.query(
          `INSERT INTO orders
            (id, ref, client, email, phone, creation, image, model_ref, color_name, size,
             payment_schedule, payment_method, total, deposit, step, status, due_date, delay_days, delay_reason, notes, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,NOW())`,
          [
            o.id,
            o.ref ?? o.id,
            o.client ?? "",
            o.email ?? "",
            o.phone ?? "",
            o.creation ?? "",
            o.image ?? "",
            o.modelRef ?? "",
            o.colorName ?? "",
            o.size ?? "",
            o.paymentSchedule ?? "",
            o.paymentMethod ?? "",
            Number(o.total) || 0,
            Number(o.deposit) || 0,
            o.step ?? "ESQUISSE",
            o.status ?? "EN_CONFECTION",
            o.dueDate ?? "",
            Math.max(0, Math.min(14, Number(o.delayDays) || 0)),
            o.delayReason ?? "",
            o.notes ?? "",
          ]
        );
      }
    } else if (key === "fittings" && Array.isArray(value)) {
      await client.query("DELETE FROM fittings");
      for (const f of value) {
        await client.query(
          `INSERT INTO fittings (id, client, phone, type, date, time, salon, stylist, status, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())`,
          [
            f.id,
            f.client ?? "",
            f.phone ?? "",
            f.type ?? "",
            f.date ?? "",
            f.time ?? "",
            f.salon ?? "",
            f.stylist ?? "",
            f.status ?? "EN_ATTENTE",
          ]
        );
      }
    } else if (key === "messages" && Array.isArray(value)) {
      await client.query("DELETE FROM messages");
      for (const m of value) {
        await client.query(
          `INSERT INTO messages (id, name, email, subject, body, date, read, replied, thread, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,NOW())`,
          [
            m.id,
            m.name ?? "",
            m.email ?? "",
            m.subject ?? "",
            m.body ?? "",
            m.date ?? "",
            Boolean(m.read),
            Boolean(m.replied),
            JSON.stringify(Array.isArray(m.thread) ? m.thread : []),
          ]
        );
      }
    } else if (key === "reviews" && Array.isArray(value)) {
      await client.query("DELETE FROM reviews");
      for (const r of value) {
        await client.query(
          `INSERT INTO reviews (id, client, model, rating, quote, avatar, published, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())`,
          [
            r.id,
            r.client ?? "",
            r.model ?? "",
            Number(r.rating) || 5,
            r.quote ?? "",
            r.avatar ?? "",
            Boolean(r.published),
          ]
        );
      }
    } else if (key === "team" && Array.isArray(value)) {
      await client.query("DELETE FROM team_members");
      for (const t of value) {
        await client.query(
          `INSERT INTO team_members (id, name, role, email, avatar, updated_at)
           VALUES ($1,$2,$3,$4,$5,NOW())`,
          [t.id, t.name ?? "", t.role ?? "", t.email ?? "", t.avatar ?? ""]
        );
      }
    } else if (key === "profile" && value && typeof value === "object") {
      const p = value as Record<string, string>;
      await client.query(
        `INSERT INTO atelier_settings (id, profile_name, profile_role, profile_email, profile_phone, profile_avatar, atelier_name, updated_at)
         VALUES ('default', $1, $2, $3, $4, $5, $6, NOW())
         ON CONFLICT (id) DO UPDATE SET
           profile_name = EXCLUDED.profile_name,
           profile_role = EXCLUDED.profile_role,
           profile_email = EXCLUDED.profile_email,
           profile_phone = EXCLUDED.profile_phone,
           profile_avatar = EXCLUDED.profile_avatar,
           atelier_name = EXCLUDED.atelier_name,
           updated_at = NOW()`,
        [p.name ?? "", p.role ?? "", p.email ?? "", p.phone ?? "", p.avatar ?? "", p.atelier ?? "Maison Incandescence"]
      );
    } else if (key === "showEventsSection") {
      await client.query(
        `INSERT INTO atelier_settings (id, show_events_section, updated_at)
         VALUES ('default', $1, NOW())
         ON CONFLICT (id) DO UPDATE SET show_events_section = EXCLUDED.show_events_section, updated_at = NOW()`,
        [Boolean(value)]
      );
    } else if (key === "showSilhouetteSection") {
      await client.query(
        `INSERT INTO atelier_settings (id, show_silhouette_section, updated_at)
         VALUES ('default', $1, NOW())
         ON CONFLICT (id) DO UPDATE SET show_silhouette_section = EXCLUDED.show_silhouette_section, updated_at = NOW()`,
        [Boolean(value)]
      );
    } else if (key === "satisfaction" && Array.isArray(value)) {
      await client.query(
        `INSERT INTO atelier_settings (id, satisfaction, updated_at)
         VALUES ('default', $1::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE SET satisfaction = EXCLUDED.satisfaction, updated_at = NOW()`,
        [JSON.stringify(value)]
      );
    }

    await client.query(
      `INSERT INTO audit_logs (action, entity, summary) VALUES ('SYNC', $1, $2)`,
      [key, Array.isArray(value) ? `${value.length} enregistrement(s)` : "Paramètre mis à jour"]
    );

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function handleSiteApiRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const urlRaw = req.url || "";
  if (!urlRaw.startsWith("/api/site")) return false;

  await (async () => {
    const parsed = new URL(urlRaw, "http://127.0.0.1");
    const pathname = parsed.pathname;
    const method = (req.method || "GET").toUpperCase();
    const pool = getPool();

    applySecurityHeaders(req, res);
    if (!checkAndApplyCors(req, res)) {
      return sendJson(res, 403, { ok: false, error: "Origine CORS non autorisée." });
    }
    if (method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    const logSecurity = (summary: string) => {
      void pool
        .query(`INSERT INTO audit_logs (action, entity, summary) VALUES ('SECURITY', 'security', $1)`, [
          `[${getClientIp(req)}] ${summary}`.slice(0, 500),
        ])
        .catch(() => {});
    };

      try {
        // Rate limiting par IP (anti-bruteforce & anti-DDoS — en RAM avant la BD)
        const isAuthRoute = pathname.startsWith("/api/site/auth/");
        const isActionRoute =
          pathname === "/api/site/orders" ||
          pathname.startsWith("/api/site/send-");
        const rl = isAuthRoute
          ? checkRateLimit(req, "auth", 25, 5 * 60_000)
          : isActionRoute
            ? checkRateLimit(req, "action", 30, 5 * 60_000)
            : checkRateLimit(req, "api", 400, 60_000);
        if (!rl.allowed) {
          res.setHeader("Retry-After", String(rl.retryAfterSec));
          logSecurity(`Rate limit atteint sur ${method} ${pathname}`);
          return sendJson(res, 429, {
            ok: false,
            error: "Trop de requêtes. Veuillez patienter quelques instants.",
          });
        }

        // Protection CSRF sur les requêtes mutantes avec session active
        if (!verifyCsrfIfSessionPresent(req)) {
          logSecurity(`Jeton CSRF invalide sur ${method} ${pathname}`);
          return sendJson(res, 403, { ok: false, error: "Jeton de sécurité CSRF invalide." });
        }

        const session = getSessionFromRequest(req);
        const isStaffSession = Boolean(session && (session.role === "admin" || session.role === "couturiere"));

        // Verrouillage pré-BD des routes Admin/Staff/Authentifiées (protège la BD contre les requêtes non autorisées)
        if (
          (pathname === "/api/site/reset" && (!session || session.role !== "admin")) ||
          ((pathname === "/api/site/users" ||
            pathname === "/api/site/send-reply-email" ||
            pathname === "/api/site/send-order-update-email" ||
            pathname === "/api/site/sync-replies") &&
            !isStaffSession) ||
          (pathname === "/api/site/orders" && method === "POST" && !session)
        ) {
          logSecurity(`Accès bloqué avant BD sur ${method} ${pathname} (role=${session?.role ?? "anonyme"})`);
          return sendJson(res, session ? 403 : 401, {
            ok: false,
            error: session ? "Accès refusé." : "Authentification requise.",
          });
        }

        await ensureDatabaseInitialized(pool);

        // 1. Health & live table counts (cache 3s pour haute charge)
        if (pathname === "/api/site/health" && method === "GET") {
          const now = Date.now();
          if (healthCache && healthCache.expiresAt > now) {
            return sendJson(res, 200, { ok: true, database: "site", counts: healthCache.counts });
          }
          const r = await pool.query(`
            SELECT
              (SELECT count(*)::int FROM creations) AS creations,
              (SELECT count(*)::int FROM orders) AS orders,
              (SELECT count(*)::int FROM fittings) AS fittings,
              (SELECT count(*)::int FROM messages) AS messages,
              (SELECT count(*)::int FROM reviews) AS reviews,
              (SELECT count(*)::int FROM team_members) AS team
          `);
          healthCache = { counts: r.rows[0], expiresAt: now + 3_000 };
          return sendJson(res, 200, { ok: true, database: "site", counts: r.rows[0] });
        }

        // 2. Full Dashboard snapshot (cache lecture 3s -> absorbe 10 000+ connexions simultanées)
        if (pathname === "/api/site/dashboard" && method === "GET") {
          const now = Date.now();
          if (dashboardCache && dashboardCache.expiresAt > now) {
            return sendJson(res, 200, { ok: true, data: dashboardCache.data });
          }
          const data = await fetchFullDashboard(pool);
          dashboardCache = { data, expiresAt: now + 3_000 };
          return sendJson(res, 200, { ok: true, data });
        }

        // 3. Atomic collection sync (verrouillage des clés Admin/Couturière)
        const colMatch = pathname.match(/^\/api\/site\/dashboard\/([a-zA-Z]+)$/);
        if (colMatch && method === "PUT") {
          const key = colMatch[1];
          const staffOnlyKeys = new Set([
            "creations",
            "orders",
            "team",
            "profile",
            "showEventsSection",
            "showSilhouetteSection",
            "satisfaction",
          ]);
          const clientAllowedKeys = new Set(["fittings", "messages", "reviews"]);
          if (!staffOnlyKeys.has(key) && !clientAllowedKeys.has(key)) {
            return sendJson(res, 400, { ok: false, error: "Collection invalide." });
          }
          if (staffOnlyKeys.has(key) && !isStaffSession) {
            logSecurity(`Tentative non autorisée PUT /dashboard/${key} (role=${session?.role ?? "anonyme"})`);
            return sendJson(res, session ? 403 : 401, {
              ok: false,
              error: "Accès réservé à l'administration ou aux couturières de l'atelier.",
            });
          }
          if (clientAllowedKeys.has(key) && !session) {
            logSecurity(`Tentative anonyme PUT /dashboard/${key}`);
            return sendJson(res, 401, {
              ok: false,
              error: "Veuillez vous connecter pour effectuer cette action.",
            });
          }
          const body = (await readJsonBody(req)) as { value: unknown };
          await persistCollection(pool, key, body.value);
          invalidateReadCaches();
          return sendJson(res, 200, { ok: true, key });
        }

        // 3b. Atomic creation of one or more orders (+ vérification serveur des prix & acomptes)
        if (pathname === "/api/site/orders" && method === "POST") {
          if (!session) {
            logSecurity("Tentative de commande sans session authentifiée");
            return sendJson(res, 401, { ok: false, error: "Connexion requise pour enregistrer une commande." });
          }
          const body = (await readJsonBody(req)) as {
            order?: Record<string, any>;
            orders?: Record<string, any>[];
            message?: Record<string, any>;
          };
          const incomingOrders = Array.isArray(body.orders)
            ? body.orders
            : body.order
            ? [body.order]
            : [];

          if (incomingOrders.length === 0 || incomingOrders.length > 50) {
            return sendJson(res, 400, { ok: false, error: "Nombre de commandes invalide." });
          }

          // Vérification stricte des prix & acomptes côté serveur (anti-fraude)
          const dbCreations = await pool.query(`SELECT model_ref, title, price::float AS price FROM creations`);
          const priceByRef = new Map<string, number>();
          for (const row of dbCreations.rows) {
            if (row.model_ref && Number(row.price) > 0) {
              priceByRef.set(String(row.model_ref).trim().toUpperCase(), Number(row.price));
            }
          }

          for (const o of incomingOrders) {
            const total = Number(o.total);
            const deposit = Number(o.deposit);
            const schedule = String(o.paymentSchedule ?? "").toUpperCase();
            if (!Number.isFinite(total) || total <= 0 || total > 100_000_000) {
              logSecurity(`Prix invalide détecté sur commande (${total})`);
              return sendJson(res, 400, { ok: false, error: "Montant total de commande invalide." });
            }
            if (!Number.isFinite(deposit) || deposit < 0 || deposit > total) {
              logSecurity(`Acompte invalide détecté sur commande (deposit=${deposit}, total=${total})`);
              return sendJson(res, 400, { ok: false, error: "Montant d'acompte invalide." });
            }
            const expectedMinDeposit =
              schedule === "AU_DEBUT"
                ? total
                : schedule === "DEUX_TRANCHES"
                  ? Math.round(total * 0.5)
                  : 0;
            if (deposit + 10 < expectedMinDeposit) {
              logSecurity(`Fraude acompte détectée (${deposit} < ${expectedMinDeposit}, schedule=${schedule})`);
              return sendJson(res, 400, {
                ok: false,
                error: "Anomalie tarifaire détectée : l'acompte ne correspond pas à l'échéancier.",
              });
            }
            const mRef = String(o.modelRef ?? "").trim().toUpperCase();
            if (mRef && priceByRef.has(mRef)) {
              const unitDbPrice = priceByRef.get(mRef)!;
              if (total + 10 < unitDbPrice) {
                logSecurity(`Fraude prix unitaire détectée (ref=${mRef}, total=${total} < db=${unitDbPrice})`);
                return sendJson(res, 400, {
                  ok: false,
                  error: "Anomalie tarifaire détectée : le prix ne correspond pas au catalogue.",
                });
              }
            }
          }

          const client = await pool.connect();
          try {
            await client.query("BEGIN");
            for (const o of incomingOrders) {
              const id = String(o.id || `or_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
              let orderRef = String(o.ref || id).trim();
              const existingRef = await client.query(`SELECT id FROM orders WHERE ref = $1 LIMIT 1`, [orderRef]);
              if (existingRef.rows[0] && existingRef.rows[0].id !== id) {
                orderRef = `${orderRef}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
              }
              await client.query(
                `INSERT INTO orders
                  (id, ref, client, email, phone, creation, image, model_ref, color_name, size,
                   payment_schedule, payment_method, total, deposit, step, status, due_date, delay_days, delay_reason, notes, updated_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,NOW())
                 ON CONFLICT (id) DO UPDATE SET
                   ref = EXCLUDED.ref,
                   client = EXCLUDED.client,
                   email = EXCLUDED.email,
                   phone = EXCLUDED.phone,
                   creation = EXCLUDED.creation,
                   image = EXCLUDED.image,
                   model_ref = EXCLUDED.model_ref,
                   color_name = EXCLUDED.color_name,
                   size = EXCLUDED.size,
                   payment_schedule = EXCLUDED.payment_schedule,
                   payment_method = EXCLUDED.payment_method,
                   total = EXCLUDED.total,
                   deposit = EXCLUDED.deposit,
                   step = EXCLUDED.step,
                   status = EXCLUDED.status,
                   due_date = EXCLUDED.due_date,
                   delay_days = EXCLUDED.delay_days,
                   delay_reason = EXCLUDED.delay_reason,
                   notes = EXCLUDED.notes,
                   updated_at = NOW()`,
                [
                  id,
                  orderRef,
                  o.client ?? "",
                  o.email ?? "",
                  o.phone ?? "",
                  o.creation ?? "",
                  o.image ?? "",
                  o.modelRef ?? "",
                  o.colorName ?? "",
                  o.size ?? "",
                  o.paymentSchedule ?? "",
                  o.paymentMethod ?? "",
                  Number(o.total) || 0,
                  Number(o.deposit) || 0,
                  o.step ?? "ESQUISSE",
                  o.status ?? "EN_CONFECTION",
                  o.dueDate ?? "",
                  Math.max(0, Math.min(14, Number(o.delayDays) || 0)),
                  o.delayReason ?? "",
                  o.notes ?? "",
                ]
              );
            }

            if (body.message && body.message.id) {
              const m = body.message;
              await client.query(
                `INSERT INTO messages (id, name, email, subject, body, date, read, replied, thread, updated_at)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,NOW())
                 ON CONFLICT (id) DO NOTHING`,
                [
                  m.id,
                  m.name ?? "",
                  m.email ?? "",
                  m.subject ?? "",
                  m.body ?? "",
                  m.date ?? "",
                  Boolean(m.read),
                  Boolean(m.replied),
                  JSON.stringify(Array.isArray(m.thread) ? m.thread : []),
                ]
              );
            }

            await client.query("COMMIT");
            invalidateReadCaches();
            return sendJson(res, 201, { ok: true, count: incomingOrders.length });
          } catch (err) {
            await client.query("ROLLBACK");
            throw err;
          } finally {
            client.release();
          }
        }

        // 4. Instant indexed PostgreSQL search across all entities
        if (pathname === "/api/site/search" && method === "GET") {
          const q = (parsed.searchParams.get("q") || "").trim();
          if (!q) return sendJson(res, 200, { ok: true, results: [] });
          const like = `%${q}%`;
          const [orders, fittings, messages, creations] = await Promise.all([
            pool.query(
              `SELECT id, ref, client, creation, total::float AS total FROM orders
               WHERE ref ILIKE $1 OR client ILIKE $1 OR creation ILIKE $1 OR notes ILIKE $1
               ORDER BY created_at DESC LIMIT 8`,
              [like]
            ),
            pool.query(
              `SELECT id, client, type, date, time, salon FROM fittings
               WHERE client ILIKE $1 OR type ILIKE $1 OR salon ILIKE $1
               ORDER BY date ASC LIMIT 8`,
              [like]
            ),
            pool.query(
              `SELECT id, name, subject, body, date FROM messages
               WHERE name ILIKE $1 OR subject ILIKE $1 OR body ILIKE $1
               ORDER BY created_at DESC LIMIT 8`,
              [like]
            ),
            pool.query(
              `SELECT id, title, fabric, model_ref AS "modelRef", price::float AS price FROM creations
               WHERE title ILIKE $1 OR fabric ILIKE $1 OR model_ref ILIKE $1
               ORDER BY created_at DESC LIMIT 8`,
              [like]
            ),
          ]);
          return sendJson(res, 200, {
            ok: true,
            results: {
              orders: orders.rows,
              fittings: fittings.rows,
              messages: messages.rows,
              creations: creations.rows,
            },
          });
        }

        // 5. Envoi d'e-mail d'essayage (client + admin) avec toutes les informations
        if (pathname === "/api/site/send-fitting-email" && method === "POST") {
          const body = (await readJsonBody(req)) as {
            client?: string;
            email?: string;
            phone?: string;
            fittingType?: string;
            date?: string;
            readableDate?: string;
            time?: string;
            notes?: string;
            adminEmail?: string;
          };

          const clientName = String(body.client ?? "").trim();
          const clientEmail = String(body.email ?? "").trim();
          const clientPhone = String(body.phone ?? "").trim();
          const fittingType = String(body.fittingType ?? "Essayage Sur-Mesure").trim();
          const dateLabel = String(body.readableDate ?? body.date ?? "").trim();
          const timeSlot = String(body.time ?? "").trim();
          const notes = String(body.notes ?? "").trim();
          const adminTo =
            getEnvValue("ADMIN_EMAIL") ||
            String(body.adminEmail ?? "").trim() ||
            "maisonincandescence@gmail.com";

          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
          if (!emailRegex.test(clientEmail)) {
            return sendJson(res, 400, { ok: false, error: "Adresse e-mail invalide" });
          }

          const esc = (s: string) =>
            s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

          const detailsHtml = `
            <table style="width:100%;border-collapse:collapse;margin:18px 0;font-size:14px;">
              <tr><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Cliente</td><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#1a1714;">${esc(clientName)}</td></tr>
              <tr><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">E-mail</td><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#1a1714;">${esc(clientEmail)}</td></tr>
              <tr><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Téléphone / WhatsApp</td><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#1a1714;">${esc(clientPhone)}</td></tr>
              <tr><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Type d'essayage</td><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#1a1714;">${esc(fittingType)}</td></tr>
              <tr><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Date souhaitée</td><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#1a1714;">${esc(dateLabel)}</td></tr>
              <tr><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Créneau horaire</td><td style="padding:9px 12px;border-bottom:1px solid #eadfd2;color:#1a1714;">${esc(timeSlot)}</td></tr>
              <tr><td style="padding:9px 12px;color:#74634f;font-weight:600;">Notes &amp; souhaits</td><td style="padding:9px 12px;color:#1a1714;">${esc(notes || "Aucune note particulière")}</td></tr>
            </table>
          `;

          const wrapMail = (heading: string, intro: string) => `
            <div style="font-family:'Poppins',Arial,sans-serif;max-width:600px;margin:0 auto;background:#fbf8f3;border:1px solid #e4d8c8;border-radius:18px;padding:28px;color:#1a1714;">
              <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#9b522c;font-weight:700;">Maison Incandescence · Yaoundé, Cameroun</p>
              <h2 style="margin:0 0 12px;font-family:Georgia,serif;font-size:24px;color:#1a1714;">${heading}</h2>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#4a4035;">${intro}</p>
              ${detailsHtml}
              <p style="margin:18px 0 0;font-size:12px;color:#74634f;">Atelier Maison Incandescence — Yaoundé, Cameroun · Sur rendez-vous.</p>
            </div>
          `;

          const results = await Promise.all([
            sendMailFast({
              to: clientEmail,
              subject: `Confirmation de votre essayage — ${dateLabel} à ${timeSlot}`,
              html: wrapMail(
                "Votre demande d'essayage est bien enregistrée",
                `Bonjour ${esc(clientName)}, merci pour votre confiance. Voici le récapitulatif complet de votre séance d'essayage à notre atelier de Yaoundé :`
              ),
            }),
            sendMailFast({
              to: adminTo,
              replyTo: clientEmail,
              subject: `Nouvel essayage : ${clientName} — ${dateLabel} à ${timeSlot}`,
              html: wrapMail(
                "Nouvelle réservation d'essayage",
                `Une nouvelle demande d'essayage vient d'être soumise depuis le Grand Catalogue :`
              ),
            }),
          ]);
          const dispatched = results.some((r) => r.ok);
          const smtpError = results.find((r) => !r.ok)?.error || "";

          void pool
            .query(
              `INSERT INTO audit_logs (action, entity, summary) VALUES ('EMAIL', 'fittings', $1)`,
              [
                `${dispatched ? "Envoyé" : smtpError || "Non envoyé"} -> Cliente: ${clientEmail} & Admin: ${adminTo} (${fittingType}, ${dateLabel} ${timeSlot})`,
              ]
            )
            .catch(() => {});

          return sendJson(res, 200, {
            ok: true,
            dispatched,
            smtpError: smtpError || undefined,
            recipients: [clientEmail, adminTo],
          });
        }

        // 5b. Envoi d'e-mail de commande avec les vraies photos des modèles embarquées (CID + pièces jointes)
        if (pathname === "/api/site/send-order-email" && method === "POST") {
          const body = (await readJsonBody(req)) as {
            orderRef?: string;
            clientName?: string;
            clientEmail?: string;
            clientPhone?: string;
            dueDateDisplay?: string;
            scheduleLabel?: string;
            methodLabel?: string;
            totalAmountXaf?: number;
            paidAmountXaf?: number;
            senderPhone?: string;
            receiverWallet?: string;
            operatorConfirmationCode?: string;
            measurements?: string;
            customNotes?: string;
            items?: Array<{
              name?: string;
              model?: string;
              category?: string;
              colorName?: string;
              size?: string;
              qty?: number;
              price?: string;
              fabric?: string;
              craftHours?: string;
              image?: string;
            }>;
          };

          const orderRef = String(body.orderRef ?? "").trim();
          const clientName = String(body.clientName ?? "").trim();
          const clientEmail = String(body.clientEmail ?? "").trim();
          const clientPhone = String(body.clientPhone ?? "").trim();
          const dueDateDisplay = String(body.dueDateDisplay ?? "").trim();
          const scheduleLabel = String(body.scheduleLabel ?? "").trim();
          const methodLabel = String(body.methodLabel ?? "").trim();
          const totalAmountXaf = Number(body.totalAmountXaf) || 0;
          const paidAmountXaf = Number(body.paidAmountXaf) || 0;
          const remainingXaf = Math.max(0, totalAmountXaf - paidAmountXaf);
          const senderPhone = String(body.senderPhone ?? "").trim();
          const receiverWallet = String(body.receiverWallet ?? "").trim();
          const operatorCode = String(body.operatorConfirmationCode ?? "").trim();
          const measurements = String(body.measurements ?? "").trim();
          const customNotes = String(body.customNotes ?? "").trim();
          const items = Array.isArray(body.items) ? body.items : [];

          const adminTo = getEnvValue("ADMIN_EMAIL") || getEnvValue("SMTP_USER") || "maisonincandescence@gmail.com";
          const esc = (s: string) =>
            s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

          const publicDir = path.resolve(process.cwd(), "public");
          const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
          const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
          const publicBaseUrl =
            host && !host.startsWith("127.0.0.1") && !host.startsWith("localhost") ? `${proto}://${host}` : "";
          const attachments: FastMailAttachment[] = [];
          const modelsHtml = items
            .map((it, idx) => {
              const cid = `model_${idx + 1}@maison`;
              const rawImg = String(it.image ?? "").trim();
              const relImg = rawImg.replace(/^\/+/, "");
              const absImg = relImg ? path.resolve(publicDir, relImg) : "";
              const hasLocalImg =
                Boolean(absImg) &&
                absImg.startsWith(publicDir + path.sep) &&
                fs.existsSync(absImg);
              const publicUrl = /^https?:\/\//i.test(rawImg)
                ? rawImg
                : publicBaseUrl && relImg
                  ? `${publicBaseUrl}/${relImg}`
                  : "";
              if (hasLocalImg) {
                const ext = path.extname(absImg) || ".webp";
                const safeModel = String(it.model || `modele_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
                attachments.push({
                  filename: `${safeModel}${ext}`,
                  path: absImg,
                  cid,
                  publicUrl,
                });
              }

              return `
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:separate;border-spacing:0;margin-bottom:18px;border:1px solid #e4d8c8;border-radius:16px;background:#ffffff;overflow:hidden;">
                  ${
                    hasLocalImg
                      ? `<tr>
                          <td style="padding:0;background:#f4ece1;">
                            <img src="cid:${cid}" alt="${esc(it.name || "Modèle")}" style="display:block;width:100%;max-width:100%;height:auto;max-height:480px;object-fit:cover;border:0;" />
                          </td>
                        </tr>`
                      : ""
                  }
                  <tr>
                    <td style="padding:18px 20px;font-family:'Google Sans',Roboto,'Segoe UI',Helvetica,Arial,sans-serif;color:#1a1714;">
                      <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#9b522c;margin-bottom:4px;">
                        Modèle #${idx + 1} · Réf. ${esc(it.model || "—")}
                      </div>
                      <div style="font-family:Georgia,'Times New Roman',serif;font-size:21px;font-weight:700;line-height:1.25;color:#1a1714;margin:0 0 12px;">
                        ${esc(it.name || "")}
                      </div>
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-family:'Google Sans',Roboto,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13.5px;">
                        <tr>
                          <td style="padding:7px 0;border-top:1px solid #efe6da;color:#74634f;font-weight:600;width:38%;">Quantité</td>
                          <td style="padding:7px 0;border-top:1px solid #efe6da;color:#1a1714;font-weight:700;">×${Number(it.qty) || 1}</td>
                        </tr>
                        <tr>
                          <td style="padding:7px 0;border-top:1px solid #efe6da;color:#74634f;font-weight:600;">Nuance / Couleur</td>
                          <td style="padding:7px 0;border-top:1px solid #efe6da;color:#1a1714;font-weight:600;">${esc(it.colorName || "Sur-Mesure")}</td>
                        </tr>
                        <tr>
                          <td style="padding:7px 0;border-top:1px solid #efe6da;color:#74634f;font-weight:600;">Patronage / Taille</td>
                          <td style="padding:7px 0;border-top:1px solid #efe6da;color:#1a1714;font-weight:600;">${esc(it.size || "Sur-Mesure")}</td>
                        </tr>
                        <tr>
                          <td style="padding:7px 0;border-top:1px solid #efe6da;color:#74634f;font-weight:600;">Étoffe &amp; Façonnage</td>
                          <td style="padding:7px 0;border-top:1px solid #efe6da;color:#1a1714;">${esc(it.fabric || "")} <span style="color:#74634f;">(${esc(it.craftHours || "")})</span></td>
                        </tr>
                        <tr>
                          <td style="padding:7px 0 0;border-top:1px solid #efe6da;color:#74634f;font-weight:600;">Prix unitaire</td>
                          <td style="padding:7px 0 0;border-top:1px solid #efe6da;color:#9b522c;font-weight:700;">${esc(it.price || "")}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              `;
            })
            .join("");

          const htmlBody = `
            <div style="font-family:'Google Sans',Roboto,'Segoe UI',Helvetica,Arial,sans-serif;max-width:640px;margin:0 auto;background:#fbf8f3;border:1px solid #e4d8c8;border-radius:18px;padding:28px;color:#1a1714;">
              <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#9b522c;font-weight:700;">Maison Incandescence · Fiche de Confection Officielle</p>
              <h2 style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:700;color:#1a1714;">Dossier ${esc(orderRef)}</h2>
              <p style="margin:0 0 20px;font-size:13.5px;color:#4a4035;">Preuve de paiement validée : <strong style="color:#1a1714;">${esc(operatorCode)}</strong></p>

              <h3 style="margin:0 0 10px;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;color:#9b522c;">1. Coordonnées Cliente</h3>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin-bottom:20px;font-family:'Google Sans',Roboto,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13.5px;background:#ffffff;border:1px solid #eadfd2;border-radius:12px;">
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;width:38%;">Cliente</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#1a1714;"><strong>${esc(clientName)}</strong></td></tr>
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Téléphone / WhatsApp</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#1a1714;"><strong>${esc(clientPhone)}</strong></td></tr>
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">E-mail</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#1a1714;">${esc(clientEmail)}</td></tr>
                <tr><td style="padding:9px 14px;color:#74634f;font-weight:600;">Livraison souhaitée</td><td style="padding:9px 14px;color:#1a1714;"><strong>${esc(dueDateDisplay)}</strong></td></tr>
              </table>

              <h3 style="margin:0 0 10px;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;color:#9b522c;">2. Modèle(s) à confectionner</h3>
              ${modelsHtml}

              <h3 style="margin:20px 0 10px;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;color:#9b522c;">3. Mesures &amp; Exigences Couture</h3>
              <div style="padding:14px 16px;border-radius:12px;background:#ffffff;border:1px solid #eadfd2;font-family:'Google Sans',Roboto,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13.5px;line-height:1.6;margin-bottom:20px;color:#1a1714;">
                <div><strong style="color:#74634f;">Mensurations :</strong> ${esc(measurements)}</div>
                <div style="margin-top:8px;"><strong style="color:#74634f;">Instructions couturière :</strong> <strong>${esc(customNotes)}</strong></div>
              </div>

              <h3 style="margin:0 0 10px;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;color:#9b522c;">4. Règlement &amp; Traçabilité</h3>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-family:'Google Sans',Roboto,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13.5px;background:#ffffff;border:1px solid #eadfd2;border-radius:12px;">
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;width:38%;">Échéancier &amp; Canal</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#1a1714;">${esc(scheduleLabel)} · ${esc(methodLabel)}</td></tr>
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Total commande</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#1a1714;"><strong>${totalAmountXaf.toLocaleString("fr-FR")} XAF</strong></td></tr>
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Montant réglé</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#1a1714;"><strong>${paidAmountXaf.toLocaleString("fr-FR")} XAF</strong></td></tr>
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Reste à régler</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#9b522c;"><strong>${remainingXaf.toLocaleString("fr-FR")} XAF</strong></td></tr>
                <tr><td style="padding:9px 14px;color:#74634f;font-weight:600;">Émetteur → Récepteur</td><td style="padding:9px 14px;color:#1a1714;">${esc(senderPhone)} → ${esc(receiverWallet)}</td></tr>
              </table>
            </div>
          `;

          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
          const jobs = [
            sendMailFast({
              to: adminTo,
              replyTo: emailRegex.test(clientEmail) ? clientEmail : undefined,
              subject: `Fiche Confection ${orderRef} — ${clientName} (${items.length} modèle${items.length > 1 ? "s" : ""})`,
              html: htmlBody,
              attachments,
            }),
          ];
          if (emailRegex.test(clientEmail)) {
            jobs.push(
              sendMailFast({
                to: clientEmail,
                subject: `Votre Bordereau Maison Incandescence — Dossier ${orderRef}`,
                html: htmlBody,
                attachments,
              })
            );
          }

          const results = await Promise.all(jobs);
          const dispatched = results.some((r) => r.ok);
          const smtpError = results.find((r) => !r.ok)?.error || "";

          return sendJson(res, dispatched ? 200 : 500, {
            ok: dispatched,
            dispatched,
            attachmentsCount: attachments.length,
            error: dispatched ? undefined : smtpError,
          });
        }

        // 5b. Envoi d'e-mail personnalisé d'évolution de commande (+ fil de discussion Conciergerie)
        if (pathname === "/api/site/send-order-update-email" && method === "POST") {
          if (!isStaffSession) {
            logSecurity("Tentative non autorisée POST /api/site/send-order-update-email");
            return sendJson(res, session ? 403 : 401, { ok: false, error: "Accès réservé à l'atelier." });
          }
          const body = (await readJsonBody(req)) as {
            order?: Record<string, any>;
            previousStep?: string;
            previousStatus?: string;
            previousDelayDays?: number;
          };
          const o = body.order || {};
          const to = String(o.email ?? "").trim();
          const clientName = sanitizeText(o.client ?? "Cliente", 120);
          const orderRef = sanitizeText(o.ref ?? o.id ?? "", 60);
          const creation = sanitizeText(o.creation ?? "Création sur-mesure", 200);
          const step = String(o.step ?? "ESQUISSE").toUpperCase();
          const status = String(o.status ?? "EN_CONFECTION").toUpperCase();
          const dueDate = sanitizeText(o.dueDate ?? "", 40);
          const delayDays = Math.max(0, Math.min(14, Number(o.delayDays) || 0));
          const delayReason = sanitizeText(o.delayReason ?? "", 400);

          if (!isValidEmail(to)) {
            return sendJson(res, 200, { ok: true, dispatched: false, reason: "E-mail cliente absent" });
          }

          const STEP_MAP: Record<string, { label: string; pct: number; msg: string; action: string }> = {
            ESQUISSE: {
              label: "Esquisse & Mesures",
              pct: 20,
              msg: "L'esquisse et vos mensurations sont validées. Nos modélistes lancent le patronage sur-mesure de votre silhouette.",
              action: "Vérifiez vos mensurations ou précisez toute envie particulière en répondant directement à cet e-mail.",
            },
            TOILE: {
              label: "Toile d'Essai",
              pct: 40,
              msg: "La toile d'essai de votre création est en cours de montage afin de garantir un tombé irréprochable.",
              action: "Préparez votre disponibilité pour votre prochaine séance d'essayage à l'atelier de Yaoundé.",
            },
            COUPE: {
              label: "Coupe & Moulage",
              pct: 60,
              msg: "La coupe et le moulage dans votre étoffe noble ont débuté sous la supervision de notre couturière phare.",
              action: "Répondez à cet e-mail si vous souhaitez ajuster un détail (longueur, décolleté, manches) avant l'assemblage.",
            },
            BRODERIE: {
              label: "Broderie & Perles",
              pct: 80,
              msg: "Votre pièce est entre les mains de nos brodeuses : perlage, dentelle et finitions main sont en cours.",
              action: "Votre échéance approche : vous pouvez déjà planifier votre passage final.",
            },
            FINITIONS: {
              label: "Finitions & Contrôle",
              pct: 95,
              msg: "Dernières finitions main, repassage vapeur et contrôle qualité haute couture en cours.",
              action: "Votre tenue est quasiment prête : confirmez votre créneau de remise en répondant à ce message.",
            },
          };

          const STATUS_MAP: Record<string, { label: string; msg?: string; action?: string }> = {
            EN_CONFECTION: { label: "En confection" },
            ESSAYAGE: {
              label: "Prête pour essayage",
              msg: "Votre tenue vient d'atteindre l'étape d'essayage privé à l'atelier.",
              action: "Répondez à cet e-mail avec votre jour et heure préférés pour votre essayage à Yaoundé.",
            },
            PRETE: {
              label: "Prête (Atelier)",
              msg: "Excellente nouvelle : votre création est terminée et prête à être remise ou livrée !",
              action: "Indiquez-nous en réponse à cet e-mail quand vous souhaitez la récupérer ou organiser la livraison.",
            },
            LIVREE: {
              label: "Livrée",
              msg: "Votre création a été remise. Toute la Maison Incandescence vous remercie pour votre confiance.",
              action: "N'hésitez pas à nous répondre pour partager votre ressenti ou vos photos.",
            },
          };

          const stepInfo = STEP_MAP[step] ?? STEP_MAP.ESQUISSE;
          const statusInfo = STATUS_MAP[status] ?? STATUS_MAP.EN_CONFECTION;
          const customMsg = statusInfo.msg || stepInfo.msg;
          const customAction = statusInfo.action || stepInfo.action;
          const pct = status === "LIVREE" ? 100 : status === "PRETE" ? 100 : stepInfo.pct;

          const esc = (s: string) =>
            s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

          const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
          const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
          const rawImg = String(o.image ?? "").trim();
          const imgUrl = /^https?:\/\//i.test(rawImg)
            ? rawImg
            : host && rawImg.startsWith("/")
              ? `${proto}://${host}${rawImg}`
              : "";

          const delayBlock =
            delayDays > 0
              ? `<div style="margin:14px 0;padding:12px 14px;border-radius:12px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;font-size:13px;line-height:1.55;">
                   <strong>Ajustement de calendrier (+${delayDays} jour${delayDays > 1 ? "s" : ""}) :</strong> ${esc(delayReason || "Soin supplémentaire apporté aux finitions par notre couturière phare.")}
                 </div>`
              : "";

          const htmlBody = `
            <div style="font-family:'Google Sans',Roboto,'Segoe UI',Helvetica,Arial,sans-serif;max-width:620px;margin:0 auto;background:#fbf8f3;border:1px solid #e4d8c8;border-radius:18px;padding:28px;color:#1a1714;">
              <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#9b522c;font-weight:700;">Maison Incandescence · Suivi Confection Yaoundé</p>
              <h2 style="margin:0 0 10px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;color:#1a1714;">Bonjour ${esc(clientName)},</h2>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#2b241d;">${esc(customMsg)}</p>
              ${
                imgUrl
                  ? `<div style="margin:0 0 16px;border-radius:14px;overflow:hidden;border:1px solid #e4d8c8;background:#f4ece1;">
                       <img src="${esc(imgUrl)}" alt="${esc(creation)}" style="display:block;width:100%;max-height:360px;object-fit:cover;border:0;" />
                     </div>`
                  : ""
              }
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#ffffff;border:1px solid #eadfd2;border-radius:12px;font-size:13.5px;">
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;width:38%;">Dossier &amp; Création</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#1a1714;"><strong>${esc(orderRef)}</strong> · ${esc(creation)}</td></tr>
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Étape atelier</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#9b522c;"><strong>${esc(stepInfo.label)} (${pct}%)</strong></td></tr>
                <tr><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#74634f;font-weight:600;">Statut</td><td style="padding:9px 14px;border-bottom:1px solid #eadfd2;color:#1a1714;"><strong>${esc(statusInfo.label)}</strong></td></tr>
                <tr><td style="padding:9px 14px;color:#74634f;font-weight:600;">Échéance prévue</td><td style="padding:9px 14px;color:#1a1714;">${esc(dueDate || "À confirmer")}</td></tr>
              </table>
              ${delayBlock}
              <div style="margin:16px 0 0;padding:13px 15px;border-radius:12px;background:#ffffff;border:1px solid #eadfd2;font-size:13.5px;line-height:1.6;color:#1a1714;">
                <strong style="color:#9b522c;">Action suggérée :</strong> ${esc(customAction)}
              </div>
              <p style="margin:22px 0 0;font-size:12px;color:#74634f;">Avec toute notre attention,<br/>L'Atelier Maison Incandescence — Yaoundé, Cameroun.<br/><em>Répondez directement à cet e-mail : votre message arrivera dans votre fil de discussion atelier.</em></p>
            </div>
          `;

          const subject = `[Suivi ${orderRef}] ${creation} — ${stepInfo.label} (${pct}%)`;
          const mailRes = await sendMailFast({
            to,
            subject,
            text: `Bonjour ${clientName},\n\n${customMsg}\n\nDossier : ${orderRef} (${creation})\nÉtape : ${stepInfo.label} (${pct}%)\nStatut : ${statusInfo.label}\nÉchéance : ${dueDate || "À confirmer"}\n\nAction suggérée : ${customAction}`,
            html: htmlBody,
          });

          // Crée ou met à jour l'UNIQUE fil de discussion Conciergerie de cette cliente (par e-mail)
          const msgId = `msg_order_${String(o.id || orderRef).replace(/[^a-zA-Z0-9_-]/g, "_")}`;
          const todayIso = new Date().toISOString().slice(0, 10);
          const entry = {
            id: `upd_${Date.now().toString(36)}`,
            sender: "atelier",
            senderName: "Maison Incandescence",
            text: `[Mise à jour ${orderRef} · ${stepInfo.label} (${pct}%) · ${statusInfo.label}]\n${customMsg}\nAction suggérée : ${customAction}`,
            sentAt: new Date().toISOString(),
            messageId: mailRes.id || undefined,
          };

          const existingMsg = await pool.query(
            `SELECT id, thread FROM messages WHERE lower(email) = $1 ORDER BY updated_at DESC LIMIT 1`,
            [to.toLowerCase()]
          );
          if (existingMsg.rows[0]) {
            const prevThread = Array.isArray(existingMsg.rows[0].thread) ? existingMsg.rows[0].thread : [];
            await pool.query(
              `UPDATE messages SET thread = $2::jsonb, replied = TRUE, updated_at = NOW() WHERE id = $1`,
              [existingMsg.rows[0].id, JSON.stringify([...prevThread, entry])]
            );
          } else {
            await pool.query(
              `INSERT INTO messages (id, name, email, subject, body, date, read, replied, thread, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, TRUE, TRUE, $7::jsonb, NOW())`,
              [msgId, clientName, to, subject, customMsg, todayIso, JSON.stringify([entry])]
            );
          }
          invalidateReadCaches();

          return sendJson(res, 200, {
            ok: true,
            dispatched: mailRes.ok,
            error: mailRes.ok ? undefined : mailRes.error,
          });
        }

        // 5b-bis. Envoi de réponse conciergerie par e-mail à la cliente (Staff uniquement — MÊME CORPS Maison Incandescence)
        if (pathname === "/api/site/send-reply-email" && method === "POST") {
          if (!isStaffSession) {
            logSecurity("Tentative non autorisée POST /api/site/send-reply-email");
            return sendJson(res, session ? 403 : 401, { ok: false, error: "Accès réservé à l'atelier." });
          }
          const body = (await readJsonBody(req)) as {
            to?: string;
            clientName?: string;
            subject?: string;
            replyText?: string;
          };
          const to = String(body.to ?? "").trim();
          const clientName = sanitizeText(body.clientName ?? "", 120);
          const subject = sanitizeText(body.subject ?? "Votre demande", 200);
          const replyText = sanitizeText(body.replyText ?? "", 4000);
          const esc = (s: string) =>
            s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

          let dispatched = false;
          let smtpError = "";
          let sentMessageId = "";
          if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
            const r = await sendMailFast({
              to,
              subject: subject.startsWith("Re :") ? subject : `Re : ${subject}`,
              text: replyText,
              html: `
                <div style="font-family:'Google Sans',Roboto,'Segoe UI',Helvetica,Arial,sans-serif;max-width:620px;margin:0 auto;background:#fbf8f3;border:1px solid #e4d8c8;border-radius:18px;padding:28px;color:#1a1714;">
                  <p style="margin:0 0 6px;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#9b522c;font-weight:700;">Maison Incandescence · Conciergerie Yaoundé</p>
                  <h2 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;color:#1a1714;">Bonjour ${esc(clientName)},</h2>
                  <div style="padding:15px 17px;border-radius:12px;background:#ffffff;border:1px solid #eadfd2;font-size:14px;line-height:1.7;color:#1a1714;white-space:pre-line;">${esc(replyText)}</div>
                  <p style="margin:22px 0 0;font-size:12px;color:#74634f;">Avec toute notre attention,<br/>L'Atelier Maison Incandescence — Yaoundé, Cameroun.<br/><em>Répondez directement à cet e-mail : votre message arrivera dans votre fil de discussion atelier.</em></p>
                </div>
              `,
            });
            dispatched = r.ok;
            sentMessageId = r.id || "";
            smtpError = r.error || "";
          }
          void pool
            .query(
              `INSERT INTO audit_logs (action, entity, summary) VALUES ('EMAIL', 'messages', $1)`,
              [
                `${dispatched ? "Réponse envoyée" : smtpError || "Non envoyé"} -> ${to} (${subject})`,
              ]
            )
            .catch(() => {});
          return sendJson(res, 200, {
            ok: true,
            dispatched,
            messageId: sentMessageId || undefined,
            smtpError: smtpError || undefined,
          });
        }

        // 5c. Synchronisation des réponses clientes par e-mail (Gmail IMAP — Staff uniquement)
        if (pathname === "/api/site/sync-replies" && method === "POST") {
          if (!isStaffSession) {
            logSecurity("Tentative non autorisée POST /api/site/sync-replies");
            return sendJson(res, session ? 403 : 401, { ok: false, error: "Accès réservé à l'atelier." });
          }
          const body = (await readJsonBody(req)) as {
            recordId?: string;
            clientEmail?: string;
            clientName?: string;
          };
          const recordId = String(body.recordId ?? "").trim();
          const clientEmail = String(body.clientEmail ?? "").trim().toLowerCase();
          const clientName = String(body.clientName ?? "Cliente").trim();

          const smtpUser = getEnvValue("SMTP_USER");
          const smtpPass = getEnvValue("SMTP_PASS");
          if (!smtpUser || !smtpPass || !clientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clientEmail)) {
            return sendJson(res, 200, { ok: true, synced: 0, thread: [] });
          }

          const decodeQP = (input: string) => {
            const unfolded = input.replace(/=\r?\n/g, "");
            const bytes: number[] = [];
            for (let i = 0; i < unfolded.length; i++) {
              if (unfolded[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(unfolded.slice(i + 1, i + 3))) {
                bytes.push(parseInt(unfolded.slice(i + 1, i + 3), 16));
                i += 2;
              } else {
                bytes.push(unfolded.charCodeAt(i));
              }
            }
            return Buffer.from(bytes).toString("utf-8");
          };

          const extractReplyText = (rawSource: string): string => {
            const splitIdx = rawSource.search(/\r?\n\r?\n/);
            if (splitIdx === -1) return "";
            const headerBlock = rawSource.slice(0, splitIdx);
            const rawBody = rawSource.slice(splitIdx).trim();

            const boundaryMatch = headerBlock.match(/boundary="?([^";\r\n]+)"?/i);
            let plainPart = rawBody;
            let transferEnc = (headerBlock.match(/Content-Transfer-Encoding:\s*([^\r\n]+)/i)?.[1] || "").toLowerCase();

            if (boundaryMatch?.[1]) {
              const parts = rawBody.split(`--${boundaryMatch[1]}`);
              for (const p of parts) {
                if (/Content-Type:\s*text\/plain/i.test(p)) {
                  const pSplit = p.search(/\r?\n\r?\n/);
                  if (pSplit !== -1) {
                    const pHead = p.slice(0, pSplit);
                    transferEnc = (pHead.match(/Content-Transfer-Encoding:\s*([^\r\n]+)/i)?.[1] || "").toLowerCase();
                    plainPart = p.slice(pSplit).trim();
                    break;
                  }
                }
              }
            }

            let decoded = plainPart;
            if (transferEnc.includes("base64")) {
              decoded = Buffer.from(plainPart.replace(/\s+/g, ""), "base64").toString("utf-8");
            } else if (transferEnc.includes("quoted-printable")) {
              decoded = decodeQP(plainPart);
            }

            // Retire les citations Gmail ("Le ... a écrit :", "On ... wrote:", même multi-lignes, "> ...")
            const noTags = decoded.replace(/<[^>]+>/g, "");
            const cutMulti = noTags
              .replace(/\r?\n*\s*On\s+[A-Z][a-z]{2},[\s\S]*?wrote\s*:[\s\S]*$/i, "")
              .replace(/\r?\n*\s*Le\s+[\s\S]*?a\s+écrit\s*:[\s\S]*$/i, "")
              .replace(/\r?\n*\s*-{2,}\s*Original Message[\s\S]*$/i, "");

            const lines = cutMulti.split(/\r?\n/);
            const cleanLines: string[] = [];
            for (const line of lines) {
              const t = line.trim();
              if (t.startsWith(">")) break;
              cleanLines.push(line);
            }
            return cleanLines.join("\n").trim();
          };

          const existingRes = recordId
            ? await pool.query(`SELECT COALESCE(thread, '[]'::jsonb) AS thread FROM messages WHERE id = $1`, [recordId])
            : { rows: [] };
          const currentThread: Array<{
            id: string;
            sender: "atelier" | "client";
            senderName: string;
            text: string;
            sentAt: string;
            messageId?: string;
          }> = Array.isArray(existingRes.rows[0]?.thread) ? existingRes.rows[0].thread : [];

          const seenIds = new Set(currentThread.map((t) => t.messageId).filter(Boolean));
          let added = 0;

          const imapHost = getEnvValue("IMAP_HOST") || "imap.gmail.com";
          const imapClient = new ImapFlow({
            host: imapHost,
            port: 993,
            secure: true,
            connectionTimeout: 7000,
            greetingTimeout: 7000,
            auth: { user: smtpUser, pass: smtpPass },
            logger: false,
          });

          try {
            await imapClient.connect();
            const sinceDate = new Date(Date.now() - 30 * 86400000);

            // 1. Récupération des réponses reçues de la cliente dans INBOX
            const inboxLock = await imapClient.getMailboxLock("INBOX");
            try {
              const uids = await imapClient.search({ from: clientEmail, since: sinceDate }, { uid: true });
              const recentUids = Array.isArray(uids) ? uids.slice(-15) : [];

              for await (const msg of imapClient.fetch(recentUids, { envelope: true, source: true }, { uid: true })) {
                const mid = msg.envelope?.messageId || `imap_in_${msg.uid}`;
                if (seenIds.has(mid)) continue;
                const rawStr = msg.source ? msg.source.toString("utf-8") : "";
                const cleanText = extractReplyText(rawStr);
                if (!cleanText) continue;

                seenIds.add(mid);
                currentThread.push({
                  id: `imap_in_${msg.uid}_${Date.now().toString(36)}`,
                  sender: "client",
                  senderName: clientName,
                  text: cleanText,
                  sentAt: new Date(msg.envelope?.date ?? Date.now()).toISOString(),
                  messageId: mid,
                });
                added += 1;
              }
            } finally {
              inboxLock.release();
            }

            // 2. Récupération des réponses déjà envoyées par Maison Incandescence dans Sent
            try {
              const boxes = await imapClient.list();
              const sentBox = boxes.find((b) => b.specialUse === "\\Sent");
              if (sentBox?.path) {
                const sentLock = await imapClient.getMailboxLock(sentBox.path);
                try {
                  const sentUids = await imapClient.search(
                    { to: clientEmail, subject: "Re :", since: sinceDate },
                    { uid: true }
                  );
                  const recentSent = Array.isArray(sentUids) ? sentUids.slice(-15) : [];
                  for await (const msg of imapClient.fetch(recentSent, { envelope: true, source: true }, { uid: true })) {
                    const mid = msg.envelope?.messageId || `imap_sent_${msg.uid}`;
                    if (seenIds.has(mid)) continue;
                    const rawStr = msg.source ? msg.source.toString("utf-8") : "";
                    const cleanText = extractReplyText(rawStr);
                    if (!cleanText) continue;

                    seenIds.add(mid);
                    currentThread.push({
                      id: `imap_sent_${msg.uid}_${Date.now().toString(36)}`,
                      sender: "atelier",
                      senderName: "Maison Incandescence",
                      text: cleanText,
                      sentAt: new Date(msg.envelope?.date ?? Date.now()).toISOString(),
                      messageId: mid,
                    });
                    added += 1;
                  }
                } finally {
                  sentLock.release();
                }
              }
            } catch {
              /* optional Sent sync */
            }

            await imapClient.logout();
          } catch (imapErr) {
            console.error("[site-db] IMAP sync error:", imapErr instanceof Error ? imapErr.message : imapErr);
            return sendJson(res, 200, {
              ok: false,
              synced: 0,
              thread: currentThread,
              error: imapErr instanceof Error ? imapErr.message : String(imapErr),
            });
          }

          currentThread.sort((a, b) => a.sentAt.localeCompare(b.sentAt));

          if (added > 0 && recordId) {
            await pool.query(
              `UPDATE messages SET thread = $2::jsonb, read = FALSE, updated_at = NOW() WHERE id = $1`,
              [recordId, JSON.stringify(currentThread)]
            );
          }

          return sendJson(res, 200, { ok: true, synced: added, thread: currentThread });
        }

        // 5c-bis. Vérification temps réel d'un code secret Admin / Couturière (sans jamais exposer la liste)
        if (pathname === "/api/site/auth/verify-access-code" && method === "POST") {
          const body = (await readJsonBody(req)) as { role?: string; accessCode?: string };
          const role = body.role === "admin" || body.role === "couturiere" ? body.role : "cliente";
          const accessCode = String(body.accessCode ?? "").trim().toUpperCase();
          if (role === "cliente" || !accessCode) {
            return sendJson(res, 200, { ok: true, valid: false, hint: "" });
          }
          const codeRes = await pool.query(
            `SELECT code, role, assigned_user_id FROM access_codes WHERE code = $1 LIMIT 1`,
            [accessCode]
          );
          const row = codeRes.rows[0];
          if (!row) {
            return sendJson(res, 200, {
              ok: true,
              valid: false,
              hint: "Code non reconnu par le système",
            });
          }
          if (row.role !== role) {
            return sendJson(res, 200, {
              ok: true,
              valid: false,
              hint: "Code incompatible avec ce rôle",
            });
          }
          if (row.assigned_user_id) {
            return sendJson(res, 200, {
              ok: true,
              valid: false,
              hint: "Code déjà attribué",
            });
          }
          return sendJson(res, 200, {
            ok: true,
            valid: true,
            hint: "Code reconnu",
          });
        }

        // 5d. Inscription utilisateur (Cliente, Couturière avec code COUT-, Admin avec code HOST-)
        if (pathname === "/api/site/auth/register" && method === "POST") {
          const body = (await readJsonBody(req)) as {
            fullName?: string;
            email?: string;
            phone?: string;
            password?: string;
            role?: string;
            accessCode?: string;
            avatar?: string;
          };

          const fullName = sanitizeText(body.fullName ?? "", 120);
          const email = String(body.email ?? "").trim().toLowerCase();
          const phone = sanitizeText(body.phone ?? "", 32);
          const password = String(body.password ?? "");
          const role = body.role === "admin" || body.role === "couturiere" ? body.role : "cliente";
          const accessCode = String(body.accessCode ?? "").trim().toUpperCase();
          const avatar = String(body.avatar ?? "");

          if (fullName.length < 2) {
            return sendJson(res, 400, { ok: false, error: "Veuillez saisir votre nom complet." });
          }
          if (!isValidEmail(email)) {
            return sendJson(res, 400, { ok: false, error: "Adresse e-mail invalide." });
          }
          if (password.length < 6) {
            return sendJson(res, 400, { ok: false, error: "Le mot de passe doit contenir au moins 6 caractères." });
          }

          const dbClient = await pool.connect();
          try {
            await dbClient.query("BEGIN");

            const dup = await dbClient.query(`SELECT id FROM users WHERE lower(email) = $1 LIMIT 1`, [email]);
            if (dup.rows.length > 0) {
              await dbClient.query("ROLLBACK");
              return sendJson(res, 409, { ok: false, error: "Un compte existe déjà avec cette adresse e-mail." });
            }

            if (role === "couturiere" || role === "admin") {
              if (!accessCode) {
                await dbClient.query("ROLLBACK");
                return sendJson(res, 400, {
                  ok: false,
                  error: `Un code d'accès secret (${role === "admin" ? "HOST-..." : "COUT-..."}) est requis pour ce rôle.`,
                });
              }
              const codeRes = await dbClient.query(
                `SELECT code, role, assigned_user_id FROM access_codes WHERE code = $1 FOR UPDATE`,
                [accessCode]
              );
              const codeRow = codeRes.rows[0];
              if (!codeRow) {
                await dbClient.query("ROLLBACK");
                return sendJson(res, 403, { ok: false, error: "Code d'accès secret invalide." });
              }
              if (codeRow.role !== role) {
                await dbClient.query("ROLLBACK");
                return sendJson(res, 403, { ok: false, error: "Ce code ne correspond pas au rôle sélectionné." });
              }
              if (codeRow.assigned_user_id) {
                await dbClient.query("ROLLBACK");
                return sendJson(res, 409, { ok: false, error: "Ce code d'accès est déjà associé à un autre compte." });
              }
            }

            const salt = crypto.randomBytes(16).toString("hex");
            const hash = crypto.scryptSync(password, salt, 64).toString("hex");
            const passwordHash = `${salt}:${hash}`;
            const userId = `usr_${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`;

            const inserted = await dbClient.query(
              `INSERT INTO users (id, full_name, email, phone, password_hash, role, access_code, avatar, created_at, last_login_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
               RETURNING id, full_name AS "fullName", email, phone, role, access_code AS "accessCode", avatar, created_at AS "createdAt", last_login_at AS "lastLoginAt"`,
              [userId, fullName, email, phone, passwordHash, role, role === "cliente" ? null : accessCode, avatar]
            );

            if (role === "couturiere" || role === "admin") {
              await dbClient.query(
                `UPDATE access_codes SET assigned_user_id = $1, used_at = NOW() WHERE code = $2`,
                [userId, accessCode]
              );
            }

            await dbClient.query(
              `INSERT INTO audit_logs (action, entity, summary) VALUES ('REGISTER', 'users', $1)`,
              [`Nouveau compte ${role} : ${fullName} (${email})`]
            );

            await dbClient.query("COMMIT");
            const createdUser = inserted.rows[0];
            setAuthCookies(req, res, {
              id: createdUser.id,
              email: createdUser.email,
              role: createdUser.role,
            });
            return sendJson(res, 201, { ok: true, user: createdUser });
          } catch (err) {
            await dbClient.query("ROLLBACK");
            throw err;
          } finally {
            dbClient.release();
          }
        }

        // 5e. Connexion utilisateur (retourne avatar, rôle, infos — jamais le mot de passe)
        if (pathname === "/api/site/auth/login" && method === "POST") {
          const body = (await readJsonBody(req)) as { email?: string; password?: string };
          const email = String(body.email ?? "").trim().toLowerCase();
          const password = String(body.password ?? "");

          const resUser = await pool.query(
            `SELECT id, full_name AS "fullName", email, phone, password_hash AS "passwordHash",
                    role, access_code AS "accessCode", avatar, created_at AS "createdAt"
             FROM users WHERE lower(email) = $1 LIMIT 1`,
            [email]
          );
          const row = resUser.rows[0];
          if (!row) {
            return sendJson(res, 401, { ok: false, error: "Aucun compte trouvé avec cette adresse e-mail." });
          }

          const [salt, storedHash] = String(row.passwordHash || "").split(":");
          const derived = salt ? crypto.scryptSync(password, salt, 64).toString("hex") : "";
          const valid =
            Boolean(storedHash) &&
            storedHash.length === derived.length &&
            crypto.timingSafeEqual(Buffer.from(storedHash, "hex"), Buffer.from(derived, "hex"));

          if (!valid) {
            logSecurity(`Échec de connexion pour ${email}`);
            return sendJson(res, 401, { ok: false, error: "Mot de passe incorrect." });
          }

          const updated = await pool.query(
            `UPDATE users SET last_login_at = NOW() WHERE id = $1
             RETURNING id, full_name AS "fullName", email, phone, role, access_code AS "accessCode", avatar, created_at AS "createdAt", last_login_at AS "lastLoginAt"`,
            [row.id]
          );

          const loggedUser = updated.rows[0];
          setAuthCookies(req, res, {
            id: loggedUser.id,
            email: loggedUser.email,
            role: loggedUser.role,
          });
          return sendJson(res, 200, { ok: true, user: loggedUser });
        }

        // 5e-ter. Déconnexion & Vérification de session + Réinitialisation mot de passe expirante (15 min)
        if (pathname === "/api/site/auth/logout" && method === "POST") {
          clearAuthCookies(req, res);
          return sendJson(res, 200, { ok: true });
        }

        if (pathname === "/api/site/auth/session" && method === "GET") {
          if (!session) return sendJson(res, 200, { ok: true, user: null });
          const r = await pool.query(
            `SELECT id, full_name AS "fullName", email, phone, role, access_code AS "accessCode", avatar, created_at AS "createdAt", last_login_at AS "lastLoginAt"
             FROM users WHERE id = $1 LIMIT 1`,
            [session.id]
          );
          return sendJson(res, 200, { ok: true, user: r.rows[0] ?? null });
        }

        if (pathname === "/api/site/auth/forgot-password" && method === "POST") {
          const body = (await readJsonBody(req)) as { email?: string };
          const email = String(body.email ?? "").trim().toLowerCase();
          if (!isValidEmail(email)) {
            return sendJson(res, 400, { ok: false, error: "Adresse e-mail invalide." });
          }
          const u = await pool.query(`SELECT id, full_name AS "fullName" FROM users WHERE lower(email) = $1 LIMIT 1`, [email]);
          if (u.rows[0]) {
            const rawToken = crypto.randomBytes(32).toString("hex");
            const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
            await pool.query(
              `INSERT INTO password_resets (token_hash, user_id, expires_at)
               VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
              [tokenHash, u.rows[0].id]
            );
            const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
            const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
            const resetUrl = host ? `${proto}://${host}/auth?reset=${rawToken}` : `/auth?reset=${rawToken}`;
            void sendMailFast({
              to: email,
              subject: "Réinitialisation de votre mot de passe — Maison Incandescence",
              html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#fbf8f3;border:1px solid #e4d8c8;border-radius:14px;">
                <h2 style="margin:0 0 10px;color:#1a1714;">Réinitialisation de mot de passe</h2>
                <p style="color:#4a4035;line-height:1.6;">Bonjour ${sanitizeText(u.rows[0].fullName, 80)}, vous avez demandé à réinitialiser votre mot de passe. Ce lien expire dans <strong>15 minutes</strong> et ne peut être utilisé qu'une seule fois :</p>
                <p style="margin:20px 0;"><a href="${resetUrl}" style="display:inline-block;padding:12px 22px;background:#1c1917;color:#fff;text-decoration:none;border-radius:999px;font-weight:700;">Réinitialiser mon mot de passe</a></p>
                <p style="font-size:12px;color:#74634f;">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
              </div>`,
            }).catch(() => {});
          }
          return sendJson(res, 200, {
            ok: true,
            message: "Si un compte existe avec cette adresse, un lien valable 15 minutes vient d'être envoyé.",
          });
        }

        if (pathname === "/api/site/auth/reset-password" && method === "POST") {
          const body = (await readJsonBody(req)) as { token?: string; password?: string };
          const rawToken = String(body.token ?? "").trim();
          const newPassword = String(body.password ?? "");
          if (!rawToken || newPassword.length < 6) {
            return sendJson(res, 400, { ok: false, error: "Jeton ou mot de passe invalide (6 caractères minimum)." });
          }
          const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
          const resTok = await pool.query(
            `SELECT token_hash, user_id FROM password_resets
             WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW() LIMIT 1`,
            [tokenHash]
          );
          if (!resTok.rows[0]) {
            logSecurity("Tentative d'utilisation d'un lien de réinitialisation expiré ou invalide");
            return sendJson(res, 400, { ok: false, error: "Lien expiré ou déjà utilisé." });
          }
          const salt = crypto.randomBytes(16).toString("hex");
          const hash = crypto.scryptSync(newPassword, salt, 64).toString("hex");
          await pool.query(`UPDATE users SET password_hash = $2 WHERE id = $1`, [
            resTok.rows[0].user_id,
            `${salt}:${hash}`,
          ]);
          await pool.query(`UPDATE password_resets SET used_at = NOW() WHERE token_hash = $1`, [tokenHash]);
          return sendJson(res, 200, { ok: true, message: "Mot de passe mis à jour avec succès." });
        }

        // 5e-bis. Mise à jour photo de profil utilisateur (session propriétaire ou admin)
        if (pathname === "/api/site/auth/update-avatar" && method === "POST") {
          const body = (await readJsonBody(req)) as { userId?: string; avatar?: string };
          const userId = String(body.userId ?? "").trim();
          const avatar = String(body.avatar ?? "");
          if (!userId) return sendJson(res, 400, { ok: false, error: "userId requis" });
          if (!session || (session.id !== userId && session.role !== "admin")) {
            logSecurity(`Tentative non autorisée update-avatar pour ${userId}`);
            return sendJson(res, session ? 403 : 401, { ok: false, error: "Action non autorisée." });
          }

          const updated = await pool.query(
            `UPDATE users SET avatar = $2 WHERE id = $1
             RETURNING id, full_name AS "fullName", email, phone, role, access_code AS "accessCode", avatar, created_at AS "createdAt", last_login_at AS "lastLoginAt"`,
            [userId, avatar]
          );
          if (!updated.rows[0]) {
            return sendJson(res, 404, { ok: false, error: "Utilisateur introuvable" });
          }
          return sendJson(res, 200, { ok: true, user: updated.rows[0] });
        }

        // 5f. Liste complète des utilisateurs/clientes (Staff Admin/Couturière uniquement — SANS mot de passe)
        if (pathname === "/api/site/users" && method === "GET") {
          if (!isStaffSession) {
            logSecurity("Tentative non autorisée GET /api/site/users");
            return sendJson(res, session ? 403 : 401, { ok: false, error: "Accès réservé à l'administration." });
          }
          const [usersRes, fittingsRes, ordersRes, messagesRes, codesRes] = await Promise.all([
            pool.query(
              `SELECT id, full_name AS "fullName", email, phone, role, access_code AS "accessCode",
                      avatar, created_at AS "createdAt", last_login_at AS "lastLoginAt"
               FROM users ORDER BY created_at DESC`
            ),
            pool.query(`SELECT id, client, phone, type, date, time, status FROM fittings`),
            pool.query(`SELECT id, client, email, phone, total::float AS total, status FROM orders`),
            pool.query(`SELECT id, name, email, subject, date FROM messages`),
            pool.query(
              `SELECT code, role, assigned_user_id AS "assignedUserId", used_at AS "usedAt"
               FROM access_codes ORDER BY role ASC, code ASC`
            ),
          ]);

          const normPhone = (p: string) => p.replace(/\D/g, "").slice(-9);
          const norm = (s: string) => s.trim().toLowerCase();

          const enriched = usersRes.rows.map((u) => {
            const uEmail = norm(u.email || "");
            const uPhone = normPhone(u.phone || "");
            const uName = norm(u.fullName || "");

            const userFittings = fittingsRes.rows.filter(
              (f) =>
                (uPhone && normPhone(f.phone || "") === uPhone) ||
                (uName && norm(f.client || "") === uName)
            );
            const userOrders = ordersRes.rows.filter(
              (o) =>
                (uEmail && norm(o.email || "") === uEmail) ||
                (uPhone && normPhone(o.phone || "") === uPhone) ||
                (uName && norm(o.client || "") === uName)
            );
            const userMessages = messagesRes.rows.filter(
              (m) =>
                (uEmail && norm(m.email || "") === uEmail) ||
                (uName && norm(m.name || "") === uName)
            );

            return {
              ...u,
              fittingsCount: userFittings.length,
              ordersCount: userOrders.length,
              messagesCount: userMessages.length,
              totalSpent: userOrders.reduce((acc, o) => acc + (Number(o.total) || 0), 0),
            };
          });

          return sendJson(res, 200, { ok: true, users: enriched, accessCodes: codesRes.rows });
        }

        // 5g. Synchronisation multi-appareils du panier utilisateur (propriétaire authentifié uniquement)
        if (pathname === "/api/site/cart" && method === "GET") {
          const userId = String(parsed.searchParams.get("userId") ?? "").trim();
          if (!userId) return sendJson(res, 200, { ok: true, items: [] });
          if (!session || (session.id !== userId && session.role !== "admin")) {
            return sendJson(res, session ? 403 : 401, { ok: false, error: "Session requise." });
          }
          const r = await pool.query(`SELECT items FROM user_carts WHERE user_id = $1 LIMIT 1`, [userId]);
          const items = Array.isArray(r.rows[0]?.items) ? r.rows[0].items : [];
          return sendJson(res, 200, { ok: true, items });
        }

        if (pathname === "/api/site/cart" && method === "PUT") {
          const body = (await readJsonBody(req)) as { userId?: string; items?: unknown[] };
          const userId = String(body.userId ?? "").trim();
          if (!userId) return sendJson(res, 400, { ok: false, error: "userId requis" });
          if (!session || (session.id !== userId && session.role !== "admin")) {
            return sendJson(res, session ? 403 : 401, { ok: false, error: "Session requise." });
          }
          const items = Array.isArray(body.items) ? body.items : [];
          await pool.query(
            `INSERT INTO user_carts (user_id, items, updated_at)
             VALUES ($1, $2::jsonb, NOW())
             ON CONFLICT (user_id) DO UPDATE SET items = EXCLUDED.items, updated_at = NOW()`,
            [userId, JSON.stringify(items)]
          );
          return sendJson(res, 200, { ok: true, items });
        }

        // 6. Clean reset (Admin uniquement — empties all tables, zero fake data)
        if (pathname === "/api/site/reset" && method === "POST") {
          if (!session || session.role !== "admin") {
            logSecurity(`Tentative non autorisée POST /api/site/reset (role=${session?.role ?? "anonyme"})`);
            return sendJson(res, session ? 403 : 401, { ok: false, error: "Action réservée à l'administrateur." });
          }
          await pool.query(`
            TRUNCATE TABLE creations, orders, fittings, messages, reviews, team_members, audit_logs RESTART IDENTITY CASCADE;
            UPDATE atelier_settings
            SET profile_name = '', profile_role = '', profile_email = '', profile_phone = '',
                profile_avatar = '', atelier_name = 'Maison Incandescence',
                show_events_section = FALSE, satisfaction = '[0,0,0,0,0]'::jsonb, updated_at = NOW()
            WHERE id = 'default';
          `);
          invalidateReadCaches();
          return sendJson(res, 200, { ok: true });
        }

        return sendJson(res, 404, { ok: false, error: "Endpoint introuvable" });
      } catch (err) {
        const status = (err as { statusCode?: number })?.statusCode || 500;
        const msg = err instanceof Error ? err.message : String(err);
        if (status >= 500) {
          console.error(`[site-db] ${method} ${pathname} error:`, msg);
        }
        return sendJson(res, status, {
          ok: false,
          error: status < 500 || !IS_PROD ? msg : "Une erreur interne est survenue.",
        });
      }
    })();
  return true;
}

export function siteDbApiPlugin(): Plugin {
  const attachMiddleware = (middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void }) => {
    middlewares.use(async (req, res, next) => {
      const handled = await handleSiteApiRequest(req, res);
      if (!handled) return next();
    });
  };

  return {
    name: "site-postgresql-db-api",
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}
