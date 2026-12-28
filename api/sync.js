/**
 * Vercel Serverless Function: GET & POST /api/sync
 * Orkestrator Sinkronisasi Nasional Bertahap (Chunked per Pulau/Region atau Provinsi)
 * - Aman dari batas waktu serverless Vercel: setiap eksekusi menyinkronkan 1 chunk wilayah (1 Pulau / beberapa Provinsi)
 *   + seluruh PPKH nasional (58 poligon), melacak progres per provinsi di tabel `sync_region_status`.
 * - GET ?auto=1 : Sinkronisasi otomatis tanpa klik manual setiap 1 jam (atau menuntaskan chunk wilayah berikutnya).
 * - POST /api/sync (?region=Kalimantan atau ?province=64 atau otomatis chunk berikutnya): Pemicu Admin/Operator/Cron.
 */

const { REGIONS, PROVINCES } = require("./_lib/reference");
const { fetchBigWiupByProvinceCodes, fetchOfficialBigPpkh } = require("./_lib/big-onemap-connector");
const {
  checkDatabaseHealth,
  persistOfficialWiupBatch,
  persistOfficialPpkhBatch,
  updateConnectorStats,
  upsertRegionSyncStatus,
  fetchNationalSummaryFromDb,
  recordImportRun,
  logAuditEvent,
  fetchRecentImportRuns,
  fetchRecentAuditLogs
} = require("./_lib/db");
const { resolveActor, hasRole, checkRateLimit, getClientIpHash, setSecurityHeaders } = require("./_lib/auth");

const AUTO_SYNC_INTERVAL_MS = 60 * 60 * 1000; // 1 jam tepat
const MEMORY_RUNS = [];
let SYNC_IN_FLIGHT = false;
let LAST_SYNC_MS_FALLBACK = 0;

// Daftar chunk sinkronisasi bertahap agar tiap batch selalu < 10 detik di Vercel Serverless
const SYNC_CHUNKS = [
  { key: "Sulawesi", label: "Pulau Sulawesi (6 Provinsi)", codes: ["71", "72", "73", "74", "75", "76"] },
  { key: "Kalimantan-Barat-Tengah", label: "Kalimantan Barat & Tengah (2 Provinsi)", codes: ["61", "62"] },
  { key: "Kalimantan-Selatan-Timur-Utara", label: "Kalimantan Selatan, Timur & Utara (3 Provinsi)", codes: ["63", "64", "65"] },
  { key: "Sumatera-Utara", label: "Sumatera Bagian Utara (Aceh, Sumut, Sumbar, Riau, Kepri)", codes: ["11", "12", "13", "14", "21"] },
  { key: "Sumatera-Selatan", label: "Sumatera Bagian Selatan (Jambi, Sumsel, Bengkulu, Lampung, Babel)", codes: ["15", "16", "17", "18", "19"] },
  { key: "Jawa-Barat-Banten-DKI", label: "Jawa Bagian Barat (DKI Jakarta, Jabar, Banten)", codes: ["31", "32", "36"] },
  { key: "Jawa-Tengah-DIY-Timur", label: "Jawa Bagian Tengah & Timur (Jateng, DIY, Jatim)", codes: ["33", "34", "35"] },
  { key: "Bali-Nusa-Tenggara", label: "Bali & Nusa Tenggara (3 Provinsi)", codes: ["51", "52", "53"] },
  { key: "Maluku-Papua", label: "Maluku & Papua (8 Provinsi)", codes: ["81", "82", "91", "92", "93", "94", "95", "96"] }
];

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

function selectTargetChunk(regionSyncStatus, reqRegion, reqProvince, reqChunk) {
  if (reqProvince && reqProvince !== "all") {
    const p = PROVINCES.find((x) => x.bpsCode === reqProvince || x.name.toLowerCase() === reqProvince.toLowerCase());
    if (p) return { key: `prov-${p.bpsCode}`, label: `Provinsi ${p.name}`, codes: [p.bpsCode] };
  }
  if (reqChunk) {
    const c = SYNC_CHUNKS.find((x) => x.key.toLowerCase() === reqChunk.toLowerCase());
    if (c) return c;
  }
  if (reqRegion && reqRegion !== "all") {
    const byReg = PROVINCES.filter((p) => p.region.toLowerCase() === reqRegion.toLowerCase());
    if (byReg.length) return { key: reqRegion, label: `Pulau/Region ${byReg[0].region}`, codes: byReg.map((p) => p.bpsCode) };
  }

  // Pilih chunk otomatis: prioritaskan chunk yang masih punya provinsi berstatus 'pending'/'failed', lalu yang paling lama disinkronkan
  const statusMap = new Map((regionSyncStatus || []).map((r) => [r.kode_provinsi, r]));
  for (const ch of SYNC_CHUNKS) {
    const hasPending = ch.codes.some((code) => {
      const s = statusMap.get(code);
      return !s || s.status === "pending" || s.status === "failed" || !s.last_synced_at;
    });
    if (hasPending) return ch;
  }
  // Semua provinsi pernah tersinkron: pilih chunk dengan last_synced_at paling tua
  let oldest = SYNC_CHUNKS[0];
  let oldestMs = Infinity;
  for (const ch of SYNC_CHUNKS) {
    const minMs = Math.min(...ch.codes.map((c) => Date.parse(statusMap.get(c)?.last_synced_at || 0) || 0));
    if (minMs < oldestMs) {
      oldestMs = minMs;
      oldest = ch;
    }
  }
  return oldest;
}

async function executeChunkedSync({ triggerType, actorId, actorRole, ipHash, region, province, chunkKey }) {
  if (SYNC_IN_FLIGHT) {
    return { skipped: true, reason: "Sinkronisasi chunk sedang berjalan pada proses lain." };
  }
  SYNC_IN_FLIGHT = true;
  const startedAt = new Date().toISOString();

  try {
    const nationalSum = await fetchNationalSummaryFromDb();
    const targetChunk = selectTargetChunk(nationalSum?.regionSyncStatus || [], region, province, chunkKey);

    const [wiupRes, ppkhRes] = await Promise.all([
      fetchBigWiupByProvinceCodes(targetChunk.codes, { forceRefresh: true }),
      fetchOfficialBigPpkh({ forceRefresh: true, national: true })
    ]);

    const [wiupPersist, ppkhPersist] = await Promise.all([
      wiupRes.ok && wiupRes.records.length > 0
        ? persistOfficialWiupBatch(wiupRes.records)
        : Promise.resolve({ persisted: true, upserted: 0 }),
      ppkhRes.ok && ppkhRes.records.length > 0
        ? persistOfficialPpkhBatch(ppkhRes.records)
        : Promise.resolve({ persisted: true, upserted: 0 })
    ]);

    // Hitung jumlah per provinsi di dalam chunk untuk pelacakan sync_region_status
    const wiupByCode = {};
    for (const r of wiupRes.records || []) {
      const pc = r.provinceCode || "00";
      wiupByCode[pc] = (wiupByCode[pc] || 0) + 1;
    }
    const ppkhByCode = {};
    for (const p of ppkhRes.records || []) {
      const pc = p.provinceCode || "00";
      ppkhByCode[pc] = (ppkhByCode[pc] || 0) + 1;
    }

    const regionUpdates = targetChunk.codes.map((code) => {
      const pm = PROVINCES.find((x) => x.bpsCode === code);
      return {
        region: pm?.region || "Indonesia",
        kode_provinsi: code,
        nama_provinsi: pm?.name || code,
        status: wiupRes.ok ? "success" : "failed",
        wiup_count: wiupByCode[code] || 0,
        ppkh_count: ppkhByCode[code] || 0,
        esdm_count: 0,
        last_error: wiupRes.ok ? "" : wiupRes.error || "Gagal"
      };
    });

    const finishedAt = new Date().toISOString();
    LAST_SYNC_MS_FALLBACK = Date.now();

    const totalFetched = (wiupRes.records?.length || 0) + (ppkhRes.records?.length || 0);
    const upsertedTotal = (wiupPersist.upserted || 0) + (ppkhPersist.upserted || 0);
    const errors = [];
    if (!wiupRes.ok) errors.push({ layer: `big_wiup:${targetChunk.key}`, message: wiupRes.error || "Gagal" });
    if (!ppkhRes.ok) errors.push({ layer: "big_ppkh_national", message: ppkhRes.error || "Gagal" });
    const status = errors.length > 0 ? "partial" : "success";

    const runRecord = {
      id: `run-${Date.now()}`,
      trigger_type: triggerType,
      started_at: startedAt,
      finished_at: finishedAt,
      status,
      records_fetched: totalFetched,
      records_upserted: upsertedTotal,
      records_rejected: wiupRes.summary?.invalidGeometrySkipped || 0,
      checksum_sha256: wiupRes.checksum || null,
      triggered_by: actorId,
      raw_meta: {
        chunkKey: targetChunk.key,
        chunkLabel: targetChunk.label,
        provinceCodes: targetChunk.codes,
        wiupFetched: wiupRes.records?.length || 0,
        wiupUpserted: wiupPersist.upserted || 0,
        ppkhFetched: ppkhRes.records?.length || 0,
        ppkhUpserted: ppkhPersist.upserted || 0,
        errors
      }
    };

    MEMORY_RUNS.unshift(runRecord);
    if (MEMORY_RUNS.length > 20) MEMORY_RUNS.pop();

    const dbHealthAfter = await checkDatabaseHealth();
    const [dbRunRes] = await Promise.all([
      upsertRegionSyncStatus(regionUpdates),
      recordImportRun({
        connectorKey: "big_onemap_wiup",
        triggerType,
        status,
        recordsFetched: totalFetched,
        recordsUpserted: upsertedTotal,
        recordsRejected: runRecord.records_rejected,
        checksum: runRecord.checksum_sha256,
        rawMeta: runRecord.raw_meta,
        errorMessage: errors.map((e) => `${e.layer}: ${e.message}`).join("; ") || null,
        triggeredBy: actorId
      }),
      updateConnectorStats([
        { connectorKey: "big_onemap_wiup", healthStatus: wiupRes.ok ? "aktif" : "gagal", recordCount: dbHealthAfter.persistedWiupCount || upsertedTotal, lastError: wiupRes.error || "" },
        { connectorKey: "big_onemap_ppkh", healthStatus: ppkhRes.ok ? "aktif" : "gagal", recordCount: dbHealthAfter.persistedPpkhCount || (ppkhRes.count || 0), lastError: ppkhRes.error || "" }
      ]),
      logAuditEvent({
        actorId,
        actorRole,
        action: triggerType === "auto_hourly" ? "auto_hourly_chunk_sync" : "trigger_chunk_sync",
        entityTable: "sync_region_status",
        entityId: targetChunk.key,
        afterSnapshot: runRecord.raw_meta,
        ipHash
      })
    ]);

    return {
      skipped: false,
      chunk: targetChunk,
      run: runRecord,
      persistedToDatabase: Boolean(wiupPersist.persisted || dbRunRes)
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

  if (req.method === "GET") {
    if (isCron) {
      const execRes = await executeChunkedSync({
        triggerType: "cron",
        actorId: actor.actorId,
        actorRole: "admin",
        ipHash: getClientIpHash(req),
        region: req.query?.region,
        province: req.query?.province,
        chunkKey: req.query?.chunk
      });
      return res.status(200).json({ ok: true, ...execRes });
    }

    let dbHealth = await checkDatabaseHealth();
    let schedule = computeSchedule(dbHealth.lastSyncAt);
    let autoTriggered = false;
    let autoRunResult = null;

    if (req.query?.auto === "1" && schedule.isStale && !SYNC_IN_FLIGHT) {
      const rl = checkRateLimit(req, "auto-sync", 4, 60_000);
      if (rl.allowed) {
        autoRunResult = await executeChunkedSync({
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

    const [dbRuns, dbAudit, nationalSum] = await Promise.all([
      fetchRecentImportRuns(15),
      actor.role === "admin" || actor.role === "verifikator" ? fetchRecentAuditLogs(25) : Promise.resolve(null),
      fetchNationalSummaryFromDb()
    ]);

    const nextChunk = selectTargetChunk(nationalSum?.regionSyncStatus || [], null, null, null);

    return res.status(200).json({
      ok: true,
      scope: "Indonesia (38 Provinsi / 514 Kab/Kota)",
      serverTimeIso: new Date().toISOString(),
      autoSyncEnabled: true,
      autoSyncInProgress: SYNC_IN_FLIGHT,
      autoTriggered,
      intervalSeconds: schedule.intervalSeconds,
      lastSyncIso: schedule.lastSyncIso,
      nextSyncIso: schedule.nextSyncIso,
      remainingSeconds: schedule.remainingSeconds,
      cronSchedule: "Otomatis bertahap per pulau/provinsi tiap 1 jam (Auto-Sync Chunked Engine) + Cron Harian 02:00 UTC",
      chunks: SYNC_CHUNKS.map((c) => ({ key: c.key, label: c.label, provinceCount: c.codes.length })),
      nextChunkToSync: nextChunk,
      regionSyncStatus: nationalSum?.regionSyncStatus || [],
      actorRole: actor.role,
      authenticated: actor.authenticated,
      adminTokenConfigured: Boolean(process.env.ADMIN_API_TOKEN),
      database: dbHealth,
      recentRuns: dbRuns || MEMORY_RUNS.slice(0, 15),
      auditLogs: dbAudit,
      lastAutoRun: autoRunResult?.run || null
    });
  }

  // POST: pemicu chunked sync manual (Admin / Operator / Cron)
  if (!isCron) {
    const rl = checkRateLimit(req, "sync-post", 12, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({ ok: false, error: "Terlalu banyak permintaan sinkronisasi. Coba lagi 1 menit." });
    }
    if (!process.env.ADMIN_API_TOKEN && !process.env.OPERATOR_API_TOKEN) {
      return res.status(503).json({ ok: false, error: "Token Admin/Operator belum dikonfigurasi pada Vercel Environment Variables." });
    }
    if (!hasRole(actor, ["admin", "operator"])) {
      return res.status(403).json({ ok: false, error: "Akses ditolak. Pemicu manual hanya untuk Operator atau Administrator." });
    }
  }

  try {
    const body = req.body || {};
    const execRes = await executeChunkedSync({
      triggerType: isCron ? "cron" : "manual_admin",
      actorId: actor.actorId,
      actorRole: actor.role,
      ipHash: getClientIpHash(req),
      region: req.query?.region || body.region,
      province: req.query?.province || body.province,
      chunkKey: req.query?.chunk || body.chunk
    });
    return res.status(200).json({ ok: true, ...execRes });
  } catch (err) {
    return res.status(500).json({ ok: false, error: "Sinkronisasi chunk gagal dijalankan", detail: String(err?.message || err) });
  }
};
