/**
 * Vercel Serverless Function: GET /api/official-wiup
 * Menyajikan Poligon Resmi WIUP & PPKH (Grade A, EPSG:4326) untuk seluruh Indonesia (38 Provinsi / 514 Kab/Kota):
 *
 * 1. Optimasi PostGIS Viewport BBox (?bbox=minLng,minLat,maxLng,maxLat&zoom=Z):
 *    Memanggil RPC PostGIS ST_Intersects + ST_MakeEnvelope + ST_SimplifyPreserveTopology (zoom < 11)
 *    dan geometri penuh saat zoom >= 11 agar hemat egress Supabase & peta nasional responsif.
 * 2. Ringkasan Nasional (?summary=1): Mengembalikan agregasi per Pulau/Region, Provinsi, Kab/Kota, & Kelompok Komoditas.
 * 3. Filter & Ekspor GeoJSON (?region, ?province, ?regency, ?group, ?commodity, ?search, ?format=geojson).
 */

const { PROVINCES } = require("./_lib/reference");
const { fetchBigWiupByProvinceCodes, fetchOfficialBigPpkh, fetchOfficialBigWkp } = require("./_lib/big-onemap-connector");
const { queryWiupByBbox, queryPpkhByBbox, fetchNationalSummaryFromDb } = require("./_lib/db");
const { setSecurityHeaders } = require("./_lib/auth");

function parseBboxParam(str) {
  if (!str) return null;
  const parts = String(str).split(",").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
  return { minLng: parts[0], minLat: parts[1], maxLng: parts[2], maxLat: parts[3] };
}

module.exports = async (req, res) => {
  const isSummary = req.query?.summary === "1";
  setSecurityHeaders(res, isSummary ? "s-maxage=30, stale-while-revalidate=60" : "s-maxage=300, stale-while-revalidate=900");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const summaryOnly = req.query?.summary === "1";
    const region = String(req.query?.region || "").trim();
    const province = String(req.query?.province || "").trim();
    const regency = String(req.query?.regency || "").trim();
    const group = String(req.query?.group || "").trim();
    const commodity = String(req.query?.commodity || "").trim().toLowerCase();
    const search = String(req.query?.search || "").trim().toLowerCase();
    const format = String(req.query?.format || "json").toLowerCase();
    const includeGeom = req.query?.geometry !== "0";
    const zoom = Number(req.query?.zoom || 12);
    const limit = Number(req.query?.limit || 700);
    const bbox = parseBboxParam(req.query?.bbox);

    // 1. Mode Ringkasan Nasional (hemat egress — tanpa geometri)
    if (summaryOnly) {
      const dbSum = await fetchNationalSummaryFromDb();
      return res.status(200).json({
        ok: true,
        scope: "Indonesia (38 Provinsi / 514 Kab/Kota)",
        source_id: "big_onemap_wiup",
        source_url: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4",
        source_updated_at: "2022-06-28",
        fetched_at: new Date().toISOString(),
        data_grade: "A",
        summary: {
          totalPolygons: dbSum?.totalPolygons || 0,
          distinctCompanies: dbSum?.distinctCompanies || 0,
          provincesTotal: 38,
          regenciesTotal: 514
        },
        byRegion: dbSum?.byRegion || {},
        byProvince: dbSum?.byProvince || {},
        byRegency: dbSum?.byRegency || {},
        byGroup: dbSum?.byGroup || {},
        regionSyncStatus: dbSum?.regionSyncStatus || []
      });
    }

    // 2. Jalur Utama: Query PostGIS Viewport BBox + Dynamic Simplification (ST_Intersects + ST_SimplifyPreserveTopology)
    const [dbWiup, dbPpkh, dbSum, wkp] = await Promise.all([
      queryWiupByBbox({
        minLng: bbox?.minLng ?? 94.5,
        minLat: bbox?.minLat ?? -11.5,
        maxLng: bbox?.maxLng ?? 141.5,
        maxLat: bbox?.maxLat ?? 6.5,
        zoom,
        region: region || null,
        province: province || null,
        regency: regency || null,
        group: group || null,
        limit
      }),
      queryPpkhByBbox({
        minLng: bbox?.minLng ?? 94.5,
        minLat: bbox?.minLat ?? -11.5,
        maxLng: bbox?.maxLng ?? 141.5,
        maxLat: bbox?.maxLat ?? 6.5,
        zoom,
        region: region || null,
        province: province || null
      }),
      fetchNationalSummaryFromDb(),
      req.query?.includeEnergy === "1" ? fetchOfficialBigWkp({ forceRefresh: false }) : Promise.resolve({ ok: true, count: 0, records: [] })
    ]);

    let rows = Array.isArray(dbWiup?.records) ? dbWiup.records.slice() : [];
    let fromPostgis = Boolean(dbWiup && Array.isArray(dbWiup.records));
    let ppkhRows = Array.isArray(dbPpkh?.records) ? dbPpkh.records : [];

    // Fallback live BIG One Map jika user memilih provinsi/pulau yang belum sempat tersinkron ke PostGIS
    if (rows.length === 0 && (province || region)) {
      const targetCodes = province && province !== "all"
        ? PROVINCES.filter((p) => p.name === province || p.bpsCode === province).map((p) => p.bpsCode)
        : PROVINCES.filter((p) => p.region === region).map((p) => p.bpsCode);
      if (targetCodes.length > 0 && targetCodes.length <= 10) {
        const live = await fetchBigWiupByProvinceCodes(targetCodes, { forceRefresh: false });
        if (live.ok && live.records.length > 0) {
          rows = live.records;
          fromPostgis = false;
        }
      }
    }

    if (commodity && commodity !== "all") {
      rows = rows.filter((r) => `${r.commodity || ""} ${r.rawCommodity || ""}`.toLowerCase().includes(commodity));
    }
    if (search) {
      rows = rows.filter((r) =>
        `${r.companyName} ${r.permitNumber} ${r.wiupCode || ""} ${r.commodity} ${r.rawCommodity || ""} ${r.regency} ${r.province}`.toLowerCase().includes(search)
      );
    }

    if (format === "geojson") {
      const fc = {
        type: "FeatureCollection",
        metadata: {
          exportedAt: new Date().toISOString(),
          scope: "Indonesia (38 Provinsi / 514 Kab/Kota)",
          source_id: "big_onemap_wiup",
          source_url: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4",
          source_updated_at: "2022-06-28",
          crs: "EPSG:4326",
          geometry_type: "MultiPolygon",
          data_grade: "A",
          simplified: Boolean(dbWiup?.simplified),
          attribution: "Badan Informasi Geospasial (BIG One Map / Kebijakan Satu Peta) — Wali Data: Kementerian ESDM RI",
          featureCount: rows.length
        },
        features: rows.map(({ _bbox, geometry, ...props }) => ({
          type: "Feature",
          geometry,
          properties: props
        }))
      };
      res.setHeader("Content-Disposition", 'attachment; filename="wiup-resmi-indonesia-big-ksp-grade-a.geojson"');
      return res.status(200).json(fc);
    }

    const cleanRecords = rows.map(({ _bbox, geometry, ...rest }) => (includeGeom ? { ...rest, geometry } : rest));
    const cleanPpkh = ppkhRows.map(({ _bbox, ...rest }) => rest);
    const cleanWkp = (wkp.records || []).map(({ _bbox, ...rest }) => rest);

    return res.status(200).json({
      ok: true,
      scope: "Indonesia (38 Provinsi / 514 Kab/Kota)",
      fromPostgis,
      simplified: Boolean(dbWiup?.simplified),
      toleranceDeg: dbWiup?.toleranceDeg || 0,
      source_id: "big_onemap_wiup",
      source_name: "BIG One Map — Peta WIUP Nasional (PostGIS GIST + ST_SimplifyPreserveTopology)",
      source_url: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4",
      source_updated_at: "2022-06-28",
      fetched_at: new Date().toISOString(),
      crs: "EPSG:4326",
      data_grade: "A",
      update_label: "PEMBARUAN BERKALA",
      freshness_notice:
        "Poligon WIUP resmi dari layanan publik BIG One Map (Kebijakan Satu Peta) untuk seluruh Indonesia (38 Provinsi / 514 Kab/Kota). Geometri disederhanakan otomatis via PostGIS ST_SimplifyPreserveTopology pada zoom < 11 dan disajikan penuh pada zoom >= 11.",
      summary: {
        totalPolygons: dbSum?.totalPolygons || cleanRecords.length,
        viewportCount: cleanRecords.length,
        distinctCompanies: dbSum?.distinctCompanies || new Set(cleanRecords.map((r) => r.companyName)).size,
        provincesTotal: 38,
        regenciesTotal: 514
      },
      byRegion: dbSum?.byRegion || {},
      byProvince: dbSum?.byProvince || {},
      byRegency: dbSum?.byRegency || {},
      byGroup: dbSum?.byGroup || {},
      regionSyncStatus: dbSum?.regionSyncStatus || [],
      filteredCount: cleanRecords.length,
      records: cleanRecords,
      ppkh: {
        ok: true,
        source_id: "big_onemap_ppkh",
        source_url: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/KEHUTANAN/MapServer/10",
        count: cleanPpkh.length,
        records: cleanPpkh
      },
      wkpEnergy: {
        ok: wkp.ok,
        disclaimer: "Wilayah Kerja Panas Bumi (WKP) adalah sektor Energi non-Minerba dan dipisahkan dari statistik WIUP Minerba.",
        count: cleanWkp.length,
        records: cleanWkp
      }
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: "Gagal mengambil poligon resmi WIUP nasional",
      detail: String(err?.message || err)
    });
  }
};
