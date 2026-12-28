/**
 * Vercel Serverless Function: GET & POST /api/sync
 * Orkestrator sinkronisasi terjadwal (Vercel Cron harian 02:00 UTC / 10:00 WITA)
 * & pemicu manual oleh Admin/Operator.
 *
 * - GET (dari Vercel Cron dengan Bearer CRON_SECRET atau ?info=1 untuk status publik)
 * - POST (pemicu manual — wajib role admin/operator via ADMIN_API_TOKEN / OPERATOR_API_TOKEN)
 * - Mencatat hasil, checksum, jumlah fitur, & audit log ke Neon DB jika DATABASE_URL aktif.
 */

const { fetchOfficialAdminBoundaries, fetchOfficialEsdmDatasets } = require("./_lib/esdm-connector");
const { checkDatabaseHealth, recordImportRun, logAuditEvent, fetchRecentImportRuns, fetchRecentAuditLogs } = require("./_lib/db");
const { resolveActor, hasRole, checkRateLimit, getClientIpHash, setSecurityHeaders } = require("./_lib/auth");

// Simpan riwayat sinkronisasi dalam instance bila DB belum dikonfigurasi
const MEMORY_RUNS = [];

module.exports = async (req, res) => {
  setSecurityHeaders(res, "no-store");
  if (req.method === "OPTIONS") return res.status(200).end();

  const actor = resolveActor(req);
  const isCron = Boolean(req.headers["x-vercel-cron"]) || actor.via === "cron_secret";

  // GET ?info=1 -> status & riwayat sinkronisasi publik (aman tanpa membocorkan secret)
  if (req.method === "GET" && !isCron && req.query?.run !== "1") {
    const [dbHealth, dbRuns, dbAudit] = await Promise.all([
      checkDatabaseHealth(),
      fetchRecentImportRuns(12),
      actor.role === "admin" || actor.role === "verifikator" ? fetchRecentAuditLogs(20) : Promise.resolve(null)
    ]);

    const now = new Date();
    const nextCron = new Date(now);
    nextCron.setUTCHours(2, 0, 0, 0);
    if (nextCron <= now) nextCron.setUTCDate(nextCron.getUTCDate() + 1);

    return res.status(200).json({
      ok: true,
      serverTimeIso: now.toISOString(),
      nextSyncIso: nextCron.toISOString(),
      cronSchedule: "0 2 * * * (02:00 UTC / 10:00 WITA setiap hari)",
      actorRole: actor.role,
      adminTokenConfigured: Boolean(process.env.ADMIN_API_TOKEN),
      database: dbHealth,
      recentRuns: dbRuns || MEMORY_RUNS.slice(0, 12),
      auditLogs: dbAudit
    });
  }

  // Eksekusi sinkronisasi: izinkan Vercel Cron atau Admin/Operator terautentikasi
  if (!isCron) {
    const rl = checkRateLimit(req, "sync", 6, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: "Terlalu banyak permintaan sinkronisasi. Coba lagi 1 menit lagi." });
    }
    if (!process.env.ADMIN_API_TOKEN && !process.env.OPERATOR_API_TOKEN) {
      return res.status(503).json({
        ok: false,
        error: "Token Admin/Operator belum dikonfigurasi pada Vercel Environment Variables.",
        requiredEnv: ["ADMIN_API_TOKEN", "OPERATOR_API_TOKEN (opsional)", "CRON_SECRET (opsional untuk Vercel Cron)"]
      });
    }
    if (!hasRole(actor, ["admin", "operator"])) {
      return res.status(403).json({
        ok: false,
        error: "Akses ditolak. Pemicu sinkronisasi manual memerlukan peran Operator atau Administrator (header X-Admin-Token / Authorization Bearer)."
      });
    }
  }

  const startedAt = new Date().toISOString();
  const triggerType = isCron ? "cron" : "manual_admin";

  try {
    const [adminRes, esdmRes] = await Promise.all([
      fetchOfficialAdminBoundaries({ forceRefresh: true }),
      fetchOfficialEsdmDatasets({ forceRefresh: true })
    ]);

    const finishedAt = new Date().toISOString();
    const totalFetched =
      (adminRes.regencyCount || 0) +
      (esdmRes.summary?.totalMinerbaPointsGradeA || 0) +
      (esdmRes.summary?.totalEnergyGeothermalPointsGradeA || 0) +
      (esdmRes.summary?.totalEnergyMigasPolygonsGradeA || 0);

    const status = (esdmRes.errors || []).length > 0 ? "partial" : "success";
    const runRecord = {
      id: `run-${Date.now()}`,
      trigger_type: triggerType,
      started_at: startedAt,
      finished_at: finishedAt,
      status,
      records_fetched: totalFetched,
      records_upserted: totalFetched,
      records_rejected: esdmRes.summary?.invalidCoordinatesSkipped || 0,
      checksum_sha256: esdmRes.checksum,
      triggered_by: actor.actorId,
      raw_meta: {
        regencies: adminRes.regencyCount,
        minerbaPointsGradeA: esdmRes.summary?.totalMinerbaPointsGradeA || 0,
        panasBumiGradeA: esdmRes.summary?.totalEnergyGeothermalPointsGradeA || 0,
        wkMigasGradeA: esdmRes.summary?.totalEnergyMigasPolygonsGradeA || 0,
        errors: esdmRes.errors || []
      }
    };

    MEMORY_RUNS.unshift(runRecord);
    if (MEMORY_RUNS.length > 20) MEMORY_RUNS.pop();

    const dbPersisted = await recordImportRun({
      connectorKey: "geoportal_esdm_bgd",
      triggerType,
      status,
      recordsFetched: totalFetched,
      recordsUpserted: totalFetched,
      recordsRejected: esdmRes.summary?.invalidCoordinatesSkipped || 0,
      checksum: esdmRes.checksum,
      rawMeta: runRecord.raw_meta,
      errorMessage: (esdmRes.errors || []).map((e) => `${e.layer}: ${e.message}`).join("; ") || null,
      triggeredBy: actor.actorId
    });

    await logAuditEvent({
      actorId: actor.actorId,
      actorRole: actor.role,
      action: "trigger_official_sync",
      entityTable: "data_import_runs",
      entityId: runRecord.id,
      afterSnapshot: runRecord.raw_meta,
      ipHash: getClientIpHash(req)
    });

    return res.status(200).json({
      ok: true,
      run: runRecord,
      persistedToDatabase: dbPersisted.persisted
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: "Sinkronisasi gagal dijalankan",
      detail: String(err?.message || err)
    });
  }
};
