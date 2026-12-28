/**
 * Portal GIS Pertambangan Multi-Komoditas — Normalisasi Ketat (Grade A–E) & 6 Status Hukum Terpisah
 *
 * Mempertahankan seluruh arsip terkurasi dari data/morowali-data.js & data/sulawesi-extras.js,
 * dan melengkapi SETIAP objek dengan:
 * - 9 Metadata Sumber & Kualitas Wajib: source_id, source_url, source_updated_at, fetched_at,
 *   last_verified_at, crs, geometry_type, data_grade, verification_status
 * - 6 Status Hukum Terpisah: status_izin, status_kegiatan, status_pencabutan,
 *   catatan_pengawasan, status_penindakan (wajib referensi resmi), observasi_satelit
 * - Karantina ketat poligon ilustrasi Grade E agar tidak pernah dicampur dengan Poligon Resmi WIUP Grade A.
 */

(function () {
  "use strict";

  const PROVINCES = [
    { bpsCode: "72", name: "Sulawesi Tengah", short: "Sulteng", regencyCount: 13 },
    { bpsCode: "74", name: "Sulawesi Tenggara", short: "Sultra", regencyCount: 17 }
  ];

  const REGENCIES = [
    // Sulawesi Tengah (13)
    { bpsCode: "72.71", province: "Sulawesi Tengah", name: "Kota Palu", kind: "Kota", lat: -0.8917, lng: 119.8707 },
    { bpsCode: "72.01", province: "Sulawesi Tengah", name: "Kab. Banggai", kind: "Kabupaten", lat: -1.0315, lng: 122.7900 },
    { bpsCode: "72.07", province: "Sulawesi Tengah", name: "Kab. Banggai Kepulauan", kind: "Kabupaten", lat: -1.3510, lng: 123.2250 },
    { bpsCode: "72.11", province: "Sulawesi Tengah", name: "Kab. Banggai Laut", kind: "Kabupaten", lat: -1.6180, lng: 123.5120 },
    { bpsCode: "72.05", province: "Sulawesi Tengah", name: "Kab. Buol", kind: "Kabupaten", lat: 0.9850, lng: 121.3550 },
    { bpsCode: "72.03", province: "Sulawesi Tengah", name: "Kab. Donggala", kind: "Kabupaten", lat: -0.4350, lng: 119.7700 },
    { bpsCode: "72.06", province: "Sulawesi Tengah", name: "Kab. Morowali", kind: "Kabupaten", lat: -2.7050, lng: 121.9600 },
    { bpsCode: "72.12", province: "Sulawesi Tengah", name: "Kab. Morowali Utara", kind: "Kabupaten", lat: -1.9650, lng: 121.3450 },
    { bpsCode: "72.08", province: "Sulawesi Tengah", name: "Kab. Parigi Moutong", kind: "Kabupaten", lat: 0.0450, lng: 120.2350 },
    { bpsCode: "72.02", province: "Sulawesi Tengah", name: "Kab. Poso", kind: "Kabupaten", lat: -1.6550, lng: 120.5950 },
    { bpsCode: "72.10", province: "Sulawesi Tengah", name: "Kab. Sigi", kind: "Kabupaten", lat: -1.3350, lng: 119.9950 },
    { bpsCode: "72.09", province: "Sulawesi Tengah", name: "Kab. Tojo Una-Una", kind: "Kabupaten", lat: -1.1650, lng: 121.6250 },
    { bpsCode: "72.04", province: "Sulawesi Tengah", name: "Kab. Tolitoli", kind: "Kabupaten", lat: 0.9350, lng: 120.8250 },
    // Sulawesi Tenggara (17)
    { bpsCode: "74.71", province: "Sulawesi Tenggara", name: "Kota Kendari", kind: "Kota", lat: -3.9985, lng: 122.5130 },
    { bpsCode: "74.72", province: "Sulawesi Tenggara", name: "Kota Baubau", kind: "Kota", lat: -5.4633, lng: 122.6022 },
    { bpsCode: "74.06", province: "Sulawesi Tenggara", name: "Kab. Bombana", kind: "Kabupaten", lat: -4.8350, lng: 121.8250 },
    { bpsCode: "74.04", province: "Sulawesi Tenggara", name: "Kab. Buton", kind: "Kabupaten", lat: -5.3150, lng: 122.9250 },
    { bpsCode: "74.15", province: "Sulawesi Tenggara", name: "Kab. Buton Selatan", kind: "Kabupaten", lat: -5.5850, lng: 122.7150 },
    { bpsCode: "74.14", province: "Sulawesi Tenggara", name: "Kab. Buton Tengah", kind: "Kabupaten", lat: -5.3250, lng: 122.4150 },
    { bpsCode: "74.10", province: "Sulawesi Tenggara", name: "Kab. Buton Utara", kind: "Kabupaten", lat: -4.7750, lng: 123.0250 },
    { bpsCode: "74.01", province: "Sulawesi Tenggara", name: "Kab. Kolaka", kind: "Kabupaten", lat: -4.2250, lng: 121.6050 },
    { bpsCode: "74.11", province: "Sulawesi Tenggara", name: "Kab. Kolaka Timur", kind: "Kabupaten", lat: -4.0550, lng: 121.9150 },
    { bpsCode: "74.08", province: "Sulawesi Tenggara", name: "Kab. Kolaka Utara", kind: "Kabupaten", lat: -3.3850, lng: 121.0950 },
    { bpsCode: "74.02", province: "Sulawesi Tenggara", name: "Kab. Konawe", kind: "Kabupaten", lat: -3.8650, lng: 122.1450 },
    { bpsCode: "74.12", province: "Sulawesi Tenggara", name: "Kab. Konawe Kepulauan", kind: "Kabupaten", lat: -4.1150, lng: 123.0850 },
    { bpsCode: "74.05", province: "Sulawesi Tenggara", name: "Kab. Konawe Selatan", kind: "Kabupaten", lat: -4.3250, lng: 122.4550 },
    { bpsCode: "74.09", province: "Sulawesi Tenggara", name: "Kab. Konawe Utara", kind: "Kabupaten", lat: -3.4150, lng: 122.1850 },
    { bpsCode: "74.03", province: "Sulawesi Tenggara", name: "Kab. Muna", kind: "Kabupaten", lat: -4.8650, lng: 122.6350 },
    { bpsCode: "74.13", province: "Sulawesi Tenggara", name: "Kab. Muna Barat", kind: "Kabupaten", lat: -4.8250, lng: 122.4150 },
    { bpsCode: "74.07", province: "Sulawesi Tenggara", name: "Kab. Wakatobi", kind: "Kabupaten", lat: -5.4250, lng: 123.6950 }
  ];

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
    A: { grade: "A", label: "Resmi Terverifikasi", short: "Grade A", color: "#059669", desc: "Poligon/titik langsung dari layanan publik resmi BIG One Map KSP & Geoportal ESDM (EPSG:4326)." },
    B: { grade: "B", label: "Dokumen Resmi Didigitasi", short: "Grade B", color: "#0284C7", desc: "Diturunkan dari lampiran koordinat/peta SK resmi yang terdokumentasi." },
    C: { grade: "C", label: "Koordinat Fasilitas Terverifikasi", short: "Grade C", color: "#4F46E5", desc: "Titik lokasi fasilitas (smelter/kawasan industri) terverifikasi — bukan batas konsesi izin." },
    D: { grade: "D", label: "Observasi Satelit / Rilis Penindakan", short: "Grade D", color: "#D97706", desc: "Hasil observasi satelit atau titik rujukan rilis penegakan hukum; bukan batas kadastral maupun bukti pidana otomatis." },
    E: { grade: "E", label: "Perkiraan / Ilustrasi (Terkarantina)", short: "Grade E", color: "#DC2626", desc: "Sketsa ilustrasi referensi desa/kecamatan. Tidak pernah dipakai untuk Cek Koordinat atau batas izin resmi." }
  };

  const GLOSSARY = [
    { term: "IUP / IUPK", desc: "Izin Usaha Pertambangan (Khusus) untuk tahapan Eksplorasi atau Operasi Produksi." },
    { term: "WIUP", desc: "Wilayah Izin Usaha Pertambangan — batas poligon izin resmi. Portal ini mengambil 413 poligon resmi WIUP publik dari BIG One Map KSP (Grade A)." },
    { term: "PPKH / IPPKH", desc: "Persetujuan Penggunaan Kawasan Hutan dari Kementerian Kehutanan untuk kegiatan non-kehutanan di kawasan hutan." },
    { term: "6 Status Hukum Terpisah", desc: "Status izin, status kegiatan, status pencabutan, catatan pengawasan, status penindakan (wajib referensi dokumen resmi), dan observasi satelit dipisahkan agar tidak terjadi kesimpulan hukum keliru." },
    { term: "EPSG:4326 (WGS84)", desc: "Sistem referensi koordinat geografis standar dalam Lintang (Latitude) dan Bujur (Longitude)." },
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
    return hit || REGENCIES.find((r) => r.name === "Kab. Morowali");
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
      // 6 Status Hukum Terpisah
      ...legal,
      statusIzin: legal.status_izin === "berlaku_terkurasi" ? "berlaku" : legal.status_izin === "dicabut" ? "dicabut" : "dalam_proses",
      statusKegiatan: legal.status_kegiatan,
      // 9 Metadata Sumber & Kualitas Wajib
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
      const reg = isKonawe
        ? REGENCIES.find((r) => r.name === "Kab. Konawe")
        : isMorut
          ? REGENCIES.find((r) => r.name === "Kab. Morowali Utara")
          : REGENCIES.find((r) => r.name === "Kab. Morowali");
      return {
        id: l.id,
        name: l.nama,
        facilityType: l.kategori || "Kawasan Hilirisasi & Smelter",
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
        // 6 Status Hukum Terpisah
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
        // 9 Metadata Sumber & Kualitas Wajib + Referensi Dokumen Resmi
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

  window.PORTAL_REF = { PROVINCES, REGENCIES, COMMODITY_GROUPS, QUALITY_GRADES, GLOSSARY };
  window.PORTAL_CURATED = { permits, facilities, enforcements, observations };
})();
