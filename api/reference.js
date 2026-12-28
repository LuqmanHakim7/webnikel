/**
 * Vercel Serverless Function: GET /api/reference
 * Mengembalikan daftar baku 7 Pulau/Region, 38 Provinsi, 514 Kabupaten/Kota (BPS/BIG NKRI),
 * 7 Kelompok Komoditas (UU 3/2020 & PP 96/2021 + Energi Terpisah),
 * standar kelas kualitas spasial A-E, dan glosarium istilah pertambangan/GIS nasional.
 */

const { REGIONS, PROVINCES, REGENCIES, COMMODITY_GROUPS, QUALITY_GRADES } = require("./_lib/reference");
const { setSecurityHeaders } = require("./_lib/auth");

const GLOSSARY = [
  { term: "IUP", definition: "Izin Usaha Pertambangan — izin untuk melaksanakan usaha pertambangan (Eksplorasi atau Operasi Produksi) di wilayah NKRI." },
  { term: "IUPK", definition: "Izin Usaha Pertambangan Khusus — izin usaha pertambangan pada Wilayah Izin Usaha Pertambangan Khusus (WIUPK)." },
  { term: "WIUP", definition: "Wilayah Izin Usaha Pertambangan — wilayah geografis resmi yang diberikan kepada pemegang IUP/IUPK dengan batas koordinat kadastral ESDM (38 Provinsi / 514 Kab/Kota)." },
  { term: "Eksplorasi", definition: "Tahapan penyelidikan umum, eksplorasi, dan studi kelayakan untuk mengetahui ukuran, bentuk, dan mutu cadangan mineral." },
  { term: "Operasi Produksi", definition: "Tahapan kegiatan penambangan, pengolahan/pemurnian, pengangkutan, dan penjualan setelah studi kelayakan & izin lingkungan disetujui." },
  { term: "Poligon (Polygon)", definition: "Bentuk bidang tertutup pada peta yang merepresentasikan luas dan batas suatu wilayah (mis. batas kabupaten atau batas izin WIUP)." },
  { term: "EPSG:4326 (WGS84)", definition: "Sistem referensi koordinat geografis global dalam satuan derajat lintang (latitude) dan bujur (longitude) yang berlaku untuk seluruh NKRI (94.5°E–141.6°E, 11.5°S–6.5°N)." },
  { term: "Kualitas Data A–E", definition: "Label mutu spasial: A (Resmi terverifikasi BIG/ESDM), B (Dokumen resmi didigitasi), C (Titik fasilitas terverifikasi, bukan batas izin), D (Observasi citra satelit), E (Ilustrasi/perkiraan, bukan batas izin)." },
  { term: "PPKH / IPPKH", definition: "Persetujuan Penggunaan Kawasan Hutan — izin dari Kementerian Kehutanan bila kegiatan pertambangan berada dalam kawasan hutan." },
  { term: "PostGIS Viewport BBox", definition: "Optimasi query spasial berbasis kotak layar peta (ST_Intersects + ST_MakeEnvelope) dengan penyederhanaan topologi otomatis (ST_SimplifyPreserveTopology) pada zoom < 11 dan geometri penuh pada zoom >= 11." }
];

module.exports = async (req, res) => {
  const mapsConfig = {
    ok: true,
    googleMapsEnabled: false,
    apiKey: null,
    engine: "leaflet_esri_hybrid",
    nationalOverview: { lat: -2.2, lng: 118.0, zoom: 5 },
    defaultCenter: { lat: -2.8351187, lng: 122.1078075 },
    defaultZoom: 15,
    defaultMapType: "hybrid",
    supportedMapTypes: ["hybrid", "satellite", "roadmap"],
    setupHint:
      "Mode Hybrid Satelit Publik aktif tanpa GOOGLE_MAPS_API_KEY (Esri World Imagery + Overlay Label Jalan/Desa/Batas Esri Reference + Time Slider 2010–2026)."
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
    scope: "Seluruh Indonesia (7 Pulau/Region, 38 Provinsi, 514 Kabupaten/Kota)",
    regions: REGIONS,
    provinces: PROVINCES,
    regencies: REGENCIES,
    commodityGroups: COMMODITY_GROUPS,
    qualityGrades: QUALITY_GRADES,
    glossary: GLOSSARY,
    mapsConfig
  });
};
