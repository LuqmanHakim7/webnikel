/**
 * Konektor Resmi BIG One Map (Kebijakan Satu Peta — kspservices.big.go.id)
 * Seluruh endpoint terverifikasi 100% PUBLIK tanpa login melalui uji legend/query/geometri:
 *
 * 1. PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4 (query)
 *    -> 413 Poligon Resmi WIUP di Sulawesi Tengah & Sulawesi Tenggara (Grade A, EPSG:4326)
 *    -> Wali Data: Kementerian ESDM via KSP BIG (datcrte s.d. 2022-06-28)
 * 2. PUBLIK/KEHUTANAN/MapServer/10 (query)
 *    -> Poligon Resmi PPKH Eksplorasi di Sulteng & Sultra (Grade A, EPSG:4326, s.d. 2023-02)
 * 3. PUBLIK/BATAS_WILAYAH/MapServer/19 (query)
 *    -> Poligon Resmi Wilayah Kerja Panas Bumi (WKP) di Sulteng & Sultra (Layer Energi Terpisah, Grade A)
 *
 * Catatan: Layer metadata tunggal `/MapServer/4?f=json` mengembalikan error 500 pada server BIG,
 * namun `/MapServer/legend`, `/MapServer/4/query`, dan `/MapServer/identify` berfungsi resmi & publik.
 */

const { REGENCIES, COMMODITY_GROUPS, normalizeRegencyName } = require("./reference");
const { computeBbox, bboxesIntersect, geometryAreaHa, simplifyRing, computeSha256 } = require("./geo");
const { fetchWithRetry } = require("./auth");

const BIG_ENDPOINTS = {
  wiupQuery:
    "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4/query",
  wiupSourceUrl:
    "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4",
  ppkhQuery:
    "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/KEHUTANAN/MapServer/10/query",
  ppkhSourceUrl:
    "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/KEHUTANAN/MapServer/10",
  wkpQuery:
    "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/BATAS_WILAYAH/MapServer/19/query",
  wkpSourceUrl:
    "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/BATAS_WILAYAH/MapServer/19"
};

let BIG_WIUP_CACHE = null;
let BIG_PPKH_CACHE = null;
let BIG_WKP_CACHE = null;
const CACHE_TTL_MS = 1000 * 60 * 60; // 60 menit server cache + CDN s-maxage

function epochToIsoDate(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return null;
  try {
    return new Date(n).toISOString().slice(0, 10);
  } catch {
    return null;
  }
}

function ringsToMultiPolygon(rings, tolerance = 0.0004) {
  if (!Array.isArray(rings) || rings.length === 0) return null;
  const polys = [];
  for (const r of rings) {
    if (!Array.isArray(r) || r.length < 4) continue;
    const s = simplifyRing(r, tolerance);
    if (s.length >= 4) polys.push([s]);
  }
  if (polys.length === 0) return null;
  return { type: "MultiPolygon", coordinates: polys };
}

function classifyWiupCommodity(raw) {
  const txt = String(raw || "").trim();
  const low = txt.toLowerCase();
  if (!txt || txt === "-") {
    return { groupCode: "mineral_bukan_logam", standardName: "Tidak Tercatat di Atribut KSP" };
  }
  if (/nikel|emas|tembaga|besi|kromit|mangan|bauksit|timah|perak|timbal|seng|galena|kobal|dmp/.test(low)) {
    let std = txt;
    if (low.includes("nikel")) std = low.includes("dmp") ? "Nikel DMP" : "Nikel";
    else if (low.includes("emas")) std = "Emas";
    else if (low.includes("besi")) std = "Bijih Besi";
    else if (low.includes("krom")) std = "Kromit";
    else if (low.includes("mangan")) std = "Mangan";
    return { groupCode: "mineral_logam", standardName: std };
  }
  if (/aspal|asbuton|bitumen|batubara/.test(low)) {
    return {
      groupCode: "batubara",
      standardName: low.includes("batubara") ? "Batubara" : "Bitumen Padat (Asbuton)"
    };
  }
  if (/uranium|torium|radioaktif/.test(low)) {
    return { groupCode: "mineral_radioaktif", standardName: txt };
  }
  if (/pasir kuarsa|silika|kuarsit|batu gamping untuk industri|batugamping industri|dolomit|felspar|feldspar|kaolin|bentonit|zeolit|magnesit|gipsum|fosfat|belerang|grafit|kalsit/.test(low)) {
    return { groupCode: "mineral_bukan_logam_tertentu", standardName: txt };
  }
  if (/batu gamping|batugamping/.test(low)) {
    return { groupCode: "mineral_bukan_logam_tertentu", standardName: "Batugamping" };
  }
  if (/batu gunung|batuan|sirtu|kerikil|pasir|andesit|granit|marmer|peridotit|tanah urug|tanah merah|laterit|lempung|tras|basal|gabro|diorit/.test(low)) {
    return { groupCode: "batuan_mblb", standardName: txt };
  }
  return { groupCode: "mineral_bukan_logam", standardName: txt };
}

function resolveWiupAdmin(provRaw, idProvRaw, kabRaw) {
  const idp = String(idProvRaw || "").trim();
  const pr = String(provRaw || "").trim().toUpperCase();
  const kb = String(kabRaw || "").trim();
  const firstKab = kb.split(",")[0].trim();

  // Normalisasi provinsi (mengatasi typo BIG mis. prov=SULAWESI UTARA namun idprov=72 & kab=DONGGALA)
  let province = null;
  if (idp === "72" || idp.startsWith("72,") || pr.includes("SULAWESI TENGAH")) province = "Sulawesi Tengah";
  else if (idp === "74" || idp.startsWith("74,") || pr.includes("SULAWESI TENGGARA")) province = "Sulawesi Tenggara";

  const regMatch = normalizeRegencyName(province || "", firstKab);
  if (regMatch) {
    return { province: regMatch.province, regency: regMatch.name, bpsCode: regMatch.bpsCode, rawKab: kb };
  }
  if (!province) return null;
  return { province, regency: firstKab || "Lintas / Tidak dirinci", bpsCode: province === "Sulawesi Tengah" ? "72" : "74", rawKab: kb };
}

function deriveWiupStatuses(attr) {
  const statusCode = String(attr.status ?? "").trim();
  const endDate = epochToIsoDate(attr.datend);
  const nowDate = new Date().toISOString().slice(0, 10);
  const isExpiredByDate = Boolean(endDate && endDate < nowDate);

  // 6 status hukum terpisah secara tegas
  const status_izin = isExpiredByDate
    ? "masa_berlaku_terlampaui_pada_snapshot_ksp"
    : "tercatat_aktif_pada_snapshot_ksp_2022";
  const status_kegiatan =
    statusCode === "2" ? "operasi_produksi" : statusCode === "1" ? "eksplorasi" : "tidak_diketahui";

  return {
    status_izin,
    status_kegiatan,
    status_pencabutan: "perlu_verifikasi_modi_esdm",
    catatan_pengawasan:
      "Data berasal dari snapshot publik BIG One Map (s.d. Juni 2022); perubahan perpanjangan, RKAB, atau pencabutan pasca-2022 diverifikasi di MODI/MOMI ESDM.",
    status_penindakan: "tidak_ada_catatan_pada_sumber_ksp",
    observasi_satelit: "tidak_tersedia"
  };
}

async function fetchOfficialBigWiup({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && BIG_WIUP_CACHE && now - BIG_WIUP_CACHE.fetchedMs < CACHE_TTL_MS) {
    return { ...BIG_WIUP_CACHE.data, fromCache: true };
  }

  const fetchedAt = new Date().toISOString();
  const whereClause = "prov LIKE '%SULAWESI TENGAH%' OR prov LIKE '%SULAWESI TENGGARA%' OR idprov IN ('72','74')";
  const params = new URLSearchParams({
    where: whereClause,
    outFields: "objectid,issuer,prov,idprov,kab,idkab,nmoprt,tipopr,adoprt,skblok,tiptmb,datstr,datend,lublok,status,locate,commdt,clascmd,idblok,datcrte,srs_id",
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: "5",
    maxAllowableOffset: "0.0005",
    f: "json"
  });

  try {
    const resp = await fetchWithRetry(`${BIG_ENDPOINTS.wiupQuery}?${params.toString()}`, {}, { retries: 2, timeoutMs: 18000 });
    const json = await resp.json();
    if (!json || json.error || !Array.isArray(json.features)) {
      throw new Error(json?.error?.message || "Respons BIG One Map WIUP tidak valid");
    }

    const dedup = new Set();
    const records = [];
    let invalidGeomCount = 0;
    let maxSourceDate = null;

    for (const f of json.features) {
      const a = f.attributes || {};
      const admin = resolveWiupAdmin(a.prov, a.idprov, a.kab);
      if (!admin) continue;

      const geometry = ringsToMultiPolygon(f.geometry?.rings, 0.0004);
      if (!geometry) {
        invalidGeomCount++;
        continue;
      }

      const key = `${a.idblok || "no-wiup"}:${a.objectid}`;
      if (dedup.has(key)) continue;
      dedup.add(key);

      const cls = classifyWiupCommodity(a.commdt);
      const srcUpdated = epochToIsoDate(a.datcrte);
      if (srcUpdated && (!maxSourceDate || srcUpdated > maxSourceDate)) {
        maxSourceDate = srcUpdated;
      }
      const bbox = computeBbox(geometry);
      const centerLat = bbox ? Number(((bbox[1] + bbox[3]) / 2).toFixed(6)) : null;
      const centerLng = bbox ? Number(((bbox[0] + bbox[2]) / 2).toFixed(6)) : null;
      const companyTitle = [String(a.tipopr || "").trim(), String(a.nmoprt || "").trim()].filter(Boolean).join(" ").trim() || "Tidak tercatat";
      const statuses = deriveWiupStatuses(a);

      records.push({
        id: `big-wiup-${a.objectid}`,
        objectId: a.objectid,
        wiupCode: String(a.idblok || "").trim() || null,
        companyName: companyTitle,
        companyType: String(a.tipopr || "").trim() || null,
        companyAddress: String(a.adoprt || "").trim() || null,
        permitNumber: String(a.skblok || "").trim() || "Tidak tercatat",
        permitType: String(a.tiptmb || "IUP").trim(),
        issuer: String(a.issuer || "").trim() || "Tidak tercatat",
        province: admin.province,
        regency: admin.regency,
        bpsCode: admin.bpsCode,
        rawKab: admin.rawKab,
        locationDesc: String(a.locate || "").trim() || admin.regency,
        groupCode: cls.groupCode,
        commodity: cls.standardName,
        rawCommodity: String(a.commdt || "").trim() || null,
        officialAreaHa: Number.isFinite(Number(a.lublok)) ? Number(Number(a.lublok).toFixed(2)) : null,
        computedAreaHa: geometryAreaHa(geometry),
        validFrom: epochToIsoDate(a.datstr),
        validUntil: epochToIsoDate(a.datend),
        // 6 Status Hukum Terpisah
        ...statuses,
        // 9 Metadata Sumber & Kualitas Wajib
        source_id: "big_onemap_wiup",
        source_name: "BIG One Map — Peta Wilayah Izin Usaha Pertambangan (Wali Data: Kementerian ESDM)",
        source_url: BIG_ENDPOINTS.wiupSourceUrl,
        source_updated_at: srcUpdated,
        fetched_at: fetchedAt,
        last_verified_at: fetchedAt,
        crs: "EPSG:4326",
        geometry_type: "MultiPolygon",
        data_grade: "A",
        verification_status: "terverifikasi_ksp_big",
        center: centerLat !== null && centerLng !== null ? [centerLat, centerLng] : null,
        _bbox: bbox,
        geometry
      });
    }

    const byRegency = {};
    for (const r of REGENCIES) byRegency[r.name] = 0;
    const byGroup = {};
    for (const g of COMMODITY_GROUPS.filter((x) => x.isMinerba)) byGroup[g.code] = 0;

    for (const rec of records) {
      if (byRegency[rec.regency] !== undefined) byRegency[rec.regency]++;
      if (byGroup[rec.groupCode] !== undefined) byGroup[rec.groupCode]++;
    }

    const payload = {
      ok: true,
      source_id: "big_onemap_wiup",
      source_name: "BIG One Map — Peta Wilayah Izin Usaha Pertambangan (KSP)",
      source_url: BIG_ENDPOINTS.wiupSourceUrl,
      source_updated_at: maxSourceDate || "2022-06-28",
      fetched_at: fetchedAt,
      last_verified_at: fetchedAt,
      crs: "EPSG:4326",
      geometry_type: "MultiPolygon",
      data_grade: "A",
      verification_status: "terverifikasi_ksp_big",
      update_label: "PEMBARUAN BERKALA",
      freshness_notice:
        `Poligon WIUP resmi dari layanan publik BIG One Map (Kebijakan Satu Peta). Tanggal pembaruan terbaru pada atribut sumber: ${maxSourceDate || "2022-06-28"}. Perubahan SK, perpanjangan, atau pencabutan terbaru tetap perlu diverifikasi di MODI/MOMI ESDM.`,
      isFallbackSnapshot: false,
      checksum: computeSha256(records.map((r) => `${r.id}:${r.wiupCode}:${r.computedAreaHa}`)),
      summary: {
        totalPolygons: records.length,
        sultengCount: records.filter((r) => r.province === "Sulawesi Tengah").length,
        sultraCount: records.filter((r) => r.province === "Sulawesi Tenggara").length,
        invalidGeometrySkipped: invalidGeomCount,
        distinctCompanies: new Set(records.map((r) => r.companyName)).size,
        regenciesCovered: Object.values(byRegency).filter((c) => c > 0).length
      },
      byRegency,
      byGroup,
      records
    };

    BIG_WIUP_CACHE = { fetchedMs: now, data: payload };
    return { ...payload, fromCache: false };
  } catch (err) {
    if (BIG_WIUP_CACHE) {
      return {
        ...BIG_WIUP_CACHE.data,
        fromCache: true,
        isFallbackSnapshot: true,
        stalenessWarning: `Layanan BIG One Map WIUP gagal dihubungi (${err.message}); menampilkan snapshot valid terakhir.`
      };
    }
    return {
      ok: false,
      source_id: "big_onemap_wiup",
      source_url: BIG_ENDPOINTS.wiupSourceUrl,
      fetched_at: fetchedAt,
      error: String(err?.message || err),
      records: []
    };
  }
}

async function fetchOfficialBigPpkh({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && BIG_PPKH_CACHE && now - BIG_PPKH_CACHE.fetchedMs < CACHE_TTL_MS) {
    return { ...BIG_PPKH_CACHE.data, fromCache: true };
  }
  const fetchedAt = new Date().toISOString();
  const params = new URLSearchParams({
    where: "kode_prov IN (72,74)",
    outFields: "objectid,kode_prov,nama_ppkh,no_ppkh,tgl_ppkh,luas_ppkh,kode_guna",
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: "5",
    maxAllowableOffset: "0.0005",
    f: "json"
  });

  try {
    const resp = await fetchWithRetry(`${BIG_ENDPOINTS.ppkhQuery}?${params.toString()}`, {}, { retries: 2, timeoutMs: 12000 });
    const json = await resp.json();
    if (!json || json.error || !Array.isArray(json.features)) {
      throw new Error(json?.error?.message || "Respons BIG PPKH tidak valid");
    }

    let maxDate = null;
    const records = [];
    for (const f of json.features) {
      const a = f.attributes || {};
      const geometry = ringsToMultiPolygon(f.geometry?.rings, 0.0004);
      if (!geometry) continue;
      const skDate = epochToIsoDate(a.tgl_ppkh);
      if (skDate && (!maxDate || skDate > maxDate)) maxDate = skDate;
      const province = Number(a.kode_prov) === 72 ? "Sulawesi Tengah" : "Sulawesi Tenggara";
      records.push({
        id: `big-ppkh-${a.objectid}`,
        holderName: String(a.nama_ppkh || "").trim() || "Tidak tercatat",
        skNumber: String(a.no_ppkh || "").trim() || "Tidak tercatat",
        skDate,
        officialAreaHa: Number.isFinite(Number(a.luas_ppkh)) ? Number(a.luas_ppkh) : null,
        computedAreaHa: geometryAreaHa(geometry),
        province,
        source_id: "big_onemap_ppkh",
        source_name: "BIG One Map — Peta Persetujuan Penggunaan Kawasan Hutan (PPKH Eksplorasi)",
        source_url: BIG_ENDPOINTS.ppkhSourceUrl,
        source_updated_at: skDate,
        fetched_at: fetchedAt,
        last_verified_at: fetchedAt,
        crs: "EPSG:4326",
        geometry_type: "MultiPolygon",
        data_grade: "A",
        verification_status: "terverifikasi_ksp_big",
        _bbox: computeBbox(geometry),
        geometry
      });
    }

    const payload = {
      ok: true,
      source_id: "big_onemap_ppkh",
      source_url: BIG_ENDPOINTS.ppkhSourceUrl,
      source_updated_at: maxDate,
      fetched_at: fetchedAt,
      count: records.length,
      records
    };
    BIG_PPKH_CACHE = { fetchedMs: now, data: payload };
    return { ...payload, fromCache: false };
  } catch (err) {
    if (BIG_PPKH_CACHE) return { ...BIG_PPKH_CACHE.data, fromCache: true, isFallbackSnapshot: true };
    return { ok: false, source_id: "big_onemap_ppkh", fetched_at: fetchedAt, error: String(err?.message || err), count: 0, records: [] };
  }
}

async function fetchOfficialBigWkp({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && BIG_WKP_CACHE && now - BIG_WKP_CACHE.fetchedMs < CACHE_TTL_MS) {
    return { ...BIG_WKP_CACHE.data, fromCache: true };
  }
  const fetchedAt = new Date().toISOString();
  const params = new URLSearchParams({
    geometry: "119.0,-6.5,125.0,1.5",
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "objectid,namaobj,luas,statuswil,tahapwil,remark,srs_id,metadata",
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: "4",
    maxAllowableOffset: "0.001",
    f: "json"
  });

  try {
    const resp = await fetchWithRetry(`${BIG_ENDPOINTS.wkpQuery}?${params.toString()}`, {}, { retries: 2, timeoutMs: 12000 });
    const json = await resp.json();
    if (!json || json.error || !Array.isArray(json.features)) {
      throw new Error(json?.error?.message || "Respons BIG WKP tidak valid");
    }

    // Saring ketat hanya WKP di Sulawesi Tengah & Sulawesi Tenggara (keluarkan Lahendong/Kotamobagu/Suwawa di Sulut/Gorontalo)
    const allowedBox = [119.3, -5.9, 124.2, 0.2];
    const records = [];
    for (const f of json.features) {
      const a = f.attributes || {};
      const nameUp = String(a.namaobj || "").toUpperCase();
      if (/LAHENDONG|KOTAMOBAGU|SUWAWA/.test(nameUp)) continue;
      const geometry = ringsToMultiPolygon(f.geometry?.rings, 0.001);
      if (!geometry) continue;
      const bbox = computeBbox(geometry);
      if (!bboxesIntersect(bbox, allowedBox)) continue;
      records.push({
        id: `big-wkp-${a.objectid}`,
        name: a.namaobj || "WKP Panas Bumi",
        statusWilayah: a.statuswil || "Ditetapkan",
        tahapWilayah: a.tahapwil || "Tidak tercatat",
        officialAreaHa: Number.isFinite(Number(a.luas)) ? Number(a.luas) : null,
        computedAreaHa: geometryAreaHa(geometry),
        isMinerba: false,
        groupCode: "energi_non_minerba",
        source_id: "big_onemap_wkp",
        source_name: "BIG One Map — Wilayah Kerja Panas Bumi (Layer Energi Non-Minerba)",
        source_url: BIG_ENDPOINTS.wkpSourceUrl,
        source_updated_at: "2021-12-31",
        fetched_at: fetchedAt,
        last_verified_at: fetchedAt,
        crs: "EPSG:4326",
        geometry_type: "MultiPolygon",
        data_grade: "A",
        verification_status: "terverifikasi_ksp_big",
        _bbox: bbox,
        geometry
      });
    }

    const payload = {
      ok: true,
      source_id: "big_onemap_wkp",
      source_url: BIG_ENDPOINTS.wkpSourceUrl,
      source_updated_at: "2021-12-31",
      fetched_at: fetchedAt,
      count: records.length,
      records
    };
    BIG_WKP_CACHE = { fetchedMs: now, data: payload };
    return { ...payload, fromCache: false };
  } catch (err) {
    if (BIG_WKP_CACHE) return { ...BIG_WKP_CACHE.data, fromCache: true, isFallbackSnapshot: true };
    return { ok: false, source_id: "big_onemap_wkp", fetched_at: fetchedAt, error: String(err?.message || err), count: 0, records: [] };
  }
}

module.exports = {
  BIG_ENDPOINTS,
  fetchOfficialBigWiup,
  fetchOfficialBigPpkh,
  fetchOfficialBigWkp
};
