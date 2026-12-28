/**
 * Middleware Autentikasi Berbasis Peran (RBAC), Sesi Cookie HttpOnly Terverifikasi HMAC,
 * Rate Limiting, & Sanitasi Input.
 * Peran: publik | operator | verifikator | admin
 * Token disimpan HANYA di Environment Variables server; login menetapkan cookie HttpOnly aman.
 */

const crypto = require("crypto");

const RATE_BUCKETS = new Map();
const COOKIE_NAME = "portal_gis_session";
const SESSION_TTL_SEC = 60 * 60 * 8; // 8 jam

function safeCompare(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getSigningSecret() {
  return (
    process.env.SESSION_SECRET ||
    process.env.ADMIN_API_TOKEN ||
    process.env.VERIFIER_API_TOKEN ||
    process.env.OPERATOR_API_TOKEN ||
    ""
  );
}

function signSessionToken(payloadObj) {
  const secret = getSigningSecret();
  if (!secret) return null;
  const body = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifySessionToken(cookieVal) {
  const secret = getSigningSecret();
  if (!secret || !cookieVal || !cookieVal.includes(".")) return null;
  const [body, sig] = cookieVal.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  if (!safeCompare(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (!["admin", "verifikator", "operator"].includes(parsed.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  const raw = String(req.headers.cookie || "");
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function buildSessionCookieHeader(tokenValue, maxAgeSec = SESSION_TTL_SEC) {
  const isProd = process.env.VERCEL === "1" || process.env.NODE_ENV === "production";
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(tokenValue)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`
  ];
  if (isProd) parts.push("Secure");
  return parts.join("; ");
}

function authenticateRawToken(rawToken) {
  const tok = String(rawToken || "").trim();
  if (!tok) return null;
  const adminToken = process.env.ADMIN_API_TOKEN || "";
  const verifierToken = process.env.VERIFIER_API_TOKEN || "";
  const operatorToken = process.env.OPERATOR_API_TOKEN || "";

  if (adminToken && safeCompare(tok, adminToken)) {
    return { role: "admin", actorId: "admin-session", authenticated: true, via: "admin_token" };
  }
  if (verifierToken && safeCompare(tok, verifierToken)) {
    return { role: "verifikator", actorId: "verifikator-session", authenticated: true, via: "verifier_token" };
  }
  if (operatorToken && safeCompare(tok, operatorToken)) {
    return { role: "operator", actorId: "operator-session", authenticated: true, via: "operator_token" };
  }
  return null;
}

function getClientIpHash(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown")
    .split(",")[0]
    .trim();
  return crypto.createHash("sha256").update(ip).digest("hex").slice(0, 24);
}

function checkRateLimit(req, key = "default", limit = 30, windowMs = 60_000) {
  const id = `${key}:${getClientIpHash(req)}`;
  const now = Date.now();
  const entry = RATE_BUCKETS.get(id) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  RATE_BUCKETS.set(id, entry);
  return {
    allowed: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
    resetAt: new Date(entry.resetAt).toISOString()
  };
}

/**
 * Resolve role dari: (1) Bearer CRON_SECRET, (2) Header token langsung, atau (3) Cookie sesi HttpOnly.
 */
function resolveActor(req) {
  const authHeader = String(req.headers.authorization || "");
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const cronSecret = process.env.CRON_SECRET || "";
  if (cronSecret && safeCompare(bearer, cronSecret)) {
    return { role: "admin", actorId: "vercel-cron", authenticated: true, via: "cron_secret" };
  }

  const directToken = String(req.headers["x-admin-token"] || bearer || "").trim();
  if (directToken) {
    const matched = authenticateRawToken(directToken);
    if (matched) return matched;
  }

  const cookies = parseCookies(req);
  if (cookies[COOKIE_NAME]) {
    const session = verifySessionToken(cookies[COOKIE_NAME]);
    if (session) {
      return {
        role: session.role,
        actorId: session.actorId || `${session.role}-cookie`,
        authenticated: true,
        via: "httponly_cookie"
      };
    }
  }

  return { role: "publik", actorId: "publik", authenticated: false, via: "anonymous" };
}

function hasRole(actor, allowedRoles) {
  return allowedRoles.includes(actor.role);
}

function sanitizeText(val, maxLen = 500) {
  return String(val ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLen);
}

function setSecurityHeaders(res, cacheControl = "s-maxage=300, stale-while-revalidate=600") {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (cacheControl) res.setHeader("Cache-Control", cacheControl);
}

async function fetchWithRetry(url, options = {}, { retries = 2, timeoutMs = 10000, backoffMs = 450 } = {}) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          "User-Agent": "Portal-GIS-Pertambangan-Sulawesi/2.1",
          ...(options.headers || {})
        }
      });
      clearTimeout(timer);
      if (resp.ok || (resp.status >= 400 && resp.status < 500 && resp.status !== 429)) {
        return resp;
      }
      lastErr = new Error(`HTTP ${resp.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, backoffMs * Math.pow(2, attempt)));
    }
  }
  throw lastErr || new Error("Permintaan jaringan gagal");
}

module.exports = {
  COOKIE_NAME,
  SESSION_TTL_SEC,
  signSessionToken,
  verifySessionToken,
  buildSessionCookieHeader,
  authenticateRawToken,
  getClientIpHash,
  checkRateLimit,
  resolveActor,
  hasRole,
  sanitizeText,
  setSecurityHeaders,
  fetchWithRetry
};
