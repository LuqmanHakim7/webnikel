/**
 * Dataset Perusahaan Pertambangan Nikel & Daftar Penindakan / IUP Tidak Terdaftar
 * Wilayah: Kabupaten Morowali (& irisan perbatasan Morowali Utara), Sulawesi Tengah
 *
 * Sumber rujukan publik terverifikasi:
 * - Kementerian ESDM (MODI / MOMI Minerba One Map Indonesia)
 * - Kementerian Investasi / BKPM (SK Pencabutan IUP 18 Februari 2022)
 * - Satgas Penertiban Kawasan Hutan (Satgas PKH) & Gakkum Kehutanan (Kemenhut, Okt–Nov 2025)
 * - Kejaksaan Agung RI & Kejaksaan Tinggi Sulawesi Tengah (2025–2026)
 * - Polda Sulawesi Tengah (Juli 2024)
 * - Keterbukaan Informasi BEI (INCO, NICL, ASX: NIC) & DPMPTSP Prov. Sulawesi Tengah
 *
 * Catatan Validitas Spasial:
 * Endpoint GIS internal MOMI ESDM memerlukan token resmi (HTTP 499).
 * Seluruh poligon merupakan SKETSA ILUSTRATIF yang dijangkarkan pada koordinat geografis
 * desa/kecamatan referensi dan diskalakan proporsional terhadap luas hektare publik.
 * Selalu verifikasi batas kadastral resmi di momi.minerba.esdm.go.id & modi.esdm.go.id.
 */

window.MOROWALI_META = {
  wilayah: "Kabupaten Morowali & Koridor Perbatasan Sulteng",
  komoditas: "Nikel (Saprolit, Limonit & DMP)",
  pembaruan: "Desember 2026",
  catatanEsdm:
    "Menggabungkan data IUP Resmi (MODI/MOMI, DPMPTSP Sulteng, BEI), IUP Dicabut (BKPM/ESDM 2022), serta kasus Penindakan Tanpa PPKH / Luar IUP / Tanpa RKAB yang dirilis resmi oleh Satgas PKH, Gakkum Kehutanan, Kejaksaan, & Polda Sulteng.",
  sumberResmi: [
    {
      nama: "MOMI Minerba ESDM",
      url: "https://momi.minerba.esdm.go.id/gisportal/home/",
      desc: "Portal WebGIS resmi Kementerian ESDM untuk cek batas kadastral WIUP & tumpang tindih kawasan hutan"
    },
    {
      nama: "MODI ESDM",
      url: "https://modi.esdm.go.id",
      desc: "Minerba One Data Indonesia — cek status aktif/dicabut SK IUP, kode WIUP, & direksi perusahaan"
    },
    {
      nama: "Geoportal ESDM",
      url: "https://geoportal.esdm.go.id",
      desc: "Simpul jaringan data geospasial sumber daya mineral & formasi geologi Kementerian ESDM"
    },
    {
      nama: "Ditjen AHU Kemenkumham",
      url: "https://ahu.go.id",
      desc: "Verifikasi resmi akta pendirian, pemegang saham, & pemilik manfaat (beneficial ownership)"
    },
    {
      nama: "Copernicus Browser (Sentinel-2)",
      url: "https://browser.dataspace.copernicus.eu",
      desc: "Cek citra satelit Sentinel-2 resolusi 10m lintas tanggal (mingguan) untuk deteksi bukaan lahan baru"
    },
    {
      nama: "Esri World Imagery Wayback",
      url: "https://livingatlas.arcgis.com/wayback/",
      desc: "Arsip citra satelit resolusi tinggi historis (2014–2026) untuk membandingkan perubahan lahan sebelum vs sesudah"
    },
    {
      nama: "Global Forest Watch",
      url: "https://www.globalforestwatch.org/map/",
      desc: "Peringatan kehilangan tutupan pohon (GLAD/RADD) berbasis radar untuk menembus awan di Sulawesi"
    },
    {
      nama: "Pengaduan Gakkum Kemenhut",
      url: "https://pengaduan.gakkumlhk.go.id",
      desc: "Saluran resmi pelaporan masyarakat atas indikasi tambang ilegal & perambahan kawasan hutan"
    },
    {
      nama: "APNI — IUP Nikel",
      url: "https://iupnikel.apni.or.id",
      desc: "Direktori dan sebaran data IUP nikel oleh Asosiasi Penambang Nikel Indonesia"
    }
  ],
  panduanSatelit: [
    {
      langkah: "01",
      judul: "Putar Timeline Tahun (2016–2025 vs Terbaru)",
      deskripsi:
        "Gunakan slider Timeline Tahun di bagian bawah Peta GIS atau pembanding Before/After (Swipe) di tab 'Cek Satelit'. Periksa apakah pada tahun-tahun SEBELUM izin IUP terbit sudah tampak pembukaan lahan cokelat kemerahan/laterit di citra Sentinel-2.",
      indikator: "Ciri visual bukaan tambang: lereng berteras, tanah merah gundul, jalan hauling berkelok, kolam sedimen, & jetty."
    },
    {
      langkah: "02",
      judul: "Tumpangkan (Overlay) Batas IUP Resmi",
      deskripsi:
        "Aktifkan layer 'IUP Resmi (IUPK & IUP OP)' berwarna hijau/biru dan matikan layer lain bila perlu. Amati apakah bukaan tanah merah tersebut berada di DALAM garis izin resmi atau justru melebar ke LUAR poligon izin.",
      indikator: "Waspada jika bukaan berada di area kosong (tanpa poligon), di zona 'IUP Dicabut' (putus-putus abu), atau di kawasan hutan lindung/HPT."
    },
    {
      langkah: "03",
      judul: "Uji Titik Koordinat & Ukur Luas",
      deskripsi:
        "Gunakan tombol 'Cek Titik IUP' lalu klik tepat di tengah area tanah terbuka pada peta satelit (atau tempel koordinat Lat, Lng dari Google Maps). Sistem langsung memeriksa apakah titik masuk IUP Resmi, Dicabut, atau Tidak Terdaftar. Gunakan 'Ukur Luas' untuk estimasi hektare bukaan.",
      indikator: "Bila titik berstatus 'Tidak Terdaftar', catat koordinat DD (desimal) & tanggal citra sebagai bukti awal."
    },
    {
      langkah: "04",
      judul: "Validasi Legal & Laporkan ke Instansi Resmi",
      deskripsi:
        "Cocokkan koordinat di MOMI ESDM, status SK & RKAB di MODI ESDM, serta status kawasan hutan (PPKH/IPPKH). Jika tidak memiliki IUP/PPKH/RKAB sah, simpan sebagai 'Temuan Satelit' dan laporkan ke Gakkum Kemenhut, Ditjen Minerba ESDM, atau Satgas PKH.",
      indikator: "Ingat: foto citra satelit adalah indikator awal — status hukum final tetap ditetapkan melalui verifikasi lapangan & dokumen resmi."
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
      [-2.847, 122.15],
      [-2.829, 122.14]
    ]
  },
  {
    id: "cagar-alam-morowali-ref",
    nama: "Zona Penyangga Cagar Alam Morowali (Referensi)",
    kategori: "Kawasan Konservasi Sensitif",
    lokasi: "Perbatasan Kab. Morowali & Morowali Utara",
    deskripsi:
      "Penanda referensi kawasan konservasi Cagar Alam Morowali untuk membantu peninjauan visual terhadap indikasi aktivitas tambang/jetty yang mendekati zona lindung. Bukan batas resmi KLHK.",
    center: [-1.96, 121.55],
    polygon: [
      [-1.85, 121.45],
      [-1.86, 121.66],
      [-2.06, 121.68],
      [-2.08, 121.44]
    ]
  }
];

window.MOROWALI_COMPANIES = [
  // =========================================================================
  // 1. IUP RESMI AKTIF (IUPK & IUP OP)
  // =========================================================================
  {
    id: "vale-bahodopi",
    nama: "PT Vale Indonesia Tbk",
    subJudul: "Blok Bahodopi (Blok 2 & 3 · IGP Morowali)",
    singkatan: "INCO",
    warna: "#0D9488",
    kecamatan: "Bahodopi & Bungku Timur",
    kecamatanList: ["Bahodopi", "Bungku Timur"],
    lokasiLengkap: "Kec. Bahodopi & Kec. Bungku Timur, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Jakarta (Sequis Tower) · Proyek IGP Morowali",
    komoditas: "Nikel Laterit",
    jenisIzin: "IUPK",
    statusOperasi: "IUPK Operasi Produksi",
    statusTag: "iupk",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / IUPK Nasional",
    tahunTerbitIup: 1968,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "Berawal dari Kontrak Karya 1968; diperpanjang menjadi IUPK pada 3 Mei 2024.",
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
          [-2.775, 121.93],
          [-2.718, 121.93]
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
    warna: "#0284C7",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Fatufia, Kec. Bahodopi, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Jakarta · Site Fatufia, Bahodopi",
    komoditas: "Bijih Nikel (DMP)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / Pemasok Utama IMIP",
    tahunTerbitIup: 2010,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK IUP OP terbit Juni 2010 (sudah memiliki izin sebelum citra Sentinel-2 2016).",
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
          [-2.79, 122.132],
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
    warna: "#0369A1",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir", "Bahodopi"],
    lokasiLengkap: "Blok Tangofa & Bete-Bete, Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Jakarta · Site Tangofa, Morowali",
    komoditas: "Nikel (Limonit & Saprolit)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / Aktif (CnC)",
    tahunTerbitIup: 2011,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK IUP OP terbit Juni 2011; penciutan wilayah tahun 2020.",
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
    warna: "#0891B2",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Lele, Dampala & Siumbatu (site office), Kec. Bahodopi, Kab. Morowali",
    kantorPusat: "Palu / Site Siumbatu, Bahodopi",
    komoditas: "Nikel Logam",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / Aktif (SK Gubernur Sulteng)",
    tahunTerbitIup: 2018,
    tahunCabut: null,
    cekTahunPra: 2017,
    catatanTimeline: "SK IUP OP terbit 15 Mei 2018. Cek citra 2016–2017 vs 2019+ untuk memeriksa bukaan lahan sebelum SK terbit.",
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
    id: "oddell-indonesia",
    nama: "PT Oddell Indonesia",
    subJudul: "IUP OP · Morowali (Irisan Morowali Utara)",
    singkatan: "ODI",
    warna: "#0E7490",
    kecamatan: "Bungku Tengah",
    kecamatanList: ["Bungku Tengah"],
    lokasiLengkap: "Kab. Morowali (irisan historis wilayah administratif Morowali Utara)",
    kantorPusat: "Swasta Nasional (PT)",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / Tercatat CnC (Arsip Morowali)",
    tahunTerbitIup: 2010,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK IUP OP terbit April 2010 (pra-pemekaran Morowali Utara 2013).",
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
          [-2.58, 121.945],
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
    id: "teknik-alum-service",
    nama: "PT Teknik Alum Service",
    subJudul: "TAS · Site Buleleng & Torete",
    singkatan: "TAS",
    warna: "#2563EB",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir"],
    lokasiLengkap: "Desa Buleleng & Desa Torete, Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Jakarta / Site Buleleng – Torete",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / Arsip DESDM & WIUP",
    tahunTerbitIup: 2009,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK IUP OP awal terbit Mei 2009 (termasuk IUP nikel tertua di Bungku Pesisir).",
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
          [-3.03, 122.178],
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
    warna: "#059669",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Lalampu, Kec. Bahodopi, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Jl. Boulevard Jasper 1 No. 4 Panakkukang Mas, Makassar",
    komoditas: "Nikel Laterit",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / CnC & Penyelarasan PMDN 2022",
    tahunTerbitIup: 2012,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK awal 2012; konsolidasi izin PMDN tahun 2022.",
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
          [-2.807, 122.08]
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
    id: "labota-bahodopi-sorajai",
    nama: "PT Labota Bahodopi Sorajai",
    subJudul: "LBS · Site Labota",
    singkatan: "LBS",
    warna: "#14B8A6",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Desa Labota, Kec. Bahodopi, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "APL Tower, Jakarta Barat (alamat registrasi)",
    komoditas: "Nikel (DMP)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / SK DPMPTSP Sulteng",
    tahunTerbitIup: 2018,
    tahunCabut: null,
    cekTahunPra: 2017,
    catatanTimeline: "SK IUP OP DPMPTSP terbit 2018. Cek citra 2016–2017 vs 2019+ untuk memeriksa bukaan lahan pra-SK.",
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
    kategoriHukum: "resmi",
    statusCnc: "Resmi / Emiten Publik BEI",
    tahunTerbitIup: 2012,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK IUP OP terbit Februari 2012 (Bupati Morowali).",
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
    warna: "#1D4ED8",
    kecamatan: "Bungku Tengah",
    kecamatanList: ["Bungku Tengah"],
    lokasiLengkap: "Desa Bahoruru & Desa Sakita, Kec. Bungku Tengah (kantor: Jl. Abdul Razak, Marsaoleh)",
    kantorPusat: "Jl. Abdul Razak, Marsaoleh, Bungku Tengah, Morowali",
    komoditas: "Nikel (pengikut: Fe, Co, Cr)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP Operasi Produksi",
    statusTag: "aktif",
    kategoriHukum: "resmi",
    statusCnc: "Resmi / CnC (Area APL)",
    tahunTerbitIup: 2014,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK IUP OP tercatat tahun 2014 di area APL Bungku Tengah.",
    totalLuasHa: 154,
    center: [-2.558, 121.958],
    daftarIup: [
      {
        blok: "Blok Bahoruru – Sakita",
        nomorSk: "188.4.45/KEP.0262/DESDM/2014",
        kodeWiup: "Arsip database CnC Minerba",
        tahap: "IUP Operasi Produksi",
        penerbit: "Pemerintah Kab. Morowali / DESDM",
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
    sumber: ["tambang.id (MinerbaOne / CnC archive)", "Arsip dokumen lokal Bungku Tengah"],
    modiQuery: "Mineral Morowali Indonesia"
  },

  // =========================================================================
  // 2. IUP RESMI DENGAN CATATAN EVALUASI / PENINDAKAN KAWASAN HUTAN
  // =========================================================================
  {
    id: "daya-sumber-mining-indonesia",
    nama: "PT Daya Sumber Mining Indonesia",
    subJudul: "DSMI · Daftar Verifikasi Satgas PKH",
    singkatan: "DSMI",
    warna: "#D97706",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi", "Bungku Timur"],
    lokasiLengkap: "Desa Lele & Desa Dampala, Kec. Bahodopi (irisan Bungku Timur), Kab. Morowali",
    kantorPusat: "Swasta Nasional (PT)",
    komoditas: "Nikel Laterit",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Verifikasi Satgas PKH / PPKH)",
    statusTag: "evaluasi",
    kategoriHukum: "evaluasi",
    statusCnc: "Tercatat CnC · Penertiban Kawasan Hutan (2025)",
    tahunTerbitIup: 2016,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK Gubernur terbit 2016 (eks SK 2012). Masuk verifikasi Satgas PKH 2025 terkait kawasan hutan tanpa PPKH.",
    totalLuasHa: 4187,
    center: [-2.742, 122.058],
    daftarIup: [
      {
        blok: "Blok Lele – Dampala (Historis)",
        nomorSk: "540/406/DESDM-G.ST/2016",
        kodeWiup: "Eks SK 540.3/SK.003/DESDM/VIII/2012",
        tahap: "IUP Operasi Produksi",
        penerbit: "Gubernur Sulawesi Tengah / DESDM Morowali",
        luasHa: 4187,
        masaBerlaku: "Cek status penyesuaian luas & PPKH di MODI ESDM",
        letak: "Desa Lele & Desa Dampala, Kec. Bahodopi (berbatasan Bungku Timur)",
        kawasan: "Sebagian bersinggungan dengan Kawasan Hutan (tanpa PPKH terverifikasi)",
        polygon: [
          [-2.712, 122.032],
          [-2.718, 122.088],
          [-2.762, 122.092],
          [-2.774, 122.044],
          [-2.742, 122.022]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Perseroan Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi resmi via AHU Kemenkumham / MODI" }
    ],
    catatanManajemen: "Masuk dalam daftar verifikasi & penertiban Satuan Tugas Penertiban Kawasan Hutan (Satgas PKH) pada 2025 terkait aktivitas/area tanpa Persetujuan Penggunaan Kawasan Hutan (PPKH).",
    catatan: "Luas ±4.187 ha merujuk dokumen historis awal sebelum potensi penciutan/tumpang tindih. Cek status hukum final & denda di rilis resmi Kejagung/Kemenhut.",
    sumber: ["Rilis Kejaksaan Agung / Satgas PKH (2025)", "JawaPos / Kontan / Nikel.co.id", "Arsip SK 540/406/DESDM-G.ST/2016"],
    modiQuery: "Daya Sumber Mining Indonesia"
  },
  {
    id: "mulai-dari-indonesia",
    nama: "PT Mulai Dari Indonesia",
    subJudul: "MDI · Catatan Evaluasi ESDM",
    singkatan: "MDI",
    warna: "#EA580C",
    kecamatan: "Bahodopi & Bungku Pesisir",
    kecamatanList: ["Bahodopi", "Bungku Pesisir"],
    lokasiLengkap: "Perbatasan Kec. Bahodopi & Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Belum dipublikasikan terbuka",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Catatan Evaluasi ESDM)",
    statusTag: "evaluasi",
    kategoriHukum: "evaluasi",
    statusCnc: "Tercatat Evaluasi / Penghentian Sementara",
    tahunTerbitIup: 2018,
    tahunCabut: null,
    cekTahunPra: 2017,
    catatanTimeline: "Nomor/tahun SK belum terbuka penuh — cek tahun terbit pasti di MODI ESDM dan bandingkan citra 2016–2025.",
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
          [-2.89, 122.132],
          [-2.922, 122.142],
          [-2.942, 122.105],
          [-2.93, 122.068]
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
    id: "bumi-morowali-utama",
    nama: "PT Bumi Morowali Utama",
    subJudul: "BMU · Ditindak Satgas PKH (Nov 2025)",
    singkatan: "BMU",
    warna: "#DC2626",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir"],
    lokasiLengkap: "Desa Laroenai, Kec. Bungku Pesisir, Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Soho @Podomoro City, Jakarta Barat",
    komoditas: "Bijih Nikel Laterit",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Penindakan Satgas PKH — Tanpa PPKH & Luar IUP)",
    statusTag: "evaluasi",
    kategoriHukum: "evaluasi",
    statusCnc: "Tercatat IUP Resmi · 62,15 ha Disegel Satgas PKH (Nov 2025)",
    tahunTerbitIup: 2011,
    tahunCabut: null,
    cekTahunPra: 2024,
    catatanTimeline: "SK IUP OP terbit Okt 2011. Bandingkan citra 2020–2025 di selatan blok Laroenai (zona 15,94 ha luar IUP disegel Satgas PKH Nov 2025).",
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
        masaBerlaku: "Tercatat s.d. Oktober 2026 (cek perpanjangan & sanksi)",
        letak: "Desa Laroenai, Kec. Bungku Pesisir",
        kawasan: "HPT (ditemukan 46,03 ha dalam IUP + 15,94 ha luar IUP tanpa PPKH)",
        polygon: [
          [-3.028, 122.212],
          [-3.03, 122.265],
          [-3.065, 122.266],
          [-3.071, 122.22],
          [-3.05, 122.208]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Perseroan Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi pemegang saham via AHU / MODI" }
    ],
    catatanManajemen: "Pada Okt–Nov 2025, Satgas PKH bersama Gakkum Kehutanan menguasai kembali 62,15 ha bukaan tambang di HPT tanpa PPKH (46,03 ha di dalam IUP & 15,94 ha di luar IUP). Potensi denda administratif Rp 2.350.280.980.761 (~Rp 2,35 T). Kontraktor pengangkut: PT JJA (11 truk) & PT HGI (9 truk).",
    catatan: "Catatan nama: beberapa rilis media menulis 'PT Bumi Morowali Utara', namun lokasi Desa Laroenai/Laroena dan kode BMU merujuk PT Bumi Morowali Utama. Lihat juga layer 'Ilegal / Luar IUP' untuk poligon 15,94 ha di luar IUP.",
    sumber: ["Kejaksaan Agung RI (Nov 2025)", "Gakkum Kemenhut RI (Nov 2025)", "Kemhan RI / IMA-API / MetroTV"],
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
    kategoriHukum: "evaluasi",
    statusCnc: "Aktif · Catatan Pengawasan DAS",
    tahunTerbitIup: 2022,
    tahunCabut: null,
    cekTahunPra: 2021,
    catatanTimeline: "SK PMDN terbit 2 Februari 2022. Geser timeline ke 2019–2021 vs 2022–2025 untuk memeriksa secara visual apakah bukaan lahan sudah tampak sebelum SK PMDN terbit.",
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
    kategoriHukum: "evaluasi",
    statusCnc: "Tercatat CnC · Kawasan HPT",
    tahunTerbitIup: 2018,
    tahunCabut: null,
    cekTahunPra: 2017,
    catatanTimeline: "SK DPMPTSP terbit 2018. Cek citra 2016–2017 vs 2019+ untuk melihat kronologi pembukaan lahan di kawasan HPT Torete.",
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
    id: "industri-tambang-utama",
    nama: "PT Industri Tambang Utama",
    subJudul: "ITU · Riwayat Sengketa / PTUN",
    singkatan: "ITU",
    warna: "#C2410C",
    kecamatan: "Bungku Tengah",
    kecamatanList: ["Bungku Tengah"],
    lokasiLengkap: "Kab. Morowali, Sulawesi Tengah (lokasi spesifik sesuai SK DESDM)",
    kantorPusat: "Belum dipublikasikan terbuka",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Riwayat Sengketa/Tumpang Tindih)",
    statusTag: "evaluasi",
    kategoriHukum: "evaluasi",
    statusCnc: "Perlu Verifikasi Hukum & PTUN",
    tahunTerbitIup: 2012,
    tahunCabut: null,
    cekTahunPra: 2016,
    catatanTimeline: "SK DESDM terbit September 2012; tercatat riwayat sengketa/tumpang tindih lahan.",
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
    subJudul: "BCPM · Site Laroenai (Catatan Gakkum 2025)",
    singkatan: "BCPM",
    warna: "#D97706",
    kecamatan: "Bungku Pesisir",
    kecamatanList: ["Bungku Pesisir"],
    lokasiLengkap: "Desa Laroenai & Desa Buleleng, Kec. Bungku Pesisir, Kab. Morowali",
    kantorPusat: "Jakarta · Site Laroenai (dilengkapi TUKS)",
    komoditas: "Nikel (DMP)",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Catatan Pengamanan Truk Kontraktor)",
    statusTag: "evaluasi",
    kategoriHukum: "evaluasi",
    statusCnc: "Tercatat IUP Resmi · 9 Truk Kontraktor Diamankan (Nov 2025)",
    tahunTerbitIup: 2013,
    tahunCabut: null,
    cekTahunPra: 2023,
    catatanTimeline: "SK DESDM terbit November 2013; cek aktivitas perluasan di pesisir/HPT sekitar 2023–2025 (operasi Gakkum Nov 2025).",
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
        masaBerlaku: "Verifikasi masa berlaku, PPKH & RKAB di MODI ESDM",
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
    catatanManajemen: "Memiliki fasilitas Terminal Khusus (TUKS) di Laroenai. Pada operasi Okt–Nov 2025, Gakkum Kehutanan & Satgas PKH mengamankan 9 truk bermuatan nikel milik kontraktor PT MMP (Mitra Murni Perkasa) terkait aktivitas dari bukaan kawasan hutan tanpa izin.",
    catatan: "Cek perkembangan penyidikan resmi Gakkum Kehutanan & komposisi saham di Ditjen AHU Kemenkumham.",
    sumber: ["Gakkum Kemenhut RI (Nov 2025)", "Kontan.co.id", "Arsip DESDM Morowali"],
    modiQuery: "Bima Cakra Perkasa Mineralindo"
  },
  {
    id: "pt-cocoman",
    nama: "PT Cocoman",
    subJudul: "Perbatasan Morowali Utara · Penyidikan RKAB",
    singkatan: "CCM",
    warna: "#EA580C",
    kecamatan: "Petasia (Morut)",
    kecamatanList: ["Petasia (Morut)"],
    lokasiLengkap: "Desa Korololama / Korololaki, Kec. Petasia, Kab. Morowali Utara (eks Morowali)",
    kantorPusat: "Verifikasi via AHU / MODI",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Penyidikan Kejati Sulteng — Dugaan Tanpa RKAB)",
    statusTag: "evaluasi",
    kategoriHukum: "evaluasi",
    statusCnc: "Tercatat IUP s.d. Sep 2026 · Penyidikan Apr 2026",
    tahunTerbitIup: 2016,
    tahunCabut: null,
    cekTahunPra: 2023,
    catatanTimeline: "SK terbit 2016 (s.d. 15 Sep 2026). Bandingkan citra 2020–2025 di Blok Korololama terkait penyidikan dugaan operasi tanpa RKAB.",
    totalLuasHa: 190,
    center: [-2.012, 121.345],
    daftarIup: [
      {
        blok: "Blok Korololama – Korololaki",
        nomorSk: "540/691/DISESDM-G.ST/2016",
        kodeWiup: "Wilayah Kab. Morowali Utara (pemekaran Morowali)",
        tahap: "IUP Operasi Produksi",
        penerbit: "Gubernur Sulawesi Tengah / Dinas ESDM",
        luasHa: 190,
        masaBerlaku: "Tercatat s.d. 15 September 2026",
        letak: "Desa Korololama / Korololaki, Kec. Petasia, Morowali Utara",
        kawasan: "Wilayah perbatasan historis Morowali – Morowali Utara",
        polygon: [
          [-2.005, 121.338],
          [-2.006, 121.353],
          [-2.019, 121.352],
          [-2.018, 121.338]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Perseroan Swasta (Tertutup)", porsi: null, peran: "Verifikasi resmi via AHU Kemenkumham / MODI" }
    ],
    catatanManajemen: "April 2026: Kejati Sulteng meningkatkan penanganan perkara ke tahap penyidikan terkait dugaan penambangan/pengangkutan ore nikel tanpa RKAB sah. Hak jawab: kuasa hukum PT Cocoman membantah tudingan tambang ilegal & mengklaim tidak beroperasi sambil memproses RKAB.",
    catatan: "Berada di Kab. Morowali Utara (wilayah pemekaran Kabupaten Morowali) sebagai pembanding koridor regional.",
    sumber: ["ANTARA Sulteng (Apr 2026)", "JawaPos / BataraPos (hak jawab)", "tambang.id"],
    modiQuery: "Cocoman"
  },
  {
    id: "gema-ripah-pratama",
    nama: "PT Gema Ripah Pratama",
    subJudul: "GRP · Sorotan BKSDA / Cagar Alam",
    singkatan: "GRP",
    warna: "#D97706",
    kecamatan: "Petasia (Morut)",
    kecamatanList: ["Petasia (Morut)"],
    lokasiLengkap: "Koridor perbatasan Kab. Morowali / Morowali Utara (dekat Cagar Alam Morowali)",
    kantorPusat: "Swasta Nasional (PT)",
    komoditas: "Nikel",
    jenisIzin: "IUP OP",
    statusOperasi: "IUP OP (Sorotan Zona Konservasi)",
    statusTag: "evaluasi",
    kategoriHukum: "evaluasi",
    statusCnc: "Tercatat Arsip · Sorotan BKSDA & JATAM",
    tahunTerbitIup: 2014,
    tahunCabut: null,
    cekTahunPra: 2018,
    catatanTimeline: "Cek citra 2016–2025 di koridor batas Cagar Alam Morowali untuk melihat perubahan tutupan lahan & jetty (verifikasi SK di MODI).",
    totalLuasHa: 145,
    center: [-1.968, 121.425],
    daftarIup: [
      {
        blok: "Blok Perbatasan Cagar Alam",
        nomorSk: "Terdaftar di arsip DESDM/Teramine (verifikasi MODI)",
        kodeWiup: "Cek MODI ESDM",
        tahap: "IUP Operasi Produksi",
        penerbit: "Pemerintah Daerah / ESDM",
        luasHa: 145,
        masaBerlaku: "Verifikasi keaktifan terkini di MODI ESDM",
        letak: "Dekat zona penyangga Cagar Alam Morowali",
        kawasan: "Beririsan/berdekatan dengan kawasan konservasi",
        polygon: [
          [-1.962, 121.418],
          [-1.963, 121.432],
          [-1.974, 121.431],
          [-1.973, 121.418]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU & MODI",
    pemilik: [
      { nama: "Perseroan Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi resmi via AHU Kemenkumham / MODI" }
    ],
    catatanManajemen: "Pernah disorot oleh Balai Konservasi Sumber Daya Alam (BKSDA) dan JATAM terkait aktivitas dan infrastruktur jetty di sekitar zona konservasi Cagar Alam Morowali.",
    catatan: "Poligon bersifat jangkar ilustratif kawasan penyangga (bukan batas resmi KLHK/MOMI).",
    sumber: ["Mongabay Indonesia", "JATAM Sulteng / Hukumonline", "Teramine / tambang.id"],
    modiQuery: "Gema Ripah Pratama"
  },

  // =========================================================================
  // 3. IUP DICABUT / TIDAK BERLAKU (GELOMBANG PENCABUTAN BKPM & ESDM 2022)
  // =========================================================================
  {
    id: "sinar-morokarta-perkasa",
    nama: "PT Sinar Morokarta Perkasa",
    subJudul: "IUP DICABUT BKPM/ESDM (18 Feb 2022)",
    singkatan: "SMP",
    warna: "#64748B",
    kecamatan: "Bungku Tengah",
    kecamatanList: ["Bungku Tengah"],
    lokasiLengkap: "Kab. Morowali, Sulawesi Tengah (jangkar wilayah ilustratif)",
    kantorPusat: "Tidak aktif / cek MODI",
    komoditas: "Nikel",
    jenisIzin: "IUP OP (Dicabut)",
    statusOperasi: "IUP DICABUT — Tidak Berlaku",
    statusTag: "dicabut",
    kategoriHukum: "dicabut",
    statusCnc: "Dicabut SK BKPM 20220218-01-90672",
    tahunTerbitIup: 2012,
    tahunCabut: 2022,
    cekTahunPra: 2023,
    catatanTimeline: "IUP terbit Feb 2012 & DICABUT 18 Feb 2022. Geser timeline ke 2022–2025: bila muncul bukaan baru pasca-pencabutan tanpa reaktivasi = ILEGAL.",
    totalLuasHa: 23000,
    center: [-2.635, 121.845],
    daftarIup: [
      {
        blok: "Blok Eks Konsesi Morokarta",
        nomorSk: "540.3/SK.011/DESDM/II/2012 (DICABUT)",
        kodeWiup: "SK Cabut: 20220218-01-90672",
        tahap: "DICABUT (18 Feb 2022)",
        penerbit: "BKPM atas nama Menteri ESDM (asal: Bupati Morowali)",
        luasHa: 23000,
        masaBerlaku: "DICABUT 18 Februari 2022 (waspada jika ada aktivitas fisik)",
        letak: "Wilayah Kab. Morowali (koordinat jangkar ilustratif)",
        kawasan: "Eks wilayah izin — dilarang menambang tanpa izin baru",
        polygon: [
          [-2.575, 121.79],
          [-2.58, 121.88],
          [-2.685, 121.89],
          [-2.695, 121.795],
          [-2.635, 121.775]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Tidak Aktif",
    pemilik: [
      { nama: "Perseroan Swasta (Tertutup)", porsi: null, peran: "Cek riwayat akta via AHU Kemenkumham" }
    ],
    catatanManajemen: "Tercatat dalam gelombang pencabutan IUP oleh Kementerian Investasi/BKPM atas nama Menteri ESDM (18 Februari 2022). Setiap aktivitas penambangan di atas eks konsesi dicabut tanpa SK reaktivasi resmi termasuk ilegal.",
    catatan: "Selalu konfirmasi di MODI ESDM apakah terdapat putusan PTUN/reaktivasi terbaru setelah tahun 2022.",
    sumber: ["Daftar SK Pencabutan IUP BKPM/ESDM (18 Feb 2022)", "NuansaPos / DPRD Morowali"],
    modiQuery: "Sinar Morokarta Perkasa"
  },
  {
    id: "kurnia-degess-raptama",
    nama: "PT Kurnia Degess Raptama",
    subJudul: "KDR · IUP DICABUT (18 Feb 2022)",
    singkatan: "KDR",
    warna: "#475569",
    kecamatan: "Witaponda",
    kecamatanList: ["Witaponda"],
    lokasiLengkap: "Desa Salonsa, Kec. Witaponda (batas Petasia Timur), Kab. Morowali",
    kantorPusat: "Swasta Nasional (PT)",
    komoditas: "Nikel",
    jenisIzin: "IUP OP (Dicabut)",
    statusOperasi: "IUP DICABUT (Riwayat Gugatan Keberatan)",
    statusTag: "dicabut",
    kategoriHukum: "dicabut",
    statusCnc: "Dicabut SK BKPM 20220218-01-51510",
    tahunTerbitIup: 2011,
    tahunCabut: 2022,
    cekTahunPra: 2023,
    catatanTimeline: "IUP terbit Mei 2011 & DICABUT 18 Feb 2022. Pantau citra 2022–2025 untuk memastikan tidak ada penambangan ilegal pasca-pencabutan.",
    totalLuasHa: 6829,
    center: [-2.248, 121.622],
    daftarIup: [
      {
        blok: "Blok Salonsa (Witaponda)",
        nomorSk: "540.3/SK.008/DESDM/V/2011 (DICABUT)",
        kodeWiup: "SK Cabut: 20220218-01-51510",
        tahap: "DICABUT (18 Feb 2022)",
        penerbit: "BKPM atas nama Menteri ESDM (asal: Bupati Morowali)",
        luasHa: 6829,
        masaBerlaku: "DICABUT 18 Februari 2022 (cek status gugatan/PTUN)",
        letak: "Desa Salonsa, Kec. Witaponda, Kab. Morowali",
        kawasan: "Eks IUP di koridor Witaponda – perbatasan Petasia Timur",
        polygon: [
          [-2.212, 121.58],
          [-2.215, 121.662],
          [-2.275, 121.668],
          [-2.288, 121.592],
          [-2.248, 121.572]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Verifikasi AHU",
    pemilik: [
      { nama: "Perseroan Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi resmi via AHU Kemenkumham" }
    ],
    catatanManajemen: "IUP dicabut BKPM/ESDM pada 18 Feb 2022. Perusahaan tercatat sempat melayangkan gugatan hukum/keberatan atas pencabutan serta disorot warga Salonsa terkait dampak lingkungan.",
    catatan: "Wajib cek putusan hukum & status reaktivasi terbaru di MODI ESDM.",
    sumber: ["SK Pencabutan BKPM 20220218-01-51510", "Tambang.co.id", "RakyatBersuara / Brita.id"],
    modiQuery: "Kurnia Degess Raptama"
  },
  {
    id: "mandiri-jaya-nickel",
    nama: "PT Mandiri Jaya Nickel",
    subJudul: "MJN · IUP DICABUT (18 Feb 2022)",
    singkatan: "MJN",
    warna: "#64748B",
    kecamatan: "Bahodopi",
    kecamatanList: ["Bahodopi"],
    lokasiLengkap: "Koridor Lalampu / Kab. Morowali, Sulawesi Tengah",
    kantorPusat: "Swasta Nasional (PT)",
    komoditas: "Nikel",
    jenisIzin: "IUP OP (Dicabut)",
    statusOperasi: "IUP DICABUT — Tidak Berlaku",
    statusTag: "dicabut",
    kategoriHukum: "dicabut",
    statusCnc: "Dicabut SK BKPM 20220218-01-57864",
    tahunTerbitIup: 2014,
    tahunCabut: 2022,
    cekTahunPra: 2023,
    catatanTimeline: "IUP terbit Nov 2014 & DICABUT 18 Feb 2022. Pantau citra 2022–2025 terhadap indikasi aktivitas ilegal pasca-pencabutan.",
    totalLuasHa: 4871,
    center: [-2.825, 121.975],
    daftarIup: [
      {
        blok: "Blok Eks Konsesi MJN",
        nomorSk: "540.3/SK.017/DESDM/XI/2014 (DICABUT)",
        kodeWiup: "SK Cabut: 20220218-01-57864",
        tahap: "DICABUT (18 Feb 2022)",
        penerbit: "BKPM atas nama Menteri ESDM (asal: Bupati Morowali)",
        luasHa: 4871,
        masaBerlaku: "DICABUT 18 Februari 2022",
        letak: "Sekitar koridor barat Bahodopi / Lalampu (jangkar ilustratif)",
        kawasan: "Eks wilayah izin — pantau bukaan lahan baru via satelit",
        polygon: [
          [-2.792, 121.942],
          [-2.796, 122.008],
          [-2.852, 122.012],
          [-2.86, 121.948]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Tidak Aktif",
    pemilik: [
      { nama: "Perseroan Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi via AHU Kemenkumham" }
    ],
    catatanManajemen: "Masuk daftar pencabutan IUP BKPM/ESDM 18 Februari 2022. Bila terdeteksi aktivitas alat berat di citra satelit pada eks wilayah ini, wajib diverifikasi apakah sudah ada izin reaktivasi atau merupakan penambangan tanpa izin.",
    catatan: "Cek status akhir di MODI ESDM.",
    sumber: ["Daftar SK Pencabutan IUP BKPM/ESDM (18 Feb 2022)", "Arsip berita lokal Morowali"],
    modiQuery: "Mandiri Jaya Nickel"
  },
  {
    id: "sulawesi-resources",
    nama: "PT Sulawesi Resources",
    subJudul: "IUP DICABUT (18 Feb 2022)",
    singkatan: "SLR",
    warna: "#475569",
    kecamatan: "Bungku Timur",
    kecamatanList: ["Bungku Timur", "Bungku Tengah"],
    lokasiLengkap: "Desa Bahomoahi, Ululere, Bahomotefe & Kolono, Kec. Bungku Timur / Tengah",
    kantorPusat: "Swasta Nasional (PT)",
    komoditas: "Nikel",
    jenisIzin: "IUP OP (Dicabut)",
    statusOperasi: "IUP DICABUT — Tidak Berlaku",
    statusTag: "dicabut",
    kategoriHukum: "dicabut",
    statusCnc: "Dicabut SK BKPM 20220218-01-46128",
    tahunTerbitIup: 2012,
    tahunCabut: 2022,
    cekTahunPra: 2023,
    catatanTimeline: "IUP terbit Okt 2012 & DICABUT 18 Feb 2022. Pantau citra 2022–2025 untuk melihat ada/tidaknya aktivitas pasca-pencabutan.",
    totalLuasHa: 1444,
    center: [-2.658, 121.985],
    daftarIup: [
      {
        blok: "Blok Bahomoahi – Ululere – Bahomotefe",
        nomorSk: "540.3/SK.001/DESDM/X/2012 (DICABUT)",
        kodeWiup: "SK Cabut: 20220218-01-46128",
        tahap: "DICABUT (18 Feb 2022)",
        penerbit: "BKPM atas nama Menteri ESDM (asal: Bupati Morowali)",
        luasHa: 1444,
        masaBerlaku: "DICABUT 18 Februari 2022",
        letak: "Desa Bahomoahi, Ululere, Bahomotefe, Kolono, Kec. Bungku Timur",
        kawasan: "Eks IUP pesisir & perbukitan Bungku Timur",
        polygon: [
          [-2.638, 121.964],
          [-2.64, 122.008],
          [-2.675, 122.008],
          [-2.674, 121.965]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Tidak Aktif",
    pemilik: [
      { nama: "Perseroan Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi via AHU Kemenkumham" }
    ],
    catatanManajemen: "Tercatat dalam SK Pencabutan BKPM No. 20220218-01-46128 tanggal 18 Februari 2022. Wilayah desa binaan dan eks tersus berada di Desa Bahomoahi, Bungku Timur.",
    catatan: "Cek kemungkinan pengajuan ulang atau reaktivasi di MODI ESDM.",
    sumber: ["SK Pencabutan BKPM 20220218-01-46128", "MetroSulteng", "TUKSTersus"],
    modiQuery: "Sulawesi Resources"
  },
  {
    id: "latanindo-mining",
    nama: "PT Latanindo Mining",
    subJudul: "IUP DICABUT (18 Feb 2022 · Morowali Utara)",
    singkatan: "LTM",
    warna: "#475569",
    kecamatan: "Petasia (Morut)",
    kecamatanList: ["Petasia (Morut)"],
    lokasiLengkap: "Kab. Morowali Utara (eks pemekaran Kab. Morowali), Sulawesi Tengah",
    kantorPusat: "Swasta Nasional (PT)",
    komoditas: "Nikel",
    jenisIzin: "IUP OP (Dicabut)",
    statusOperasi: "IUP DICABUT — Tidak Berlaku",
    statusTag: "dicabut",
    kategoriHukum: "dicabut",
    statusCnc: "Dicabut SK BKPM 20220218-01-11443",
    tahunTerbitIup: 2012,
    tahunCabut: 2022,
    cekTahunPra: 2023,
    catatanTimeline: "DICABUT 18 Feb 2022 (SK BKPM 20220218-01-11443). Pantau citra 2022–2025 terhadap indikasi aktivitas ilegal pasca-pencabutan.",
    totalLuasHa: 1305,
    center: [-2.065, 121.395],
    daftarIup: [
      {
        blok: "Blok Eks Konsesi Latanindo (Morut)",
        nomorSk: "SK Pencabutan BKPM: 20220218-01-11443",
        kodeWiup: "Wilayah pemekaran Morowali Utara",
        tahap: "DICABUT (18 Feb 2022)",
        penerbit: "BKPM atas nama Menteri ESDM",
        luasHa: 1305,
        masaBerlaku: "DICABUT 18 Februari 2022",
        letak: "Kab. Morowali Utara (jangkar wilayah ilustratif)",
        kawasan: "Eks wilayah izin — dilarang menambang tanpa izin baru",
        polygon: [
          [-2.052, 121.382],
          [-2.053, 121.409],
          [-2.078, 121.408],
          [-2.077, 121.381]
        ]
      }
    ],
    kepemilikanPublik: false,
    labelKepemilikan: "Tertutup / Tidak Aktif",
    pemilik: [
      { nama: "Perseroan Swasta Nasional (Tertutup)", porsi: null, peran: "Verifikasi riwayat via AHU Kemenkumham" }
    ],
    catatanManajemen: "Masuk daftar gelombang pencabutan IUP nikel BKPM/ESDM tanggal 18 Februari 2022 di wilayah pemekaran Kabupaten Morowali Utara.",
    catatan: "Cek kemungkinan status keberatan/reaktivasi terbaru di MODI ESDM.",
    sumber: ["SK Pencabutan BKPM 20220218-01-11443 (18 Feb 2022)", "Arsip ESDM/BKPM"],
    modiQuery: "Latanindo Mining"
  }
];

/**
 * Daftar Khusus Aktivitas Ilegal / Di Luar IUP / Tanpa PPKH / Tanpa RKAB / Kasus IUP Fiktif
 * & Zona Pantauan Citra Satelit (untuk verifikasi mandiri).
 *
 * Setiap entri memisahkan secara tegas:
 * - jenisKasus: "penindakan" (fakta penindakan resmi aparat/pemerintah)
 *               "penyidikan" (dalam proses hukum/penyidikan, disertai hak jawab)
 *               "verifikasi_satelit" (area referensi deteksi dini — bukan tuduhan hukum)
 */
window.MOROWALI_ILLEGAL_ZONES = [
  {
    id: "ilegal-bmu-luar-iup",
    nama: "Bukaan Tambang Luar IUP & Tanpa PPKH — Blok Laroenai (PT BMU)",
    kategoriLabel: "Di Luar IUP & Tanpa PPKH",
    jenisKasus: "penindakan",
    badgeText: "DISEGEL SATGAS PKH",
    statusVerifikasi: "Terverifikasi Resmi (Okt–Nov 2025)",
    kecamatan: "Bungku Pesisir",
    lokasi: "Desa Laroenai (Laroena), Kec. Bungku Pesisir, Kab. Morowali",
    luasHa: 62.15,
    rincianLuas: "15,94 ha di LUAR batas IUP + 46,03 ha di dalam IUP tanpa PPKH (total bukaan ~66,01 ha)",
    dendaPotensi: "Rp 2.350.280.980.761 (~Rp 2,35 triliun)",
    instansiPenindak: "Satgas PKH Halilintar, Kejaksaan Agung RI, Kemenhut/Gakkum, Kemhan, TNI, Polri & BPKP",
    pihakTerkait: "PT Bumi Morowali Utama (BMU); kontraktor pengangkut PT JJA (11 truk) & PT HGI (9 truk)",
    modus:
      "Membuka lahan & menambang nikel di kawasan Hutan Produksi Terbatas (HPT) tanpa Persetujuan Penggunaan Kawasan Hutan (PPKH/IPPKH), termasuk melewati batas wilayah IUP resmi seluas 15,94 ha.",
    tanggal: "25 Okt – 4 Nov 2025",
    dasarHukum: "Pasal 78 ayat (3) jo Pasal 50 ayat (2) huruf a UU Kehutanan (diubah UU No. 6/2023 Cipta Kerja)",
    sumberUrl: "https://www.kejaksaan.go.id",
    sumberNama: "Rilis Resmi Kejaksaan Agung RI & Gakkum Kemenhut RI (Nov 2025)",
    center: [-3.068, 122.214],
    polygon: [
      [-3.062, 122.206],
      [-3.063, 122.222],
      [-3.074, 122.221],
      [-3.073, 122.205]
    ]
  },
  {
    id: "ilegal-kontraktor-jja-hgi",
    nama: "Operasi Truk Nikel Kontraktor PT JJA & PT HGI di HPT Morowali",
    kategoriLabel: "Aktivitas Tanpa Izin Kawasan Hutan",
    jenisKasus: "penindakan",
    badgeText: "20 TRUK DISITA",
    statusVerifikasi: "Terverifikasi Resmi (Nov 2025)",
    kecamatan: "Bungku Pesisir",
    lokasi: "Kawasan Hutan Produksi Terbatas (HPT), Kec. Bungku Pesisir, Kab. Morowali",
    luasHa: 15.94,
    rincianLuas: "Beroperasi pada koridor bukaan HPT tanpa PPKH (20 unit truk bermuatan ore nikel diamankan)",
    dendaPotensi: "Dalam proses perhitungan & penindakan pidana/administratif",
    instansiPenindak: "Ditjen Gakkum Kehutanan & Satgas PKH Halilintar",
    pihakTerkait: "PT JJA (11 truk) & PT HGI (9 truk) — kontraktor penambangan PT BMU",
    modus:
      "Tetap mengangkut bijih nikel dari kawasan HPT meskipun plang larangan & penguasaan kembali oleh Satgas PKH sudah terpasang di lokasi.",
    tanggal: "Akhir Okt – 4 Nov 2025",
    dasarHukum: "UU No. 41/1999 Kehutanan jo. UU No. 6/2023 Cipta Kerja",
    sumberUrl: "https://www.kehutanan.go.id",
    sumberNama: "Siaran Pers Kementerian Kehutanan / Gakkum (Nov 2025)",
    center: [-3.058, 122.198],
    polygon: [
      [-3.053, 122.192],
      [-3.054, 122.204],
      [-3.063, 122.203],
      [-3.062, 122.191]
    ]
  },
  {
    id: "ilegal-kontraktor-mmp-bcpm",
    nama: "Operasi Truk Nikel Kontraktor PT MMP (Terkait IUP PT BCPM)",
    kategoriLabel: "Aktivitas Kawasan HPT Tanpa Izin",
    jenisKasus: "penindakan",
    badgeText: "9 TRUK DISITA",
    statusVerifikasi: "Terverifikasi Resmi (Nov 2025)",
    kecamatan: "Bungku Pesisir",
    lokasi: "Kawasan HPT dekat Laroenai – Buleleng, Kec. Bungku Pesisir, Kab. Morowali",
    luasHa: 12.0,
    rincianLuas: "Estimasi area penindakan ilustratif (9 unit truk bermuatan ore nikel diamankan petugas)",
    dendaPotensi: "Dalam proses penelusuran aktor & sanksi Gakkum",
    instansiPenindak: "Ditjen Gakkum Kehutanan & Satgas PKH Halilintar",
    pihakTerkait: "PT MMP (Mitra Murni Perkasa) — kontraktor tambang PT BCPM",
    modus:
      "Pengangkutan hasil tambang nikel dari area bukaan kawasan hutan yang dipermasalahkan di sekitar koridor IUP BCPM – Laroenai.",
    tanggal: "4 Nov 2025",
    dasarHukum: "UU Kehutanan jo. UU Cipta Kerja",
    sumberUrl: "https://www.kehutanan.go.id",
    sumberNama: "Siaran Pers Kemenhut / Kontan.co.id (Nov 2025)",
    center: [-3.051, 122.288],
    polygon: [
      [-3.047, 122.283],
      [-3.048, 122.293],
      [-3.055, 122.292],
      [-3.054, 122.282]
    ]
  },
  {
    id: "ilegal-dsmi-ppkh",
    nama: "Temuan Bukaan Kawasan Hutan Tanpa PPKH — Koridor PT DSMI",
    kategoriLabel: "Tanpa PPKH / IPPKH",
    jenisKasus: "penindakan",
    badgeText: "VERIFIKASI SATGAS PKH",
    statusVerifikasi: "Masuk Daftar Penertiban Satgas PKH (2025)",
    kecamatan: "Bahodopi",
    lokasi: "Desa Lele & Dampala, Kec. Bahodopi, Kab. Morowali",
    luasHa: 35.0,
    rincianLuas: "Sketsa zona ilustratif — luasan riil pelanggaran mengacu berita acara verifikasi resmi Satgas PKH",
    dendaPotensi: "Menunggu rilis perhitungan final Satgas PKH",
    instansiPenindak: "Satgas Penertiban Kawasan Hutan (PKH) & Kejaksaan Agung RI",
    pihakTerkait: "PT Daya Sumber Mining Indonesia (DSMI)",
    modus:
      "Masuk dalam objek penertiban kawasan hutan karena teridentifikasi beraktivitas atau membuka lahan pada kawasan hutan tanpa Persetujuan Penggunaan Kawasan Hutan (PPKH).",
    tanggal: "2025",
    dasarHukum: "UU Kehutanan jo. Perpres Penertiban Kawasan Hutan",
    sumberUrl: "https://www.kejaksaan.go.id",
    sumberNama: "Rilis Kejaksaan Agung / JawaPos / Nikel.co.id (2025)",
    center: [-2.735, 122.095],
    polygon: [
      [-2.728, 122.088],
      [-2.729, 122.102],
      [-2.742, 122.101],
      [-2.741, 122.087]
    ]
  },
  {
    id: "ilegal-pemalsuan-sk-fmi",
    nama: "Kasus Pemalsuan Dokumen SK IUP Morowali (Tersangka FMI)",
    kategoriLabel: "IUP Palsu / Tidak Terdaftar",
    jenisKasus: "penindakan",
    badgeText: "TERSANGKA DITAHAN",
    statusVerifikasi: "Penindakan Polda Sulteng (Juli 2024)",
    kecamatan: "Bungku Tengah",
    lokasi: "Kab. Morowali (administrasi perizinan — jangkar ibu kota Bungku Tengah)",
    luasHa: 0,
    rincianLuas: "Kasus dokumen palsu (non-poligon riil — ditandai di pusat administrasi Bungku Tengah sebagai peringatan modus)",
    dendaPotensi: "Pidana pemalsuan surat (KUHP)",
    instansiPenindak: "Polda Sulawesi Tengah",
    pihakTerkait: "Tersangka berinisial FMI",
    modus:
      "Memalsukan surat/dokumen Izin Usaha Pertambangan (IUP) mengatasnamakan Ditjen Minerba Kementerian ESDM yang ditujukan kepada Bupati Morowali — contoh nyata modus IUP fiktif / tidak terdaftar di MODI.",
    tanggal: "Juli 2024",
    dasarHukum: "Pasal Pemalsuan Surat / Dokumen Resmi Negara",
    sumberUrl: "https://www.detik.com",
    sumberNama: "Polri / Polda Sulteng & Detik.com (Juli 2024)",
    center: [-2.542, 121.976],
    polygon: [
      [-2.538, 121.971],
      [-2.539, 121.981],
      [-2.546, 121.98],
      [-2.545, 121.97]
    ]
  },
  {
    id: "ilegal-cocoman-rkab",
    nama: "Dugaan Operasi & Pengangkutan Tanpa RKAB — PT Cocoman",
    kategoriLabel: "Dugaan Tanpa RKAB Sah",
    jenisKasus: "penyidikan",
    badgeText: "PENYIDIKAN KEJATI",
    statusVerifikasi: "Tahap Penyidikan (Apr 2026) — Azas Praduga Tak Bersalah",
    kecamatan: "Petasia (Morut)",
    lokasi: "Desa Korololama / Korololaki, Kec. Petasia, Kab. Morowali Utara",
    luasHa: 190,
    rincianLuas: "Sesuai konsesi 190 ha (penyitaan alat berat & penggeledahan Kantor UPP Kolonodale)",
    dendaPotensi: "Dalam penyidikan dugaan korupsi tata kelola nikel",
    instansiPenindak: "Kejaksaan Tinggi (Kejati) Sulawesi Tengah",
    pihakTerkait: "PT Cocoman (kuasa hukum membantah & mengklaim tidak beroperasi sejak larangan ekspor menunggu RKAB)",
    modus:
      "Disangkakan melakukan penambangan dan pengangkutan ore nikel tanpa RKAB yang sah. Penting: status masih penyidikan dan belum ada putusan pengadilan berkekuatan hukum tetap.",
    tanggal: "April 2026",
    dasarHukum: "UU Tipikor & UU Minerba (kewajiban RKAB)",
    sumberUrl: "https://sulteng.antaranews.com",
    sumberNama: "ANTARA Sulteng, JawaPos & BataraPos (Apr 2026)",
    center: [-2.012, 121.345],
    polygon: [
      [-2.002, 121.335],
      [-2.003, 121.356],
      [-2.022, 121.355],
      [-2.021, 121.335]
    ]
  },
  {
    id: "pantau-hulu-bahodopi",
    nama: "Zona Pantauan Satelit: Perbukitan Hulu DAS Bahodopi",
    kategoriLabel: "Pantauan Citra Satelit",
    jenisKasus: "verifikasi_satelit",
    badgeText: "CEK SATELIT MANDIRI",
    statusVerifikasi: "Area Referensi Verifikasi Visual (Bukan Tuduhan Hukum)",
    kecamatan: "Bahodopi",
    lokasi: "Koridor hulu sungai belakang Labota – Fatufia, Kec. Bahodopi",
    luasHa: 120,
    rincianLuas: "Area latihan/deteksi dini untuk membandingkan Sentinel-2 (2020) vs Citra Terbaru",
    dendaPotensi: "— (zona pengawasan lingkungan & banjir DAS)",
    instansiPenindak: "Rekomendasi cek: WALHI Sulteng, DLH, Gakkum Kemenhut, MOMI ESDM",
    pihakTerkait: "Tidak menunjuk entitas tertentu — gunakan fitur 'Cek Titik IUP' & bandingkan citra",
    modus:
      "Area perbukitan di atas kawasan industri Bahodopi yang kerap mengalami banjir bandang/sedimentasi. Gunakan slider Before/After Satelit untuk mengecek perluasan tanah terbuka di luar garis IUP.",
    tanggal: "Pantauan 2020 – 2026",
    dasarHukum: "Deteksi dini perubahan tutupan lahan (sentinel-2 cloudless)",
    sumberUrl: "https://www.walhisulteng.org",
    sumberNama: "Laporan Banjir & Lingkungan WALHI Sulteng",
    center: [-2.875, 122.025],
    polygon: [
      [-2.865, 122.012],
      [-2.867, 122.036],
      [-2.885, 122.035],
      [-2.884, 122.011]
    ]
  },
  {
    id: "pantau-pesisir-bungku-selatan",
    nama: "Zona Pantauan Satelit: Koridor Pesisir Selatan Laroenai – Buleleng",
    kategoriLabel: "Pantauan Citra Satelit",
    jenisKasus: "verifikasi_satelit",
    badgeText: "CEK SATELIT MANDIRI",
    statusVerifikasi: "Area Referensi Verifikasi Visual (Bukan Tuduhan Hukum)",
    kecamatan: "Bungku Pesisir",
    lokasi: "Koridor luar batas konsesi pesisir selatan, Kec. Bungku Pesisir",
    luasHa: 95,
    rincianLuas: "Area referensi di sekitar hotspot penindakan Satgas PKH untuk memeriksa bukaan jalan & tanah merah baru",
    dendaPotensi: "— (zona pengawasan partisipatif masyarakat)",
    instansiPenindak: "Rekomendasi cek: MOMI ESDM, Global Forest Watch, Gakkum Kemenhut",
    pihakTerkait: "Tidak menunjuk entitas tertentu — verifikasi lapangan diperlukan",
    modus:
      "Cek apakah terdapat bukaan jalan hauling baru atau tanah gundul kemerahan di luar batas poligon IUP resmi yang mengarah ke dermaga/pesisir.",
    tanggal: "Pantauan 2020 – 2026",
    dasarHukum: "Pengawasan partisipatif citra satelit terbuka",
    sumberUrl: "https://www.globalforestwatch.org/map/",
    sumberNama: "Global Forest Watch & Copernicus Sentinel-2",
    center: [-3.082, 122.248],
    polygon: [
      [-3.076, 122.238],
      [-3.077, 122.258],
      [-3.089, 122.257],
      [-3.088, 122.237]
    ]
  }
];
