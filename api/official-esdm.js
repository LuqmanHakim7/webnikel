/**
 * Vercel Serverless Function: GET /api/official-esdm
 * Menyediakan data titik potensi & sumber daya resmi Badan Geologi ESDM (Grade A, EPSG:4326)
 * yang telah difilter secara spasial ke dalam 30 Kabupaten/Kota Sulteng & Sultra,
 * diklasifikasikan ke 7 kelompok komoditas (dengan Layer Energi Panas Bumi & WK Migas terpisah).
 * Mendukung ?format=geojson untuk ekspor GeoJSON terfilter lengkap dengan atribusi sumber.
 */

const { fetchOfficialEsdmDatasets } = require("./_lib/esdm-connector");
const { setSecurityHeaders } = require("./_lib/auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=1800, stale-while-revalidate=3600");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const region = String(req.query?.region || "").trim();
    const province = String(req.query?.province || "").trim();
    const regency = String(req.query?.regency || "").trim();
    const group = String(req.query?.group || "").trim();
    const commodity = String(req.query?.commodity || "").trim().toLowerCase();
    const bboxStr = String(req.query?.bbox || "").trim() || null;
    const format = String(req.query?.format || "json").toLowerCase();
    const force = req.query?.refresh === "1";

    const data = await fetchOfficialEsdmDatasets({ forceRefresh: force, region: region || null, province: province || null, bboxStr });

    let filteredSites = data.minerbaSites || [];
    if (region && region !== "all") {
      filteredSites = filteredSites.filter((s) => s.region === region);
    }
    if (province && province !== "all") {
      filteredSites = filteredSites.filter((s) => s.province === province);
    }
    if (regency && regency !== "all") {
      filteredSites = filteredSites.filter((s) => s.regency === regency);
    }
    if (group && group !== "all") {
      filteredSites = filteredSites.filter((s) => s.groupCode === group);
    }
    if (commodity && commodity !== "all") {
      filteredSites = filteredSites.filter((s) => s.commodity.toLowerCase().includes(commodity));
    }

    if (format === "geojson") {
      const fc = {
        type: "FeatureCollection",
        metadata: {
          exportedAt: new Date().toISOString(),
          crs: "EPSG:4326",
          qualityGrade: "A — Resmi Terverifikasi (Geoportal ESDM / Badan Geologi)",
          attribution: "Badan Geologi — Kementerian Energi dan Sumber Daya Mineral RI (geoportal.esdm.go.id)",
          note: "Data ini merupakan titik potensi & sumber daya mineral resmi Badan Geologi ESDM, bukan poligon batas izin WIUP/IUP.",
          filters: { province: province || "all", regency: regency || "all", group: group || "all", commodity: commodity || "all" },
          fetchedAt: data.fetchedAt,
          featureCount: filteredSites.length
        },
        features: filteredSites.map((s) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [s.lng, s.lat] },
          properties: {
            id: s.id,
            name: s.name,
            province: s.province,
            regency: s.regency,
            bpsCode: s.bpsCode,
            groupCode: s.groupCode,
            commodity: s.commodity,
            resourceStage: s.resourceStage,
            activityStatus: s.activityStatus,
            qualityGrade: s.qualityGrade,
            crs: s.crs,
            sourceName: s.sourceName,
            sourceUrl: s.sourceUrl,
            fetchedAt: s.fetchedAt
          }
        }))
      };
      res.setHeader("Content-Disposition", 'attachment; filename="esdm-minerba-sulteng-sultra-grade-a.geojson"');
      return res.status(200).json(fc);
    }

    return res.status(200).json({
      ...data,
      filteredCount: filteredSites.length,
      minerbaSites: filteredSites
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: "Gagal mengambil dataset resmi Geoportal ESDM",
      detail: String(err?.message || err)
    });
  }
};
