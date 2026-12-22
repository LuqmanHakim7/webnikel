/**
 * Dataset Perusahaan Pertambangan Nikel — Kabupaten Morowali, Sulawesi Tengah
 * Disusun dari rujukan publik resmi: MODI ESDM, DPMPTSP Sulteng, SK Bupati Morowali,
 * keterbukaan informasi BEI (INCO, NICL, NIC/ASX), dokumen AMDAL, dan Ditjen AHU.
 *
 * Catatan Validitas Spasial:
 * Endpoint GIS internal MOMI ESDM memerlukan token resmi (HTTP 499).
 * Koordinat poligon pada dataset ini merupakan SKETSA ILUSTRATIF yang dijangkarkan
 * pada koordinat geografis desa/kecamatan referensi dan diskalakan proporsional
 * terhadap luas hektare izin. Selalu verifikasi batas kadastral resmi di momi.minerba.esdm.go.id.
 */

window.MOROWALI_META = {
  wilayah: "Kabupaten Morowali, Sulawesi Tengah",
  komoditas: "Nikel (Saprolit, Limonit & DMP)",
  pembaruan: "Desember 2026",
  catatanEsdm:
    "Data IUP & kepemilikan dikompilasi dari rujukan publik ESDM/MODI, DPMPTSP Sulteng, BEI, dan laporan terbuka. Poligon merupakan sketsa ilustratif berbasis koordinat desa & luas (ha), bukan batas kadastral resmi MOMI.",
  sumberResmi: [
    {
      nama: "MODI ESDM",
      url: "https://modi.esdm.go.id",
      desc: "Minerba One Data Indonesia — profil perusahaan, status SK IUP, & direktori pemegang izin"
    },
    {
      nama: "MOMI Minerba ESDM",
      url: "https://momi.minerba.esdm.go.id",
      desc: "Minerba One Map Indonesia — peta spasial WIUP resmi (endpoint GIS memerlukan login/token)"
    },
    {
      nama: "Geoportal ESDM",
      url: "https://geoportal.esdm.go.id",
      desc: "Simpul jaringan data geospasial sumber daya mineral & geologi Kementerian ESDM"
    },
    {
      nama: "Ditjen AHU Kemenkumham",
      url: "https://ahu.go.id",
      desc: "Verifikasi resmi akta pendirian, direksi, komisaris, & pemilik manfaat (beneficial ownership)"
    },
    {
      nama: "APNI — IUP Nikel",
      url: "https://iupnikel.apni.or.id",
      desc: "Direktori dan sebaran data IUP nikel oleh Asosiasi Penambang Nikel Indonesia"
    }
  ]
};

window.MOROWALI_LANDMARKS = [
  {
    id: "imip",
    nama: "Kawasan Industri PT IMIP (Morowali)",
    kategori: "Kawasan Hilirisasi & Smelter",
    lokasi: "Desa Fatufia & Labota, Kec. Bahodopi",
    deskripsi:
      "Indonesia Morowali Industrial Park — kawasan industri pengolahan nikel terintegrasi (patungan Bintangdelapan Group & Tsingshan Group) yang menyerap pasokan bijih nikel dari berbagai IUP di Morowali dan sekitarnya.",
    center: [-2.8255, 122.1595],
    polygon: [
      [-2.806, 122.143],
      [-2.809, 122.164],
      [-2.826, 122.172],
      [-2.845, 122.167],
      [-2.847, 122.150],
      [-2.829, 122.140]
    ]
  }
];

window.MOROWALI_COMPANIES = [
  {
    id: "vale-bahodopi",
    nama: "PT Vale Indonesia Tbk",
    subJudul: "Blok Bahodopi (Blok 2 & 3 · IGP Morowali)",
    singkatan: "INCO",
    warna: "#0F766E",
    kecamatan: "Bahodopi & Bungku Timur",
    kecamatanList: ["Bahodopi", "Bungku Timur"],
    lokasiLengkap: "Kec. Bahodopi & Kec. Bungku Timur, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Jakarta (Sequis Tower) · Proyek IGP Morowali",
    komoditas: "Nikel Laterit",
    jenisIzin: "IUPK",
    statusOperasi: "IUPK Operasi Produksi",
    statusTag: "iupk",
    statusCnc: "Aktif / IUPK Nasional",
    totalLuasHa: 22699,
    center: [-2.765, 122.025],
    daftarIup: [
      {
        blok: "Blok Bahodopi (Blok 2 & 3)",
        nomorSk: "IUPK Perpanjangan KK (Terbit 3 Mei 2024)",
        kodeWiup: "Eks Kontrak Karya 1968",
        tahap: "IUPK Operasi Produksi",
        penerbit: "Kementerian Investasi/BKPM atas rekomendasi Kementerian ESDM",
        luasHa: 22699,
        masaBerlaku: "3 Mei 2024 – 28 Des 2035",
        letak: "Perbatasan Kec. Bahodopi & Kec. Bungku Timur (hulu area IGP Morowali)",
        kawasan: "Sebagian kawasan hutan (PPKH) & APL",
        polygon: [
          [-2.685, 121.955],
          [-2.695, 122.035],
          [-2.742, 122.078],
          [-2.805, 122.088],
          [-2.838, 122.045],
          [-2.835, 121.972],
          [-2.775, 121.930],
          [-2.718, 121.930]
        ]
      }
    ],
    kepemilikanPublik: true,
    labelKepemilikan: "Tercatat Publik (BEI: INCO)",
    pemilik: [
      { nama: "MIND ID (BUMN Holding Pertambangan)", porsi: 34.0, peran: "Pemegang Saham Pengendali" },
      { nama: "Vale Canada Limited (VCL)", porsi: 33.88, peran: "Pemegang Saham Utama" },
      { nama: "Sumitomo Metal Mining Co., Ltd. (SMM)", porsi: 11.48, peran: "Pemegang Saham Strategis" },
      { nama: "Publik / Masyarakat (BEI: INCO)", porsi: 20.64, peran: "Saham Publik" }
    ],
    catatanManajemen: "Proyek smelter terintegrasi dijalankan melalui entitas PT Bahodopi Nickel Smelting Indonesia (BNSI).",
    catatan: "Total konsesi IUPK nasional PT Vale adalah 118.017 ha (Sorowako 70.566 ha, Bahodopi/Morowali 22.699 ha, Pomalaa 24.752 ha).",
    sumber: ["Keterbukaan Informasi BEI (INCO)", "Kementerian ESDM (2024)", "Laporan Tahunan PT Vale Indonesia"],
    modiQuery: "Vale Indonesia"
  },
  {
    id: "bintangdelapan-mineral",
    nama: "PT Bintangdelapan Mineral",
    subJudul: "BDM · Bintangdelapan Group",
    singkatan: "BDM",
    warna: "#0369A1",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Fatufia, Kec. Bahodopi, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Jakarta · Site Fatufia, Bahodopi",
    komoditas: "Bijih Nikel (DMP)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Aktif / Pemasok Utama IMIP",
    totalLuasHa: 20765,
    center: [-2.852, 122.078],
    daftarIup: [
      {
        blok: "Blok Fatufia / Bahodopi",
        nomorSk: "540.3/SK.001/DESDM/VI/2010",
        kodeWiup: "Referensi arsip DESDM Morowali (sebagian arsip menulis IV/2010)",
        tahap: "IUP Operasi Produksi",
        penerbit: "Bupati / Dinas ESDM Kab. Morowali",
        luasHa: 20765,
        masaBerlaku: "Terverifikasi pada arsip perizinan DESDM / MODI",
        letak: "Desa Fatufia & pedalaman Kec. Bahodopi (berbatasan barat PT IMIP)",
        kawasan: "Area hutan produksi & penyangga industri Bahodopi",
        polygon: [
          [-2.785, 122.045],
          [-2.790, 122.132],
          [-2.835, 122.142],
          [-2.905, 122.142],
          [-2.922, 122.088],
          [-2.905, 122.012],
          [-2.838, 122.005]
        ]
      }
    ],
    kepemilikanPublik: true,
    labelKepemilikan: "Tercatat Publik (Rujukan Ditjen AHU)",
    pemilik: [
      { nama: "PT Panca Metta", porsi: 35.0, peran: "Pemegang Saham Korporasi" },
      { nama: "PT Meltapratama Perkasa", porsi: 35.0, peran: "Pemegang Saham Korporasi" },
      { nama: "Halim Mina", porsi: 20.0, peran: "Pemegang Saham Individu" },
      { nama: "Hamid Mina", porsi: 10.0, peran: "Pemegang Saham Individu / Eks Dirut" }
    ],
    catatanManajemen: "Afiliasi Bintangdelapan Group — salah satu pendiri kawasan industri PT IMIP bersama Tsingshan Group.",
    catatan: "Beberapa laporan publik mencatat luas konsesi berkisar antara 20.765 ha hingga 21.659 ha sebelum/sesudah penyesuaian batas.",
    sumber: ["Ditjen AHU Kemenkumham (rujukan publik)", "Arsip DESDM Morowali", "Teramine / Bintangdelapan"],
    modiQuery: "Bintangdelapan Mineral"
  },
  {
    id: "hengjaya-mineralindo",
    nama: "PT Hengjaya Mineralindo",
    subJudul: "Hengjaya Mine · Nickel Industries Ltd",
    singkatan: "HJM",
    warna: "#7C3AED",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir", "Bahodopi"],
    lokasiLengkap: "Blok Tangofa & Bete-Bete, Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Jakarta · Site Tangofa, Morowali",
    komoditas: "Nikel (Limonit & Saprolit)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Aktif (CnC)",
    totalLuasHa: 5983,
    center: [-2.952, 122.198],
    daftarIup: [
      {
        blok: "Blok Tangofa & Bete-Bete",
        nomorSk: "540.3/SK.001/DESDM/VI/2011",
        kodeWiup: "Penciutan: 540/345/IUP-OP-PENCIUTAN/DPMPTSP/2020",
        tahap: "IUP Operasi Produksi",
        penerbit: "DESDM Morowali / DPMPTSP Prov. Sulteng",
        luasHa: 5983,
        masaBerlaku: "Lisensi 20 tahun sejak 2012 (opsi perpanjangan 10 tahun)",
        letak: "Desa Tangofa & Bete-Bete, Kec. Bungku Pesisir",
        kawasan: "Wilayah tambang pesisir timur-selatan Morowali",
        polygon: [
          [-2.912, 122.162],
          [-2.922, 122.238],
          [-2.968, 122.242],
          [-2.994, 122.212],
          [-2.982, 122.155],
          [-2.942, 122.148]
        ]
      }
    ],
    kepemilikanPublik: true,
    labelKepemilikan: "Tercatat Publik (ASX: NIC / Laporan Resmi)",
    pemilik: [
      { nama: "Nickel Industries Limited (ASX: NIC)", porsi: 80.0, peran: "Pemegang Saham Mayoritas" },
      { nama: "Keluarga Wijoyo (Mitra Lokal)", porsi: 20.0, peran: "Pemegang Saham Minoritas" }
    ],
    catatanManajemen: "PT United Tractors Tbk (UNTR) juga tercatat memegang saham minoritas strategis di induk perusahaan Nickel Industries Limited.",
    catatan: "Pemasok utama bijih nikel kadar tinggi dan limonit (melalui slurry pipeline) ke kawasan industri PT IMIP.",
    sumber: ["hengjaya.co.id", "Laporan United Tractors / ASX: NIC", "DPMPTSP Prov. Sulteng"],
    modiQuery: "Hengjaya Mineralindo"
  },
  {
    id: "oti-eya-abadi",
    nama: "PT Oti Eya Abadi",
    subJudul: "OEA · PMDN Nikel Bahodopi",
    singkatan: "OEA",
    warna: "#D97706",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Lele, Dampala & Siumbatu (site office), Kec. Bahodopi, Kab. Morowali",
    kantorPusat: "Palu / Site Siumbatu, Bahodopi",
    komoditas: "Nikel Logam",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Aktif (SK Gubernur Sulteng)",
    totalLuasHa: 3339.2,
    center: [-2.778, 122.104],
    daftarIup: [
      {
        blok: "Blok Lele – Dampala – Siumbatu",
        nomorSk: "540/364/IUP-OP/DPMPTSP/2018",
        kodeWiup: "Peningkatan Eksplorasi → OP",
        tahap: "IUP Operasi Produksi",
        penerbit: "Gubernur Sulawesi Tengah / DPMPTSP Sulteng",
        luasHa: 3339.2,
        masaBerlaku: "15 Mei 2018 – 14 Mei 2038",
        letak: "Desa Lele, Desa Dampala & Desa Siumbatu, Kec. Bahodopi",
        kawasan: "Wilayah lingkar tambang Bahodopi utara",
        polygon: [
          [-2.748, 122.078],
          [-2.752, 122.126],
          [-2.785, 122.138],
          [-2.808, 122.118],
          [-2.804, 122.072],
          [-2.772, 122.066]
        ]
      }
    ],
    kepemilikanPublik: true,
    labelKepemilikan: "Tercatat di Arsip SK IUP / Akta Publik",
    pemilik: [
      { nama: "Ahmad Haji Ali, SE", porsi: 38.89, peran: "Pemegang Saham (tercatat Rp 87,5 jt)" },
      { nama: "Hj. Ir. Nilam Sari Lawira", porsi: 38.89, peran: "Pemegang Saham (tercatat Rp 87,5 jt)" },
      { nama: "Syarifudin", porsi: 11.11, peran: "Pemegang Saham (tercatat Rp 25 jt)" },
      { nama: "Alwi Masyhur", porsi: 11.11, peran: "Pemegang Saham (tercatat Rp 25 jt)" }
    ],
    catatanManajemen: "Direktur tercatat dalam arsip SK/dokumen publik: Ferry Anwar. Persentase dihitung proporsional dari nilai saham pendirian yang dipublikasikan.",
    catatan: "Cek perubahan akta pemegang saham terbaru melalui Ditjen AHU Kemenkumham atau MODI ESDM.",
    sumber: ["Arsip SK Gubernur Sulteng 540/364/2018", "Dokumen AMDAL PT OEA", "Teramine"],
    modiQuery: "Oti Eya Abadi"
  },
  {
    id: "mulai-dari-indonesia",
    nama: "PT Mulai Dari Indonesia",
    subJudul: "IUP Operasi Produksi · Morowali",
    singkatan: "MDI",
    warna: "#DC2626",
    kecamatan: "Bahodopi & Bungku Pesisir",
    kecamatanList: ["Bahodopi", "Bungku Pesisir"],
    lokasiLengkap: "Perbatasan Kec. Bahodopi & Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Belum dipublikasikan terbuka",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Catatan Evaluasi ESDM)",
    statusTag: "evaluasi",
    statusCnc: "Tercatat Evaluasi / Penghentian Sementara",
    totalLuasHa: 3147,
    center: [-2.912, 122.105],
    daftarIup: [
      {
        blok: "Blok Perbatasan Bahodopi – Bungku Pesisir",
        nomorSk: "Terdaftar di MODI/Teramine (No. SK tidak ditampilkan terbuka)",
        kodeWiup: "Cek MODI ESDM",
        tahap: "IUP Operasi Produksi",
        penerbit: "Pemerintah Daerah / Pusat (ESDM)",
        luasHa: 3147,
        masaBerlaku: "Verifikasi keaktifan RKAB di MODI ESDM",
        letak: "Perbatasan Kec. Bahodopi & Kec. Bungku Pesisir",
        kawasan: "Pedalaman selatan Bahodopi",
        polygon: [
          [-2.885, 122.075],
          [-2.890, 122.132],
          [-2.922, 122.142],
          [-2.942, 122.105],
          [-2.930, 122.068]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Belum dipublikasikan secara terbuka", porsi: null, peran: "Akses resmi via AHU Kemenkumham / MODI ESDM" }
    ],
    catatanManajemen: "Data susunan pemegang saham dan direksi tidak tersedia bebas di publik.",
    catatan: "Sempat masuk dalam daftar entitas IUP Sulawesi Tengah yang menerima sanksi penghentian sementara administratif terkait pemenuhan jaminan reklamasi & pascatambang.",
    sumber: ["Teramine Registry", "Pemberitaan ANTARA Sulteng (evaluasi ESDM)"],
    modiQuery: "Mulai Dari Indonesia"
  },
  {
    id: "oddell-indonesia",
    nama: "PT Oddell Indonesia",
    subJudul: "IUP OP · Morowali (Irisan Morowali Utara)",
    singkatan: "ODI",
    warna: "#0891B2",
    kecamatan: "Bungku Tengah",
    kecamatanList: ["Bungku Tengah"],
    lokasiLengkap: "Kab. Morowali (irisan historis wilayah administratif Morowali Utara)",
    kantorPusat: "Swasta Nasional (PT)",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Tercatat CnC (Arsip Morowali)",
    totalLuasHa: 3050,
    center: [-2.605, 121.915],
    daftarIup: [
      {
        blok: "Blok Konsesi Oddell",
        nomorSk: "540.3/SK.020/DESDM/IV/2010",
        kodeWiup: "Arsip SK Bupati Morowali",
        tahap: "IUP Operasi Produksi",
        penerbit: "Bupati / DESDM Kab. Morowali",
        luasHa: 3050,
        masaBerlaku: "Verifikasi perpanjangan di MODI ESDM",
        letak: "Bagian utara/barat Kab. Morowali (sekitar batas Kec. Lembo, Morowali Utara)",
        kawasan: "Perbukitan barat Bungku – batas Morowali Utara",
        polygon: [
          [-2.575, 121.885],
          [-2.580, 121.945],
          [-2.625, 121.948],
          [-2.635, 121.898],
          [-2.612, 121.878]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Badan Usaha Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi akta via Ditjen AHU Kemenkumham" }
    ],
    catatanManajemen: "SK awal diterbitkan sebelum pemekaran Kabupaten Morowali Utara (2013); sebagian referensi lokasi kini bersinggungan dengan Kec. Lembo/Lemboraya.",
    catatan: "Selalu verifikasi kode wilayah kabupaten terkini di portal MODI/MOMI ESDM.",
    sumber: ["tambang.id / Arsip SK Bupati Morowali", "Teramine"],
    modiQuery: "Oddell Indonesia"
  },
  {
    id: "bumi-morowali-utama",
    nama: "PT Bumi Morowali Utama",
    subJudul: "BMU · Site Laroenai",
    singkatan: "BMU",
    warna: "#059669",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir"],
    lokasiLengkap: "Desa Laroenai, Kec. Bungku Pesisir, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Soho @Podomoro City, Jakarta Barat",
    komoditas: "Bijih Nikel Laterit",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Tercatat CnC (s.d. Okt 2026)",
    totalLuasHa: 1963,
    center: [-3.048, 122.238],
    daftarIup: [
      {
        blok: "Blok Laroenai",
        nomorSk: "540.3/SK.004/DESDM/X/2011",
        kodeWiup: "Arsip MinerbaOne / DESDM Morowali",
        tahap: "IUP Operasi Produksi",
        penerbit: "Bupati / DESDM Kab. Morowali",
        luasHa: 1963,
        masaBerlaku: "Tercatat s.d. Oktober 2026 (cek perpanjangan)",
        letak: "Desa Laroenai, Kec. Bungku Pesisir",
        kawasan: "Pesisir & perbukitan selatan Morowali",
        polygon: [
          [-3.028, 122.212],
          [-3.030, 122.265],
          [-3.065, 122.266],
          [-3.071, 122.220],
          [-3.050, 122.208]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Perseroan Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi pemegang saham via AHU / MODI" }
    ],
    catatanManajemen: "Kantor pusat tercatat di Soho @Podomoro City, Jakarta Barat. Informasi pemegang saham perorangan/korporasi bersifat tertutup.",
    catatan: "Karena masa berlaku tercatat hingga Oktober 2026, konfirmasi status perpanjangan IUP & RKAB terbaru di MODI ESDM.",
    sumber: ["bumimorowaliutama.com", "tambang.id (Arsip DESDM)", "Teramine"],
    modiQuery: "Bumi Morowali Utama"
  },
  {
    id: "graha-mining-utama",
    nama: "PT Graha Mining Utama",
    subJudul: "GMU · Site Siumbatu",
    singkatan: "GMU",
    warna: "#EA580C",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Siumbatu, Kec. Bahodopi, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Jakarta / Site Siumbatu, Bahodopi",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Sorotan Lingkungan/DAS)",
    statusTag: "evaluasi",
    statusCnc: "Aktif · Catatan Pengawasan DAS",
    totalLuasHa: 1102,
    center: [-2.785, 122.142],
    daftarIup: [
      {
        blok: "Blok Siumbatu",
        nomorSk: "252/1/IUP/PMDN/2022",
        kodeWiup: "Terbit 2 Februari 2022",
        tahap: "IUP Operasi Produksi",
        penerbit: "Menteri ESDM / BKPM (PMDN)",
        luasHa: 1102,
        masaBerlaku: "2 Feb 2022 – Juni 2032",
        letak: "Desa Siumbatu, Kec. Bahodopi",
        kawasan: "Daerah Aliran Sungai (DAS) Bahodopi",
        polygon: [
          [-2.768, 122.125],
          [-2.771, 122.156],
          [-2.796, 122.159],
          [-2.803, 122.132],
          [-2.784, 122.122]
        ]
      }
    ],
    kepemilikanPublik: true,
    labelKepemilikan: "Tercatat di Laporan Investigasi Publik",
    pemilik: [
      { nama: "PT Riz Pratama Indonesia (RPI)", porsi: 80.0, peran: "Pemegang Saham Mayoritas" },
      { nama: "PT Mineral Bumi Nusantara (MBN)", porsi: 20.0, peran: "Pemegang Saham Minoritas" }
    ],
    catatanManajemen: "Pengurus tercatat dalam laporan publik: Muhammad Fakhri Fadhlurrahman (Direktur) & Moh Anugrah Pratama (Komisaris).",
    catatan: "Basis data Teramine juga mencatat agregasi 2 IUP seluas ±1.727 ha. Sempat disorot terkait kepatuhan AMDAL dan rehabilitasi DAS.",
    sumber: ["Kepmen ESDM 252/1/IUP/PMDN/2022", "ANTARA / Validnews", "Jaring.id", "Teramine"],
    modiQuery: "Graha Mining Utama"
  },
  {
    id: "teknik-alum-service",
    nama: "PT Teknik Alum Service",
    subJudul: "TAS · Site Buleleng & Torete",
    singkatan: "TAS",
    warna: "#4F46E5",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir"],
    lokasiLengkap: "Desa Buleleng & Desa Torete, Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Jakarta / Site Buleleng – Torete",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Tercatat di Arsip DESDM / WIUP",
    totalLuasHa: 1301,
    center: [-3.012, 122.192],
    daftarIup: [
      {
        blok: "Blok Buleleng – Torete",
        nomorSk: "540.6/SK.001/DESDM/V/2009",
        kodeWiup: "3472062122014105",
        tahap: "IUP Operasi Produksi",
        penerbit: "Bupati / DESDM Kab. Morowali",
        luasHa: 1301,
        masaBerlaku: "Verifikasi perpanjangan & RKAB di MODI ESDM",
        letak: "Desa Buleleng & Desa Torete, Kec. Bungku Pesisir",
        kawasan: "Koridor nikel Bungku Pesisir tengah",
        polygon: [
          [-2.995, 122.172],
          [-2.998, 122.212],
          [-3.025, 122.214],
          [-3.030, 122.178],
          [-3.012, 122.169]
        ]
      }
    ],
    kepemilikanPublik: true,
    labelKepemilikan: "Riwayat Afiliasi Publik (Perlu Update AHU)",
    pemilik: [
      { nama: "Afiliasi historis: Far East Mining Ltd / China Bearing", porsi: null, peran: "Catatan Akuisisi Korporasi" },
      { nama: "Manajemen lokal historis: Agam Tirto Buwono", porsi: null, peran: "Direktur (arsip awal)" }
    ],
    catatanManajemen: "Struktur kepemilikan terkini perlu dikonfirmasi ulang di Ditjen AHU Kemenkumham karena riwayat akuisisi lintas negara.",
    catatan: "Salah satu pemegang IUP awal (2009) di pesisir selatan Morowali.",
    sumber: ["tambang.id (Kode WIUP 3472062122014105)", "Arsip Tambang.co.id"],
    modiQuery: "Teknik Alum Service"
  },
  {
    id: "ang-and-fang-brother",
    nama: "PT Ang and Fang Brother",
    subJudul: "AFB · Multi-Blok Site Lalampu",
    singkatan: "AFB",
    warna: "#BE185D",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Lalampu, Kec. Bahodopi, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Jl. Boulevard Jasper 1 No. 4 Panakkukang Mas, Makassar",
    komoditas: "Nikel Laterit",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Aktif (CnC & Penyelarasan PMDN 2022)",
    totalLuasHa: 775,
    center: [-2.796, 122.092],
    daftarIup: [
      {
        blok: "Blok Utama Lalampu (Konsolidasi PMDN)",
        nomorSk: "352/1/IUP/PMDN/2022",
        kodeWiup: "Eks SK 540.3/SK.003/DESDM/VI/2012",
        tahap: "IUP Operasi Produksi",
        penerbit: "BKPM / Kementerian ESDM (PMDN)",
        luasHa: 576,
        masaBerlaku: "Berlaku s.d. April 2032",
        letak: "Desa Lalampu bagian barat, Kec. Bahodopi",
        kawasan: "Bukit nikel laterit Lalampu",
        polygon: [
          [-2.785, 122.078],
          [-2.787, 122.104],
          [-2.805, 122.105],
          [-2.807, 122.080]
        ]
      },
      {
        blok: "Blok Lalampu Selatan (Historis DESDM)",
        nomorSk: "540.3/SK.002 & SK.004/DESDM/2012",
        kodeWiup: "Arsip multi-blok CnC",
        tahap: "IUP Operasi Produksi",
        penerbit: "Bupati / DESDM Kab. Morowali",
        luasHa: 199,
        masaBerlaku: "Terkonsolidasi / cek status di MODI",
        letak: "Desa Lalampu bagian timur-selatan, Kec. Bahodopi",
        kawasan: "Koridor akses pantai Lalampu",
        polygon: [
          [-2.791, 122.108],
          [-2.793, 122.121],
          [-2.806, 122.122],
          [-2.805, 122.109]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Manajemen Publik / Saham via AHU",
    pemilik: [
      { nama: "Ir. Lukmanto Lawy", porsi: null, peran: "Direktur Utama (dokumen AMDAL)" },
      { nama: "Nicolas Hamdani", porsi: null, peran: "Manager Site Lalampu" },
      { nama: "Komposisi pemegang saham privat", porsi: null, peran: "Verifikasi via Ditjen AHU Kemenkumham" }
    ],
    catatanManajemen: "Kantor pusat tercatat di Makassar, Sulawesi Selatan (Panakkukang Mas & Jl. Pangeran Diponegoro).",
    catatan: "Beberapa dokumen arsip mencatat blok-blok terpisah (199 ha, 185 ha, 576 ha, 153 ha); total luas aktif terindeks ±775 ha.",
    sumber: ["SK PMDN 352/1/IUP/PMDN/2022", "Dokumen AMDAL & Unhas", "Teramine / tambang.id"],
    modiQuery: "Ang and Fang Brother"
  },
  {
    id: "raihan-catur-putra",
    nama: "PT Raihan Catur Putra",
    subJudul: "RCP · Site Torete",
    singkatan: "RCP",
    warna: "#B45309",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir"],
    lokasiLengkap: "Desa Torete, Kec. Bungku Pesisir, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Belum dipublikasikan terbuka",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Catatan Konflik Agraria)",
    statusTag: "evaluasi",
    statusCnc: "Tercatat CnC · Kawasan HPT",
    totalLuasHa: 688,
    center: [-3.012, 122.242],
    daftarIup: [
      {
        blok: "Blok Torete",
        nomorSk: "540/679/IUP-OP/DPMPTSP/2018",
        kodeWiup: "SK Gubernur Prov. Sulteng",
        tahap: "IUP Operasi Produksi",
        penerbit: "Gubernur Sulawesi Tengah / DPMPTSP Sulteng",
        luasHa: 688,
        masaBerlaku: "Verifikasi perpanjangan & RKAB di MODI ESDM",
        letak: "Desa Torete, Kec. Bungku Pesisir",
        kawasan: "Hutan Produksi Terbatas (HPT)",
        polygon: [
          [-2.999, 122.226],
          [-3.001, 122.256],
          [-3.025, 122.255],
          [-3.024, 122.228]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Belum dipublikasikan secara terbuka", porsi: null, peran: "Verifikasi resmi via AHU Kemenkumham / MODI" }
    ],
    catatanManajemen: "Data pemilik manfaat (beneficial owner) perlu diakses melalui Ditjen AHU atau laporan resmi Minerba.",
    catatan: "Tercatat pernah mengalami dinamika sosial/agraria terkait pembebasan lahan perkebunan masyarakat di Desa Torete.",
    sumber: ["SK Gubernur Sulteng 540/679/2018", "tambang.id", "Liputan media lokal Morowali"],
    modiQuery: "Raihan Catur Putra"
  },
  {
    id: "labota-bahodopi-sorajai",
    nama: "PT Labota Bahodopi Sorajai",
    subJudul: "LBS · Site Labota",
    singkatan: "LBS",
    warna: "#0D9488",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Labota, Kec. Bahodopi, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "APL Tower, Jakarta Barat (alamat registrasi)",
    komoditas: "Nikel (DMP)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Tercatat SK DPMPTSP Sulteng",
    totalLuasHa: 608,
    center: [-2.858, 122.155],
    daftarIup: [
      {
        blok: "Blok Labota",
        nomorSk: "540/680/IUP-OP/DPMPTSP/2018",
        kodeWiup: "SK DPMPTSP Prov. Sulteng",
        tahap: "IUP Operasi Produksi",
        penerbit: "DPMPTSP Provinsi Sulawesi Tengah",
        luasHa: 608,
        masaBerlaku: "Verifikasi keaktifan RKAB di MODI ESDM",
        letak: "Desa Labota, Kec. Bahodopi (berdekatan dengan kawasan IMIP)",
        kawasan: "Wilayah pesisir/perbukitan Labota",
        polygon: [
          [-2.847, 122.142],
          [-2.848, 122.168],
          [-2.869, 122.169],
          [-2.868, 122.144]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Belum dipublikasikan secara terbuka", porsi: null, peran: "Verifikasi resmi via AHU Kemenkumham / MODI" }
    ],
    catatanManajemen: "Kantor registrasi/perwakilan tercatat di APL Tower, Jakarta Barat.",
    catatan: "Berada dekat koridor industri Labota, Kecamatan Bahodopi.",
    sumber: ["FWI / Arsip SK 540/680/DPMPTSP/2018", "Teramine", "CompaniesHouse ID"],
    modiQuery: "Labota Bahodopi Sorajai"
  },
  {
    id: "industri-tambang-utama",
    nama: "PT Industri Tambang Utama",
    subJudul: "ITU · IUP Operasi Produksi",
    singkatan: "ITU",
    warna: "#9333EA",
    kecamatan: "Bungku Tengah",
    kecamatanList: ["Bungku Tengah"],
    lokasiLengkap: "Kab. Morowali, Sulawesi Tengah (lokasi spesifik sesuai SK DESDM)",
    kantorPusat: "Belum dipublikasikan terbuka",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Riwayat Sengketa/Tumpang Tindih)",
    statusTag: "evaluasi",
    statusCnc: "Perlu Verifikasi Hukum & PTUN",
    totalLuasHa: 507,
    center: [-2.685, 121.995],
    daftarIup: [
      {
        blok: "Blok Konsesi Morowali",
        nomorSk: "541/SK.002/DESDM/IX/2012",
        kodeWiup: "Arsip DESDM Kab. Morowali",
        tahap: "IUP Operasi Produksi",
        penerbit: "Bupati / DESDM Kab. Morowali",
        luasHa: 507,
        masaBerlaku: "Verifikasi status akhir pasca-PTUN di MODI",
        letak: "Wilayah Kab. Morowali (sketsa jangkar ilustratif)",
        kawasan: "Area tumpang tindih historis perizinan",
        polygon: [
          [-2.674, 121.984],
          [-2.675, 122.008],
          [-2.695, 122.007],
          [-2.694, 121.984]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Belum dipublikasikan secara terbuka", porsi: null, peran: "Verifikasi resmi via AHU Kemenkumham / MODI" }
    ],
    catatanManajemen: "Tercatat dalam catatan administrasi ESDM & pemberitaan nikel.co.id pernah menjadi objek sengketa/peninjauan hukum perizinan (PTUN) akibat tumpang tindih lahan.",
    catatan: "Wajib lakukan pengecekan ulang status aktif di MODI ESDM sebelum digunakan sebagai rujukan transaksi.",
    sumber: ["SK Bupati Morowali 541/SK.002/DESDM/IX/2012", "Nikel.co.id", "Teramine"],
    modiQuery: "Industri Tambang Utama"
  },
  {
    id: "bima-cakra-perkasa",
    nama: "PT Bima Cakra Perkasa Mineralindo",
    subJudul: "BCPM · Site Laroenai",
    singkatan: "BCPM",
    warna: "#2563EB",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir"],
    lokasiLengkap: "Desa Laroenai & Desa Buleleng, Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Jakarta · Site Laroenai (dilengkapi TUKS)",
    komoditas: "Nikel (DMP)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Aktif (PMDN)",
    totalLuasHa: 199,
    center: [-3.046, 122.275],
    daftarIup: [
      {
        blok: "Blok Laroenai – Buleleng",
        nomorSk: "540.3/SK.007/DESDM/XI/2013",
        kodeWiup: "Dilengkapi Terminal Khusus (TUKS)",
        tahap: "IUP Operasi Produksi",
        penerbit: "Bupati / DESDM Kab. Morowali",
        luasHa: 199,
        masaBerlaku: "Verifikasi masa berlaku & RKAB di MODI ESDM",
        letak: "Desa Laroenai & Desa Buleleng, Kec. Bungku Pesisir",
        kawasan: "Pesisir & dermaga TUKS Laroenai",
        polygon: [
          [-3.038, 122.268],
          [-3.039, 122.284],
          [-3.053, 122.283],
          [-3.052, 122.268]
        ]
      }
    ],
    kepemilikanPublik: true,
    labelKepemilikan: "Afiliasi Grup Tercatat Publik",
    pemilik: [
      { nama: "Afiliasi Tata Bara Utama Group / MAA Group", porsi: null, peran: "Kelompok Bisnis (catatan publik)" },
      { nama: "Rincian saham akta privat", porsi: null, peran: "Verifikasi via Ditjen AHU Kemenkumham" }
    ],
    catatanManajemen: "Memiliki fasilitas Terminal Khusus (TUKS) untuk pengapalan bijih nikel di wilayah pesisir Laroenai.",
    catatan: "Cek komposisi saham persis di Ditjen AHU Kemenkumham.",
    sumber: ["Arsip DESDM Morowali", "Teramine", "TUKSTersus / Posoline"],
    modiQuery: "Bima Cakra Perkasa Mineralindo"
  },
  {
    id: "pam-mineral",
    nama: "PT PAM Mineral Tbk",
    subJudul: "NICL · Site Buleleng & Laroenai",
    singkatan: "NICL",
    warna: "#16A34A",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir"],
    lokasiLengkap: "Desa Buleleng & Desa Laroenai, Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Jakarta Selatan (Emiten BEI: NICL)",
    komoditas: "Bijih Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Aktif (Emiten Publik BEI)",
    totalLuasHa: 198,
    center: [-3.029, 122.248],
    daftarIup: [
      {
        blok: "Blok BCL, Raisa, Kartini, Tiara & Syahrini",
        nomorSk: "540.3/SK.004/DESDM/II/2012",
        kodeWiup: "MW-058",
        tahap: "IUP Operasi Produksi",
        penerbit: "Bupati Morowali (17 Februari 2012)",
        luasHa: 198,
        masaBerlaku: "Teregistrasi aktif di MODI & laporan BEI",
        letak: "Desa Buleleng & Desa Laroenai, Kec. Bungku Pesisir",
        kawasan: "Konsesi pesisir selatan Bungku Pesisir",
        polygon: [
          [-3.022, 122.241],
          [-3.023, 122.256],
          [-3.036, 122.255],
          [-3.036, 122.241]
        ]
      }
    ],
    kepemilikanPublik: true,
    labelKepemilikan: "Tercatat Publik (BEI: NICL)",
    pemilik: [
      { nama: "PT Pam Metallindo", porsi: 45.0, peran: "Pemegang Saham Pengendali (~42,2%–47,6%)" },
      { nama: "PT Artha Perdana", porsi: 34.3, peran: "Pemegang Saham Korporasi (estimasi sisa)" },
      { nama: "Publik / Masyarakat (BEI: NICL)", porsi: 20.7, peran: "Saham Publik" }
    ],
    catatanManajemen: "Selain Site Morowali (198 ha), PT PAM Mineral Tbk juga mengoperasikan IUP nikel di Konawe Utara, Sulawesi Tenggara. Cek laporan bulanan BEI untuk persentase terbaru.",
    catatan: "Persentase PT Artha Perdana ditampilkan sebagai perkiraan selisih dari laporan publik berkala — verifikasi di idx.co.id.",
    sumber: ["pammineral.co.id", "Keterbukaan Informasi BEI (NICL)", "Nikel.co.id"],
    modiQuery: "PAM Mineral"
  },
  {
    id: "mineral-morowali-indonesia",
    nama: "PT Mineral Morowali Indonesia",
    subJudul: "MMI · Site Bahoruru & Sakita",
    singkatan: "MMI",
    warna: "#475569",
    kecamatan: "Bungku Tengah",
    kecamatanList: ["Bungku Tengah"],
    lokasiLengkap: "Desa Bahoruru & Desa Sakita, Kec. Bungku Tengah (kantor: Jl. Abdul Razak, Marsaoleh)",
    kantorPusat: "Jl. Abdul Razak, Marsaoleh, Bungku Tengah, Morowali",
    komoditas: "Nikel (pengikut: Fe, Co, Cr)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    statusCnc: "Tercatat CnC (Area APL)",
    totalLuasHa: 154,
    center: [-2.558, 121.958],
    daftarIup: [
      {
        blok: "Blok Bahoruru – Sakita",
        nomorSk: "Arsip IUP OP Bungku Tengah (cek No. SK di MODI)",
        kodeWiup: "Cek MODI ESDM",
        tahap: "IUP Operasi Produksi",
        penerbit: "Pemerintah Kab. Morowali / ESDM",
        luasHa: 154,
        masaBerlaku: "Verifikasi status aktif di MODI ESDM",
        letak: "Desa Bahoruru & Desa Sakita, Kec. Bungku Tengah",
        kawasan: "Areal Penggunaan Lain (APL)",
        polygon: [
          [-2.551, 121.951],
          [-2.552, 121.965],
          [-2.564, 121.964],
          [-2.564, 121.952]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Entitas Swasta Lokal (Tertutup)", porsi: null, peran: "Verifikasi resmi via AHU Kemenkumham / MODI" }
    ],
    catatanManajemen: "Kantor administrasi tercatat di Kelurahan Marsaoleh, ibu kota Kabupaten Morowali.",
    catatan: "Merupakan salah satu IUP nikel skala kecil yang berada di dekat ibu kota kabupaten (Bungku Tengah).",
    sumber: ["tambang.id (MinerbaOne archive)", "Arsip dokumen lokal Bungku Tengah"],
    modiQuery: "Mineral Morowali Indonesia"
  }
];
