/**
 * Vercel Serverless Function: GET /api/admin-boundaries
 * Menyediakan batas resmi 30 Kabupaten/Kota (13 Sulteng + 17 Sultra) dalam WGS84 EPSG:4326
 * langsung dari layanan Geoportal ESDM SJN Batas Administrasi KSP (Grade A).
 */

const { fetchOfficialAdminBoundaries } = require("./_lib/esdm-connector");
const { setSecurityHeaders } = require("./_lib/auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=43200, stale-while-revalidate=86400");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const force = req.query?.refresh === "1";
    const region = String(req.query?.region || "").trim() || null;
    const province = String(req.query?.province || "").trim() || null;
    const data = await fetchOfficialAdminBoundaries({ forceRefresh: force, region, province });
    // Hapus internal _bbox sebelum dikirim ke klien
    const clean = {
      ...data,
      features: (data.features || []).map(({ _bbox, ...rest }) => rest)
    };
    return res.status(200).json(clean);
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: "Gagal memuat batas administrasi resmi KSP",
      detail: String(err?.message || err)
    });
  }
};
