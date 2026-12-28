/**
 * Adapter Database PostgreSQL + PostGIS (Dual Mode: Supabase PostGIS Gateway & Neon Serverless)
 * - Prioritas 1: Supabase PostgreSQL + PostGIS (SUPABASE_URL + SUPABASE_PUBLISHABLE_KEY + SUPABASE_GATEWAY_SECRET)
 *   menggunakan RPC PostGIS terverifikasi SHA-256 di dalam skema internal_auth (HTTPS serverless, zero TCP pool exhaustion).
 * - Prioritas 2: Neon PostgreSQL langsung (DATABASE_URL ber-host *.neon.tech via @neondatabase/serverless).
 * - Tidak pernah mengekspos secret atau connection string ke frontend.
 */

let neonFactory = null;
try {
  // eslint-disable-next-line global-require
  ({ neon: neonFactory } = require("@neondatabase/serverless"));
} catch {
  neonFactory = null;
}

function hasSupabaseGateway() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY);
}

function getNeonSqlClient() {
  const url = String(process.env.DATABASE_URL || "");
  if (!url || !neonFactory) return null;
  if (!url.includes("neon.tech") && hasSupabaseGateway()) return null;
  if (url.includes("supabase.co") && !url.includes(":")) return null;
  return neonFactory(url);
}

async function callSupabaseRpc(fnName, args = {}) {
  const base = String(process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || "";
  if (!base || !key) throw new Error("Konfigurasi SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY belum tersedia");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch(`${base}/rest/v1/rpc/${fnName}`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: `Bearer ${key}`
      },
      body: JSON.stringify(args)
    });
    const text = await resp.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!resp.ok) {
      throw new Error(json?.message || json?.error || `Supabase RPC ${fnName} HTTP ${resp.status}`);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

function getSqlClient() {
  if (hasSupabaseGateway()) return { mode: "supabase_postgis" };
  return getNeonSqlClient();
}

async function checkDatabaseHealth() {
  // 1. Supabase PostgreSQL + PostGIS Gateway
  if (hasSupabaseGateway()) {
    try {
      const h = await callSupabaseRpc("gis_health", {});
      const tablesReady = (h?.tablesCount || 0) >= 7;
      const wiupTableReady = (h?.tablesCount || 0) >= 9;
      return {
        provider: "Supabase PostgreSQL + PostGIS (ap-southeast-1)",
        scope: h?.scope || "Indonesia (38 Provinsi / 514 Kab/Kota)",
        configured: true,
        connected: true,
        pgVersion: h?.pgVersion || "PostgreSQL",
        postgisAvailable: Boolean(h?.postgisVersion),
        postgisVersion: h?.postgisVersion || null,
        tablesReady,
        wiupTableReady,
        provinceCount: h?.provinceCount || 38,
        regencyCount: h?.regencyCount || 514,
        persistedWiupCount: h?.wiupCount || 0,
        persistedPpkhCount: h?.ppkhCount || 0,
        persistedObservationCount: h?.observationCount || 0,
        persistedImportRunCount: h?.importRunCount || 0,
        syncedProvincesCount: h?.syncedProvincesCount || 0,
        lastSyncAt: h?.lastSyncAt || null,
        status: tablesReady && h?.postgisVersion ? "aktif" : "perlu_migrasi",
        message:
          `Terhubung ke Supabase PostgreSQL + PostGIS (${h?.postgisVersion || "PostGIS"}). ${h?.provinceCount || 38} provinsi / ${h?.regencyCount || 514} kab/kota seed, ${h?.wiupCount || 0} poligon WIUP + ${h?.ppkhCount || 0} PPKH tersimpan (${h?.syncedProvincesCount || 0}/38 prov tersinkron), ${h?.observationCount || 0} observasi.`
      };
    } catch (err) {
      return {
        provider: "Supabase PostgreSQL + PostGIS",
        configured: true,
        connected: false,
        postgisAvailable: false,
        postgisVersion: null,
        tablesReady: false,
        wiupTableReady: false,
        status: "gagal_koneksi",
        message: `Gagal terhubung ke Supabase PostGIS Gateway: ${String(err?.message || err).slice(0, 180)}`
      };
    }
  }

  // 2. Neon PostgreSQL langsung
  const sql = getNeonSqlClient();
  if (!sql) {
    return {
      provider: "PostgreSQL + PostGIS",
      configured: false,
      connected: false,
      postgisAvailable: false,
      postgisVersion: null,
      tablesReady: false,
      wiupTableReady: false,
      status: "belum_dikonfigurasi",
      message: "DATABASE_URL / SUPABASE_URL belum dikonfigurasi pada Vercel Environment Variables."
    };
  }

  try {
    const verRows = await sql`SELECT version() AS pg_version`;
    let postgisVersion = null;
    try {
      const pgis = await sql`SELECT PostGIS_Version() AS v`;
      postgisVersion = pgis?.[0]?.v || null;
    } catch {
      postgisVersion = null;
    }
    const tbl = await sql`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('provinces','regencies','commodities','permits','mine_sites','observations','data_import_runs','audit_logs','official_wiup_polygons')
    `;
    const names = new Set((tbl || []).map((r) => r.table_name));
    return {
      provider: "Neon PostgreSQL + PostGIS",
      configured: true,
      connected: true,
      pgVersion: verRows?.[0]?.pg_version || "PostgreSQL",
      postgisAvailable: Boolean(postgisVersion),
      postgisVersion,
      tablesReady: names.size >= 7,
      wiupTableReady: names.has("official_wiup_polygons"),
      status: names.size >= 7 && postgisVersion ? "aktif" : "perlu_migrasi",
      message: "Terhubung ke Neon PostgreSQL + PostGIS."
    };
  } catch (err) {
    return {
      provider: "Neon PostgreSQL",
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
  if (!Array.isArray(records) || records.length === 0) return { persisted: false, upserted: 0 };

  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    let totalUpserted = 0;
    const chunkSize = 80; // batch 80 poligon agar eksekusi cepat & tidak timeout
    try {
      for (let i = 0; i < records.length; i += chunkSize) {
        const chunk = records.slice(i, i + chunkSize).map(({ _bbox, ...rest }) => rest);
        const res = await callSupabaseRpc("gis_upsert_wiup_batch", {
          p_secret: process.env.SUPABASE_GATEWAY_SECRET,
          p_items: chunk
        });
        totalUpserted += Number(res?.upserted || 0);
      }
      return { persisted: true, upserted: totalUpserted };
    } catch (err) {
      return { persisted: false, upserted: totalUpserted, error: String(err?.message || err) };
    }
  }

  const sql = getNeonSqlClient();
  if (!sql) return { persisted: false, upserted: 0 };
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
        ) VALUES (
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
          official_area_ha = EXCLUDED.official_area_ha,
          computed_area_ha = EXCLUDED.computed_area_ha,
          fetched_at = EXCLUDED.fetched_at,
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
  if (hasSupabaseGateway()) {
    try {
      const rows = await callSupabaseRpc("gis_list_observations", { p_limit: Math.min(100, Math.max(1, Number(limit) || 50)) });
      return Array.isArray(rows) ? rows : [];
    } catch {
      return null;
    }
  }
  const sql = getNeonSqlClient();
  if (!sql) return null;
  try {
    return await sql`
      SELECT external_key AS id, title, province_name AS province, regency_name AS regency,
             observation_status, satellite_source AS "satelliteSource", method_notes AS "methodNotes",
             confidence_level AS "confidenceLevel", ST_Y(geom) AS lat, ST_X(geom) AS lng,
             crs_code AS crs, quality_grade AS data_grade, disclaimer, created_by AS "createdBy",
             verified_by AS "verifiedBy", created_at, updated_at, last_verified_at, verification_notes
      FROM observations ORDER BY created_at DESC LIMIT ${Math.min(100, Math.max(1, Number(limit) || 50))}
    `;
  } catch {
    return null;
  }
}

async function persistObservation(obs) {
  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    try {
      const res = await callSupabaseRpc("gis_insert_observation", {
        p_secret: process.env.SUPABASE_GATEWAY_SECRET,
        p_payload: obs
      });
      return { persisted: Boolean(res?.persisted) };
    } catch (err) {
      return { persisted: false, reason: String(err?.message || err) };
    }
  }
  const sql = getNeonSqlClient();
  if (!sql) return { persisted: false, reason: "Database belum dikonfigurasi" };
  try {
    await sql`
      INSERT INTO observations (
        external_key, province_id, province_name, regency_name, title,
        observation_status, satellite_source, method_notes, confidence_level,
        geom, crs_code, quality_grade, disclaimer, created_by, source_id
      ) VALUES (
        ${obs.id}, COALESCE((SELECT id FROM provinces WHERE name = ${obs.province} LIMIT 1), 1),
        ${obs.province}, ${obs.regency}, ${obs.title}, 'belum_diverifikasi',
        ${obs.satelliteSource}, ${obs.methodNotes}, ${obs.confidenceLevel},
        ST_SetSRID(ST_MakePoint(${obs.lng}, ${obs.lat}), 4326), 'EPSG:4326', 'D',
        ${obs.disclaimer}, ${obs.createdBy || "publik"}, 'user_satellite_observation'
      ) ON CONFLICT (external_key) DO NOTHING
    `;
    return { persisted: true };
  } catch (err) {
    return { persisted: false, reason: String(err?.message || err) };
  }
}

async function updateObservationVerification({ id, status, notes, verifier }) {
  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    try {
      const res = await callSupabaseRpc("gis_verify_observation", {
        p_secret: process.env.SUPABASE_GATEWAY_SECRET,
        p_id: id,
        p_status: status,
        p_notes: notes || null,
        p_verifier: verifier || "verifikator"
      });
      return { updated: Boolean(res?.updated) };
    } catch (err) {
      return { updated: false, reason: String(err?.message || err) };
    }
  }
  const sql = getNeonSqlClient();
  if (!sql) return { updated: false, reason: "Database belum dikonfigurasi" };
  try {
    await sql`
      UPDATE observations SET observation_status = ${status}, verification_notes = ${notes || null},
        verified_by = ${verifier}, last_verified_at = NOW(), updated_at = NOW()
      WHERE external_key = ${id}
    `;
    return { updated: true };
  } catch (err) {
    return { updated: false, reason: String(err?.message || err) };
  }
}

async function logAuditEvent(payload) {
  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    try {
      await callSupabaseRpc("gis_log_audit", {
        p_secret: process.env.SUPABASE_GATEWAY_SECRET,
        p_payload: payload
      });
      return { persisted: true };
    } catch {
      return { persisted: false };
    }
  }
  const sql = getNeonSqlClient();
  if (!sql) return { persisted: false };
  try {
    await sql`
      INSERT INTO audit_logs (actor_id, actor_role, action, entity_table, entity_id, before_snapshot, after_snapshot, ip_hash)
      VALUES (${String(payload.actorId || "system")}, ${String(payload.actorRole || "publik")}, ${String(payload.action || "unknown")},
        ${payload.entityTable || null}, ${payload.entityId || null},
        ${payload.beforeSnapshot ? JSON.stringify(payload.beforeSnapshot) : null}::jsonb,
        ${payload.afterSnapshot ? JSON.stringify(payload.afterSnapshot) : null}::jsonb, ${payload.ipHash || null})
    `;
    return { persisted: true };
  } catch {
    return { persisted: false };
  }
}

async function recordImportRun(payload) {
  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    try {
      const res = await callSupabaseRpc("gis_record_import_run", {
        p_secret: process.env.SUPABASE_GATEWAY_SECRET,
        p_payload: payload
      });
      return { persisted: Boolean(res?.persisted) };
    } catch {
      return { persisted: false };
    }
  }
  const sql = getNeonSqlClient();
  if (!sql) return { persisted: false };
  try {
    await sql`
      INSERT INTO data_import_runs (
        connector_id, trigger_type, finished_at, status, records_fetched, records_upserted,
        records_rejected, checksum_sha256, raw_meta, error_message, triggered_by
      ) VALUES (
        (SELECT id FROM source_connectors WHERE connector_key = ${payload.connectorKey} LIMIT 1),
        ${payload.triggerType}, NOW(), ${payload.status}, ${Number(payload.recordsFetched || 0)},
        ${Number(payload.recordsUpserted || 0)}, ${Number(payload.recordsRejected || 0)},
        ${payload.checksum || null}, ${JSON.stringify(payload.rawMeta || {})}::jsonb,
        ${payload.errorMessage || null}, ${payload.triggeredBy || "system"}
      )
    `;
    return { persisted: true };
  } catch {
    return { persisted: false };
  }
}

async function fetchRecentImportRuns(limit = 15) {
  if (hasSupabaseGateway()) {
    try {
      const rows = await callSupabaseRpc("gis_recent_import_runs", { p_limit: Math.min(50, Math.max(1, Number(limit) || 15)) });
      return Array.isArray(rows) ? rows : [];
    } catch {
      return null;
    }
  }
  const sql = getNeonSqlClient();
  if (!sql) return null;
  try {
    return await sql`
      SELECT id, trigger_type, started_at, finished_at, status, records_fetched, records_upserted,
             records_rejected, checksum_sha256, raw_meta, error_message, triggered_by
      FROM data_import_runs ORDER BY started_at DESC LIMIT ${Math.min(50, Math.max(1, Number(limit) || 15))}
    `;
  } catch {
    return null;
  }
}

async function fetchRecentAuditLogs(limit = 25) {
  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    try {
      const rows = await callSupabaseRpc("gis_recent_audit_logs", {
        p_secret: process.env.SUPABASE_GATEWAY_SECRET,
        p_limit: Math.min(100, Math.max(1, Number(limit) || 25))
      });
      return Array.isArray(rows) ? rows : [];
    } catch {
      return null;
    }
  }
  const sql = getNeonSqlClient();
  if (!sql) return null;
  try {
    return await sql`
      SELECT id, actor_id, actor_role, action, entity_table, entity_id, created_at
      FROM audit_logs ORDER BY created_at DESC LIMIT ${Math.min(100, Math.max(1, Number(limit) || 25))}
    `;
  } catch {
    return null;
  }
}

async function persistOfficialPpkhBatch(records) {
  if (!Array.isArray(records) || records.length === 0) return { persisted: false, upserted: 0 };
  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    try {
      const clean = records.map(({ _bbox, ...rest }) => rest);
      const res = await callSupabaseRpc("gis_upsert_ppkh_batch", {
        p_secret: process.env.SUPABASE_GATEWAY_SECRET,
        p_items: clean
      });
      return { persisted: Boolean(res?.persisted), upserted: Number(res?.upserted || 0) };
    } catch (err) {
      return { persisted: false, upserted: 0, error: String(err?.message || err) };
    }
  }
  return { persisted: false, upserted: 0 };
}

async function updateConnectorStats(updates) {
  if (!Array.isArray(updates) || updates.length === 0) return { updated: 0 };
  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    try {
      return await callSupabaseRpc("gis_update_connector_stats", {
        p_secret: process.env.SUPABASE_GATEWAY_SECRET,
        p_updates: updates
      });
    } catch {
      return { updated: 0 };
    }
  }
  return { updated: 0 };
}

async function queryWiupByBbox({ minLng, minLat, maxLng, maxLat, zoom = 12, region = null, province = null, regency = null, group = null, limit = 600 } = {}) {
  if (!hasSupabaseGateway()) return null;
  try {
    return await callSupabaseRpc("gis_query_wiup_bbox", {
      p_min_lng: Number.isFinite(minLng) ? minLng : 94.5,
      p_min_lat: Number.isFinite(minLat) ? minLat : -11.5,
      p_max_lng: Number.isFinite(maxLng) ? maxLng : 141.5,
      p_max_lat: Number.isFinite(maxLat) ? maxLat : 6.5,
      p_zoom: Number.isFinite(zoom) ? Math.round(zoom) : 12,
      p_region: region && region !== "all" ? region : null,
      p_kode_provinsi: province && province !== "all" ? province : null,
      p_regency: regency && regency !== "all" ? regency : null,
      p_group: group && group !== "all" ? group : null,
      p_limit: Math.min(1500, Math.max(50, Number(limit) || 600))
    });
  } catch {
    return null;
  }
}

async function queryPpkhByBbox({ minLng, minLat, maxLng, maxLat, zoom = 12, region = null, province = null } = {}) {
  if (!hasSupabaseGateway()) return null;
  try {
    return await callSupabaseRpc("gis_query_ppkh_bbox", {
      p_min_lng: Number.isFinite(minLng) ? minLng : 94.5,
      p_min_lat: Number.isFinite(minLat) ? minLat : -11.5,
      p_max_lng: Number.isFinite(maxLng) ? maxLng : 141.5,
      p_max_lat: Number.isFinite(maxLat) ? maxLat : 6.5,
      p_zoom: Number.isFinite(zoom) ? Math.round(zoom) : 12,
      p_region: region && region !== "all" ? region : null,
      p_kode_provinsi: province && province !== "all" ? province : null
    });
  } catch {
    return null;
  }
}

async function checkCoordinateInPostgis(lat, lng) {
  if (!hasSupabaseGateway()) return null;
  try {
    return await callSupabaseRpc("gis_check_coordinate", { p_lat: Number(lat), p_lng: Number(lng) });
  } catch {
    return null;
  }
}

async function fetchNationalSummaryFromDb() {
  if (!hasSupabaseGateway()) return null;
  try {
    return await callSupabaseRpc("gis_national_summary", {});
  } catch {
    return null;
  }
}

async function upsertRegionSyncStatus(items) {
  if (!Array.isArray(items) || items.length === 0) return { updated: 0 };
  if (hasSupabaseGateway() && process.env.SUPABASE_GATEWAY_SECRET) {
    try {
      return await callSupabaseRpc("gis_upsert_region_sync_status", {
        p_secret: process.env.SUPABASE_GATEWAY_SECRET,
        p_items: items
      });
    } catch {
      return { updated: 0 };
    }
  }
  return { updated: 0 };
}

module.exports = {
  getSqlClient,
  checkDatabaseHealth,
  persistOfficialWiupBatch,
  persistOfficialPpkhBatch,
  updateConnectorStats,
  queryWiupByBbox,
  queryPpkhByBbox,
  checkCoordinateInPostgis,
  fetchNationalSummaryFromDb,
  upsertRegionSyncStatus,
  listServerObservations,
  persistObservation,
  updateObservationVerification,
  logAuditEvent,
  recordImportRun,
  fetchRecentImportRuns,
  fetchRecentAuditLogs
};
