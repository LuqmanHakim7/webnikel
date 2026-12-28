/**
 * Adapter Database Neon PostgreSQL + PostGIS
 * - Membaca process.env.DATABASE_URL secara aman (tidak pernah diekspos ke frontend)
 * - Memeriksa dukungan ekstensi PostGIS & tabel migrasi (001, 002, 003)
 * - Mendukung persistensi sinkronisasi poligon WIUP resmi, observasi lintas perangkat,
 *   verifikasi status oleh Verifikator/Admin, riwayat import run, dan audit log.
 */

let neonFactory = null;
try {
  // eslint-disable-next-line global-require
  ({ neon: neonFactory } = require("@neondatabase/serverless"));
} catch {
  neonFactory = null;
}

function getSqlClient() {
  const url = process.env.DATABASE_URL;
  if (!url || !neonFactory) return null;
  return neonFactory(url);
}

async function checkDatabaseHealth() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    return {
      configured: false,
      connected: false,
      postgisAvailable: false,
      postgisVersion: null,
      tablesReady: false,
      wiupTableReady: false,
      status: "belum_dikonfigurasi",
      message:
        "Environment variable DATABASE_URL (Neon PostgreSQL) belum diisi di Vercel. Portal menggunakan cache server + konektor resmi BIG One Map & Geoportal ESDM; persistensi lintas perangkat memerlukan DATABASE_URL."
    };
  }
  if (!neonFactory) {
    return {
      configured: true,
      connected: false,
      postgisAvailable: false,
      postgisVersion: null,
      tablesReady: false,
      wiupTableReady: false,
      status: "driver_tidak_tersedia",
      message: "Paket @neondatabase/serverless belum terpasang."
    };
  }

  try {
    const sql = neonFactory(url);
    const verRows = await sql`SELECT version() AS pg_version`;
    let postgisVersion = null;
    try {
      const pgis = await sql`SELECT PostGIS_Version() AS v`;
      postgisVersion = pgis?.[0]?.v || null;
    } catch {
      postgisVersion = null;
    }

    let tablesReady = false;
    let wiupTableReady = false;
    try {
      const tbl = await sql`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN ('provinces', 'regencies', 'commodities', 'permits', 'mine_sites', 'observations', 'data_import_runs', 'audit_logs', 'official_wiup_polygons')
      `;
      const names = new Set((tbl || []).map((r) => r.table_name));
      tablesReady = names.size >= 7;
      wiupTableReady = names.has("official_wiup_polygons");
    } catch {
      tablesReady = false;
    }

    return {
      configured: true,
      connected: true,
      pgVersion: verRows?.[0]?.pg_version || "PostgreSQL",
      postgisAvailable: Boolean(postgisVersion),
      postgisVersion,
      tablesReady,
      wiupTableReady,
      status: tablesReady && postgisVersion ? "aktif" : "perlu_migrasi",
      message: !postgisVersion
        ? "Terhubung ke Neon PostgreSQL, tetapi ekstensi PostGIS belum aktif (jalankan CREATE EXTENSION postgis)."
        : !tablesReady
          ? "Terhubung ke Neon + PostGIS, jalankan migrasi db/001, 002, & 003."
          : "Neon PostgreSQL + PostGIS aktif dan siap untuk sinkronisasi & penyimpanan lintas perangkat."
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      postgisAvailable: false,
      postgisVersion: null,
      tablesReady: false,
      wiupTableReady: false,
      status: "gagal_koneksi",
      message: `Gagal terhubung ke Neon PostgreSQL: ${String(err?.message || err).slice(0, 180)}`
    };
  }
}

async function persistOfficialWiupBatch(records) {
  const sql = getSqlClient();
  if (!sql || !Array.isArray(records) || records.length === 0) return { persisted: false, upserted: 0 };
  let upserted = 0;
  try {
    for (const r of records) {
      const gj = JSON.stringify(r.geometry);
      await sql`
        INSERT INTO official_wiup_polygons (
          external_key, source_id, source_url, object_id_src, wiup_code,
          company_name, company_type, permit_number, permit_type, issuer,
          province_name, regency_name, bps_code, location_desc,
          commodity_group, commodity_raw, commodity_std,
          official_area_ha, computed_area_ha, valid_from, valid_until,
          status_izin, status_kegiatan, status_pencabutan,
          crs, geometry_type, data_grade, verification_status,
          source_updated_at, fetched_at, last_verified_at, geom
        )
        VALUES (
          ${r.id}, ${r.source_id}, ${r.source_url}, ${r.objectId || null}, ${r.wiupCode || null},
          ${r.companyName}, ${r.companyType || null}, ${r.permitNumber}, ${r.permitType}, ${r.issuer || null},
          ${r.province}, ${r.regency}, ${r.bpsCode || null}, ${r.locationDesc || null},
          ${r.groupCode}, ${r.rawCommodity || null}, ${r.commodity},
          ${r.officialAreaHa}, ${r.computedAreaHa}, ${r.validFrom || null}, ${r.validUntil || null},
          ${r.status_izin}, ${r.status_kegiatan}, ${r.status_pencabutan},
          ${r.crs}, ${r.geometry_type}, ${r.data_grade}, ${r.verification_status},
          ${r.source_updated_at || null}, ${r.fetched_at}, ${r.last_verified_at},
          ST_Multi(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 4326)))
        )
        ON CONFLICT (external_key) DO UPDATE SET
          company_name = EXCLUDED.company_name,
          permit_number = EXCLUDED.permit_number,
          official_area_ha = EXCLUDED.official_area_ha,
          computed_area_ha = EXCLUDED.computed_area_ha,
          status_izin = EXCLUDED.status_izin,
          status_kegiatan = EXCLUDED.status_kegiatan,
          source_updated_at = EXCLUDED.source_updated_at,
          fetched_at = EXCLUDED.fetched_at,
          last_verified_at = EXCLUDED.last_verified_at,
          geom = EXCLUDED.geom
      `;
      upserted++;
    }
    return { persisted: true, upserted };
  } catch (err) {
    return { persisted: false, upserted, error: String(err?.message || err) };
  }
}

async function listServerObservations(limit = 50) {
  const sql = getSqlClient();
  if (!sql) return null;
  try {
    const rows = await sql`
      SELECT external_key AS id, title, province_name AS province, regency_name AS regency,
             observation_status, satellite_source, method_notes, confidence_level,
             ST_Y(geom) AS lat, ST_X(geom) AS lng,
             crs_code AS crs, quality_grade AS data_grade, disclaimer,
             created_by, verified_by, created_at, updated_at, last_verified_at, verification_notes
      FROM observations
      ORDER BY created_at DESC
      LIMIT ${Math.min(100, Math.max(1, Number(limit) || 50))}
    `;
    return rows;
  } catch {
    return null;
  }
}

async function persistObservation(obs) {
  const sql = getSqlClient();
  if (!sql) return { persisted: false, reason: "DATABASE_URL belum dikonfigurasi" };
  try {
    await sql`
      INSERT INTO observations (
        external_key, province_id, province_name, regency_name, title,
        observation_status, satellite_source, method_notes, confidence_level,
        geom, crs_code, quality_grade, disclaimer, created_by, source_id
      )
      VALUES (
        ${obs.id},
        COALESCE((SELECT id FROM provinces WHERE name = ${obs.province} LIMIT 1), 1),
        ${obs.province},
        ${obs.regency},
        ${obs.title},
        'belum_diverifikasi',
        ${obs.satelliteSource},
        ${obs.methodNotes},
        ${obs.confidenceLevel},
        ST_SetSRID(ST_MakePoint(${obs.lng}, ${obs.lat}), 4326),
        'EPSG:4326',
        'D',
        ${obs.disclaimer},
        ${obs.createdBy || "publik"},
        'user_satellite_observation'
      )
      ON CONFLICT (external_key) DO NOTHING
    `;
    return { persisted: true };
  } catch (err) {
    return { persisted: false, reason: String(err?.message || err) };
  }
}

async function updateObservationVerification({ id, status, notes, verifier }) {
  const sql = getSqlClient();
  if (!sql) return { updated: false, reason: "DATABASE_URL belum dikonfigurasi" };
  try {
    await sql`
      UPDATE observations
      SET observation_status = ${status},
          verification_notes = ${notes || null},
          verified_by = ${verifier},
          last_verified_at = NOW(),
          updated_at = NOW()
      WHERE external_key = ${id}
    `;
    return { updated: true };
  } catch (err) {
    return { updated: false, reason: String(err?.message || err) };
  }
}

async function logAuditEvent({ actorId, actorRole, action, entityTable, entityId, beforeSnapshot, afterSnapshot, ipHash }) {
  const sql = getSqlClient();
  if (!sql) return { persisted: false };
  try {
    await sql`
      INSERT INTO audit_logs (actor_id, actor_role, action, entity_table, entity_id, before_snapshot, after_snapshot, ip_hash)
      VALUES (
        ${String(actorId || "system").slice(0, 120)},
        ${String(actorRole || "publik").slice(0, 30)},
        ${String(action || "unknown").slice(0, 80)},
        ${entityTable ? String(entityTable).slice(0, 60) : null},
        ${entityId ? String(entityId).slice(0, 120) : null},
        ${beforeSnapshot ? JSON.stringify(beforeSnapshot) : null}::jsonb,
        ${afterSnapshot ? JSON.stringify(afterSnapshot) : null}::jsonb,
        ${ipHash || null}
      )
    `;
    return { persisted: true };
  } catch {
    return { persisted: false };
  }
}

async function recordImportRun({
  connectorKey,
  triggerType,
  status,
  recordsFetched,
  recordsUpserted,
  recordsRejected,
  checksum,
  rawMeta,
  errorMessage,
  triggeredBy
}) {
  const sql = getSqlClient();
  if (!sql) return { persisted: false };
  try {
    await sql`
      INSERT INTO data_import_runs (
        connector_id, trigger_type, finished_at, status,
        records_fetched, records_upserted, records_rejected,
        checksum_sha256, raw_meta, error_message, triggered_by
      )
      VALUES (
        (SELECT id FROM source_connectors WHERE connector_key = ${connectorKey} LIMIT 1),
        ${triggerType},
        NOW(),
        ${status},
        ${Number(recordsFetched || 0)},
        ${Number(recordsUpserted || 0)},
        ${Number(recordsRejected || 0)},
        ${checksum || null},
        ${JSON.stringify(rawMeta || {})}::jsonb,
        ${errorMessage || null},
        ${triggeredBy || "system"}
      )
    `;
    return { persisted: true };
  } catch {
    return { persisted: false };
  }
}

async function fetchRecentImportRuns(limit = 15) {
  const sql = getSqlClient();
  if (!sql) return null;
  try {
    return await sql`
      SELECT id, trigger_type, started_at, finished_at, status,
             records_fetched, records_upserted, records_rejected,
             checksum_sha256, raw_meta, error_message, triggered_by
      FROM data_import_runs
      ORDER BY started_at DESC
      LIMIT ${Math.min(50, Math.max(1, Number(limit) || 15))}
    `;
  } catch {
    return null;
  }
}

async function fetchRecentAuditLogs(limit = 25) {
  const sql = getSqlClient();
  if (!sql) return null;
  try {
    return await sql`
      SELECT id, actor_id, actor_role, action, entity_table, entity_id, created_at
      FROM audit_logs
      ORDER BY created_at DESC
      LIMIT ${Math.min(100, Math.max(1, Number(limit) || 25))}
    `;
  } catch {
    return null;
  }
}

module.exports = {
  getSqlClient,
  checkDatabaseHealth,
  persistOfficialWiupBatch,
  listServerObservations,
  persistObservation,
  updateObservationVerification,
  logAuditEvent,
  recordImportRun,
  fetchRecentImportRuns,
  fetchRecentAuditLogs
};
