/**
 * Vercel Serverless Function: GET & POST /api/sync
 * Orkestrator sinkronisasi terjadwal (Vercel Cron harian 02:00 UTC / 10:00 WITA)
 * & pemicu manual Admin/Operator untuk SELURUH konektor publik resmi:
 * - BIG One Map WIUP (413 poligon Grade A) + PPKH (3 poligon) + WKP Panas Bumi (3 poligon)
 * - Geoportal ESDM Batas 30 Kab/Kota KSP + Badan Geologi + Ditjen Migas
 * Menyimpan hasil ke Neon PostgreSQL/PostGIS saat DATABASE_URL dikonfigurasi.
 */

const { fetchOfficialAdminBoundaries, fetchOfficialEsdmDatasets } = require("./_lib/esdm-connector");
const { fetchOfficialBigWiup, fetchOfficialBigPpkh, fetchOfficialBigWkp } = require("./_lib/big-onemap-connector");
const {
  checkDatabaseHealth,
  persistOfficialWiupBatch,
  recordImportRun,
  logAuditEvent,
  fetchRecentImportRuns,
  fetchRecentAuditLogs
} = require("./_lib/db");
const { resolveActor, hasRole, checkRateLimit, getClientIpHash, setSecurityHeaders } = require("./_lib/auth");

const MEMORY_RUNS = [];

module.exports = async (req, res) => {
  setSecurityHeaders(res, "no-store");
  if (req.method === "OPTIONS") return res.status(200).end();

  const actor = resolveActor(req);
  const isCron = Boolean(req.headers["x-vercel-cron"]) || actor.via === "cron_secret";

  if (req.method === "GET" && !isCron && req.query?.run !== "1") {
    const [dbHealth, dbRuns, dbAudit] = await Promise.all([
      checkDatabaseHealth(),
      fetchRecentImportRuns(15),
      actor.role === "admin" || actor.role === "verifikator" ? fetchRecentAuditLogs(25) : Promise.resolve(null)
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
      authenticated: actor.authenticated,
      adminTokenConfigured: Boolean(process.env.ADMIN_API_TOKEN),
      database: dbHealth,
      recentRuns: dbRuns || MEMORY_RUNS.slice(0, 15),
      auditLogs: dbAudit
    });
  }

  if (!isCron) {
    const rl = checkRateLimit(req, "sync", 6, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: "Terlalu banyak permintaan sinkronisasi. Coba lagi 1 menit." });
    }
    if (!process.env.ADMIN_API_TOKEN && !process.env.OPERATOR_API_TOKEN) {
      return res.status(503).json({
        ok: false,
        error: "Token Admin/Operator belum dikonfigurasi pada Vercel Environment Variables.",
        requiredEnv: ["ADMIN_API_TOKEN", "OPERATOR_API_TOKEN (opsional)", "CRON_SECRET (opsional)"]
      });
    }
    if (!hasRole(actor, ["admin", "operator"])) {
      return res.status(403).json({
        ok: false,
        error: "Akses ditolak. Pemicu sinkronisasi manual hanya untuk Operator atau Administrator."
      });
    }
  }

  const startedAt = new Date().toISOString();
  const triggerType = isCron ? "cron" : "manual_admin";

  try {
    const [adminRes, esdmRes, wiupRes, ppkhRes, wkpRes] = await Promise.all([
      fetchOfficialAdminBoundaries({ forceRefresh: true }),
      fetchOfficialEsdmDatasets({ forceRefresh: true }),
      fetchOfficialBigWiup({ forceRefresh: true }),
      fetchOfficialBigPpkh({ forceRefresh: true }),
      fetchOfficialBigWkp({ forceRefresh: true })
    ]);

    const wiupPersist = wiupRes.ok ? await persistOfficialWiupBatch(wiupRes.records || []) : { persisted: false, upserted: 0 };

    const finishedAt = new Date().toISOString();
    const totalFetched =
      (adminRes.regencyCount || 0) +
      (esdmRes.summary?.totalMinerbaPointsGradeA || 0) +
      (esdmRes.summary?.totalEnergyGeothermalPointsGradeA || 0) +
      (esdmRes.summary?.totalEnergyMigasPolygonsGradeA || 0) +
      (wiupRes.summary?.totalPolygons || 0) +
      (ppkhRes.count || 0) +
      (wkpRes.count || 0);

    const errors = [...(esdmRes.errors || [])];
    if (!wiupRes.ok) errors.push({ layer: "big_onemap_wiup", message: wiupRes.error || "Gagal" });
    if (!ppkhRes.ok) errors.push({ layer: "big_onemap_ppkh", message: ppkhRes.error || "Gagal" });

    const status = errors.length > 0 ? "partial" : "success";
    const runRecord = {
      id: `run-${Date.now()}`,
      trigger_type: triggerType,
      started_at: startedAt,
      finished_at: finishedAt,
      status,
      records_fetched: totalFetched,
      records_upserted: wiupPersist.persisted ? wiupPersist.upserted : totalFetched,
      records_rejected: (esdmRes.summary?.invalidCoordinatesSkipped || 0) + (wiupRes.summary?.invalidGeometrySkipped || 0),
      checksum_sha256: wiupRes.checksum || esdmRes.checksum,
      triggered_by: actor.actorId,
      raw_meta: {
        regenciesKsp: adminRes.regencyCount || 0,
        bigWiupPolygonsGradeA: wiupRes.summary?.totalPolygons || 0,
        bigPpkhPolygonsGradeA: ppkhRes.count || 0,
        bigWkpPolygonsGradeA: wkpRes.count || 0,
        esdmMinerbaPointsGradeA: esdmRes.summary?.totalMinerbaPointsGradeA || 0,
        esdmPanasBumiGradeA: esdmRes.summary?.totalEnergyGeothermalPointsGradeA || 0,
        esdmWkMigasGradeA: esdmRes.summary?.totalEnergyMigasPolygonsGradeA || 0,
        wiupPersistedToPostgis: wiupPersist.persisted,
        errors
      }
    };

    MEMORY_RUNS.unshift(runRecord);
    if (MEMORY_RUNS.length > 20) MEMORY_RUNS.pop();

    const dbPersisted = await recordImportRun({
      connectorKey: "big_onemap_wiup",
      triggerType,
      status,
      recordsFetched: totalFetched,
      recordsUpserted: runRecord.records_upserted,
      recordsRejected: runRecord.records_rejected,
      checksum: runRecord.checksum_sha256,
      rawMeta: runRecord.raw_meta,
      errorMessage: errors.map((e) => `${e.layer}: ${e.message}`).join("; ") || null,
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
      persistedToDatabase: dbPersisted.persisted || wiupPersist.persisted
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: "Sinkronisasi gagal dijalankan",
      detail: String(err?.message || err)
    });
  }
};
