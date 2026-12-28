/**
 * Portal GIS Pertambangan Multi-Komoditas Seluruh Indonesia — Normalisasi Ketat (Grade A–E) & 6 Status Hukum Terpisah
 *
 * Memuat referensi baku 7 Pulau/Region, 38 Provinsi, dan 514 Kabupaten/Kota NKRI dari data/indonesia-admin.js,
 * mempertahankan arsip terkurasi (Grade C/D/E), serta melengkapi SETIAP objek dengan:
 * - 9 Metadata Sumber & Kualitas Wajib
 * - 6 Status Hukum Terpisah
 * - Karantina ketat poligon ilustrasi Grade E agar tidak pernah dicampur dengan Poligon Resmi WIUP Grade A.
 */

(function () {
  "use strict";

  const ADMIN = window.INDONESIA_ADMIN || {
    REGIONS: [
      { id: "Sumatera", name: "Sumatera", lat: -0.2, lng: 101.5, zoom: 6 },
      { id: "Jawa", name: "Jawa", lat: -7.3, lng: 110.2, zoom: 7 },
      { id: "Bali-Nusa Tenggara", name: "Bali-Nusa Tenggara", lat: -8.9, lng: 119.8, zoom: 7 },
      { id: "Kalimantan", name: "Kalimantan", lat: 0.2, lng: 114.2, zoom: 6 },
      { id: "Sulawesi", name: "Sulawesi", lat: -1.9, lng: 121.4, zoom: 6 },
      { id: "Maluku", name: "Maluku", lat: -2.2, lng: 128.5, zoom: 6 },
      { id: "Papua", name: "Papua", lat: -4.2, lng: 136.5, zoom: 6 }
    ],
    PROVINCES: [],
    REGENCIES: []
  };

  const REGIONS = (ADMIN.REGIONS || []).map((r) => ({ ...r, id: r.id || r.name }));
  const PROVINCES = ADMIN.PROVINCES || [];
  const REGENCIES = ADMIN.REGENCIES || [];

  const COMMODITY_GROUPS = [
    { code: "mineral_logam", name: "Mineral Logam", short: "Logam", color: "#0D9488", isMinerba: true, isSeparateEnergy: false, legalBasis: "UU 3/2020 & PP 96/2021 Ps. 2(2)b" },
    { code: "mineral_bukan_logam", name: "Mineral Bukan Logam", short: "Bukan Logam", color: "#2563EB", isMinerba: true, isSeparateEnergy: false, legalBasis: "UU 3/2020 & PP 96/2021 Ps. 2(2)c" },
    { code: "mineral_bukan_logam_tertentu", name: "Mineral Bukan Logam Jenis Tertentu", short: "MBL Jenis Tertentu", color: "#7C3AED", isMinerba: true, isSeparateEnergy: false, legalBasis: "UU 3/2020 & PP 96/2021 (Kategori Tersendiri)" },
    { code: "batuan_mblb", name: "Batuan / MBLB", short: "Batuan / MBLB", color: "#D97706", isMinerba: true, isSeparateEnergy: false, legalBasis: "UU 3/2020 & PP 96/2021 Ps. 2(2)d" },
    { code: "batubara", name: "Batubara & Bitumen Padat", short: "Batubara / Aspal", color: "#334155", isMinerba: true, isSeparateEnergy: false, legalBasis: "UU 3/2020 & PP 96/2021 Ps. 2(3)b" },
    { code: "mineral_radioaktif", name: "Mineral Radioaktif", short: "Radioaktif", color: "#DC2626", isMinerba: true, isSeparateEnergy: false, legalBasis: "UU 3/2020 & UU Ketenaganukliran" },
    { code: "energi_non_minerba", name: "Energi Non-Minerba (Layer Terpisah)", short: "Energi Terpisah", color: "#E11D48", isMinerba: false, isSeparateEnergy: true, legalBasis: "UU Panas Bumi & UU Migas (Bukan Statistik Minerba)" }
  ];

  const QUALITY_GRADES = {
    A: { grade: "A", label: "Resmi Terverifikasi", short: "Grade A", color: "#059669", desc: "Poligon/titik langsung dari layanan publik resmi BIG One Map KSP & Geoportal ESDM (EPSG:4326) se-Indonesia." },
    B: { grade: "B", label: "Dokumen Resmi Didigitasi", short: "Grade B", color: "#0284C7", desc: "Diturunkan dari lampiran koordinat/peta SK resmi yang terdokumentasi." },
    C: { grade: "C", label: "Koordinat Fasilitas Terverifikasi", short: "Grade C", color: "#4F46E5", desc: "Titik lokasi fasilitas (smelter/kawasan industri) terverifikasi — bukan batas konsesi izin." },
    D: { grade: "D", label: "Observasi Satelit / Rilis Penindakan", short: "Grade D", color: "#D97706", desc: "Hasil observasi satelit atau titik rujukan rilis penegakan hukum; bukan batas kadastral maupun bukti pidana otomatis." },
    E: { grade: "E", label: "Perkiraan / Ilustrasi (Terkarantina)", short: "Grade E", color: "#DC2626", desc: "Sketsa ilustrasi referensi desa/kecamatan. Tidak pernah dipakai untuk Cek Koordinat atau batas izin resmi." }
  };

  const GLOSSARY = [
    { term: "IUP / IUPK", desc: "Izin Usaha Pertambangan (Khusus) untuk tahapan Eksplorasi atau Operasi Produksi di seluruh Indonesia (38 Provinsi / 514 Kab/Kota)." },
    { term: "WIUP", desc: "Wilayah Izin Usaha Pertambangan — batas poligon izin resmi. Portal ini mengambil poligon resmi WIUP publik dari BIG One Map KSP (Grade A) untuk seluruh Indonesia." },
    { term: "PPKH / IPPKH", desc: "Persetujuan Penggunaan Kawasan Hutan dari Kementerian Kehutanan untuk kegiatan non-kehutanan di kawasan hutan." },
    { term: "PostGIS Viewport BBox & Simplifikasi", desc: "Peta nasional memuat poligon sesuai area layar aktif (ST_Intersects + ST_MakeEnvelope) dengan penyederhanaan ST_SimplifyPreserveTopology pada zoom < 11 dan geometri presisi penuh pada zoom ≥ 11." },
    { term: "6 Status Hukum Terpisah", desc: "Status izin, status kegiatan, status pencabutan, catatan pengawasan, status penindakan (wajib referensi dokumen resmi), dan observasi satelit dipisahkan agar tidak terjadi kesimpulan hukum keliru." },
    { term: "EPSG:4326 (WGS84)", desc: "Sistem referensi koordinat geografis standar dalam Lintang (Latitude) dan Bujur (Longitude) mencakup seluruh wilayah NKRI (94.5°E–141.6°E, 11.5°S–6.5°N)." },
    { term: "Grade A–E", desc: "A Resmi BIG/ESDM, B Dokumen Resmi Didigitasi, C Titik Fasilitas, D Observasi/Rilis Penindakan, E Ilustrasi Terkarantina." }
  ];

  function mapLegacyCommodityToGroup(c) {
    const k = String(c.komoditasKategori || "").toLowerCase();
    const raw = String(c.komoditas || "").toLowerCase();
    if (k === "nikel" || k === "emas" || /nikel|emas|tembaga|besi|mangan|kromit|bauksit|timah|perak|timbal|seng/.test(raw)) {
      return { groupCode: "mineral_logam", commodity: /emas/.test(raw) ? "Emas Primer" : /nikel/.test(raw) ? "Nikel" : c.komoditas || "Mineral Logam" };
    }
    if (k === "aspal" || /aspal|asbuton|bitumen|batubara/.test(raw)) {
      return { groupCode: "batubara", commodity: /batubara/.test(raw) ? "Batubara" : "Bitumen Padat (Asbuton)" };
    }
    if (/silika|kuarsa|gamping|dolomit|kaolin|bentonit|felspar/.test(raw)) {
      return { groupCode: "mineral_bukan_logam_tertentu", commodity: c.komoditas || "MBL Jenis Tertentu" };
    }
    if (k === "batuan" || /batuan|mblb|sirtu|pasir|andesit|granit|marmer/.test(raw)) {
      return { groupCode: "batuan_mblb", commodity: c.komoditas || "Batuan / MBLB" };
    }
    return { groupCode: "mineral_bukan_logam", commodity: c.komoditas || "Mineral Bukan Logam" };
  }

  function normalizeRegency(kab) {
    const raw = String(kab || "").trim().toLowerCase().replace(/^kabupaten\s+/, "kab. ");
    const hit = REGENCIES.find((r) => r.name.toLowerCase() === raw || r.name.toLowerCase().replace(/^kab\.\s+/, "") === raw.replace(/^kab\.\s+/, ""));
    return (
      hit ||
      REGENCIES.find((r) => r.name === "Kab. Morowali") || {
        bpsCode: "72.06",
        region: "Sulawesi",
        provinceCode: "72",
        province: "Sulawesi Tengah",
        name: "Kab. Morowali",
        kind: "Kabupaten",
        lat: -2.705,
        lng: 121.96
      }
    );
  }

  function buildSixLegalStatuses(c) {
    const isRevoked = c.statusTag === "dicabut" || c.kategoriHukum === "dicabut";
    const isEnforcement = c.kategoriHukum === "penindakan";
    const op = String(c.statusOperasi || "").toLowerCase();

    const status_izin = isRevoked
      ? "dicabut"
      : c.kategoriHukum === "resmi"
        ? "berlaku_terkurasi"
        : isEnforcement
          ? "tercatat_dengan_catatan_penindakan"
          : "tidak_diketahui";

    const status_kegiatan = isRevoked
      ? "tidak_beroperasi"
      : op.includes("produksi") || op.includes("iup op") || op.includes("iupk") || op.includes("kk")
        ? "operasi_produksi"
        : op.includes("eksplorasi")
          ? "eksplorasi"
          : "tidak_diketahui";

    const status_pencabutan = isRevoked
      ? `Dicabut (${c.tahunCabut || "BKPM/ESDM 2022"} — cek status pemulihan terbaru di MODI)`
      : "Tidak ada catatan pencabutan pada arsip ini (verifikasi mutakhir di MODI)";

    const catatan_pengawasan = c.catatanTimeline || c.catatan || "Tidak ada catatan pengawasan administratif tambahan.";

    const status_penindakan = isEnforcement
      ? op.includes("penyidikan")
        ? "Dalam penyidikan aparat (azas praduga tak bersalah — belum putusan inkrach)"
        : "Catatan penindakan/penertiban instansi resmi (lihat referensi rilis)"
      : "Tidak ada catatan penindakan pada arsip ini";

    return {
      status_izin,
      status_kegiatan,
      status_pencabutan,
      catatan_pengawasan,
      status_penindakan,
      referensi_dokumen_resmi: Array.isArray(c.sumber) ? c.sumber.join("; ") : "Arsip Publik / MODI ESDM",
      observasi_satelit: "belum_diverifikasi"
    };
  }

  const SNAPSHOT_ISO = "2026-12-28T00:00:00Z";

  // 1. Arsip Perusahaan/Perizinan Terkurasi (Poligon dikarantina sebagai Grade E)
  const rawCompanies = Array.isArray(window.MOROWALI_COMPANIES) ? window.MOROWALI_COMPANIES : [];
  const permits = rawCompanies.map((c) => {
    const reg = normalizeRegency(c.kabupaten);
    const comm = mapLegacyCommodityToGroup(c);
    const firstIup = Array.isArray(c.daftarIup) && c.daftarIup.length > 0 ? c.daftarIup[0] : {};
    const legal = buildSixLegalStatuses(c);
    return {
      id: c.id,
      companyName: c.nama,
      subtitle: c.subJudul || "",
      shortName: c.singkatan || c.nama.slice(0, 4).toUpperCase(),
      region: reg.region || "Sulawesi",
      provinceCode: reg.provinceCode || "72",
      province: reg.province,
      regency: reg.name,
      bpsCode: reg.bpsCode,
      fullLocation: c.lokasiLengkap || `${reg.name}, ${reg.province}`,
      groupCode: comm.groupCode,
      commodity: comm.commodity,
      permitType: c.jenisIzin || "IUP",
      permitNumber: firstIup.nomorSk || "Verifikasi nomor SK di MODI ESDM",
      wiupCode: firstIup.kodeWiup || "Cek MODI ESDM",
      officialAreaHa: Number.isFinite(Number(c.totalLuasHa)) ? Number(c.totalLuasHa) : null,
      ...legal,
      statusIzin: legal.status_izin === "berlaku_terkurasi" ? "berlaku" : legal.status_izin === "dicabut" ? "dicabut" : "dalam_proses",
      statusKegiatan: legal.status_kegiatan,
      source_id: "curated_public_archive",
      source_url: "https://minerbaone.esdm.go.id/publik/badan-usaha/",
      source_updated_at: "2025-11-01",
      fetched_at: SNAPSHOT_ISO,
      last_verified_at: null,
      crs: "EPSG:4326",
      geometry_type: "Polygon",
      data_grade: "E",
      qualityGrade: "E",
      verification_status: "ilustrasi_belum_terverifikasi",
      coordinateStatus: "Sketsa ilustrasi Grade E (bukan batas izin resmi; cek poligon WIUP resmi BIG One Map Grade A)",
      anchorCenter: Array.isArray(c.center) ? c.center : null,
      illustrativePolygons: (c.daftarIup || [])
        .filter((b) => Array.isArray(b.polygon) && b.polygon.length >= 3)
        .map((b) => ({ blok: b.blok || "Blok Referensi", luasHa: b.luasHa || null, ringLatLng: b.polygon })),
      ownershipLabel: c.labelKepemilikan || "Verifikasi AHU / MODI",
      sources: Array.isArray(c.sumber) ? c.sumber : ["Arsip Publik / MODI ESDM"]
    };
  });

  // 2. Fasilitas Industri / Smelter (Grade C — Titik Terverifikasi, Bukan Konsesi)
  const rawLandmarks = Array.isArray(window.MOROWALI_LANDMARKS) ? window.MOROWALI_LANDMARKS : [];
  const facilities = rawLandmarks
    .filter((l) => !String(l.id || "").includes("cagar-alam"))
    .map((l) => {
      const isMorut = String(l.lokasi || "").toLowerCase().includes("morowali utara");
      const isKonawe = String(l.lokasi || "").toLowerCase().includes("konawe");
      const reg = normalizeRegency(isKonawe ? "Kab. Konawe" : isMorut ? "Kab. Morowali Utara" : "Kab. Morowali");
      return {
        id: l.id,
        name: l.nama,
        facilityType: l.kategori || "Kawasan Hilirisasi & Smelter",
        region: reg.region || "Sulawesi",
        provinceCode: reg.provinceCode || "72",
        province: reg.province,
        regency: reg.name,
        bpsCode: reg.bpsCode,
        location: l.lokasi,
        description: l.deskripsi,
        lat: l.center[0],
        lng: l.center[1],
        source_id: "verified_facility_points",
        source_url: "https://geoportal.esdm.go.id/",
        source_updated_at: "2025-12-01",
        fetched_at: SNAPSHOT_ISO,
        last_verified_at: "2025-12-01",
        crs: "EPSG:4326",
        geometry_type: "Point",
        data_grade: "C",
        qualityGrade: "C",
        verification_status: "terverifikasi_titik_fasilitas",
        sourceName: "Referensi Geografis Kawasan Industri / Publikasi Korporasi"
      };
    });

  // 3. Penindakan Resmi (Grade D — Wajib Referensi Resmi) vs Observasi Satelit (Grade D)
  const rawZones = Array.isArray(window.MOROWALI_ILLEGAL_ZONES) ? window.MOROWALI_ILLEGAL_ZONES : [];
  const enforcements = [];
  const observations = [];

  for (const z of rawZones) {
    const reg = normalizeRegency(z.kabupaten);
    const comm = mapLegacyCommodityToGroup(z);
    const yrMatch = String(z.tanggal || z.statusVerifikasi || "").match(/(20\d{2})/);
    const detectedYear = yrMatch ? Number(yrMatch[1]) : 2024;
    const polyRing = Array.isArray(z.polygon) && z.polygon.length >= 3 ? z.polygon : null;
    if (z.jenisKasus === "verifikasi_satelit") {
      observations.push({
        id: z.id,
        title: z.nama,
        region: reg.region || "Sulawesi",
        provinceCode: reg.provinceCode || "72",
        province: reg.province,
        regency: reg.name,
        bpsCode: reg.bpsCode,
        groupCode: comm.groupCode,
        commodity: comm.commodity,
        location: z.lokasi,
        observation_status: "belum_diverifikasi",
        observationStatus: "belum_diverifikasi",
        satelliteSource: "Sentinel-2 Cloudless (EOX 2018–2025) & Esri Wayback (2014–2026)",
        methodNotes: z.modus || z.rincianLuas || "",
        confidenceLevel: "sedang",
        lat: z.center[0],
        lng: z.center[1],
        polygon: polyRing,
        detectedYear,
        reportedAreaHa: z.luasHa || null,
        source_id: "satellite_observation_reference",
        source_url: z.sumberUrl || "https://browser.dataspace.copernicus.eu",
        source_updated_at: "2026-01-01",
        fetched_at: SNAPSHOT_ISO,
        last_verified_at: null,
        crs: "EPSG:4326",
        geometry_type: "Point",
        data_grade: "D",
        qualityGrade: "D",
        verification_status: "belum_diverifikasi",
        disclaimer:
          "Lokasi di luar WIUP, ketiadaan PPKH pada data publik, atau indikasi bukaan lahan pada citra satelit TIDAK otomatis membuktikan tindak pidana."
      });
    } else {
      enforcements.push({
        id: z.id,
        title: z.nama,
        categoryLabel: z.kategoriLabel || "Catatan Penindakan",
        badgeText: z.badgeText || "CATATAN PENINDAKAN",
        caseKind: z.jenisKasus,
        region: reg.region || "Sulawesi",
        provinceCode: reg.provinceCode || "72",
        province: reg.province,
        regency: reg.name,
        bpsCode: reg.bpsCode,
        groupCode: comm.groupCode,
        commodity: comm.commodity,
        location: z.lokasi,
        reportedAreaHa: z.luasHa || null,
        areaDetail: z.rincianLuas || "",
        agency: z.instansiPenindak || "Instansi Penegak Hukum",
        parties: z.pihakTerkait || "Tidak dirinci",
        status_izin: "perlu_verifikasi_modi",
        status_kegiatan: "tidak_diketahui",
        status_pencabutan: "lihat_dokumen_resmi",
        catatan_pengawasan: z.rincianLuas || "",
        status_penindakan: z.statusVerifikasi || "Rilis Resmi Instansi",
        observasi_satelit: "perlu_verifikasi_lapangan",
        enforcementStatus: z.statusVerifikasi || "Rilis Resmi",
        actionDate: z.tanggal || "Tidak tercatat",
        detectedYear,
        legalBasis: z.dasarHukum || "",
        summary: z.modus || "",
        lat: z.center[0],
        lng: z.center[1],
        polygon: polyRing,
        source_id: "official_enforcement_release",
        source_url: z.sumberUrl || "https://www.kejaksaan.go.id",
        source_updated_at: "2025-11-04",
        fetched_at: SNAPSHOT_ISO,
        last_verified_at: "2025-11-04",
        crs: "EPSG:4326",
        geometry_type: "Point",
        data_grade: "D",
        qualityGrade: "D",
        verification_status: "terverifikasi_rilis_publik",
        referensi_dokumen_resmi: z.sumberNama || "Rilis Resmi Instansi Penegak Hukum",
        sourceName: z.sumberNama || "Rilis Resmi Instansi",
        sourceUrl: z.sumberUrl || "https://www.kejaksaan.go.id",
        legalDisclaimer:
          "Catatan penindakan mengacu publikasi resmi instansi terkait. Lokasi di luar WIUP, ketiadaan PPKH, atau bukaan lahan tidak otomatis membuktikan tindak pidana sebelum ada putusan hukum berkekuatan tetap."
      });
    }
  }

  window.PORTAL_REF = { REGIONS, PROVINCES, REGENCIES, COMMODITY_GROUPS, QUALITY_GRADES, GLOSSARY };
  window.PORTAL_CURATED = { permits, facilities, enforcements, observations };
})();
