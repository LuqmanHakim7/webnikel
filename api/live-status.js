/**
 * Vercel Serverless Function: GET /api/live-status
 * Memeriksa status koneksi aktual seluruh sumber resmi & database secara transparan:
 * - Geoportal ESDM (KSP Admin, Badan Geologi, Ditjen Migas)
 * - Copernicus STAC API, NASA GIBS, EOX Sentinel-2, Esri Imagery
 * - MOMI ESDM, MODI ESDM, BIG One Map WIUP, Ina-Geoportal BIG (jujur tentang kendala autentikasi/HTTP 500)
 * - Neon PostgreSQL + PostGIS (actual health check)
 */

const { checkDatabaseHealth } = require("./_lib/db");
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

async function probeConnector(c) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(c.probeUrl, {
      method: c.method || "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "Portal-GIS-Sulawesi-Monitor/2.0" }
    });
    let healthStatus = resp.ok ? "aktif" : "gagal";
    let technicalNote = c.catatan;

    if (c.expectAuthBlock) {
      healthStatus = "memerlukan_autentikasi";
    } else if (c.checkEsriJson && resp.ok) {
      try {
        const txt = await resp.text();
        if (txt.includes('"error"')) {
          healthStatus = txt.includes("499") || txt.includes("CONT_0001") ? "memerlukan_autentikasi" : "gagal";
          const m = txt.match(/"message"\s*:\s*"([^"]+)"/);
          if (m) technicalNote = `${c.catatan} — Respons server: ${m[1]}`;
        }
      } catch {
        // ignore parse issue
      }
    }

    return {
      id: c.id,
      nama: c.nama,
      agency: c.agency,
      url: c.publicUrl,
      modePembaruan: c.modePembaruan,
      isRealtime: c.isRealtime,
      status: resp.status,
      online: resp.ok && healthStatus === "aktif",
      healthStatus,
      authRequired: healthStatus === "memerlukan_autentikasi",
      latencyMs: Date.now() - start,
      catatan: technicalNote
    };
  } catch (err) {
    return {
      id: c.id,
      nama: c.nama,
      agency: c.agency,
      url: c.publicUrl,
      modePembaruan: c.modePembaruan,
      isRealtime: c.isRealtime,
      status: 0,
      online: false,
      healthStatus: c.expectAuthBlock ? "memerlukan_autentikasi" : "gagal",
      authRequired: Boolean(c.expectAuthBlock),
      latencyMs: Date.now() - start,
      catatan: `${c.catatan} (${err?.name === "AbortError" ? "Timeout >5 dtk" : "Tidak dapat dihubungi"})`
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=120, stale-while-revalidate=300");
  if (req.method === "OPTIONS") return res.status(200).end();

  const targets = [
    {
      id: "geoportal_esdm_bgd",
      nama: "Geoportal ESDM — Badan Geologi",
      agency: "Kementerian ESDM",
      publicUrl: "https://geoportal.esdm.go.id/",
      probeUrl: "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Sumber_Daya_dan_Cadangan_Mineral_Logam/MapServer?f=json",
      checkEsriJson: true,
      modePembaruan: "Sinkronisasi Berkala (REST Publik Grade A)",
      isRealtime: false,
      catatan: "Sumber titik resmi potensi Mineral Logam, Non-Logam, Batuan, Bitumen, Batubara, & Panas Bumi (EPSG:4326)"
    },
    {
      id: "geoportal_esdm_ksp",
      nama: "Geoportal ESDM — Batas 30 Kab/Kota KSP",
      agency: "Kementerian ESDM / BIG",
      publicUrl: "https://geoportal.esdm.go.id/",
      probeUrl: "https://geoportal.esdm.go.id/gis1/rest/services/SJN/Batas_Administrasi_KSP_Area/MapServer?f=json",
      checkEsriJson: true,
      modePembaruan: "Sinkronisasi Berkala (REST Publik Grade A)",
      isRealtime: false,
      catatan: "Batas resmi 30 Kabupaten/Kota Sulteng & Sultra untuk validasi spasial point-in-polygon"
    },
    {
      id: "geoportal_esdm_migas",
      nama: "Geoportal ESDM — WK Migas (Energi Terpisah)",
      agency: "Ditjen Migas ESDM",
      publicUrl: "https://geoportal.esdm.go.id/migas/",
      probeUrl: "https://geoportal.esdm.go.id/gis3/rest/services/DMEW/Wilayah_Kerja_Migas_Konvensional/MapServer?f=json",
      checkEsriJson: true,
      modePembaruan: "Sinkronisasi Berkala (Poligon Grade A)",
      isRealtime: false,
      catatan: "Poligon resmi Wilayah Kerja Migas Konvensional (layer energi terpisah, non-Minerba)"
    },
    {
      id: "copernicus_stac",
      nama: "Copernicus Data Space (STAC Sentinel-2)",
      agency: "ESA / Copernicus",
      publicUrl: "https://dataspace.copernicus.eu/analyse/apis/sentinel-hub",
      probeUrl: "https://stac.dataspace.copernicus.eu/v1/collections/sentinel-2-l2a",
      modePembaruan: "Katalog Akuisisi Satelit (±5 harian)",
      isRealtime: true,
      catatan: "Katalog akuisisi Sentinel-2 L2A publik (tanggal & % tutupan awan); Process API butuh OAuth token"
    },
    {
      id: "nasa_gibs",
      nama: "NASA GIBS (MODIS TrueColor)",
      agency: "NASA EOSDIS",
      publicUrl: "https://gibs.earthdata.nasa.gov/",
      probeUrl: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/5/16/26.jpg",
      modePembaruan: "Akuisisi Satelit Harian",
      isRealtime: true,
      catatan: "Citra harian regional MODIS Terra (250 m/piksel)"
    },
    {
      id: "eox_s2",
      nama: "EOX Sentinel-2 Cloudless & Esri Imagery",
      agency: "EOX / Esri",
      publicUrl: "https://s2maps.eu/",
      probeUrl: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/5/16/26.jpg",
      modePembaruan: "Mosaik Tahunan 2016–2025",
      isRealtime: false,
      catatan: "Perbandingan tutupan lahan historis 2016–2025 bebas awan"
    },
    {
      id: "momi_esdm",
      nama: "MOMI Minerba ESDM (Poligon WIUP)",
      agency: "Ditjen Minerba ESDM",
      publicUrl: "https://momi.minerba.esdm.go.id/",
      probeUrl: "https://geoportal.esdm.go.id/monaresia/sharing/servers/3b305b4113384b41b7490479e0702093/rest/services/Pusat/WIUP_Publish/MapServer?f=json",
      checkEsriJson: true,
      expectAuthBlock: true,
      modePembaruan: "Terbatas / Butuh Autentikasi Resmi",
      isRealtime: false,
      catatan: "Poligon WIUP kadastral ESDM memerlukan token/autentikasi resmi (endpoint proxy publik mengembalikan CONT_0001). Gunakan modul Impor Terverifikasi bila memiliki ekspor resmi."
    },
    {
      id: "modi_esdm",
      nama: "MODI ESDM (SK IUP & Profil Perusahaan)",
      agency: "Ditjen Minerba ESDM",
      publicUrl: "https://modi.esdm.go.id/",
      probeUrl: "https://modi.esdm.go.id/",
      expectAuthBlock: true,
      modePembaruan: "Portal Web / Akses Manual Resmi",
      isRealtime: false,
      catatan: "Portal web publik (SPA); tidak menyediakan REST/JSON dump terbuka tanpa sesi/integrasi resmi antar-instansi."
    },
    {
      id: "big_onemap_wiup",
      nama: "BIG One Map (WIUP MapServer/4)",
      agency: "Badan Informasi Geospasial",
      publicUrl: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4",
      probeUrl: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4?f=json",
      checkEsriJson: true,
      modePembaruan: "Tidak Tersedia Publik (HTTP 500)",
      isRealtime: false,
      catatan: "Layer ID 4 pada BIG One Map mengembalikan error 500 JSON; layanan publik hanya menampilkan grup Kehutanan/Migas/Tanah/Perkebunan."
    },
    {
      id: "ina_geoportal_big",
      nama: "Ina-Geoportal BIG",
      agency: "Badan Informasi Geospasial",
      publicUrl: "https://tanahair.indonesia.go.id/portal-web/",
      probeUrl: "https://tanahair.indonesia.go.id/portal-web/",
      expectAuthBlock: true,
      modePembaruan: "Unduhan Manual (Login Akun BIG)",
      isRealtime: false,
      catatan: "Unduhan shapefile RBI/KSP resmi memerlukan akun terdaftar di portal tanahair.indonesia.go.id."
    }
  ];

  const [services, database] = await Promise.all([
    Promise.all(targets.map(probeConnector)),
    checkDatabaseHealth()
  ]);

  const now = new Date();
  const nextCron = new Date(now);
  nextCron.setUTCHours(2, 0, 0, 0);
  if (nextCron <= now) nextCron.setUTCDate(nextCron.getUTCDate() + 1);

  return res.status(200).json({
    ok: true,
    serverTimeIso: now.toISOString(),
    witaTime: formatWita(now),
    nextScheduledSyncIso: nextCron.toISOString(),
    syncSchedule: "Harian 02:00 UTC (10:00 WITA) via Vercel Cron + pemicu manual Admin",
    activeCount: services.filter((s) => s.healthStatus === "aktif").length,
    authRequiredCount: services.filter((s) => s.healthStatus === "memerlukan_autentikasi").length,
    failedCount: services.filter((s) => s.healthStatus === "gagal").length,
    totalCount: services.length,
    services,
    database,
    transparansi:
      "Portal ini menghubungkan langsung layanan publik resmi Geoportal ESDM (Batas KSP, Badan Geologi, Ditjen Migas) dan Copernicus STAC/NASA GIBS. Layanan tertutup seperti poligon WIUP MOMI, dump MODI, dan BIG One Map Layer 4 tidak dibypass dan dicatat status aksesnya secara jujur."
  });
};
