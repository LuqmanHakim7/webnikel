/**
 * Vercel Serverless Function: GET /api/maps-config
 * Menyediakan konfigurasi peta publik untuk Google Maps JavaScript API (jika GOOGLE_MAPS_API_KEY
 * dipasang pada Vercel Environment Variables) beserta fallback resmi Hybrid Satelit publik (Esri Imagery + Label).
 *
 * Catatan keamanan: GOOGLE_MAPS_API_KEY untuk Maps JavaScript API bersifat browser-side public key
 * yang dilindungi HTTP Referrer restriction di Google Cloud Console (https://webnikel.vercel.app/*).
 */

const { setSecurityHeaders } = require("./_lib/auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=300, stale-while-revalidate=600");
  if (req.method === "OPTIONS") return res.status(200).end();

  const apiKey = String(process.env.GOOGLE_MAPS_API_KEY || "").trim();
  const googleMapsEnabled = apiKey.length >= 20;

  return res.status(200).json({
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
      : "Mode Hybrid Satelit Publik aktif (Esri World Imagery + Label Jalan & Desa). Untuk beralih otomatis ke Google Maps JavaScript API, tambahkan GOOGLE_MAPS_API_KEY di Vercel Environment Variables."
  });
};
