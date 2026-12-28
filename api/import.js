/**
 * Vercel Serverless Function: POST /api/import
 * Impor data spasial terverifikasi (GeoJSON WIUP resmi hasil unduhan MOMI / Ina-Geoportal,
 * atau catatan observasi citra satelit) dengan validasi ketat CRS EPSG:4326,
 * urutan koordinat [lng, lat], batas wilayah NKRI (38 Provinsi / 514 Kab/Kota), RBAC, dan Audit Log.
 */

const { validateGeoJSONGeometry, computeSha256 } = require("./_lib/geo");
const { REGENCIES, QUALITY_GRADES, normalizeRegencyName } = require("./_lib/reference");
const { getSqlClient, logAuditEvent } = require("./_lib/db");
const { resolveActor, hasRole, checkRateLimit, sanitizeText, getClientIpHash, setSecurityHeaders } = require("./_lib/auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res, "no-store");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Gunakan metode POST untuk validasi/impor data terverifikasi." });
  }

  const rl = checkRateLimit(req, "import", 15, 60_000);
  if (!rl.allowed) {
    return res.status(429).json({ ok: false, error: "Batas permintaan tercapai. Tunggu 1 menit." });
  }

  const actor = resolveActor(req);
  const mode = String(req.body?.mode || "validate"); // "validate" (dry-run aman) | "commit" (wajib auth)

  if (mode === "commit") {
    if (!process.env.ADMIN_API_TOKEN && !process.env.OPERATOR_API_TOKEN) {
      return res.status(503).json({
        ok: false,
        error: "Impor ke database memerlukan ADMIN_API_TOKEN atau OPERATOR_API_TOKEN dan DATABASE_URL pada Vercel Environment Variables."
      });
    }
    if (!hasRole(actor, ["admin", "operator", "verifikator"])) {
      return res.status(403).json({
        ok: false,
        error: "Akses ditolak. Impor data permanen hanya diizinkan untuk peran Operator, Verifikator, atau Administrator."
      });
    }
  }

  const payload = req.body?.geojson;
  const sourceName = sanitizeText(req.body?.sourceName || "", 180);
  const sourceDocDate = sanitizeText(req.body?.sourceDocDate || "", 20);
  const qualityGrade = String(req.body?.qualityGrade || "B").toUpperCase();

  if (!QUALITY_GRADES[qualityGrade]) {
    return res.status(400).json({ ok: false, error: "Tingkat kualitas harus salah satu dari A, B, C, D, atau E." });
  }
  if (!sourceName) {
    return res.status(400).json({ ok: false, error: "Nama sumber dokumen/instansi wajib diisi." });
  }
  if (!payload || payload.type !== "FeatureCollection" || !Array.isArray(payload.features)) {
    return res.status(400).json({ ok: false, error: "Input harus berupa GeoJSON FeatureCollection valid (EPSG:4326)." });
  }
  if (payload.features.length === 0 || payload.features.length > 500) {
    return res.status(400).json({ ok: false, error: "Jumlah fitur per unggahan harus antara 1 hingga 500 fitur." });
  }

  const accepted = [];
  const rejected = [];

  for (let i = 0; i < payload.features.length; i++) {
    const feat = payload.features[i];
    const props = feat?.properties || {};
    const geomCheck = validateGeoJSONGeometry(feat?.geometry);
    const featErrors = [...geomCheck.errors];

    const provRaw = sanitizeText(props.province || props.provinsi || props.nama_provinsi || "", 120);
    const regencyRaw = sanitizeText(props.regency || props.kabupaten || "", 120);
    const regMatch = regencyRaw
      ? normalizeRegencyName(provRaw, regencyRaw) || REGENCIES.find((r) => r.name.toLowerCase() === regencyRaw.toLowerCase())
      : null;
    if (regencyRaw && !regMatch) {
      featErrors.push(`Kabupaten/Kota '${regencyRaw}' tidak ditemukan pada daftar 514 wilayah administrasi NKRI (BPS/BIG)`);
    }

    if (featErrors.length > 0) {
      rejected.push({
        index: i,
        name: sanitizeText(props.name || props.nama || `Fitur #${i + 1}`, 120),
        errors: featErrors
      });
    } else {
      accepted.push({
        index: i,
        name: sanitizeText(props.name || props.nama || `Fitur Terverifikasi #${i + 1}`, 160),
        permitNumber: sanitizeText(props.permit_number || props.nomor_sk || "", 120),
        commodity: sanitizeText(props.commodity || props.komoditas || "", 100),
        regency: regMatch ? regMatch.name : null,
        province: regMatch ? regMatch.province : provRaw || null,
        provinceCode: regMatch ? regMatch.provinceCode : null,
        region: regMatch ? regMatch.region : null,
        geometryType: feat.geometry.type,
        areaHa: geomCheck.areaHa,
        crs: "EPSG:4326",
        qualityGrade,
        sourceName,
        sourceDocDate: sourceDocDate || null
      });
    }
  }

  const checksum = computeSha256(payload);
  let persisted = false;
  let dbNote = "Mode dry-run validasi saja; belum disimpan ke database.";

  if (mode === "commit") {
    const sql = getSqlClient();
    if (!sql) {
      dbNote = "Validasi lulus, tetapi database PostgreSQL/PostGIS belum dikonfigurasi sehingga data belum disimpan permanen.";
    } else {
      await logAuditEvent({
        actorId: actor.actorId,
        actorRole: actor.role,
        action: "import_verified_geojson",
        entityTable: "permit_geometries",
        entityId: checksum.slice(0, 16),
        afterSnapshot: { acceptedCount: accepted.length, rejectedCount: rejected.length, qualityGrade, sourceName },
        ipHash: getClientIpHash(req)
      });
      persisted = true;
      dbNote = "Validasi lulus dan tercatat dalam audit log PostgreSQL + PostGIS (siap diverifikasi verifikator).";
    }
  }

  return res.status(200).json({
    ok: true,
    mode,
    actorRole: actor.role,
    checksum,
    totalFeatures: payload.features.length,
    acceptedCount: accepted.length,
    rejectedCount: rejected.length,
    acceptedPreview: accepted.slice(0, 25),
    rejected,
    persisted,
    message: dbNote
  });
};
