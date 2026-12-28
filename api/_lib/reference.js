/**
 * Data Referensi Resmi Wilayah NKRI (7 Pulau/Region, 38 Provinsi, 514 Kabupaten/Kota),
 * Taksonomi Multi-Komoditas (UU 3/2020 & PP 96/2021),
 * Label Kualitas Data Spasial (A–E), dan Utilitas Normalisasi Wilayah.
 */

const { REGIONS, PROVINCES, REGENCIES } = require("../../data/indonesia-admin.js");

const PROVINCE_BY_CODE = new Map(PROVINCES.map((p) => [p.bpsCode, p]));
const PROVINCE_BY_NAME = new Map(PROVINCES.map((p) => [p.name.toLowerCase(), p]));
const REGENCY_BY_CODE = new Map(REGENCIES.map((r) => [r.bpsCode, r]));

// Alias nama provinsi dari atribut KSP / BIG (termasuk nama lama / singkatan / kapitalisasi)
const PROV_ALIAS = new Map([
  ["nad", "11"], ["nanggroe aceh darussalam", "11"], ["aceh", "11"],
  ["sumatera utara", "12"], ["sumut", "12"],
  ["sumatera barat", "13"], ["sumbar", "13"],
  ["riau", "14"], ["jambi", "15"],
  ["sumatera selatan", "16"], ["sumsel", "16"],
  ["bengkulu", "17"], ["lampung", "18"],
  ["kepulauan bangka belitung", "19"], ["bangka belitung", "19"], ["babel", "19"],
  ["kepulauan riau", "21"], ["kepri", "21"],
  ["dki jakarta", "31"], ["jakarta", "31"],
  ["jawa barat", "32"], ["jabar", "32"],
  ["jawa tengah", "33"], ["jateng", "33"],
  ["daerah istimewa yogyakarta", "34"], ["di yogyakarta", "34"], ["diy", "34"], ["yogyakarta", "34"],
  ["jawa timur", "35"], ["jatim", "35"],
  ["banten", "36"], ["bali", "51"],
  ["nusa tenggara barat", "52"], ["ntb", "52"],
  ["nusa tenggara timur", "53"], ["ntt", "53"],
  ["kalimantan barat", "61"], ["kalbar", "61"],
  ["kalimantan tengah", "62"], ["kalteng", "62"],
  ["kalimantan selatan", "63"], ["kalsel", "63"],
  ["kalimantan timur", "64"], ["kaltim", "64"],
  ["kalimantan utara", "65"], ["kaltara", "65"],
  ["sulawesi utara", "71"], ["sulut", "71"],
  ["sulawesi tengah", "72"], ["sulteng", "72"],
  ["sulawesi selatan", "73"], ["sulsel", "73"],
  ["sulawesi tenggara", "74"], ["sultra", "74"],
  ["gorontalo", "75"],
  ["sulawesi barat", "76"], ["sulbar", "76"],
  ["maluku", "81"],
  ["maluku utara", "82"], ["malut", "82"],
  ["papua", "91"], ["papua barat", "92"],
  ["papua selatan", "93"], ["papua tengah", "94"],
  ["papua pegunungan", "95"], ["papua barat daya", "96"]
]);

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

function classifyEsdmCommodity(layerType, rawName, rawSubgroup = "") {
  const name = String(rawName || "").trim();
  const low = name.toLowerCase();
  const sub = String(rawSubgroup || "").toLowerCase();

  if (layerType === "panas_bumi") return { groupCode: "energi_non_minerba", standardName: "Panas Bumi (Geothermal)", isMinerba: false };
  if (layerType === "migas") return { groupCode: "energi_non_minerba", standardName: "Minyak & Gas Bumi (WK Migas)", isMinerba: false };
  if (layerType === "batubara") return { groupCode: "batubara", standardName: "Batubara", isMinerba: true };
  if (layerType === "bitumen_padat") return { groupCode: "batubara", standardName: "Bitumen Padat (Asbuton)", isMinerba: true };
  if (layerType === "mineral_logam") {
    if (/uranium|torium|radioaktif/.test(low)) return { groupCode: "mineral_radioaktif", standardName: name || "Mineral Radioaktif", isMinerba: true };
    return { groupCode: "mineral_logam", standardName: name || "Mineral Logam Lainnya", isMinerba: true };
  }
  if (low === "batugamping") {
    if (sub.includes("bangunan")) return { groupCode: "batuan_mblb", standardName: "Batugamping Bangunan", isMinerba: true };
    return { groupCode: "mineral_bukan_logam_tertentu", standardName: "Batugamping Industri", isMinerba: true };
  }
  if (low === "pasirkuarsa" || low === "pasir kuarsa") return { groupCode: "mineral_bukan_logam_tertentu", standardName: "Pasir Kuarsa / Silika", isMinerba: true };
  if (low === "batukuarsa") return { groupCode: "mineral_bukan_logam_tertentu", standardName: "Batu Kuarsa", isMinerba: true };
  if (MBL_TERTENTU_SET.has(low)) return { groupCode: "mineral_bukan_logam_tertentu", standardName: name, isMinerba: true };
  if (low === "lempung") {
    if (sub.includes("bangunan")) return { groupCode: "batuan_mblb", standardName: "Tanah Liat / Lempung Bangunan", isMinerba: true };
    return { groupCode: "mineral_bukan_logam", standardName: "Lempung Keramik", isMinerba: true };
  }
  if (BATUAN_SET.has(low) || sub.includes("bahan bangunan")) return { groupCode: "batuan_mblb", standardName: name || "Batuan / MBLB", isMinerba: true };
  return { groupCode: "mineral_bukan_logam", standardName: name || "Mineral Bukan Logam", isMinerba: true };
}

function resolveProvinceMeta(rawProv, rawCode) {
  const code = String(rawCode || "").trim().split(",")[0].trim().slice(0, 2);
  if (code && PROVINCE_BY_CODE.has(code)) return PROVINCE_BY_CODE.get(code);
  const nameRaw = String(rawProv || "").trim().split(",")[0].trim().toLowerCase().replace(/^provinsi\s+/i, "");
  if (PROV_ALIAS.has(nameRaw)) return PROVINCE_BY_CODE.get(PROV_ALIAS.get(nameRaw));
  if (PROVINCE_BY_NAME.has(nameRaw)) return PROVINCE_BY_NAME.get(nameRaw);
  for (const p of PROVINCES) {
    if (nameRaw && p.name.toLowerCase().includes(nameRaw)) return p;
  }
  return null;
}

function normalizeRegencyName(rawProvince, rawRegency, rawProvCode = "") {
  const provMeta = resolveProvinceMeta(rawProvince, rawProvCode);
  const r = String(rawRegency || "").trim().toLowerCase()
    .replace(/^kabupaten\s+/i, "")
    .replace(/^kab\.?\s+/i, "")
    .replace(/\s+/g, " ");
  if (!r) return null;

  const candidates = provMeta ? REGENCIES.filter((reg) => reg.provinceCode === provMeta.bpsCode) : REGENCIES;
  const found = candidates.find((reg) => {
    const canon = reg.name.toLowerCase().replace(/^kab\.\s+/i, "");
    const alias = reg.kspAlias.toLowerCase();
    return r === canon || r === alias || r === reg.name.toLowerCase();
  });
  if (found) return found;
  if (provMeta) {
    // Fallback global bila nama kab benar tapi kode prov BIG typo (mis. Donggala tercatat Sulut)
    return REGENCIES.find((reg) => {
      const canon = reg.name.toLowerCase().replace(/^kab\.\s+/i, "");
      const alias = reg.kspAlias.toLowerCase();
      return r === canon || r === alias || r === reg.name.toLowerCase();
    }) || null;
  }
  return null;
}

function findNearestRegency(lat, lng) {
  let best = null;
  let bestD = Infinity;
  for (const r of REGENCIES) {
    const d = (r.lat - lat) ** 2 + (r.lng - lng) ** 2;
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

module.exports = {
  REGIONS,
  PROVINCES,
  REGENCIES,
  PROVINCE_BY_CODE,
  PROVINCE_BY_NAME,
  REGENCY_BY_CODE,
  COMMODITY_GROUPS,
  QUALITY_GRADES,
  classifyEsdmCommodity,
  resolveProvinceMeta,
  normalizeRegencyName,
  findNearestRegency
};
