/**
 * Vercel Serverless Function: GET / POST / DELETE /api/auth-session
 * Login khusus Administrator, Verifikator, dan Operator memakai Cookie HttpOnly bertanda tangan HMAC.
 * Pengunjung publik tetap dapat mengakses seluruh data publik tanpa login.
 */

const {
  SESSION_TTL_SEC,
  signSessionToken,
  buildSessionCookieHeader,
  authenticateRawToken,
  resolveActor,
  checkRateLimit,
  getClientIpHash,
  setSecurityHeaders
} = require("./_lib/auth");
const { logAuditEvent } = require("./_lib/db");

module.exports = async (req, res) => {
  setSecurityHeaders(res, "no-store");
  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    const actor = resolveActor(req);
    return res.status(200).json({
      ok: true,
      authenticated: actor.authenticated,
      role: actor.role,
      actorId: actor.actorId,
      via: actor.via,
      configuredRoles: {
        admin: Boolean(process.env.ADMIN_API_TOKEN),
        verifikator: Boolean(process.env.VERIFIER_API_TOKEN),
        operator: Boolean(process.env.OPERATOR_API_TOKEN)
      }
    });
  }

  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", buildSessionCookieHeader("", 0));
    return res.status(200).json({ ok: true, authenticated: false, role: "publik", message: "Sesi berhasil ditutup." });
  }

  if (req.method === "POST") {
    const rl = checkRateLimit(req, "auth-login", 10, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: "Terlalu banyak percobaan login. Tunggu 1 menit." });
    }

    const anyConfigured = Boolean(
      process.env.ADMIN_API_TOKEN || process.env.VERIFIER_API_TOKEN || process.env.OPERATOR_API_TOKEN
    );
    if (!anyConfigured) {
      return res.status(503).json({
        ok: false,
        error: "Token peran server belum dikonfigurasi pada Vercel Environment Variables.",
        requiredEnv: ["ADMIN_API_TOKEN", "VERIFIER_API_TOKEN (opsional)", "OPERATOR_API_TOKEN (opsional)"]
      });
    }

    const rawToken = String(req.body?.token || "").trim();
    const matched = authenticateRawToken(rawToken);
    if (!matched) {
      return res.status(401).json({ ok: false, error: "Token otorisasi tidak valid." });
    }

    const signed = signSessionToken({
      role: matched.role,
      actorId: matched.actorId,
      exp: Date.now() + SESSION_TTL_SEC * 1000
    });
    res.setHeader("Set-Cookie", buildSessionCookieHeader(signed, SESSION_TTL_SEC));

    await logAuditEvent({
      actorId: matched.actorId,
      actorRole: matched.role,
      action: "role_login_success",
      entityTable: "users",
      entityId: matched.actorId,
      ipHash: getClientIpHash(req)
    });

    return res.status(200).json({
      ok: true,
      authenticated: true,
      role: matched.role,
      actorId: matched.actorId,
      message: `Login berhasil sebagai ${matched.role.toUpperCase()} (cookie HttpOnly aktif 8 jam).`
    });
  }

  return res.status(405).json({ ok: false, error: "Metode tidak didukung." });
};
