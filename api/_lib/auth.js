/**
 * Middleware Autentikasi Berbasis Peran (RBAC), Rate Limiting, & Sanitasi Input
 * Peran: publik | operator | verifikator | admin
 * Token disimpan hanya di Environment Variables server (tidak pernah di frontend).
 */

const crypto = require("crypto");

const RATE_BUCKETS = new Map();

function safeCompare(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getClientIpHash(req) {
  const ip =
    String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown")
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
 * Resolve role dari header Authorization / X-Admin-Token / X-Cron-Secret.
 */
function resolveActor(req) {
  const authHeader = String(req.headers.authorization || "");
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const token = String(req.headers["x-admin-token"] || bearer || "").trim();

  const adminToken = process.env.ADMIN_API_TOKEN || "";
  const verifierToken = process.env.VERIFIER_API_TOKEN || "";
  const operatorToken = process.env.OPERATOR_API_TOKEN || "";
  const cronSecret = process.env.CRON_SECRET || "";

  if (cronSecret && safeCompare(bearer, cronSecret)) {
    return { role: "admin", actorId: "vercel-cron", authenticated: true, via: "cron_secret" };
  }
  if (adminToken && safeCompare(token, adminToken)) {
    return { role: "admin", actorId: "admin-token", authenticated: true, via: "admin_token" };
  }
  if (verifierToken && safeCompare(token, verifierToken)) {
    return { role: "verifikator", actorId: "verifier-token", authenticated: true, via: "verifier_token" };
  }
  if (operatorToken && safeCompare(token, operatorToken)) {
    return { role: "operator", actorId: "operator-token", authenticated: true, via: "operator_token" };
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
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (cacheControl) res.setHeader("Cache-Control", cacheControl);
}

/**
 * Fetch dengan retry exponential backoff & timeout terkendali.
 */
async function fetchWithRetry(url, options = {}, { retries = 2, timeoutMs = 9000, backoffMs = 450 } = {}) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          "User-Agent": "Portal-GIS-Pertambangan-Sulawesi/2.0",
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
  getClientIpHash,
  checkRateLimit,
  resolveActor,
  hasRole,
  sanitizeText,
  setSecurityHeaders,
  fetchWithRetry
};
