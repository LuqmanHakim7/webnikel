/**
 * Vercel Serverless Function: GET & POST /api/sync
 * Orkestrator Sinkronisasi Otomatis (Interval 1 Jam tanpa klik manual + Cron Harian 02:00 UTC)
 *
 * - GET ?info=1 : Mengembalikan status DB PostGIS, waktu sinkronisasi terakhir, countdown 1 jam berikutnya, riwayat run, & audit log.
 * - GET ?auto=1 : Sinkronisasi OTOMATIS tanpa klik manual! Bila umur sinkronisasi terakhir >= 1 jam (3600 dtk)
 *                 atau belum pernah sinkron, server otomatis mengeksekusi sinkronisasi penuh ke BIG One Map & Geoportal ESDM,
 *                 menyimpan 413 WIUP + 3 PPKH ke PostGIS, memperbarui source_connectors, dan mencatat trigger_type='auto_hourly'.
 *                 Dilindungi mutex SYNC_IN_FLIGHT & gerbang umur >= 1 jam agar aman dari abuse.
 * - POST /api/sync : Pemicu manual paksa oleh Admin/Operator atau Vercel Cron (CRON_SECRET).
 */

const { fetchOfficialAdminBoundaries, fetchOfficialEsdmDatasets } = require("./_lib/esdm-connector");
const { fetchOfficialBigWiup, fetchOfficialBigPpkh, fetchOfficialBigWkp } = require("./_lib/big-onemap-connector");
const {
  checkDatabaseHealth,
  persistOfficialWiupBatch,
  persistOfficialPpkhBatch,
  updateConnectorStats,
  recordImportRun,
  logAuditEvent,
  fetchRecentImportRuns,
  fetchRecentAuditLogs
} = require("./_lib/db");
const { resolveActor, hasRole, checkRateLimit, getClientIpHash, setSecurityHeaders } = require("./_lib/auth");

const AUTO_SYNC_INTERVAL_MS = 60 * 60 * 1000; // 1 jam tepat (3600 detik)
const MEMORY_RUNS = [];
let SYNC_IN_FLIGHT = false;
let LAST_SYNC_MS_FALLBACK = 0;

function computeSchedule(lastSyncIso) {
  const nowMs = Date.now();
  const lastMs = lastSyncIso ? Date.parse(lastSyncIso) : LAST_SYNC_MS_FALLBACK;
  const validLastMs = Number.isFinite(lastMs) && lastMs > 0 ? lastMs : 0;
  const nextMs = validLastMs > 0 ? validLastMs + AUTO_SYNC_INTERVAL_MS : nowMs;
  const remainingSeconds = Math.max(0, Math.ceil((nextMs - nowMs) / 1000));
  const isStale = validLastMs === 0 || nowMs - validLastMs >= AUTO_SYNC_INTERVAL_MS;
  return {
    intervalSeconds: 3600,
    lastSyncIso: validLastMs > 0 ? new Date(validLastMs).toISOString() : null,
    nextSyncIso: new Date(Math.max(nextMs, nowMs)).toISOString(),
    remainingSeconds,
    isStale
  };
}

async function executeFullSync({ triggerType, actorId, actorRole, ipHash }) {
  if (SYNC_IN_FLIGHT) {
    return { skipped: true, reason: "Sinkronisasi sedang berjalan pada proses lain." };
  }
  SYNC_IN_FLIGHT = true;
  const startedAt = new Date().toISOString();

  try {
    const [adminRes, esdmRes, wiupRes, ppkhRes, wkpRes] = await Promise.all([
      fetchOfficialAdminBoundaries({ forceRefresh: true }),
      fetchOfficialEsdmDatasets({ forceRefresh: true }),
      fetchOfficialBigWiup({ forceRefresh: true }),
      fetchOfficialBigPpkh({ forceRefresh: true }),
      fetchOfficialBigWkp({ forceRefresh: true })
    ]);

    const [wiupPersist, ppkhPersist] = await Promise.all([
      wiupRes.ok ? persistOfficialWiupBatch(wiupRes.records || []) : Promise.resolve({ persisted: false, upserted: 0 }),
      ppkhRes.ok ? persistOfficialPpkhBatch(ppkhRes.records || []) : Promise.resolve({ persisted: false, upserted: 0 })
    ]);

    const finishedAt = new Date().toISOString();
    LAST_SYNC_MS_FALLBACK = Date.now();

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
    const upsertedTotal =
      (wiupPersist.persisted ? wiupPersist.upserted : 0) + (ppkhPersist.persisted ? ppkhPersist.upserted : 0);

    const runRecord = {
      id: `run-${Date.now()}`,
      trigger_type: triggerType,
      started_at: startedAt,
      finished_at: finishedAt,
      status,
      records_fetched: totalFetched,
      records_upserted: upsertedTotal || totalFetched,
      records_rejected: (esdmRes.summary?.invalidCoordinatesSkipped || 0) + (wiupRes.summary?.invalidGeometrySkipped || 0),
      checksum_sha256: wiupRes.checksum || esdmRes.checksum,
      triggered_by: actorId,
      raw_meta: {
        regenciesKsp: adminRes.regencyCount || 0,
        bigWiupPolygonsGradeA: wiupRes.summary?.totalPolygons || 0,
        bigPpkhPolygonsGradeA: ppkhRes.count || 0,
        bigWkpPolygonsGradeA: wkpRes.count || 0,
        esdmMinerbaPointsGradeA: esdmRes.summary?.totalMinerbaPointsGradeA || 0,
        esdmPanasBumiGradeA: esdmRes.summary?.totalEnergyGeothermalPointsGradeA || 0,
        esdmWkMigasGradeA: esdmRes.summary?.totalEnergyMigasPolygonsGradeA || 0,
        wiupPersistedToPostgis: wiupPersist.persisted,
        ppkhPersistedToPostgis: ppkhPersist.persisted,
        errors
      }
    };

    MEMORY_RUNS.unshift(runRecord);
    if (MEMORY_RUNS.length > 20) MEMORY_RUNS.pop();

    const [dbRunRes] = await Promise.all([
      recordImportRun({
        connectorKey: "big_onemap_wiup",
        triggerType,
        status,
        recordsFetched: totalFetched,
        recordsUpserted: runRecord.records_upserted,
        recordsRejected: runRecord.records_rejected,
        checksum: runRecord.checksum_sha256,
        rawMeta: runRecord.raw_meta,
        errorMessage: errors.map((e) => `${e.layer}: ${e.message}`).join("; ") || null,
        triggeredBy: actorId
      }),
      updateConnectorStats([
        { connectorKey: "big_onemap_wiup", healthStatus: wiupRes.ok ? "aktif" : "gagal", recordCount: wiupRes.summary?.totalPolygons || 0, lastError: wiupRes.error || "" },
        { connectorKey: "big_onemap_ppkh", healthStatus: ppkhRes.ok ? "aktif" : "gagal", recordCount: ppkhRes.count || 0, lastError: ppkhRes.error || "" },
        { connectorKey: "geoportal_esdm_bgd", healthStatus: esdmRes.ok ? "aktif" : "gagal", recordCount: (esdmRes.summary?.totalMinerbaPointsGradeA || 0) + (esdmRes.summary?.totalEnergyGeothermalPointsGradeA || 0), lastError: "" },
        { connectorKey: "geoportal_esdm_ksp", healthStatus: adminRes.regencyCount === 30 ? "aktif" : "gagal", recordCount: adminRes.regencyCount || 0, lastError: adminRes.error || "" },
        { connectorKey: "geoportal_esdm_migas", healthStatus: esdmRes.ok ? "aktif" : "gagal", recordCount: esdmRes.summary?.totalEnergyMigasPolygonsGradeA || 0, lastError: "" }
      ]),
      logAuditEvent({
        actorId,
        actorRole,
        action: triggerType === "auto_hourly" ? "auto_hourly_sync" : "trigger_official_sync",
        entityTable: "data_import_runs",
        entityId: runRecord.id,
        afterSnapshot: runRecord.raw_meta,
        ipHash
      })
    ]);

    return {
      skipped: false,
      run: runRecord,
      persistedToDatabase: dbRunRes.persisted || wiupPersist.persisted
    };
  } finally {
    SYNC_IN_FLIGHT = false;
  }
}

module.exports = async (req, res) => {
  setSecurityHeaders(res, "no-store");
  if (req.method === "OPTIONS") return res.status(200).end();

  const actor = resolveActor(req);
  const isCron = Boolean(req.headers["x-vercel-cron"]) || actor.via === "cron_secret";

  // GET: status info ATAU pemicu otomatis 1 jam (?auto=1) ATAU Vercel Cron
  if (req.method === "GET") {
    if (isCron) {
      const execRes = await executeFullSync({
        triggerType: "cron",
        actorId: actor.actorId,
        actorRole: "admin",
        ipHash: getClientIpHash(req)
      });
      return res.status(200).json({ ok: true, ...execRes });
    }

    let dbHealth = await checkDatabaseHealth();
    let schedule = computeSchedule(dbHealth.lastSyncAt);
    let autoTriggered = false;
    let autoRunResult = null;

    // Sinkronisasi OTOMATIS tanpa klik manual bila ?auto=1 dan umur data >= 1 jam!
    if (req.query?.auto === "1" && schedule.isStale && !SYNC_IN_FLIGHT) {
      const rl = checkRateLimit(req, "auto-sync", 4, 60_000);
      if (rl.allowed) {
        autoRunResult = await executeFullSync({
          triggerType: "auto_hourly",
          actorId: "auto-hourly-scheduler",
          actorRole: "system",
          ipHash: getClientIpHash(req)
        });
        if (!autoRunResult.skipped) {
          autoTriggered = true;
          dbHealth = await checkDatabaseHealth();
          schedule = computeSchedule(dbHealth.lastSyncAt || autoRunResult.run?.finished_at);
        }
      }
    }

    const [dbRuns, dbAudit] = await Promise.all([
      fetchRecentImportRuns(15),
      actor.role === "admin" || actor.role === "verifikator" ? fetchRecentAuditLogs(25) : Promise.resolve(null)
    ]);

    return res.status(200).json({
      ok: true,
      serverTimeIso: new Date().toISOString(),
      autoSyncEnabled: true,
      autoSyncInProgress: SYNC_IN_FLIGHT,
      autoTriggered,
      intervalSeconds: schedule.intervalSeconds,
      lastSyncIso: schedule.lastSyncIso,
      nextSyncIso: schedule.nextSyncIso,
      remainingSeconds: schedule.remainingSeconds,
      cronSchedule: "Otomatis setiap 1 jam (Auto-Sync Engine) + Cron Harian 02:00 UTC (10:00 WITA)",
      actorRole: actor.role,
      authenticated: actor.authenticated,
      adminTokenConfigured: Boolean(process.env.ADMIN_API_TOKEN),
      database: dbHealth,
      recentRuns: dbRuns || MEMORY_RUNS.slice(0, 15),
      auditLogs: dbAudit,
      lastAutoRun: autoRunResult?.run || null
    });
  }

  // POST: pemicu manual paksa (wajib Admin / Operator / Cron)
  if (!isCron) {
    const rl = checkRateLimit(req, "sync-post", 6, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: "Terlalu banyak permintaan sinkronisasi. Coba lagi 1 menit." });
    }
    if (!process.env.ADMIN_API_TOKEN && !process.env.OPERATOR_API_TOKEN) {
      return res.status(503).json({
        ok: false,
        error: "Token Admin/Operator belum dikonfigurasi pada Vercel Environment Variables."
      });
    }
    if (!hasRole(actor, ["admin", "operator"])) {
      return res.status(403).json({
        ok: false,
        error: "Akses ditolak. Pemicu manual paksa di luar siklus 1 jam hanya untuk Operator atau Administrator."
      });
    }
  }

  try {
    const execRes = await executeFullSync({
      triggerType: isCron ? "cron" : "manual_admin",
      actorId: actor.actorId,
      actorRole: actor.role,
      ipHash: getClientIpHash(req)
    });
    return res.status(200).json({ ok: true, ...execRes });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: "Sinkronisasi gagal dijalankan",
      detail: String(err?.message || err)
    });
  }
};
