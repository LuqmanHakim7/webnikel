/**
 * Data Referensi Resmi Wilayah (2 Provinsi, 30 Kabupaten/Kota),
 * Taksonomi Multi-Komoditas (UU 3/2020 & PP 96/2021),
 * Label Kualitas Data Spasial (A-E), dan Registri Sumber Resmi.
 */

const PROVINCES = [
  { bpsCode: "72", name: "Sulawesi Tengah", short: "Sulteng", regencyCount: 13 },
  { bpsCode: "74", name: "Sulawesi Tenggara", short: "Sultra", regencyCount: 17 }
];

// Seluruh 30 Kabupaten/Kota wajib (13 Sulawesi Tengah + 17 Sulawesi Tenggara)
const REGENCIES = [
  // Sulawesi Tengah (13)
  { bpsCode: "72.71", province: "Sulawesi Tengah", name: "Kota Palu", kspAlias: "Kota Palu", kind: "Kota", lat: -0.8917, lng: 119.8707 },
  { bpsCode: "72.01", province: "Sulawesi Tengah", name: "Kab. Banggai", kspAlias: "Banggai", kind: "Kabupaten", lat: -1.0315, lng: 122.7900 },
  { bpsCode: "72.07", province: "Sulawesi Tengah", name: "Kab. Banggai Kepulauan", kspAlias: "Banggai Kepulauan", kind: "Kabupaten", lat: -1.3510, lng: 123.2250 },
  { bpsCode: "72.11", province: "Sulawesi Tengah", name: "Kab. Banggai Laut", kspAlias: "Banggai Laut", kind: "Kabupaten", lat: -1.6180, lng: 123.5120 },
  { bpsCode: "72.05", province: "Sulawesi Tengah", name: "Kab. Buol", kspAlias: "Buol", kind: "Kabupaten", lat: 0.9850, lng: 121.3550 },
  { bpsCode: "72.03", province: "Sulawesi Tengah", name: "Kab. Donggala", kspAlias: "Donggala", kind: "Kabupaten", lat: -0.4350, lng: 119.7700 },
  { bpsCode: "72.06", province: "Sulawesi Tengah", name: "Kab. Morowali", kspAlias: "Morowali", kind: "Kabupaten", lat: -2.7050, lng: 121.9600 },
  { bpsCode: "72.12", province: "Sulawesi Tengah", name: "Kab. Morowali Utara", kspAlias: "Morowali Utara", kind: "Kabupaten", lat: -1.9650, lng: 121.3450 },
  { bpsCode: "72.08", province: "Sulawesi Tengah", name: "Kab. Parigi Moutong", kspAlias: "Parigi Moutong", kind: "Kabupaten", lat: 0.0450, lng: 120.2350 },
  { bpsCode: "72.02", province: "Sulawesi Tengah", name: "Kab. Poso", kspAlias: "Poso", kind: "Kabupaten", lat: -1.6550, lng: 120.5950 },
  { bpsCode: "72.10", province: "Sulawesi Tengah", name: "Kab. Sigi", kspAlias: "Sigi", kind: "Kabupaten", lat: -1.3350, lng: 119.9950 },
  { bpsCode: "72.09", province: "Sulawesi Tengah", name: "Kab. Tojo Una-Una", kspAlias: "Tojo Una Una", kind: "Kabupaten", lat: -1.1650, lng: 121.6250 },
  { bpsCode: "72.04", province: "Sulawesi Tengah", name: "Kab. Tolitoli", kspAlias: "Toli Toli", kind: "Kabupaten", lat: 0.9350, lng: 120.8250 },

  // Sulawesi Tenggara (17)
  { bpsCode: "74.71", province: "Sulawesi Tenggara", name: "Kota Kendari", kspAlias: "Kota Kendari", kind: "Kota", lat: -3.9985, lng: 122.5130 },
  { bpsCode: "74.72", province: "Sulawesi Tenggara", name: "Kota Baubau", kspAlias: "Kota Bau Bau", kind: "Kota", lat: -5.4633, lng: 122.6022 },
  { bpsCode: "74.06", province: "Sulawesi Tenggara", name: "Kab. Bombana", kspAlias: "Bombana", kind: "Kabupaten", lat: -4.8350, lng: 121.8250 },
  { bpsCode: "74.04", province: "Sulawesi Tenggara", name: "Kab. Buton", kspAlias: "Buton", kind: "Kabupaten", lat: -5.3150, lng: 122.9250 },
  { bpsCode: "74.15", province: "Sulawesi Tenggara", name: "Kab. Buton Selatan", kspAlias: "Buton Selatan", kind: "Kabupaten", lat: -5.5850, lng: 122.7150 },
  { bpsCode: "74.14", province: "Sulawesi Tenggara", name: "Kab. Buton Tengah", kspAlias: "Buton Tengah", kind: "Kabupaten", lat: -5.3250, lng: 122.4150 },
  { bpsCode: "74.10", province: "Sulawesi Tenggara", name: "Kab. Buton Utara", kspAlias: "Buton Utara", kind: "Kabupaten", lat: -4.7750, lng: 123.0250 },
  { bpsCode: "74.01", province: "Sulawesi Tenggara", name: "Kab. Kolaka", kspAlias: "Kolaka", kind: "Kabupaten", lat: -4.2250, lng: 121.6050 },
  { bpsCode: "74.11", province: "Sulawesi Tenggara", name: "Kab. Kolaka Timur", kspAlias: "Kolaka Timur", kind: "Kabupaten", lat: -4.0550, lng: 121.9150 },
  { bpsCode: "74.08", province: "Sulawesi Tenggara", name: "Kab. Kolaka Utara", kspAlias: "Kolaka Utara", kind: "Kabupaten", lat: -3.3850, lng: 121.0950 },
  { bpsCode: "74.02", province: "Sulawesi Tenggara", name: "Kab. Konawe", kspAlias: "Konawe", kind: "Kabupaten", lat: -3.8650, lng: 122.1450 },
  { bpsCode: "74.12", province: "Sulawesi Tenggara", name: "Kab. Konawe Kepulauan", kspAlias: "Konawe Kepulauan", kind: "Kabupaten", lat: -4.1150, lng: 123.0850 },
  { bpsCode: "74.05", province: "Sulawesi Tenggara", name: "Kab. Konawe Selatan", kspAlias: "Konawe Selatan", kind: "Kabupaten", lat: -4.3250, lng: 122.4550 },
  { bpsCode: "74.09", province: "Sulawesi Tenggara", name: "Kab. Konawe Utara", kspAlias: "Konawe Utara", kind: "Kabupaten", lat: -3.4150, lng: 122.1850 },
  { bpsCode: "74.03", province: "Sulawesi Tenggara", name: "Kab. Muna", kspAlias: "Muna", kind: "Kabupaten", lat: -4.8650, lng: 122.6350 },
  { bpsCode: "74.13", province: "Sulawesi Tenggara", name: "Kab. Muna Barat", kspAlias: "Muna Barat", kind: "Kabupaten", lat: -4.8250, lng: 122.4150 },
  { bpsCode: "74.07", province: "Sulawesi Tenggara", name: "Kab. Wakatobi", kspAlias: "Wakatobi", kind: "Kabupaten", lat: -5.4250, lng: 123.6950 }
];

// 7 Kelompok Komoditas Resmi (UU 3/2020 & PP 96/2021 + Energi Non-Minerba Terpisah)
const COMMODITY_GROUPS = [
  {
    code: "mineral_logam",
    name: "Mineral Logam",
    shortName: "Logam",
    color: "#0D9488",
    isMinerba: true,
    isSeparateEnergy: false,
    legalBasis: "UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (2) huruf b",
    referenceCommodities: [
      "Nikel", "Emas Primer", "Emas Aluvial", "Perak", "Tembaga",
      "Besi Laterit", "Besi Primer", "Pasir Besi", "Kobal", "Mangan",
      "Kromit", "Kromit Plaser", "Bauksit", "Timah", "Timbal", "Seng",
      "Molibdenum", "Titan Laterit", "Titan Plaser"
    ]
  },
  {
    code: "mineral_bukan_logam",
    name: "Mineral Bukan Logam",
    shortName: "Bukan Logam",
    color: "#2563EB",
    isMinerba: true,
    isSeparateEnergy: false,
    legalBasis: "UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (2) huruf c",
    referenceCommodities: [
      "Batuapung", "Barit", "Batu Hias", "Jasper", "Rijang", "Obsidian",
      "Toseki", "Lempung Keramik", "Serpentinit", "Ultrabasa Industri",
      "Batuan Pembawa Kalium", "Talk"
    ]
  },
  {
    code: "mineral_bukan_logam_tertentu",
    name: "Mineral Bukan Logam Jenis Tertentu",
    shortName: "MBL Jenis Tertentu",
    color: "#7C3AED",
    isMinerba: true,
    isSeparateEnergy: false,
    legalBasis: "UU No. 3/2020 & PP No. 96/2021 (kategori hukum tersendiri untuk mineral industri strategis)",
    referenceCommodities: [
      "Batugamping Industri", "Pasir Kuarsa / Silika", "Batu Kuarsa", "Kuarsit",
      "Dolomit", "Felspar", "Kaolin", "Bentonit", "Zeolit", "Magnesit",
      "Gipsum", "Fosfat", "Belerang", "Grafit", "Kalsit"
    ]
  },
  {
    code: "batuan_mblb",
    name: "Batuan / MBLB",
    shortName: "Batuan / MBLB",
    color: "#D97706",
    isMinerba: true,
    isSeparateEnergy: false,
    legalBasis: "UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (2) huruf d",
    referenceCommodities: [
      "Andesit", "Granit", "Granodiorit", "Marmer", "Sirtu", "Pasir",
      "Pasir Laut", "Kerikil", "Basal", "Gabro", "Diorit", "Dasit",
      "Peridotit", "Trakhit", "Tras", "Batusabak", "Tanah Urug",
      "Tanah Liat / Lempung Bangunan", "Batugamping Bangunan"
    ]
  },
  {
    code: "batubara",
    name: "Batubara & Bitumen Padat",
    shortName: "Batubara / Aspal",
    color: "#334155",
    isMinerba: true,
    isSeparateEnergy: false,
    legalBasis: "UU No. 3/2020 & PP No. 96/2021 Pasal 2 ayat (3) huruf b (batubara, bitumen padat/Asbuton, gambut)",
    referenceCommodities: ["Batubara", "Bitumen Padat (Asbuton)"]
  },
  {
    code: "mineral_radioaktif",
    name: "Mineral Radioaktif",
    shortName: "Radioaktif",
    color: "#DC2626",
    isMinerba: true,
    isSeparateEnergy: false,
    legalBasis: "UU No. 3/2020 & UU Ketenaganukliran — hanya ditampilkan bila ada sumber resmi publik terverifikasi",
    referenceCommodities: ["Uranium", "Torium"]
  },
  {
    code: "energi_non_minerba",
    name: "Energi Non-Minerba (Layer Terpisah)",
    shortName: "Energi Terpisah",
    color: "#E11D48",
    isMinerba: false,
    isSeparateEnergy: true,
    legalBasis: "UU Panas Bumi & UU Migas — dikecualikan dari statistik pertambangan Minerba",
    referenceCommodities: ["Panas Bumi (Geothermal)", "Minyak & Gas Bumi (WK Migas)"]
  }
];

const QUALITY_GRADES = {
  A: {
    grade: "A",
    label: "Resmi Terverifikasi",
    short: "Grade A — Resmi",
    color: "#059669",
    bg: "#ECFDF5",
    border: "#A7F3D0",
    description: "Geometri atau koordinat langsung dari layanan resmi pemerintah (Geoportal ESDM / BIG KSP) dengan CRS EPSG:4326 dan metadata sumber."
  },
  B: {
    grade: "B",
    label: "Dokumen Resmi Didigitasi",
    short: "Grade B — Dokumen",
    color: "#0284C7",
    bg: "#F0F9FF",
    border: "#BAE6FD",
    description: "Diturunkan dari lampiran koordinat atau peta SK/dokumen resmi dengan proses digitasi terdokumentasi."
  },
  C: {
    grade: "C",
    label: "Koordinat Terverifikasi (Bukan Batas Izin)",
    short: "Grade C — Titik Fasilitas",
    color: "#4F46E5",
    bg: "#EEF2FF",
    border: "#C7D2FE",
    description: "Titik koordinat fasilitas/lokasi (smelter, kawasan industri, pelabuhan) terverifikasi, bukan batas poligon konsesi IUP."
  },
  D: {
    grade: "D",
    label: "Observasi Citra Satelit / Rilis Lokasi",
    short: "Grade D — Observasi",
    color: "#D97706",
    bg: "#FFFBEB",
    border: "#FDE68A",
    description: "Hasil interpretasi citra satelit atau titik rujukan lokasi penegakan hukum; memerlukan verifikasi lapangan dan bukan bukti hukum otomatis."
  },
  E: {
    grade: "E",
    label: "Perkiraan / Ilustrasi (Bukan Batas Resmi)",
    short: "Grade E — Ilustrasi",
    color: "#DC2626",
    bg: "#FEF2F2",
    border: "#FECACA",
    description: "Sketsa ilustrasi berjangkar desa/kecamatan referensi. Wajib diberi watermark/peringatan dan tidak boleh dianggap batas izin resmi."
  }
};

// Daftar komoditas MBL Jenis Tertentu berdasarkan klasifikasi mineral industri strategis (PP 96/2021)
const MBL_TERTENTU_SET = new Set([
  "pasirkuarsa", "pasir kuarsa", "silika", "batukuarsa", "batu kuarsa", "kuarsit",
  "dolomit", "felspar", "feldspar", "kaolin", "bentonit", "zeolit", "magnesit",
  "gipsum", "fosfat", "belerang", "grafit", "kalsit"
]);

const BATUAN_SET = new Set([
  "andesit", "granit", "granodiorit", "marmer", "sirtu", "pasir", "pasir laut",
  "kerikil", "basal", "gabro", "diorit", "dasit", "peridotit", "trakhit",
  "tras", "batusabak", "tanah urug", "batu kali", "batu belah"
]);

/**
 * Klasifikasikan komoditas dari atribut resmi Geoportal ESDM ke 7 kelompok hukum.
 */
function classifyEsdmCommodity(layerType, rawName, rawSubgroup = "") {
  const name = String(rawName || "").trim();
  const low = name.toLowerCase();
  const sub = String(rawSubgroup || "").toLowerCase();

  if (layerType === "panas_bumi") {
    return { groupCode: "energi_non_minerba", standardName: "Panas Bumi (Geothermal)", isMinerba: false };
  }
  if (layerType === "migas") {
    return { groupCode: "energi_non_minerba", standardName: "Minyak & Gas Bumi (WK Migas)", isMinerba: false };
  }
  if (layerType === "batubara") {
    return { groupCode: "batubara", standardName: "Batubara", isMinerba: true };
  }
  if (layerType === "bitumen_padat") {
    return { groupCode: "batubara", standardName: "Bitumen Padat (Asbuton)", isMinerba: true };
  }
  if (layerType === "mineral_logam") {
    if (/uranium|torium|radioaktif/.test(low)) {
      return { groupCode: "mineral_radioaktif", standardName: name || "Mineral Radioaktif", isMinerba: true };
    }
    return { groupCode: "mineral_logam", standardName: name || "Mineral Logam Lainnya", isMinerba: true };
  }

  // Layer Potensi_Mineral_Bukan_Logam_dan_Batuan
  if (low === "batugamping") {
    if (sub.includes("bangunan")) {
      return { groupCode: "batuan_mblb", standardName: "Batugamping Bangunan", isMinerba: true };
    }
    return { groupCode: "mineral_bukan_logam_tertentu", standardName: "Batugamping Industri", isMinerba: true };
  }
  if (low === "pasirkuarsa" || low === "pasir kuarsa") {
    return { groupCode: "mineral_bukan_logam_tertentu", standardName: "Pasir Kuarsa / Silika", isMinerba: true };
  }
  if (low === "batukuarsa") {
    return { groupCode: "mineral_bukan_logam_tertentu", standardName: "Batu Kuarsa", isMinerba: true };
  }
  if (MBL_TERTENTU_SET.has(low)) {
    return { groupCode: "mineral_bukan_logam_tertentu", standardName: name, isMinerba: true };
  }
  if (low === "lempung") {
    if (sub.includes("bangunan")) {
      return { groupCode: "batuan_mblb", standardName: "Tanah Liat / Lempung Bangunan", isMinerba: true };
    }
    return { groupCode: "mineral_bukan_logam", standardName: "Lempung Keramik", isMinerba: true };
  }
  if (BATUAN_SET.has(low) || sub.includes("bahan bangunan")) {
    return { groupCode: "batuan_mblb", standardName: name || "Batuan / MBLB", isMinerba: true };
  }
  return { groupCode: "mineral_bukan_logam", standardName: name || "Mineral Bukan Logam", isMinerba: true };
}

function normalizeRegencyName(rawProvince, rawRegency) {
  const p = String(rawProvince || "").trim().toLowerCase();
  const r = String(rawRegency || "").trim().toLowerCase()
    .replace(/^kabupaten\s+/i, "")
    .replace(/^kab\.?\s+/i, "")
    .replace(/\s+/g, " ");

  const found = REGENCIES.find((reg) => {
    const provMatch = !p || reg.province.toLowerCase() === p;
    if (!provMatch) return false;
    const canon = reg.name.toLowerCase().replace(/^kab\.\s+/i, "");
    const alias = reg.kspAlias.toLowerCase();
    return r === canon || r === alias || r === reg.name.toLowerCase();
  });
  return found || null;
}

module.exports = {
  PROVINCES,
  REGENCIES,
  COMMODITY_GROUPS,
  QUALITY_GRADES,
  classifyEsdmCommodity,
  normalizeRegencyName
};
