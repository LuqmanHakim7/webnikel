/**
 * Portal GIS Pertambangan Multi-Komoditas — Normalisasi & Klasifikasi Ketat (Grade A–E)
 *
 * Mempertahankan seluruh arsip terkurasi dari data/morowali-data.js & data/sulawesi-extras.js,
 * lalu menormalisasinya ke skema Master Blueprint:
 * - Cakupan penuh 2 Provinsi & 30 Kabupaten/Kota baku (BPS / BIG KSP)
 * - 7 Kelompok Komoditas resmi (UU 3/2020 & PP 96/2021 + Energi Non-Minerba terpisah)
 * - Pemisahan 4 status: Status Izin, Status Kegiatan, Hasil Observasi, & Penegakan Hukum
 * - Pemisahan ketat entitas: Perusahaan/Perizinan (poligon Grade E terkarantina),
 *   Fasilitas Smelter (Grade C titik, bukan konsesi), Penegakan Hukum (Grade D), Observasi Satelit (Grade D)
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
    A: { grade: "A", label: "Resmi Terverifikasi", short: "Grade A", color: "#059669", desc: "Langsung dari API/layanan resmi pemerintah (Geoportal ESDM / BIG KSP) ber-CRS EPSG:4326." },
    B: { grade: "B", label: "Dokumen Resmi Didigitasi", short: "Grade B", color: "#0284C7", desc: "Diturunkan dari lampiran koordinat/peta SK resmi yang terdokumentasi." },
    C: { grade: "C", label: "Koordinat Fasilitas Terverifikasi", short: "Grade C", color: "#4F46E5", desc: "Titik lokasi fasilitas (smelter/kawasan industri) terverifikasi — bukan batas konsesi izin." },
    D: { grade: "D", label: "Observasi Satelit / Rilis Lokasi", short: "Grade D", color: "#D97706", desc: "Hasil observasi citra satelit atau titik rujukan rilis penegakan hukum; bukan batas kadastral/bukti hukum otomatis." },
    E: { grade: "E", label: "Perkiraan / Ilustrasi", short: "Grade E", color: "#DC2626", desc: "Sketsa ilustrasi berjangkar desa/kecamatan. Wajib diberi peringatan & dilarang dianggap batas izin resmi." }
  };

  const GLOSSARY = [
    { term: "IUP", desc: "Izin Usaha Pertambangan yang diberikan untuk melaksanakan tahap eksplorasi atau operasi produksi." },
    { term: "IUPK", desc: "Izin Usaha Pertambangan Khusus pada Wilayah Izin Usaha Pertambangan Khusus (WIUPK)." },
    { term: "WIUP", desc: "Wilayah Izin Usaha Pertambangan — batas poligon kadastral resmi yang tercatat di MOMI ESDM." },
    { term: "Eksplorasi", desc: "Tahap penyelidikan umum, pencarian, dan pembuktian cadangan sebelum penambangan komersial." },
    { term: "Operasi Produksi", desc: "Tahap penambangan, pengolahan/pemurnian, pengangkutan, dan penjualan setelah syarat teknis & lingkungan lengkap." },
    { term: "Poligon", desc: "Bidang tertutup pada peta yang menunjukkan batas area (mis. kabupaten atau konsesi izin)." },
    { term: "EPSG:4326 (WGS84)", desc: "Standar koordinat global berbasis Lintang (Latitude) dan Bujur (Longitude)." },
    { term: "Grade A–E", desc: "Tingkat akurasi spasial: A Resmi, B Dokumen Didigitasi, C Titik Fasilitas, D Observasi Satelit, E Ilustrasi." }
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

  function mapPermitStatus(c) {
    if (c.statusTag === "dicabut" || c.kategoriHukum === "dicabut") return "dicabut";
    if (c.kategoriHukum === "resmi") return "berlaku";
    if (c.kategoriHukum === "penindakan") return "dalam_proses";
    return "tidak_diketahui";
  }

  function mapActivityStatus(c) {
    const op = String(c.statusOperasi || "").toLowerCase();
    if (c.statusTag === "dicabut") return "tidak_beroperasi";
    if (op.includes("produksi") || op.includes("iup op") || op.includes("iupk") || op.includes("kk")) return "operasi_produksi";
    if (op.includes("eksplorasi")) return "eksplorasi";
    if (op.includes("konstruksi")) return "konstruksi";
    return "tidak_diketahui";
  }

  function mapEnforcementStatus(c) {
    if (c.statusTag === "dicabut") return "IUP Dicabut (BKPM / ESDM 2022)";
    if (c.kategoriHukum === "penindakan") {
      if (String(c.statusOperasi || "").toLowerCase().includes("penyidikan")) return "Dalam Penyidikan (Azas Praduga Tak Bersalah)";
      return "Catatan Penindakan Instansi Resmi (Satgas PKH / Gakkum)";
    }
    return "Tidak ada catatan penegakan hukum pada arsip ini";
  }

  // 1. Normalisasi Perusahaan & Perizinan (seluruh sketsa poligon dikarantina sebagai Grade E)
  const rawCompanies = Array.isArray(window.MOROWALI_COMPANIES) ? window.MOROWALI_COMPANIES : [];
  const permits = rawCompanies.map((c) => {
    const reg = normalizeRegency(c.kabupaten);
    const comm = mapLegacyCommodityToGroup(c);
    const firstIup = Array.isArray(c.daftarIup) && c.daftarIup.length > 0 ? c.daftarIup[0] : {};
    return {
      id: c.id,
      companyName: c.nama,
      subtitle: c.subJudul || "",
      shortName: c.singkatan || c.nama.slice(0, 4).toUpperCase(),
      province: reg.province,
      regency: reg.name,
      bpsCode: reg.bpsCode,
      districtNote: c.kecamatan || "",
      fullLocation: c.lokasiLengkap || `${reg.name}, ${reg.province}`,
      headquarters: c.kantorPusat || "Tidak tercatat",
      groupCode: comm.groupCode,
      commodity: comm.commodity,
      rawCommodity: c.komoditas || comm.commodity,
      permitType: c.jenisIzin || "IUP",
      permitNumber: firstIup.nomorSk || "Belum tersedia (verifikasi di MODI ESDM)",
      wiupCode: firstIup.kodeWiup || "Belum tersedia (cek MODI ESDM)",
      issuingAuthority: firstIup.penerbit || "Kementerian ESDM / Pemda",
      officialAreaHa: Number.isFinite(Number(c.totalLuasHa)) ? Number(c.totalLuasHa) : null,
      issuedYear: c.tahunTerbitIup || null,
      revokedYear: c.tahunCabut || null,
      validityNote: firstIup.masaBerlaku || "Verifikasi masa berlaku di MODI ESDM",
      // 4 STATUS TERPISAH (WAJIB)
      statusIzin: mapPermitStatus(c),
      statusKegiatan: mapActivityStatus(c),
      statusObservasi: "belum_diverifikasi",
      statusPenegakanHukum: mapEnforcementStatus(c),
      // METADATA SPASIAL JUJUR (GRADE E — BUKAN BATAS RESMI)
      qualityGrade: "E",
      boundaryVerified: false,
      coordinateStatus: "Poligon batas izin resmi WIUP belum tersedia / belum terverifikasi (MOMI memerlukan autentikasi)",
      acquisitionMethod: "Sketsa ilustrasi berjangkar desa/kecamatan referensi publik (Bukan batas kadastral WIUP)",
      crs: "EPSG:4326",
      anchorCenter: Array.isArray(c.center) ? c.center : null,
      illustrativePolygons: (c.daftarIup || [])
        .filter((b) => Array.isArray(b.polygon) && b.polygon.length >= 3)
        .map((b) => ({ blok: b.blok || "Blok Referensi", luasHa: b.luasHa || null, ringLatLng: b.polygon })),
      ownershipPublic: Boolean(c.kepemilikanPublik),
      ownershipLabel: c.labelKepemilikan || "Verifikasi AHU / MODI",
      owners: Array.isArray(c.pemilik) ? c.pemilik : [],
      notes: c.catatan || "",
      timelineNote: c.catatanTimeline || "",
      sources: Array.isArray(c.sumber) ? c.sumber : ["Arsip Publik / MODI ESDM"],
      sourceUpdatedAt: "2025-11-01",
      modiQuery: c.modiQuery || c.nama
    };
  });

  // 2. Normalisasi Fasilitas Industri / Smelter (Grade C — Titik Terverifikasi, Bukan Batas Konsesi)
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
        crs: "EPSG:4326",
        qualityGrade: "C",
        acquisitionMethod: "Koordinat titik fasilitas industri terverifikasi (bukan batas konsesi izin tambang)",
        sourceName: "Referensi Geografis Kawasan Industri / Publikasi Korporasi",
        sourceUpdatedAt: "2025-12-01"
      };
    });

  // 3. Pisahkan Penegakan Hukum (Grade D) vs Observasi Satelit (Grade D)
  const rawZones = Array.isArray(window.MOROWALI_ILLEGAL_ZONES) ? window.MOROWALI_ILLEGAL_ZONES : [];
  const enforcements = [];
  const observations = [];

  for (const z of rawZones) {
    const reg = normalizeRegency(z.kabupaten);
    const comm = mapLegacyCommodityToGroup(z);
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
        observationStatus: "belum_diverifikasi",
        satelliteSource: "Sentinel-2 Cloudless (EOX 2016–2025) & Copernicus STAC",
        methodNotes: z.modus || z.rincianLuas || "",
        confidenceLevel: "sedang",
        lat: z.center[0],
        lng: z.center[1],
        crs: "EPSG:4326",
        qualityGrade: "D",
        disclaimer:
          "Observasi citra satelit hanya menunjukkan indikasi perubahan tutupan lahan dan BUKAN bukti hukum otomatis pelanggaran izin atau tambang ilegal.",
        sourceName: z.sumberNama || "Referensi Observasi Satelit Terbuka",
        sourceUrl: z.sumberUrl || "https://browser.dataspace.copernicus.eu",
        observedPeriod: z.tanggal || "2016–2026"
      });
    } else {
      enforcements.push({
        id: z.id,
        title: z.nama,
        categoryLabel: z.kategoriLabel || "Penegakan Hukum",
        badgeText: z.badgeText || "CATATAN PENEGAKAN",
        caseKind: z.jenisKasus, // "penindakan" | "penyidikan"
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
        enforcementStatus: z.statusVerifikasi || "Rilis Resmi",
        actionDate: z.tanggal || "Tidak tercatat",
        legalBasis: z.dasarHukum || "",
        summary: z.modus || "",
        penaltyNote: z.dendaPotensi || "—",
        lat: z.center[0],
        lng: z.center[1],
        crs: "EPSG:4326",
        qualityGrade: "D",
        acquisitionMethod: "Titik rujukan lokasi desa/kecamatan dari rilis resmi penegakan hukum (bukan poligon kadastral)",
        legalDisclaimer:
          "Bersumber dari rilis resmi aparat/instansi terkait; status hukum final mengacu pada putusan pengadilan berkekuatan hukum tetap (azas praduga tak bersalah).",
        sourceName: z.sumberNama || "Rilis Instansi Resmi",
        sourceUrl: z.sumberUrl || ""
      });
    }
  }

  window.PORTAL_REF = {
    PROVINCES,
    REGENCIES,
    COMMODITY_GROUPS,
    QUALITY_GRADES,
    GLOSSARY
  };

  window.PORTAL_CURATED = {
    permits,
    facilities,
    enforcements,
    observations
  };
})();
