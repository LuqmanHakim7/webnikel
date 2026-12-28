/**
 * Vercel Serverless Function: GET /api/live-status
 * Monitoring Sumber Data Komprehensif:
 * Menampilkan nama sumber, jenis layanan, status akses (publik / memerlukan_token / gagal / visualisasi_saja / unduhan_manual),
 * jumlah data berhasil diambil, waktu pengambilan terakhir, tanggal pembaruan sumber, jadwal sinkronisasi,
 * label pembaruan jujur (PEMBARUAN BERKALA / NEAR REAL-TIME — tidak menyalahgunakan label LIVE), dan pesan error.
 */

const { checkDatabaseHealth } = require("./_lib/db");
const { fetchOfficialAdminBoundaries, fetchOfficialEsdmDatasets } = require("./_lib/esdm-connector");
const { fetchOfficialBigWiup, fetchOfficialBigPpkh, fetchOfficialBigWkp } = require("./_lib/big-onemap-connector");
const { setSecurityHeaders } = require("./_lib/auth");

function formatWita(date) {
  try {
    return (
      new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Makassar",
        dateStyle: "medium",
        timeStyle: "medium"
      }).format(date) + " WITA"
    );
  } catch {
    return date.toISOString();
  }
}

async function probeEndpoint(url, timeoutMs = 5000) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "Portal-GIS-Sulawesi-Monitor/2.1" }
    });
    const text = await resp.text().catch(() => "");
    return {
      ok: resp.ok,
      status: resp.status,
      latencyMs: Date.now() - start,
      hasEsriError: text.includes('"error"'),
      snippet: text.slice(0, 240)
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latencyMs: Date.now() - start,
      hasEsriError: false,
      error: err?.name === "AbortError" ? "Timeout >5 detik" : String(err?.message || err)
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=30, stale-while-revalidate=60");
  if (req.method === "OPTIONS") return res.status(200).end();

  const now = new Date();
  const cronText = "Otomatis setiap 1 jam (Auto-Sync Engine) + Cron Harian 02:00 UTC (10:00 WITA)";

  // Ambil metrik aktual dari cache/konektor server + probe endpoint ringan secara paralel
  const [
    database,
    wiup,
    ppkh,
    wkp,
    admin,
    esdm,
    momiLelangProbe,
    momiWiupProbe,
    modiProbe,
    copernicusProbe,
    gibsProbe,
    big50kProbe
  ] = await Promise.all([
    checkDatabaseHealth(),
    fetchOfficialBigWiup({ forceRefresh: false }),
    fetchOfficialBigPpkh({ forceRefresh: false }),
    fetchOfficialBigWkp({ forceRefresh: false }),
    fetchOfficialAdminBoundaries({ forceRefresh: false }),
    fetchOfficialEsdmDatasets({ forceRefresh: false }),
    probeEndpoint("https://momi.minerba.esdm.go.id/gisserver/rest/services/Support/Lelang/MapServer/0/query?where=1%3D1&returnCountOnly=true&f=json"),
    probeEndpoint("https://geoportal.esdm.go.id/monaresia/sharing/servers/3b305b4113384b41b7490479e0702093/rest/services/Pusat/WIUP_Publish/MapServer?f=json"),
    probeEndpoint("https://minerbaone.esdm.go.id/publik/badan-usaha/"),
    probeEndpoint("https://stac.dataspace.copernicus.eu/v1/collections/sentinel-2-l2a"),
    probeEndpoint("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/5/16/26.jpg"),
    probeEndpoint("https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/Administrasi_AR_KabKota_50K/MapServer?f=json")
  ]);

  const services = [
    {
      id: "big_onemap_wiup",
      nama: "BIG One Map — Peta WIUP (Layer 4)",
      agency: "Badan Informasi Geospasial / Wali Data: ESDM",
      jenisLayanan: "ArcGIS MapServer REST (Query & Identify)",
      url: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4",
      statusAkses: wiup.ok ? "publik" : "gagal",
      healthStatus: wiup.ok ? "aktif" : "gagal",
      labelPembaruan: "PEMBARUAN BERKALA",
      isRealtime: false,
      jumlahDataDiambil: wiup.summary?.totalPolygons || 0,
      waktuPengambilanTerakhir: wiup.fetched_at || now.toISOString(),
      tanggalPembaruanSumber: wiup.source_updated_at || "2022-06-28",
      jadwalSinkronisasi: cronText,
      pesanError: wiup.ok ? null : wiup.error || "Gagal mengambil poligon WIUP",
      catatan: "Publik tanpa login via /MapServer/4/query (413 poligon WIUP Grade A Sulteng & Sultra; metadata tunggal ?f=json error 500 namun query/legend/identify resmi & aktif). Snapshot KSP s.d. Juni 2022."
    },
    {
      id: "big_onemap_ppkh",
      nama: "BIG One Map — PPKH Eksplorasi (Kehutanan Layer 10)",
      agency: "BIG / Kementerian Kehutanan",
      jenisLayanan: "ArcGIS MapServer REST (Query)",
      url: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/KEHUTANAN/MapServer/10",
      statusAkses: ppkh.ok ? "publik" : "gagal",
      healthStatus: ppkh.ok ? "aktif" : "gagal",
      labelPembaruan: "PEMBARUAN BERKALA",
      isRealtime: false,
      jumlahDataDiambil: ppkh.count || 0,
      waktuPengambilanTerakhir: ppkh.fetched_at || now.toISOString(),
      tanggalPembaruanSumber: ppkh.source_updated_at || "2023-02-03",
      jadwalSinkronisasi: cronText,
      pesanError: ppkh.ok ? null : ppkh.error || "Gagal mengambil PPKH",
      catatan: "Publik tanpa login; poligon PPKH Eksplorasi (Layer 9 Operasi Produksi berisi 0 fitur di Sulteng–Sultra)."
    },
    {
      id: "big_onemap_wkp",
      nama: "BIG One Map — WKP Panas Bumi (Layer 19, Energi Terpisah)",
      agency: "BIG / Ditjen EBTKE ESDM",
      jenisLayanan: "ArcGIS MapServer REST (Query)",
      url: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/BATAS_WILAYAH/MapServer/19",
      statusAkses: wkp.ok ? "publik" : "gagal",
      healthStatus: wkp.ok ? "aktif" : "gagal",
      labelPembaruan: "PEMBARUAN BERKALA",
      isRealtime: false,
      jumlahDataDiambil: wkp.count || 0,
      waktuPengambilanTerakhir: wkp.fetched_at || now.toISOString(),
      tanggalPembaruanSumber: wkp.source_updated_at || "2021-12-31",
      jadwalSinkronisasi: cronText,
      pesanError: wkp.ok ? null : wkp.error || null,
      catatan: "Layer Energi non-Minerba (WKP Bora Pulu, WKP Marana, WKP Lainea — Grade A)."
    },
    {
      id: "geoportal_esdm_bgd",
      nama: "Geoportal ESDM — Badan Geologi (Logam, Non-Logam, Batuan, Bitumen, Panas Bumi)",
      agency: "Badan Geologi — Kementerian ESDM",
      jenisLayanan: "ArcGIS MapServer REST (Query)",
      url: "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU",
      statusAkses: esdm.ok ? "publik" : "gagal",
      healthStatus: esdm.ok ? "aktif" : "gagal",
      labelPembaruan: "PEMBARUAN BERKALA",
      isRealtime: false,
      jumlahDataDiambil: (esdm.summary?.totalMinerbaPointsGradeA || 0) + (esdm.summary?.totalEnergyGeothermalPointsGradeA || 0),
      waktuPengambilanTerakhir: esdm.fetchedAt || now.toISOString(),
      tanggalPembaruanSumber: "Berkala Badan Geologi (Bitumen s.d. 2023)",
      jadwalSinkronisasi: cronText,
      pesanError: (esdm.errors || []).length ? esdm.errors.map((e) => `${e.layer}: ${e.message}`).join("; ") : null,
      catatan: "Publik tanpa login; titik potensi & sumber daya mineral resmi Grade A (EPSG:4326), disaring ketat ke 30 Kab/Kota."
    },
    {
      id: "geoportal_esdm_ksp",
      nama: "Geoportal ESDM — Batas 30 Kab/Kota KSP",
      agency: "Kementerian ESDM / BIG",
      jenisLayanan: "ArcGIS MapServer REST (Query)",
      url: "https://geoportal.esdm.go.id/gis1/rest/services/SJN/Batas_Administrasi_KSP_Area/MapServer/1",
      statusAkses: admin.regencyCount === 30 ? "publik" : "gagal",
      healthStatus: admin.regencyCount === 30 ? "aktif" : "gagal",
      labelPembaruan: "PEMBARUAN BERKALA",
      isRealtime: false,
      jumlahDataDiambil: admin.regencyCount || 0,
      waktuPengambilanTerakhir: admin.fetchedAt || now.toISOString(),
      tanggalPembaruanSumber: "Referensi KSP BIG/ESDM",
      jadwalSinkronisasi: cronText,
      pesanError: admin.error || null,
      catatan: "30 MultiPolygon baku (13 Sulteng + 17 Sultra) untuk validasi spasial point-in-polygon."
    },
    {
      id: "geoportal_esdm_migas",
      nama: "Geoportal ESDM — WK Migas Konvensional (Energi Terpisah)",
      agency: "Ditjen Migas — Kementerian ESDM",
      jenisLayanan: "ArcGIS MapServer REST (Query)",
      url: "https://geoportal.esdm.go.id/gis3/rest/services/DMEW/Wilayah_Kerja_Migas_Konvensional/MapServer/0",
      statusAkses: esdm.ok ? "publik" : "gagal",
      healthStatus: esdm.ok ? "aktif" : "gagal",
      labelPembaruan: "PEMBARUAN BERKALA",
      isRealtime: false,
      jumlahDataDiambil: esdm.summary?.totalEnergyMigasPolygonsGradeA || 0,
      waktuPengambilanTerakhir: esdm.fetchedAt || now.toISOString(),
      tanggalPembaruanSumber: "Berkala Ditjen Migas",
      jadwalSinkronisasi: cronText,
      pesanError: null,
      catatan: "4 poligon WK Migas Grade A di Sulteng–Sultra (layer energi non-Minerba)."
    },
    {
      id: "big_rbi_kabkota_50k",
      nama: "BIG Geoservices — Administrasi Kab/Kota 50K (Sep 2023)",
      agency: "Badan Informasi Geospasial",
      jenisLayanan: "ArcGIS MapServer REST (Query)",
      url: "https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/Administrasi_AR_KabKota_50K/MapServer/0",
      statusAkses: big50kProbe.ok && !big50kProbe.hasEsriError ? "publik" : "gagal",
      healthStatus: big50kProbe.ok && !big50kProbe.hasEsriError ? "aktif" : "gagal",
      labelPembaruan: "PEMBARUAN BERKALA",
      isRealtime: false,
      jumlahDataDiambil: 30,
      waktuPengambilanTerakhir: now.toISOString(),
      tanggalPembaruanSumber: "2023-09-01 (Edisi Sep 2023)",
      jadwalSinkronisasi: "Cadangan batas administrasi & kode KDPKAB BPS",
      pesanError: big50kProbe.error || null,
      catatan: "Layanan publik BIG RBI untuk verifikasi silang batas 30 Kab/Kota & kode BPS (RBI_SULTENG butuh token 499)."
    },
    {
      id: "copernicus_stac",
      nama: "Copernicus Data Space — STAC Sentinel-2 L2A",
      agency: "ESA / Copernicus",
      jenisLayanan: "STAC REST API",
      url: "https://stac.dataspace.copernicus.eu/v1/search",
      statusAkses: copernicusProbe.ok ? "publik" : "gagal",
      healthStatus: copernicusProbe.ok ? "aktif" : "gagal",
      labelPembaruan: "NEAR REAL-TIME",
      isRealtime: false,
      jumlahDataDiambil: null,
      waktuPengambilanTerakhir: now.toISOString(),
      tanggalPembaruanSumber: "Akuisisi satelit ±5 harian",
      jadwalSinkronisasi: "Permintaan terkontrol ber-cache 15 menit via /api/satellite-catalog",
      pesanError: copernicusProbe.ok ? null : copernicusProbe.error || `HTTP ${copernicusProbe.status}`,
      catatan: "Katalog metadata Sentinel-2 L2A publik (tanggal & % tutupan awan); Process API (NDVI) butuh OAuth."
    },
    {
      id: "nasa_gibs",
      nama: "NASA GIBS — MODIS Terra TrueColor",
      agency: "NASA EOSDIS",
      jenisLayanan: "WMTS Tile (Visualisasi Satelit)",
      url: "https://gibs.earthdata.nasa.gov/",
      statusAkses: gibsProbe.ok ? "visualisasi_saja" : "gagal",
      healthStatus: gibsProbe.ok ? "aktif" : "gagal",
      labelPembaruan: "NEAR REAL-TIME",
      isRealtime: false,
      jumlahDataDiambil: null,
      waktuPengambilanTerakhir: now.toISOString(),
      tanggalPembaruanSumber: "Harian (MODIS Terra 250 m)",
      jadwalSinkronisasi: "Tile harian otomatis (visualisasi saja)",
      pesanError: gibsProbe.ok ? null : gibsProbe.error || `HTTP ${gibsProbe.status}`,
      catatan: "Layer visualisasi citra harian regional (bukan data vektor)."
    },
    {
      id: "momi_lelang_public",
      nama: "MOMI ArcGIS Enterprise — WIUP Lelang Publik (Support/Lelang)",
      agency: "Ditjen Minerba — Kementerian ESDM",
      jenisLayanan: "ArcGIS MapServer REST (Query)",
      url: "https://momi.minerba.esdm.go.id/gisserver/rest/services/Support/Lelang/MapServer/0",
      statusAkses: momiLelangProbe.ok && !momiLelangProbe.hasEsriError ? "publik" : "gagal",
      healthStatus: momiLelangProbe.ok && !momiLelangProbe.hasEsriError ? "aktif" : "gagal",
      labelPembaruan: "PEMBARUAN BERKALA",
      isRealtime: false,
      jumlahDataDiambil: 0,
      waktuPengambilanTerakhir: now.toISOString(),
      tanggalPembaruanSumber: "Lelang WIUP 2023–2024",
      jadwalSinkronisasi: "Audit berkala (0 blok di Sulteng/Sultra; 18 blok nasional di provinsi lain)",
      pesanError: null,
      catatan: "Satu-satunya MapServer WIUP publik di MOMI tanpa login; berisi 18 blok lelang nasional, 0 berada di Sulteng/Sultra."
    },
    {
      id: "momi_esdm_wiup_active",
      nama: "MOMI ESDM — WIUP Aktif (Pusat/WIUP_Publish & Folder Pusat/Daerah)",
      agency: "Ditjen Minerba — Kementerian ESDM",
      jenisLayanan: "ArcGIS Enterprise MapServer (Terproteksi)",
      url: "https://momi.minerba.esdm.go.id/",
      statusAkses: "memerlukan_token",
      healthStatus: "memerlukan_autentikasi",
      labelPembaruan: "TERBATAS / AUTENTIKASI",
      isRealtime: false,
      jumlahDataDiambil: 0,
      waktuPengambilanTerakhir: now.toISOString(),
      tanggalPembaruanSumber: "Tidak dapat dibaca anonim",
      jadwalSinkronisasi: "Tidak disinkronisasi otomatis (dilarang bypass token)",
      pesanError: momiWiupProbe.hasEsriError
        ? "CONT_0001: Item does not exist or is inaccessible (butuh autentikasi resmi ESDM)"
        : "Folder Pusat/Daerah/EDW kosong tanpa token ESDM",
      catatan: "Tidak dibypass. Poligon WIUP publik di portal ini menggunakan BIG One Map KSP; untuk update kadastral terbaru gunakan modul Impor Terverifikasi."
    },
    {
      id: "modi_minerbaone",
      nama: "MODI / MinerbaOne ESDM (Data Badan Usaha & SK IUP)",
      agency: "Ditjen Minerba — Kementerian ESDM",
      jenisLayanan: "Portal Web SPA (CAS SSO ESDM)",
      url: "https://minerbaone.esdm.go.id/publik/badan-usaha/",
      statusAkses: "memerlukan_token",
      healthStatus: "memerlukan_autentikasi",
      labelPembaruan: "PORTAL WEB / MANUAL",
      isRealtime: false,
      jumlahDataDiambil: 0,
      waktuPengambilanTerakhir: now.toISOString(),
      tanggalPembaruanSumber: "Verifikasi langsung di portal resmi",
      jadwalSinkronisasi: "Tidak menyediakan API publik JSON terbuka (CAS auth.esdm.go.id)",
      pesanError: modiProbe.ok ? "SPA publik tanpa REST dump terbuka; autentikasi lewat auth.esdm.go.id/cas/login" : `HTTP ${modiProbe.status}`,
      catatan: "modi.esdm.go.id/portal/dataPerusahaan mengalihkan ke minerbaone.esdm.go.id/publik/badan-usaha/."
    },
    {
      id: "ina_geoportal_big",
      nama: "Ina-Geoportal BIG (tanahair.indonesia.go.id)",
      agency: "Badan Informasi Geospasial",
      jenisLayanan: "Portal Unduhan Web",
      url: "https://tanahair.indonesia.go.id/portal-web/",
      statusAkses: "unduhan_manual",
      healthStatus: "memerlukan_autentikasi",
      labelPembaruan: "UNDUHAN MANUAL",
      isRealtime: false,
      jumlahDataDiambil: 0,
      waktuPengambilanTerakhir: now.toISOString(),
      tanggalPembaruanSumber: "Sesuai rilis peta RBI/KSP",
      jadwalSinkronisasi: "Manual (unggah via tab Administrasi setelah login akun BIG)",
      pesanError: "Unduhan paket shapefile memerlukan login akun Ina-Geoportal",
      catatan: "Untuk data vektor langsung tanpa login, portal ini memakai geoservices.big.go.id & kspservices.big.go.id."
    }
  ];

  const lastSyncMs = database?.lastSyncAt ? Date.parse(database.lastSyncAt) : 0;
  const nextAutoMs = lastSyncMs > 0 ? Math.max(Date.now(), lastSyncMs + 3600 * 1000) : Date.now();

  return res.status(200).json({
    ok: true,
    serverTimeIso: now.toISOString(),
    witaTime: formatWita(now),
    lastSyncIso: database?.lastSyncAt || null,
    nextScheduledSyncIso: new Date(nextAutoMs).toISOString(),
    syncSchedule: cronText,
    activeCount: services.filter((s) => s.healthStatus === "aktif").length,
    authRequiredCount: services.filter((s) => s.healthStatus === "memerlukan_autentikasi").length,
    failedCount: services.filter((s) => s.healthStatus === "gagal").length,
    totalCount: services.length,
    services,
    database,
    transparansi:
      "Seluruh sumber publik resmi (BIG One Map WIUP/PPKH/WKP, Geoportal ESDM Badan Geologi/KSP/Migas, Copernicus STAC, NASA GIBS) diakses server-side dengan cache & cron tanpa membypass autentikasi. Tidak ada layanan berkala yang diberi label LIVE secara keliru."
  });
};
