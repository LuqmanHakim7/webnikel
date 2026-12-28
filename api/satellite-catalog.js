/**
 * Vercel Serverless Function: GET /api/satellite-catalog
 * Katalog akuisisi citra satelit aktual melalui Copernicus Data Space Ecosystem STAC API
 * (Sentinel-2 L2A publik — tanggal akuisisi, sensor, resolusi 10m, tutupan awan %)
 * serta metadata NASA GIBS MODIS & EOX Sentinel-2 Cloudless.
 */

const { REGENCIES } = require("./_lib/reference");
const { SULTENG_SULTRA_BBOX } = require("./_lib/geo");
const { setSecurityHeaders, fetchWithRetry } = require("./_lib/auth");

const COPERNICUS_STAC_URL = "https://stac.dataspace.copernicus.eu/v1/search";

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);
}

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=900, stale-while-revalidate=1800");
  if (req.method === "OPTIONS") return res.status(200).end();

  const regencyName = String(req.query?.regency || "").trim();
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(req.query?.start || "") ? req.query.start : isoDaysAgo(45);
  const endDate = /^\d{4}-\d{2}-\d{2}$/.test(req.query?.end || "") ? req.query.end : isoDaysAgo(0);
  const maxCloud = Math.min(100, Math.max(5, Number(req.query?.maxCloud || 65)));
  const limit = Math.min(25, Math.max(5, Number(req.query?.limit || 15)));

  let bbox = [SULTENG_SULTRA_BBOX.minLng, SULTENG_SULTRA_BBOX.minLat, SULTENG_SULTRA_BBOX.maxLng, SULTENG_SULTRA_BBOX.maxLat];
  let selectedRegency = null;
  if (regencyName && regencyName !== "all") {
    const reg = REGENCIES.find((r) => r.name.toLowerCase() === regencyName.toLowerCase());
    if (reg) {
      selectedRegency = reg;
      bbox = [
        Number((reg.lng - 0.35).toFixed(4)),
        Number((reg.lat - 0.35).toFixed(4)),
        Number((reg.lng + 0.35).toFixed(4)),
        Number((reg.lat + 0.35).toFixed(4))
      ];
    }
  }

  const fetchedAt = new Date().toISOString();
  const processApiConfigured = Boolean(process.env.COPERNICUS_CLIENT_ID && process.env.COPERNICUS_CLIENT_SECRET);

  try {
    const resp = await fetchWithRetry(
      COPERNICUS_STAC_URL,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collections: ["sentinel-2-l2a"],
          bbox,
          datetime: `${startDate}T00:00:00Z/${endDate}T23:59:59Z`,
          limit: Math.min(40, limit * 2)
        })
      },
      { retries: 1, timeoutMs: 10000 }
    );

    if (!resp.ok) {
      throw new Error(`Copernicus STAC HTTP ${resp.status}`);
    }
    const json = await resp.json();
    const rawFeatures = Array.isArray(json.features) ? json.features : [];

    const scenes = rawFeatures
      .map((f) => {
        const p = f.properties || {};
        const cloud = typeof p["eo:cloud_cover"] === "number" ? Number(p["eo:cloud_cover"].toFixed(1)) : null;
        const dt = p.datetime || null;
        const sb = Array.isArray(f.bbox) && f.bbox.length === 4 ? f.bbox : bbox;
        const centerLat = Number(((sb[1] + sb[3]) / 2).toFixed(5));
        const centerLng = Number(((sb[0] + sb[2]) / 2).toFixed(5));
        const dateStr = dt ? dt.slice(0, 10) : endDate;
        return {
          sceneId: f.id,
          provider: "Copernicus Data Space Ecosystem",
          collection: "Sentinel-2 L2A",
          sensor: p.platform || "Sentinel-2",
          resolutionM: 10,
          acquiredAt: dt,
          acquiredDate: dateStr,
          cloudCoverPct: cloud,
          bbox: sb,
          center: [centerLat, centerLng],
          qualityGrade: "D",
          copernicusBrowserUrl: `https://browser.dataspace.copernicus.eu/?zoom=12&lat=${centerLat}&lng=${centerLng}&datasetId=S2_L2A_CDAS&fromTime=${dateStr}T00%3A00%3A00.000Z&toTime=${dateStr}T23%3A59%3A59.999Z`
        };
      })
      .filter((s) => s.cloudCoverPct === null || s.cloudCoverPct <= maxCloud)
      .sort((a, b) => String(b.acquiredAt || "").localeCompare(String(a.acquiredAt || "")))
      .slice(0, limit);

    return res.status(200).json({
      ok: true,
      fetchedAt,
      status: "aktif",
      query: {
        regency: selectedRegency ? selectedRegency.name : "Seluruh Sulawesi Tengah & Sulawesi Tenggara",
        bbox,
        startDate,
        endDate,
        maxCloud
      },
      latestAvailableDate: scenes[0]?.acquiredDate || null,
      sceneCount: scenes.length,
      scenes,
      nasaGibs: {
        provider: "NASA GIBS (MODIS Terra TrueColor)",
        resolutionM: 250,
        tileUrl: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",
        cadence: "Akuisisi harian (tergantung lintasan satelit & tutupan awan)"
      },
      sentinelHubProcessApi: {
        configured: processApiConfigured,
        note: processApiConfigured
          ? "Kredensial OAuth Sentinel Hub tersedia untuk pemrosesan indeks vegetasi (NDVI)."
          : "Katalog metadata Sentinel-2 L2A publik aktif tanpa token. Untuk pemrosesan NDVI piksel otomatis dari Sentinel Hub Process API, isi COPERNICUS_CLIENT_ID dan COPERNICUS_CLIENT_SECRET pada Vercel Environment Variables."
      },
      limitations: [
        "Sentinel-2 bukan siaran video langsung (live); akuisisi berulang setiap ±5 hari dan sangat dipengaruhi tutupan awan tropis Sulawesi serta bayangan awan.",
        "Resolusi spasial Sentinel-2 adalah 10 meter/piksel (objek kecil <10 m tidak selalu teridentifikasi jelas).",
        "Citra satelit hanya alat observasi perubahan tutupan lahan dan BUKAN bukti hukum otomatis atas pelanggaran izin, pertambangan ilegal, atau kepemilikan lahan."
      ]
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      fetchedAt,
      status: "gagal",
      error: `Katalog Copernicus STAC sedang tidak merespons: ${String(err?.message || err)}`,
      scenes: [],
      nasaGibs: {
        provider: "NASA GIBS (MODIS Terra TrueColor)",
        resolutionM: 250,
        tileUrl: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg"
      },
      sentinelHubProcessApi: { configured: processApiConfigured },
      limitations: [
        "Katalog citra gagal diperbarui; gunakan layer basemap EOX Sentinel-2 Cloudless (2016–2025) atau Esri World Imagery sementara."
      ]
    });
  }
};
