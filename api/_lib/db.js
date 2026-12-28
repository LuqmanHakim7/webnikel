/**
 * Adapter Database Neon PostgreSQL + PostGIS
 * - Membaca process.env.DATABASE_URL secara aman (tidak pernah diekspos ke frontend)
 * - Memeriksa dukungan ekstensi PostGIS secara aktual (SELECT PostGIS_Version())
 * - Menyediakan helper transaksi, penyimpanan log sinkronisasi, dan fallback transparan
 *   bila DATABASE_URL belum dikonfigurasi pada environment Vercel.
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
      status: "belum_dikonfigurasi",
      message:
        "Environment variable DATABASE_URL (Neon PostgreSQL) belum diisi di Vercel. Portal berjalan menggunakan mode sinkronisasi langsung Geoportal ESDM + snapshot terverifikasi hingga Neon DB dihubungkan."
    };
  }
  if (!neonFactory) {
    return {
      configured: true,
      connected: false,
      postgisAvailable: false,
      postgisVersion: null,
      tablesReady: false,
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
    try {
      const tbl = await sql`
        SELECT COUNT(*)::int AS cnt
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN ('provinces', 'regencies', 'commodities', 'permits', 'mine_sites', 'data_import_runs', 'audit_logs')
      `;
      tablesReady = (tbl?.[0]?.cnt || 0) >= 7;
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
      status: tablesReady && postgisVersion ? "aktif" : "perlu_migrasi",
      message: !postgisVersion
        ? "Terhubung ke Neon PostgreSQL, tetapi ekstensi PostGIS belum aktif (jalankan CREATE EXTENSION postgis)."
        : !tablesReady
          ? "Terhubung ke Neon PostgreSQL + PostGIS, tetapi skema migrasi db/001_schema_postgis.sql belum dijalankan."
          : "Neon PostgreSQL + PostGIS aktif dan siap digunakan."
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      postgisAvailable: false,
      postgisVersion: null,
      tablesReady: false,
      status: "gagal_koneksi",
      message: `Gagal terhubung ke Neon PostgreSQL: ${String(err?.message || err).slice(0, 180)}`
    };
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
    const rows = await sql`
      SELECT id, trigger_type, started_at, finished_at, status,
             records_fetched, records_upserted, records_rejected,
             checksum_sha256, raw_meta, error_message, triggered_by
      FROM data_import_runs
      ORDER BY started_at DESC
      LIMIT ${Math.min(50, Math.max(1, Number(limit) || 15))}
    `;
    return rows;
  } catch {
    return null;
  }
}

async function fetchRecentAuditLogs(limit = 25) {
  const sql = getSqlClient();
  if (!sql) return null;
  try {
    const rows = await sql`
      SELECT id, actor_id, actor_role, action, entity_table, entity_id, created_at
      FROM audit_logs
      ORDER BY created_at DESC
      LIMIT ${Math.min(100, Math.max(1, Number(limit) || 25))}
    `;
    return rows;
  } catch {
    return null;
  }
}

module.exports = {
  getSqlClient,
  checkDatabaseHealth,
  logAuditEvent,
  recordImportRun,
  fetchRecentImportRuns,
  fetchRecentAuditLogs
};
