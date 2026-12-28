/**
 * Vercel Serverless Function: GET /api/check-coordinate?lat=-2.8255&lng=122.1595
 *
 * Pemeriksaan titik koordinat RESMI berbasis geometri Grade A yang valid:
 * 1. Batas Administrasi Resmi 30 Kab/Kota (Geoportal ESDM KSP — Grade A)
 * 2. 413 Poligon Resmi WIUP Publik (BIG One Map Layer 4 — Grade A, s.d. Juni 2022)
 * 3. Poligon Resmi PPKH Eksplorasi (BIG One Map Kehutanan Layer 10 — Grade A)
 * 4. Layer Energi Terpisah: WK Migas (Ditjen Migas ESDM) & WKP Panas Bumi (BIG — Grade A)
 * 5. Titik Potensi Badan Geologi ESDM terdekat (<=10 km, sebagai konteks geologi — bukan batas WIUP)
 *
 * ATURAN HASIL WAJIB:
 * - Tidak pernah memakai poligon ilustrasi Grade E sebagai bukti batas izin.
 * - Jika hanya tersedia poligon ilustrasi Grade E -> "BELUM DAPAT DIVERIFIKASI".
 * - Jika tidak ditemukan pada layer resmi yang tersedia -> "TIDAK DITEMUKAN DALAM DATA YANG TERSEDIA"
 *   (DILARANG otomatis menyatakan ilegal atau tindak pidana).
 */

const { fetchOfficialAdminBoundaries, fetchOfficialEsdmDatasets } = require("./_lib/esdm-connector");
const { fetchOfficialBigWiup, fetchOfficialBigPpkh, fetchOfficialBigWkp } = require("./_lib/big-onemap-connector");
const { isInStudyBbox, detectSwappedCoord, bboxContains, pointInGeometry, findAdminUnit } = require("./_lib/geo");
const { setSecurityHeaders } = require("./_lib/auth");

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

module.exports = async (req, res) => {
  setSecurityHeaders(res, "s-maxage=120, stale-while-revalidate=300");
  if (req.method === "OPTIONS") return res.status(200).end();

  const lat = Number(req.query?.lat);
  const lng = Number(req.query?.lng);
  const onlyGradeEHint = req.query?.onlyGradeE === "1";

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ ok: false, error: "Parameter lat dan lng (angka desimal WGS84) wajib diisi." });
  }
  if (detectSwappedCoord(lng, lat)) {
    return res.status(400).json({
      ok: false,
      error: "Urutan latitude dan longitude tampak tertukar. Contoh benar untuk Sulawesi: lat=-2.8255, lng=122.1595."
    });
  }
  if (!isInStudyBbox(lng, lat)) {
    return res.status(200).json({
      ok: true,
      checkedAt: new Date().toISOString(),
      coordinate: { lat, lng, crs: "EPSG:4326" },
      inStudyArea: false,
      verdict_code: "DILUAR_WILAYAH_STUDI",
      verdict_label: "DI LUAR CAKUPAN SULAWESI TENGAH & SULAWESI TENGGARA",
      explanation: "Titik berada di luar bounding box Sulawesi Tengah dan Sulawesi Tenggara.",
      matches: { wiup: [], ppkh: [], energy: [], nearbyEsdmPoints: [] }
    });
  }

  try {
    const [adminData, wiupData, ppkhData, wkpData, esdmData] = await Promise.all([
      fetchOfficialAdminBoundaries({ forceRefresh: false }),
      fetchOfficialBigWiup({ forceRefresh: false }),
      fetchOfficialBigPpkh({ forceRefresh: false }),
      fetchOfficialBigWkp({ forceRefresh: false }),
      fetchOfficialEsdmDatasets({ forceRefresh: false })
    ]);

    const adminUnit = findAdminUnit(lng, lat, adminData.features || []);

    // 1. Cek Point-in-Polygon HANYA pada Poligon Resmi WIUP Grade A (BIG One Map)
    const matchedWiup = [];
    for (const w of wiupData.records || []) {
      if (w.data_grade !== "A" && w.data_grade !== "B") continue;
      if (!bboxContains(w._bbox, lng, lat)) continue;
      if (pointInGeometry(lng, lat, w.geometry)) {
        matchedWiup.push({
          id: w.id,
          companyName: w.companyName,
          permitNumber: w.permitNumber,
          permitType: w.permitType,
          wiupCode: w.wiupCode,
          issuer: w.issuer,
          commodity: w.commodity,
          groupCode: w.groupCode,
          officialAreaHa: w.officialAreaHa,
          validFrom: w.validFrom,
          validUntil: w.validUntil,
          status_izin: w.status_izin,
          status_kegiatan: w.status_kegiatan,
          status_pencabutan: w.status_pencabutan,
          source_id: w.source_id,
          source_url: w.source_url,
          source_updated_at: w.source_updated_at,
          data_grade: w.data_grade,
          verification_status: w.verification_status
        });
      }
    }

    // 2. Cek Point-in-Polygon pada PPKH Resmi Grade A
    const matchedPpkh = [];
    for (const p of ppkhData.records || []) {
      if (!bboxContains(p._bbox, lng, lat)) continue;
      if (pointInGeometry(lng, lat, p.geometry)) {
        matchedPpkh.push({
          id: p.id,
          holderName: p.holderName,
          skNumber: p.skNumber,
          skDate: p.skDate,
          officialAreaHa: p.officialAreaHa,
          source_id: p.source_id,
          source_url: p.source_url,
          source_updated_at: p.source_updated_at,
          data_grade: p.data_grade
        });
      }
    }

    // 3. Cek Layer Energi Terpisah (WK Migas & WKP Panas Bumi — Grade A)
    const matchedEnergy = [];
    for (const mg of esdmData.energyLayers?.wkMigas || []) {
      if (pointInGeometry(lng, lat, mg.geometry)) {
        matchedEnergy.push({
          kind: "WK Migas (Energi Non-Minerba)",
          name: mg.name,
          operator: mg.operator,
          status: mg.status,
          source_id: "geoportal_esdm_migas",
          source_url: mg.sourceUrl,
          data_grade: "A"
        });
      }
    }
    for (const wkp of wkpData.records || []) {
      if (!bboxContains(wkp._bbox, lng, lat)) continue;
      if (pointInGeometry(lng, lat, wkp.geometry)) {
        matchedEnergy.push({
          kind: "WKP Panas Bumi (Energi Non-Minerba)",
          name: wkp.name,
          status: wkp.statusWilayah,
          source_id: wkp.source_id,
          source_url: wkp.source_url,
          data_grade: "A"
        });
      }
    }

    // 4. Titik potensi Badan Geologi ESDM terdekat (<= 10 km — bukan batas izin)
    const nearbyEsdmPoints = (esdmData.minerbaSites || [])
      .map((s) => ({ s, distKm: haversineKm(lat, lng, s.lat, s.lng) }))
      .filter((x) => x.distKm <= 10)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5)
      .map(({ s, distKm }) => ({
        id: s.id,
        name: s.name,
        commodity: s.commodity,
        regency: s.regency,
        resourceStage: s.resourceStage,
        distanceKm: Number(distKm.toFixed(2)),
        data_grade: "A",
        note: "Titik potensi/sumber daya Badan Geologi ESDM (bukan poligon batas izin WIUP)"
      }));

    // 5. ATURAN KEPUTUSAN KETAT
    let verdict_code;
    let verdict_label;
    let explanation;

    if (!wiupData.ok) {
      verdict_code = "BELUM_DAPAT_DIVERIFIKASI";
      verdict_label = "BELUM DAPAT DIVERIFIKASI";
      explanation =
        "Layanan poligon WIUP resmi BIG One Map sementara gagal diakses, sehingga verifikasi terhadap batas izin resmi belum dapat dijalankan.";
    } else if (matchedWiup.length > 0) {
      verdict_code = "TERCATAT_WIUP_RESMI";
      verdict_label = "TERCATAT DALAM LAYER WIUP RESMI (BIG ONE MAP KSP)";
      explanation =
        `Titik jatuh di dalam ${matchedWiup.length} poligon resmi WIUP pada layanan publik BIG One Map (Grade A, snapshot KSP s.d. ${wiupData.source_updated_at || "2022-06-28"}). Untuk memastikan status SK aktif, perpanjangan, RKAB, atau pencabutan terbaru pasca-2022, lakukan konfirmasi lanjutan di MODI/MOMI ESDM.`;
    } else if (onlyGradeEHint) {
      verdict_code = "BELUM_DAPAT_DIVERIFIKASI";
      verdict_label = "BELUM DAPAT DIVERIFIKASI";
      explanation =
        "Tidak ditemukan poligon resmi Grade A/B pada titik ini. Poligon ilustrasi Grade E yang tampak di sekitar titik TIDAK boleh dipakai sebagai dasar verifikasi batas izin resmi.";
    } else {
      verdict_code = "TIDAK_DITEMUKAN";
      verdict_label = "TIDAK DITEMUKAN DALAM DATA YANG TERSEDIA";
      explanation =
        `Titik tidak jatuh di dalam 413 poligon WIUP resmi publik yang tersedia pada BIG One Map (snapshot s.d. ${wiupData.source_updated_at || "2022-06-28"}). Hasil ini TIDAK otomatis menyatakan aktivitas ilegal atau tindak pidana — izin dapat terbit/berubah setelah tanggal snapshot KSP atau tercatat pada sistem internal MOMI ESDM.`;
    }

    return res.status(200).json({
      ok: true,
      checkedAt: new Date().toISOString(),
      coordinate: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), crs: "EPSG:4326" },
      inStudyArea: Boolean(adminUnit),
      adminUnit: adminUnit || { province: "Pesisir / Perairan sekitar Sulteng–Sultra", regency: "Di luar poligon daratan KSP", bpsCode: null },
      verdict_code,
      verdict_label,
      explanation,
      legalDisclaimer:
        "Lokasi di luar WIUP publik, ketiadaan PPKH pada data publik, atau indikasi bukaan lahan pada citra satelit TIDAK otomatis membuktikan pelanggaran hukum maupun tindak pidana. Status hukum final hanya ditetapkan oleh instansi berwenang berdasarkan dokumen resmi & pemeriksaan lapangan.",
      officialSourcesChecked: [
        { source_id: "big_onemap_wiup", data_grade: "A", count: wiupData.summary?.totalPolygons || 0, source_updated_at: wiupData.source_updated_at },
        { source_id: "big_onemap_ppkh", data_grade: "A", count: ppkhData.count || 0, source_updated_at: ppkhData.source_updated_at },
        { source_id: "geoportal_esdm_ksp", data_grade: "A", count: adminData.regencyCount || 0 },
        { source_id: "geoportal_esdm_bgd", data_grade: "A", count: esdmData.summary?.totalMinerbaPointsGradeA || 0 }
      ],
      matches: {
        wiup: matchedWiup,
        ppkh: matchedPpkh,
        energy: matchedEnergy,
        nearbyEsdmPoints
      }
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      verdict_code: "BELUM_DAPAT_DIVERIFIKASI",
      verdict_label: "BELUM DAPAT DIVERIFIKASI",
      error: "Terjadi gangguan saat memeriksa koordinat terhadap layanan resmi",
      detail: String(err?.message || err)
    });
  }
};
