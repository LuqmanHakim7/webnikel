/**
 * Vercel Serverless Function: /api/live-status
 * Memeriksa status aksesibilitas portal resmi ESDM, citra satelit EOX Sentinel-2,
 * Esri World Imagery, dan NASA GIBS secara real-time.
 */

function formatWita(date) {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Makassar",
      dateStyle: "medium",
      timeStyle: "medium"
    }).format(date) + " WITA";
  } catch {
    return date.toISOString();
  }
}

function modisDateStr(daysAgo = 2) {
  const d = new Date(Date.now() - daysAgo * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

async function pingService(svc) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const resp = await fetch(svc.url, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "WebNikel-StatusCheck/1.0" }
    });
    return {
      id: svc.id,
      nama: svc.nama,
      status: resp.status,
      online: resp.status >= 200 && resp.status < 400,
      authRequired: resp.status === 401 || resp.status === 403 || resp.status === 499,
      latencyMs: Date.now() - start,
      catatan: svc.catatan
    };
  } catch {
    return {
      id: svc.id,
      nama: svc.nama,
      status: 0,
      online: false,
      authRequired: false,
      latencyMs: Date.now() - start,
      catatan: svc.catatan
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=120, stale-while-revalidate=300");

  const latestModisDate = modisDateStr(2);
  const targets = [
    {
      id: "modi",
      nama: "MODI ESDM",
      url: "https://modi.esdm.go.id",
      catatan: "Database resmi SK IUP & profil pemegang izin"
    },
    {
      id: "momi",
      nama: "MOMI Minerba ESDM",
      url: "https://momi.minerba.esdm.go.id/gisportal/home/",
      catatan: "Portal peta resmi (endpoint GIS internal butuh token)"
    },
    {
      id: "geoportal",
      nama: "Geoportal ESDM",
      url: "https://geoportal.esdm.go.id/minerba/",
      catatan: "Penampil peta publik Minerba"
    },
    {
      id: "esri",
      nama: "Esri World Imagery",
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/5/16/26",
      catatan: "Citra satelit resolusi tinggi aktif"
    },
    {
      id: "eox",
      nama: "Sentinel-2 EOX (2016–2025)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/5/16/26.jpg",
      catatan: "Citra tahunan tanpa awan untuk Timeline"
    },
    {
      id: "gibs",
      nama: "NASA GIBS (MODIS Harian)",
      url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${latestModisDate}/GoogleMapsCompatible_Level9/5/16/26.jpg`,
      catatan: `Citra satelit regional harian (${latestModisDate})`
    }
  ];

  const services = await Promise.all(targets.map(pingService));
  const now = new Date();

  res.status(200).json({
    ok: true,
    serverTimeIso: now.toISOString(),
    witaTime: formatWita(now),
    latestModisDate,
    onlineCount: services.filter((s) => s.online).length,
    totalCount: services.length,
    services,
    transparansi:
      "Status IUP kadastral resmi (RKAB/SK aktif) tetap tersimpan di sistem internal Kementerian ESDM (memerlukan autentikasi/token). Portal ini menyajikan pemantauan berita real-time, status layanan publik, dan citra satelit harian NASA GIBS + Sentinel-2."
  });
};
