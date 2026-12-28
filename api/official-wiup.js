/**
 * Vercel Serverless Function: GET /api/official-wiup
 * Menyajikan 413 Poligon Resmi WIUP (Grade A, EPSG:4326) + PPKH (Grade A) + WKP Panas Bumi (Terpisah)
 * dari layanan publik resmi BIG One Map (Kebijakan Satu Peta — tanpa login/bypass).
 * Mendukung filter (?province, ?regency, ?group, ?commodity, ?search) dan ?format=geojson.
 */

const { fetchOfficialBigWiup, fetchOfficialBigPpkh, fetchOfficialBigWkp } = require("./_lib/big-onemap-connector");
const { setSecurityHeaders } = require("./_lib/auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=3600, stale-while-revalidate=7200");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const force = req.query?.refresh === "1";
    const province = String(req.query?.province || "").trim();
    const regency = String(req.query?.regency || "").trim();
    const group = String(req.query?.group || "").trim();
    const commodity = String(req.query?.commodity || "").trim().toLowerCase();
    const search = String(req.query?.search || "").trim().toLowerCase();
    const format = String(req.query?.format || "json").toLowerCase();
    const includeGeom = req.query?.geometry !== "0";

    const [wiup, ppkh, wkp] = await Promise.all([
      fetchOfficialBigWiup({ forceRefresh: force }),
      fetchOfficialBigPpkh({ forceRefresh: force }),
      fetchOfficialBigWkp({ forceRefresh: force })
    ]);

    let rows = (wiup.records || []).slice();
    if (province && province !== "all") rows = rows.filter((r) => r.province === province);
    if (regency && regency !== "all") rows = rows.filter((r) => r.regency === regency);
    if (group && group !== "all") rows = rows.filter((r) => r.groupCode === group);
    if (commodity && commodity !== "all") rows = rows.filter((r) => r.commodity.toLowerCase().includes(commodity));
    if (search) {
      rows = rows.filter((r) =>
        `${r.companyName} ${r.permitNumber} ${r.wiupCode || ""} ${r.commodity} ${r.regency}`.toLowerCase().includes(search)
      );
    }

    if (format === "geojson") {
      const fc = {
        type: "FeatureCollection",
        metadata: {
          exportedAt: new Date().toISOString(),
          source_id: wiup.source_id,
          source_url: wiup.source_url,
          source_updated_at: wiup.source_updated_at,
          fetched_at: wiup.fetched_at,
          last_verified_at: wiup.last_verified_at,
          crs: "EPSG:4326",
          geometry_type: "MultiPolygon",
          data_grade: "A",
          verification_status: "terverifikasi_ksp_big",
          attribution: "Badan Informasi Geospasial (BIG One Map / Kebijakan Satu Peta) — Wali Data: Kementerian ESDM RI",
          freshness_notice: wiup.freshness_notice,
          featureCount: rows.length
        },
        features: rows.map(({ _bbox, geometry, ...props }) => ({
          type: "Feature",
          geometry,
          properties: props
        }))
      };
      res.setHeader("Content-Disposition", 'attachment; filename="wiup-resmi-big-ksp-sulteng-sultra-grade-a.geojson"');
      return res.status(200).json(fc);
    }

    const cleanRecords = rows.map(({ _bbox, geometry, ...rest }) =>
      includeGeom ? { ...rest, geometry } : rest
    );
    const cleanPpkh = (ppkh.records || []).map(({ _bbox, ...rest }) => rest);
    const cleanWkp = (wkp.records || []).map(({ _bbox, ...rest }) => rest);

    return res.status(200).json({
      ...wiup,
      filteredCount: cleanRecords.length,
      records: cleanRecords,
      ppkh: {
        ok: ppkh.ok,
        source_id: ppkh.source_id,
        source_url: ppkh.source_url,
        source_updated_at: ppkh.source_updated_at,
        fetched_at: ppkh.fetched_at,
        count: cleanPpkh.length,
        records: cleanPpkh
      },
      wkpEnergy: {
        ok: wkp.ok,
        disclaimer: "Wilayah Kerja Panas Bumi (WKP) adalah sektor Energi non-Minerba dan tidak dimasukkan ke statistik WIUP Minerba.",
        source_id: wkp.source_id,
        source_url: wkp.source_url,
        source_updated_at: wkp.source_updated_at,
        fetched_at: wkp.fetched_at,
        count: cleanWkp.length,
        records: cleanWkp
      }
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: "Gagal mengambil poligon resmi WIUP dari BIG One Map",
      detail: String(err?.message || err)
    });
  }
};
