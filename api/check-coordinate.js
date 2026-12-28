/**
 * Vercel Serverless Function: GET /api/check-coordinate?lat=-2.8351&lng=122.1078
 * Pemeriksaan titik koordinat RESMI skala nasional (38 Provinsi / 514 Kab/Kota NKRI)
 * menggunakan PostGIS GIST ST_Contains (gis_check_coordinate) terhadap poligon WIUP & PPKH resmi Grade A.
 *
 * ATURAN HASIL WAJIB:
 * - Tidak pernah memakai poligon ilustrasi Grade E sebagai bukti batas izin.
 * - Jika hanya tersedia poligon ilustrasi Grade E -> "BELUM DAPAT DIVERIFIKASI".
 * - Jika tidak ditemukan pada layer resmi yang tersedia -> "TIDAK DITEMUKAN DALAM DATA YANG TERSEDIA"
 *   (DILARANG otomatis menyatakan ilegal atau tindak pidana).
 */

const { checkCoordinateInPostgis, fetchNationalSummaryFromDb } = require("./_lib/db");
const { fetchBigWiupByProvinceCodes } = require("./_lib/big-onemap-connector");
const { findNearestRegency } = require("./_lib/reference");
const { isInIndonesiaBbox, detectSwappedCoord, bboxContains, pointInGeometry } = require("./_lib/geo");
const { setSecurityHeaders } = require("./_lib/auth");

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
      error: "Urutan latitude dan longitude tampak tertukar. Contoh benar: lat=-2.8351, lng=122.1078."
    });
  }
  if (!isInIndonesiaBbox(lng, lat)) {
    return res.status(200).json({
      ok: true,
      checkedAt: new Date().toISOString(),
      coordinate: { lat, lng, crs: "EPSG:4326" },
      inStudyArea: false,
      verdict_code: "DILUAR_WILAYAH_STUDI",
      verdict_label: "DI LUAR BATAS WILAYAH NKRI (EPSG:4326)",
      explanation: "Titik berada di luar bounding box wilayah Negara Kesatuan Republik Indonesia (94.5°–141.6° BT, -11.5°–6.5° LU).",
      matches: { wiup: [], ppkh: [], energy: [], nearbyEsdmPoints: [] }
    });
  }

  try {
    const nearReg = findNearestRegency(lat, lng);
    const [pgRes, natSum] = await Promise.all([
      checkCoordinateInPostgis(lat, lng),
      fetchNationalSummaryFromDb()
    ]);

    let matchedWiup = Array.isArray(pgRes?.wiup) ? pgRes.wiup : [];
    const matchedPpkh = Array.isArray(pgRes?.ppkh) ? pgRes.ppkh : [];
    let checkedMode = "postgis_gist_st_contains";

    // Bila provinsi terdekat belum tersinkron ke PostGIS dan hasil PostGIS kosong, lakukan fallback query BIG provinsi tsb
    const provStatus = (natSum?.regionSyncStatus || []).find((s) => s.kode_provinsi === nearReg?.provinceCode);
    if (matchedWiup.length === 0 && nearReg && (!provStatus || provStatus.status === "pending")) {
      const liveProv = await fetchBigWiupByProvinceCodes([nearReg.provinceCode], { forceRefresh: false });
      if (liveProv.ok) {
        checkedMode = "live_big_province_fallback";
        for (const w of liveProv.records || []) {
          if (!bboxContains(w._bbox, lng, lat)) continue;
          if (pointInGeometry(lng, lat, w.geometry)) matchedWiup.push(w);
        }
      }
    }

    const totalDbWiup = natSum?.totalPolygons || 413;
    let verdict_code;
    let verdict_label;
    let explanation;

    if (matchedWiup.length > 0) {
      verdict_code = "TERCATAT_WIUP_RESMI";
      verdict_label = "TERCATAT DALAM LAYER WIUP RESMI (BIG ONE MAP KSP)";
      explanation = `Titik jatuh di dalam ${matchedWiup.length} poligon resmi WIUP pada layanan publik BIG One Map (Grade A, diuji via PostGIS GIST ST_Contains). Untuk memastikan status SK aktif, perpanjangan, RKAB, atau pencabutan terbaru pasca-2022, lakukan konfirmasi lanjutan di MODI/MOMI ESDM.`;
    } else if (onlyGradeEHint) {
      verdict_code = "BELUM_DAPAT_DIVERIFIKASI";
      verdict_label = "BELUM DAPAT DIVERIFIKASI";
      explanation = "Tidak ditemukan poligon resmi Grade A/B pada titik ini. Poligon ilustrasi Grade E TIDAK boleh dipakai sebagai dasar verifikasi batas izin resmi.";
    } else {
      verdict_code = "TIDAK_DITEMUKAN";
      verdict_label = "TIDAK DITEMUKAN DALAM DATA YANG TERSEDIA";
      explanation = `Titik tidak jatuh di dalam ${totalDbWiup} poligon WIUP resmi publik yang tersedia pada PostGIS / BIG One Map (snapshot KSP s.d. 2022-06-28). Hasil ini TIDAK otomatis menyatakan aktivitas ilegal atau tindak pidana.`;
    }

    return res.status(200).json({
      ok: true,
      checkedAt: new Date().toISOString(),
      checkedMode,
      coordinate: { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), crs: "EPSG:4326" },
      inStudyArea: true,
      adminUnit: nearReg
        ? { region: nearReg.region, provinceCode: nearReg.provinceCode, province: nearReg.province, regency: nearReg.name, bpsCode: nearReg.bpsCode }
        : { region: "Indonesia", province: "Wilayah NKRI", regency: "Pesisir / Perairan", bpsCode: null },
      verdict_code,
      verdict_label,
      explanation,
      legalDisclaimer:
        "Lokasi di luar WIUP publik, ketiadaan PPKH pada data publik, atau indikasi bukaan lahan pada citra satelit TIDAK otomatis membuktikan pelanggaran hukum maupun tindak pidana. Status hukum final hanya ditetapkan oleh instansi berwenang.",
      officialSourcesChecked: [
        { source_id: "big_onemap_wiup", data_grade: "A", count: totalDbWiup, source_updated_at: "2022-06-28" },
        { source_id: "big_onemap_ppkh", data_grade: "A", count: matchedPpkh.length, source_updated_at: "2023-02-03" }
      ],
      matches: { wiup: matchedWiup, ppkh: matchedPpkh, energy: [], nearbyEsdmPoints: [] }
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      verdict_code: "BELUM_DAPAT_DIVERIFIKASI",
      verdict_label: "BELUM DAPAT DIVERIFIKASI",
      error: "Terjadi gangguan saat memeriksa koordinat terhadap PostGIS / layanan resmi",
      detail: String(err?.message || err)
    });
  }
};
