import type { IncomingMessage, ServerResponse } from "node:http";
import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { Pool } from "pg";

function loadDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL.split("?")[0];
  }
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf-8");
      const m = content.match(/^DATABASE_URL=["']?([^"'\r\n]+)["']?/m);
      if (m?.[1]) return m[1].split("?")[0];
    }
  } catch {
    /* ignore */
  }
  return "postgresql://site_admin:site_couture_2026@127.0.0.1:5433/site";
}

let poolInstance: Pool | null = null;
function getPool(): Pool {
  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: loadDatabaseUrl(),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 4_000,
    });
  }
  return poolInstance;
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf-8").trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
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
                step, status, due_date AS "dueDate", notes
         FROM orders ORDER BY created_at DESC`
      ),
      pool.query(
        `SELECT id, client, phone, type, date, time, salon, stylist, status
         FROM fittings ORDER BY date ASC, time ASC`
      ),
      pool.query(
        `SELECT id, name, email, subject, body, date, read, replied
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
             payment_schedule, payment_method, total, deposit, step, status, due_date, notes, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NOW())`,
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
          `INSERT INTO messages (id, name, email, subject, body, date, read, replied, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`,
          [
            m.id,
            m.name ?? "",
            m.email ?? "",
            m.subject ?? "",
            m.body ?? "",
            m.date ?? "",
            Boolean(m.read),
            Boolean(m.replied),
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

export function siteDbApiPlugin(): Plugin {
  const attachMiddleware = (middlewares: { use: (fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void }) => {
    middlewares.use(async (req, res, next) => {
      const urlRaw = req.url || "";
      if (!urlRaw.startsWith("/api/site")) return next();

      const parsed = new URL(urlRaw, "http://127.0.0.1");
      const pathname = parsed.pathname;
      const method = (req.method || "GET").toUpperCase();
      const pool = getPool();

      try {
        // 1. Health & live table counts
        if (pathname === "/api/site/health" && method === "GET") {
          const r = await pool.query(`
            SELECT
              (SELECT count(*)::int FROM creations) AS creations,
              (SELECT count(*)::int FROM orders) AS orders,
              (SELECT count(*)::int FROM fittings) AS fittings,
              (SELECT count(*)::int FROM messages) AS messages,
              (SELECT count(*)::int FROM reviews) AS reviews,
              (SELECT count(*)::int FROM team_members) AS team
          `);
          return sendJson(res, 200, { ok: true, database: "site", counts: r.rows[0] });
        }

        // 2. Full Dashboard snapshot
        if (pathname === "/api/site/dashboard" && method === "GET") {
          const data = await fetchFullDashboard(pool);
          return sendJson(res, 200, { ok: true, data });
        }

        // 3. Atomic collection sync (CRUD persistence)
        const colMatch = pathname.match(/^\/api\/site\/dashboard\/([a-zA-Z]+)$/);
        if (colMatch && method === "PUT") {
          const key = colMatch[1];
          const body = (await readJsonBody(req)) as { value: unknown };
          await persistCollection(pool, key, body.value);
          return sendJson(res, 200, { ok: true, key });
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

        // 5. Clean reset (empties all tables, zero fake data)
        if (pathname === "/api/site/reset" && method === "POST") {
          await pool.query(`
            TRUNCATE TABLE creations, orders, fittings, messages, reviews, team_members, audit_logs RESTART IDENTITY CASCADE;
            UPDATE atelier_settings
            SET profile_name = '', profile_role = '', profile_email = '', profile_phone = '',
                profile_avatar = '', atelier_name = 'Maison Incandescence',
                show_events_section = FALSE, satisfaction = '[0,0,0,0,0]'::jsonb, updated_at = NOW()
            WHERE id = 'default';
          `);
          return sendJson(res, 200, { ok: true });
        }

        return sendJson(res, 404, { ok: false, error: "Endpoint introuvable" });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return sendJson(res, 500, { ok: false, error: msg });
      }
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
