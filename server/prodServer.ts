import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import zlib from "node:zlib";
import { applySecurityHeaders, enforceHttpsInProduction, IS_PROD } from "./security";
import { handleSiteApiRequest } from "./siteDbPlugin";

/**
 * Load local .env file only for keys not already defined in process.env.
 * Hosting platforms (Render, Railway, Fly.io, VPS) inject env vars directly.
 */
function loadLocalEnv(): void {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch {
    // Ignore malformed .env read errors in production
  }
}

loadLocalEnv();

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".pdf": "application/pdf",
};

const COMPRESSIBLE_EXTS = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".txt", ".xml"]);
const DIST_DIR = path.resolve(process.cwd(), "dist");
const INDEX_HTML_PATH = path.join(DIST_DIR, "index.html");

function serveStaticFile(
  filePath: string,
  req: http.IncomingMessage,
  res: http.ServerResponse,
  isHead: boolean,
  cacheControl: string
): void {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);
  const acceptEnc = String(req.headers["accept-encoding"] || "");
  const shouldGzip = COMPRESSIBLE_EXTS.has(ext) && stat.size > 1024 && /\bgzip\b/i.test(acceptEnc);

  const headers: Record<string, string | number> = {
    "Content-Type": contentType,
    "Cache-Control": cacheControl,
  };
  if (shouldGzip) {
    headers["Content-Encoding"] = "gzip";
    headers["Vary"] = "Accept-Encoding";
  } else {
    headers["Content-Length"] = stat.size;
  }

  res.writeHead(200, headers);
  if (isHead) {
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  if (shouldGzip) {
    stream.pipe(zlib.createGzip({ level: 6 })).pipe(res);
  } else {
    stream.pipe(res);
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (enforceHttpsInProduction(req, res)) return;
    applySecurityHeaders(req, res);

    const handled = await handleSiteApiRequest(req, res);
    if (handled) return;

    const method = (req.method || "GET").toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      res.writeHead(405, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, error: "Method Not Allowed" }));
      return;
    }

    const parsed = new URL(req.url || "/", "http://127.0.0.1");
    let pathname = decodeURIComponent(parsed.pathname);
    if (pathname === "/") pathname = "/index.html";

    // Block hidden dotfiles/env access on static path
    if (pathname.split("/").some((seg) => seg.startsWith("."))) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    const candidatePath = path.resolve(DIST_DIR, `.${pathname}`);
    const isInsideDist = candidatePath === DIST_DIR || candidatePath.startsWith(DIST_DIR + path.sep);

    if (isInsideDist && fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()) {
      const cacheControl = pathname.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : pathname === "/index.html"
          ? "no-cache"
          : "public, max-age=3600";
      serveStaticFile(candidatePath, req, res, method === "HEAD", cacheControl);
      return;
    }

    // SPA fallback for client routes (/home, /catalogue, /panier, /auth, /dashboard, etc.)
    if (fs.existsSync(INDEX_HTML_PATH)) {
      serveStaticFile(INDEX_HTML_PATH, req, res, method === "HEAD", "no-cache");
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[prodServer] unhandled error:", msg);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          ok: false,
          error: IS_PROD ? "Une erreur interne est survenue." : msg,
        })
      );
    } else {
      res.end();
    }
  }
});

// High-concurrency HTTP server tuning (10,000+ concurrent connections)
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
server.requestTimeout = 30_000;

const port = Number(process.env.PORT || 8443);
server.listen(port, "0.0.0.0", () => {
  console.log(`[maison-incandescence] Production server listening on http://0.0.0.0:${port}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5_000).unref();
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
