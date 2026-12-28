/**
 * Vercel Serverless Function: GET /api/reference
 * Mengembalikan daftar baku 2 Provinsi, 30 Kabupaten/Kota (BPS/BIG),
 * 7 Kelompok Komoditas (UU 3/2020 & PP 96/2021 + Energi Terpisah),
 * standar kelas kualitas spasial A-E, dan glosarium istilah pertambangan/GIS.
 */

const { PROVINCES, REGENCIES, COMMODITY_GROUPS, QUALITY_GRADES } = require("./_lib/reference");
const { setSecurityHeaders } = require("./_lib/auth");

const GLOSSARY = [
  { term: "IUP", definition: "Izin Usaha Pertambangan — izin untuk melaksanakan usaha pertambangan (Eksplorasi atau Operasi Produksi)." },
  { term: "IUPK", definition: "Izin Usaha Pertambangan Khusus — izin usaha pertambangan pada Wilayah Izin Usaha Pertambangan Khusus (WIUPK)." },
  { term: "WIUP", definition: "Wilayah Izin Usaha Pertambangan — wilayah geografis resmi yang diberikan kepada pemegang IUP/IUPK dengan batas koordinat kadastral ESDM." },
  { term: "Eksplorasi", definition: "Tahapan penyelidikan umum, eksplorasi, dan studi kelayakan untuk mengetahui ukuran, bentuk, dan mutu cadangan mineral." },
  { term: "Operasi Produksi", definition: "Tahapan kegiatan penambangan, pengolahan/pemurnian, pengangkutan, dan penjualan setelah studi kelayakan & izin lingkungan disetujui." },
  { term: "Poligon (Polygon)", definition: "Bentuk bidang tertutup pada peta yang merepresentasikan luas dan batas suatu wilayah (mis. batas kabupaten atau batas izin WIUP)." },
  { term: "EPSG:4326 (WGS84)", definition: "Sistem referensi koordinat geografis global dalam satuan derajat lintang (latitude) dan bujur (longitude)." },
  { term: "Kualitas Data A–E", definition: "Label mutu spasial: A (Resmi terverifikasi), B (Dokumen resmi didigitasi), C (Titik fasilitas terverifikasi, bukan batas izin), D (Observasi citra satelit), E (Ilustrasi/perkiraan, bukan batas izin)." },
  { term: "PPKH / IPPKH", definition: "Persetujuan Penggunaan Kawasan Hutan — izin dari Kementerian Kehutanan bila kegiatan pertambangan berada dalam kawasan hutan." }
];

module.exports = async (req, res) => {
  const apiKey = String(process.env.GOOGLE_MAPS_API_KEY || "").trim();
  const googleMapsEnabled = apiKey.length >= 20;
  const mapsConfig = {
    ok: true,
    googleMapsEnabled,
    apiKey: googleMapsEnabled ? apiKey : null,
    defaultCenter: { lat: -2.8351187, lng: 122.1078075 },
    defaultZoom: 15,
    defaultMapType: "hybrid",
    fallbackEngine: "leaflet_esri_hybrid",
    supportedMapTypes: ["hybrid", "satellite", "terrain", "roadmap"],
    setupHint: googleMapsEnabled
      ? "Google Maps JavaScript API aktif (mode Hybrid default)."
      : "Mode Hybrid Satelit Publik aktif (Esri World Imagery + Label Jalan & Desa). Tambahkan GOOGLE_MAPS_API_KEY di Vercel Environment Variables untuk beralih otomatis ke Google Maps JS API."
  };

  if (req.query?.maps === "1") {
    setSecurityHeaders(res, "s-maxage=300, stale-while-revalidate=600");
    if (req.method === "OPTIONS") return res.status(200).end();
    return res.status(200).json(mapsConfig);
  }

  setSecurityHeaders(res, "s-maxage=86400, stale-while-revalidate=604800");
  if (req.method === "OPTIONS") return res.status(200).end();
  return res.status(200).json({
    ok: true,
    provinces: PROVINCES,
    regencies: REGENCIES,
    commodityGroups: COMMODITY_GROUPS,
    qualityGrades: QUALITY_GRADES,
    glossary: GLOSSARY,
    mapsConfig
  });
};
