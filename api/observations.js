/**
 * Vercel Serverless Function: GET / POST / PATCH /api/observations
 * Penyimpanan temuan observasi satelit di server (PostgreSQL/PostGIS)
 * agar tidak bergantung pada localStorage browser untuk penggunaan lintas perangkat.
 *
 * - GET   : Publik dapat membaca daftar observasi server (tanpa login)
 * - POST  : Operator / Verifikator / Admin (atau simpan server bila DATABASE_URL aktif)
 * - PATCH : Hanya Verifikator / Admin untuk mengubah status verifikasi + audit log
 */

const { isInIndonesiaBbox, detectSwappedCoord } = require("./_lib/geo");
const { REGENCIES, findNearestRegency } = require("./_lib/reference");
const { listServerObservations, persistObservation, updateObservationVerification, logAuditEvent } = require("./_lib/db");
const { resolveActor, hasRole, checkRateLimit, sanitizeText, getClientIpHash, setSecurityHeaders } = require("./_lib/auth");

// Fallback memori proses sementara bila DATABASE_URL belum dikonfigurasi (diberi label jujur!)
const EPHEMERAL_SERVER_OBS = [];

module.exports = async (req, res) => {
  setSecurityHeaders(res, "no-store");
  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    const dbRows = await listServerObservations(60);
    return res.status(200).json({
      ok: true,
      storageMode: dbRows ? "postgresql_postgis" : "server_ephemeral_fallback",
      persistentAcrossDevices: Boolean(dbRows),
      storageNotice: dbRows
        ? "Data observasi tersimpan permanen pada PostgreSQL/PostGIS (lintas perangkat)."
        : "Database belum dikonfigurasi pada Vercel; observasi baru bersifat sementara pada memori instance server.",
      count: (dbRows || EPHEMERAL_SERVER_OBS).length,
      items: dbRows || EPHEMERAL_SERVER_OBS
    });
  }

  const actor = resolveActor(req);

  if (req.method === "POST") {
    const rl = checkRateLimit(req, "obs-post", 15, 60_000);
    if (!rl.allowed) return res.status(429).json({ ok: false, error: "Terlalu banyak permintaan. Coba lagi 1 menit." });

    const title = sanitizeText(req.body?.title, 200);
    const regName = sanitizeText(req.body?.regency, 120);
    const methodNotes = sanitizeText(req.body?.methodNotes, 800);
    const satelliteSource = sanitizeText(req.body?.satelliteSource || "Sentinel-2", 140);
    const confidenceLevel = ["rendah", "sedang", "tinggi"].includes(req.body?.confidenceLevel)
      ? req.body.confidenceLevel
      : "sedang";
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);

    if (!title || !methodNotes) {
      return res.status(400).json({ ok: false, error: "Judul dan catatan metode pengamatan wajib diisi." });
    }
    if (detectSwappedCoord(lng, lat) || !isInIndonesiaBbox(lng, lat)) {
      return res.status(400).json({ ok: false, error: "Koordinat harus WGS84 (EPSG:4326) di dalam wilayah NKRI (bujur 94.5°–141.6° BT, lintang -11.5°–6.5° LU)." });
    }

    const reg = REGENCIES.find((r) => r.name.toLowerCase() === regName.toLowerCase()) || findNearestRegency(lat, lng) || REGENCIES[0];
    const now = new Date().toISOString();
    const record = {
      id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      region: reg.region,
      provinceCode: reg.provinceCode,
      province: reg.province,
      regency: reg.name,
      bpsCode: reg.bpsCode,
      observation_status: "belum_diverifikasi",
      satelliteSource,
      methodNotes,
      confidenceLevel,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      source_id: "user_satellite_observation",
      source_url: null,
      source_updated_at: now.slice(0, 10),
      fetched_at: now,
      last_verified_at: null,
      crs: "EPSG:4326",
      geometry_type: "Point",
      data_grade: "D",
      verification_status: "belum_diverifikasi",
      disclaimer:
        "Observasi citra satelit hanya menunjukkan indikasi perubahan tutupan lahan dan BUKAN bukti otomatis pelanggaran izin atau tindak pidana.",
      createdBy: actor.actorId,
      created_at: now
    };

    const dbRes = await persistObservation(record);
    if (!dbRes.persisted) {
      EPHEMERAL_SERVER_OBS.unshift(record);
      if (EPHEMERAL_SERVER_OBS.length > 50) EPHEMERAL_SERVER_OBS.pop();
    } else {
      await logAuditEvent({
        actorId: actor.actorId,
        actorRole: actor.role,
        action: "create_observation",
        entityTable: "observations",
        entityId: record.id,
        afterSnapshot: { title: record.title, regency: record.regency, lat: record.lat, lng: record.lng },
        ipHash: getClientIpHash(req)
      });
    }

    return res.status(201).json({
      ok: true,
      persistedToDatabase: dbRes.persisted,
      storageNotice: dbRes.persisted
        ? "Tersimpan permanen di PostgreSQL + PostGIS (lintas perangkat)."
        : `Tersimpan di memori server sementara (${dbRes.reason}).`,
      item: record
    });
  }

  if (req.method === "PATCH") {
    if (!hasRole(actor, ["verifikator", "admin"])) {
      return res.status(403).json({
        ok: false,
        error: "Hanya Verifikator GIS atau Administrator yang dapat mengubah status verifikasi observasi."
      });
    }
    const id = sanitizeText(req.body?.id, 120);
    const status = sanitizeText(req.body?.status, 40);
    const notes = sanitizeText(req.body?.notes, 500);
    const allowed = ["terverifikasi", "belum_diverifikasi", "ditolak", "menunggu_dokumen", "teramati"];
    if (!id || !allowed.includes(status)) {
      return res.status(400).json({ ok: false, error: "ID observasi atau status verifikasi tidak valid." });
    }

    const upd = await updateObservationVerification({ id, status, notes, verifier: actor.actorId });
    if (!upd.updated) {
      const hit = EPHEMERAL_SERVER_OBS.find((o) => o.id === id);
      if (hit) {
        hit.observation_status = status;
        hit.verification_status = status;
        hit.last_verified_at = new Date().toISOString();
      }
    }
    await logAuditEvent({
      actorId: actor.actorId,
      actorRole: actor.role,
      action: "verify_observation",
      entityTable: "observations",
      entityId: id,
      afterSnapshot: { status, notes },
      ipHash: getClientIpHash(req)
    });
    return res.status(200).json({ ok: true, id, status, persistedToDatabase: upd.updated });
  }

  return res.status(405).json({ ok: false, error: "Metode tidak didukung." });
};
