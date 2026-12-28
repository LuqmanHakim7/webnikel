/**
 * Konektor Resmi BIG One Map (Kebijakan Satu Peta — kspservices.big.go.id) — Cakupan Nasional 38 Provinsi
 * Seluruh endpoint terverifikasi 100% PUBLIK tanpa login melalui uji legend/query/geometri:
 *
 * 1. PUBLIK/PERIZINAN_DAN_PERTANAHAN/MapServer/4 (query) -> 4.608 Poligon Resmi WIUP seluruh Indonesia (Grade A)
 * 2. PUBLIK/KEHUTANAN/MapServer/10 (query) -> 58 Poligon Resmi PPKH Eksplorasi seluruh Indonesia (Grade A)
 * 3. PUBLIK/BATAS_WILAYAH/MapServer/19 (query) -> Poligon Resmi WKP Panas Bumi (Layer Energi Terpisah, Grade A)
 *
 * Mendukung query bertahap (chunked per kode provinsi / pulau) dengan paginasi resultOffset agar aman dari timeout Vercel.
 */

const {
  PROVINCES,
  REGENCIES,
  COMMODITY_GROUPS,
  resolveProvinceMeta,
  normalizeRegencyName
} = require("./reference");
const { computeBbox, geometryAreaHa, simplifyRing, computeSha256 } = require("./geo");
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

const REGION_CACHE = new Map();
let BIG_PPKH_CACHE = null;
let BIG_WKP_CACHE = null;
const CACHE_TTL_MS = 1000 * 60 * 60;

// Pemetaan kode provinsi BIG lama (91/92) ke 6 provinsi Papua modern saat sinkronisasi
function expandBigProvinceQueryCodes(codes) {
  const out = new Set();
  for (const c of codes || []) {
    const s = String(c || "").trim();
    if (!s) continue;
    out.add(s);
    if (["93", "94", "95"].includes(s)) out.add("91");
    if (s === "96") out.add("92");
  }
  return [...out];
}

function epochToIsoDate(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return null;
  try {
    return new Date(n).toISOString().slice(0, 10);
  } catch {
    return null;
  }
}

function ringsToMultiPolygon(rings, tolerance = 0.0005) {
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
  if (/nikel|emas|tembaga|besi|kromit|mangan|bauksit|timah|perak|timbal|seng|galena|kobal|dmp|zirkon|mineral logam/.test(low)) {
    let std = txt;
    if (low.includes("nikel")) std = low.includes("dmp") ? "Nikel DMP" : "Nikel";
    else if (low.includes("emas")) std = "Emas";
    else if (low.includes("bauksit")) std = "Bauksit";
    else if (low.includes("timah")) std = "Timah";
    else if (low.includes("besi")) std = "Bijih Besi";
    else if (low.includes("tembaga")) std = "Tembaga";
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
  if (/pasir kuarsa|silika|kuarsit|batu gamping|batugamping|dolomit|felspar|feldspar|kaolin|bentonit|zeolit|magnesit|gipsum|fosfat|belerang|grafit|kalsit/.test(low)) {
    return { groupCode: "mineral_bukan_logam_tertentu", standardName: low.includes("gamping") ? "Batugamping" : txt };
  }
  if (/batu gunung|batuan|sirtu|kerikil|pasir|andesit|granit|marmer|peridotit|tanah urug|tanah merah|laterit|lempung|tras|basal|gabro|diorit/.test(low)) {
    return { groupCode: "batuan_mblb", standardName: txt };
  }
  return { groupCode: "mineral_bukan_logam", standardName: txt };
}

function resolveWiupAdminNational(provRaw, idProvRaw, kabRaw) {
  const kb = String(kabRaw || "").trim();
  const firstKab = kb.split(",")[0].trim();
  const provMeta = resolveProvinceMeta(provRaw, idProvRaw);

  const regMatch = normalizeRegencyName(provMeta?.name || provRaw || "", firstKab, provMeta?.bpsCode || idProvRaw || "");
  if (regMatch) {
    return {
      region: regMatch.region,
      provinceCode: regMatch.provinceCode,
      province: regMatch.province,
      regency: regMatch.name,
      bpsCode: regMatch.bpsCode,
      rawKab: kb
    };
  }
  if (provMeta) {
    return {
      region: provMeta.region,
      provinceCode: provMeta.bpsCode,
      province: provMeta.name,
      regency: firstKab || "Lintas / Tidak dirinci",
      bpsCode: provMeta.bpsCode,
      rawKab: kb
    };
  }
  return {
    region: "Lainnya",
    provinceCode: "00",
    province: String(provRaw || "Perairan / Lintas Provinsi").trim(),
    regency: firstKab || "Perairan / Lintas Wilayah",
    bpsCode: "00",
    rawKab: kb
  };
}

function deriveWiupStatuses(attr) {
  const statusCode = String(attr.status ?? "").trim();
  const endDate = epochToIsoDate(attr.datend);
  const nowDate = new Date().toISOString().slice(0, 10);
  const isExpiredByDate = Boolean(endDate && endDate < nowDate);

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

async function fetchBigWiupByProvinceCodes(provinceCodes, { forceRefresh = false } = {}) {
  const codes = [...new Set((provinceCodes || []).map((c) => String(c).trim()).filter(Boolean))].sort();
  const cacheKey = codes.length ? `wiup:${codes.join(",")}` : "wiup:default_sul";
  const now = Date.now();
  if (!forceRefresh && REGION_CACHE.has(cacheKey)) {
    const hit = REGION_CACHE.get(cacheKey);
    if (now - hit.fetchedMs < CACHE_TTL_MS) return { ...hit.data, fromCache: true };
  }

  const queryCodes = expandBigProvinceQueryCodes(codes.length ? codes : ["72", "74"]);
  const codeListSql = queryCodes.map((c) => `'${c.replace(/'/g, "")}'`).join(",");
  const likeClauses = queryCodes.map((c) => `idprov LIKE '${c.replace(/'/g, "")},%'`);
  const whereClause = `idprov IN (${codeListSql}) OR ${likeClauses.join(" OR ")}`;

  const fetchedAt = new Date().toISOString();
  const allFeatures = [];
  let offset = 0;
  const pageSize = 1000;

  try {
    for (let page = 0; page < 4; page++) {
      const params = new URLSearchParams({
        where: whereClause,
        outFields: "objectid,issuer,prov,idprov,kab,idkab,nmoprt,tipopr,adoprt,skblok,tiptmb,datstr,datend,lublok,status,locate,commdt,clascmd,idblok,datcrte,srs_id",
        returnGeometry: "true",
        outSR: "4326",
        geometryPrecision: "5",
        maxAllowableOffset: "0.0006",
        resultOffset: String(offset),
        resultRecordCount: String(pageSize),
        f: "json"
      });

      const resp = await fetchWithRetry(`${BIG_ENDPOINTS.wiupQuery}?${params.toString()}`, {}, { retries: 2, timeoutMs: 22000 });
      const json = await resp.json();
      if (!json || json.error || !Array.isArray(json.features)) {
        throw new Error(json?.error?.message || "Respons BIG One Map WIUP tidak valid");
      }
      allFeatures.push(...json.features);
      if (!json.exceededTransferLimit || json.features.length < pageSize) break;
      offset += pageSize;
    }

    const dedup = new Set();
    const records = [];
    let invalidGeomCount = 0;
    let maxSourceDate = null;

    for (const f of allFeatures) {
      const a = f.attributes || {};
      const admin = resolveWiupAdminNational(a.prov, a.idprov, a.kab);
      const geometry = ringsToMultiPolygon(f.geometry?.rings, 0.0005);
      if (!geometry) {
        invalidGeomCount++;
        continue;
      }

      const key = `${a.idblok || "no-wiup"}:${a.objectid}`;
      if (dedup.has(key)) continue;
      dedup.add(key);

      const cls = classifyWiupCommodity(a.commdt);
      const srcUpdated = epochToIsoDate(a.datcrte);
      if (srcUpdated && (!maxSourceDate || srcUpdated > maxSourceDate)) maxSourceDate = srcUpdated;

      const bbox = computeBbox(geometry);
      const centerLat = bbox ? Number(((bbox[1] + bbox[3]) / 2).toFixed(5)) : null;
      const centerLng = bbox ? Number(((bbox[0] + bbox[2]) / 2).toFixed(5)) : null;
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
        region: admin.region,
        provinceCode: admin.provinceCode,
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
        ...statuses,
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

    const byProvince = {};
    const byRegency = {};
    const byGroup = {};
    for (const g of COMMODITY_GROUPS.filter((x) => x.isMinerba)) byGroup[g.code] = 0;
    for (const rec of records) {
      byProvince[rec.province] = (byProvince[rec.province] || 0) + 1;
      byRegency[rec.regency] = (byRegency[rec.regency] || 0) + 1;
      if (byGroup[rec.groupCode] !== undefined) byGroup[rec.groupCode]++;
    }

    const payload = {
      ok: true,
      source_id: "big_onemap_wiup",
      source_name: "BIG One Map — Peta Wilayah Izin Usaha Pertambangan (KSP Nasional)",
      source_url: BIG_ENDPOINTS.wiupSourceUrl,
      source_updated_at: maxSourceDate || "2022-06-28",
      fetched_at: fetchedAt,
      last_verified_at: fetchedAt,
      crs: "EPSG:4326",
      geometry_type: "MultiPolygon",
      data_grade: "A",
      verification_status: "terverifikasi_ksp_big",
      update_label: "PEMBARUAN BERKALA",
      freshness_notice: `Poligon WIUP resmi dari layanan publik BIG One Map (Kebijakan Satu Peta). Tanggal pembaruan terbaru pada atribut sumber: ${maxSourceDate || "2022-06-28"}. Perubahan SK terbaru diverifikasi di MODI/MOMI ESDM.`,
      isFallbackSnapshot: false,
      checksum: computeSha256(records.map((r) => `${r.id}:${r.wiupCode}:${r.computedAreaHa}`)),
      summary: {
        totalPolygons: records.length,
        invalidGeometrySkipped: invalidGeomCount,
        distinctCompanies: new Set(records.map((r) => r.companyName)).size,
        provincesCovered: Object.keys(byProvince).length,
        regenciesCovered: Object.keys(byRegency).length
      },
      byProvince,
      byRegency,
      byGroup,
      records
    };

    REGION_CACHE.set(cacheKey, { fetchedMs: now, data: payload });
    return { ...payload, fromCache: false };
  } catch (err) {
    if (REGION_CACHE.has(cacheKey)) {
      return { ...REGION_CACHE.get(cacheKey).data, fromCache: true, isFallbackSnapshot: true };
    }
    return { ok: false, source_id: "big_onemap_wiup", source_url: BIG_ENDPOINTS.wiupSourceUrl, fetched_at: fetchedAt, error: String(err?.message || err), records: [] };
  }
}

async function fetchOfficialBigWiup(opts = {}) {
  const codes = opts.provinceCodes || (opts.region ? PROVINCES.filter((p) => p.region === opts.region).map((p) => p.bpsCode) : ["72", "74"]);
  return fetchBigWiupByProvinceCodes(codes, opts);
}

async function fetchOfficialBigPpkh({ forceRefresh = false, national = true } = {}) {
  const now = Date.now();
  if (!forceRefresh && BIG_PPKH_CACHE && now - BIG_PPKH_CACHE.fetchedMs < CACHE_TTL_MS) {
    return { ...BIG_PPKH_CACHE.data, fromCache: true };
  }
  const fetchedAt = new Date().toISOString();
  const params = new URLSearchParams({
    where: national ? "1=1" : "kode_prov IN (72,74)",
    outFields: "objectid,kode_prov,nama_ppkh,no_ppkh,tgl_ppkh,luas_ppkh,kode_guna",
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: "5",
    maxAllowableOffset: "0.0005",
    resultRecordCount: "500",
    f: "json"
  });

  try {
    const resp = await fetchWithRetry(`${BIG_ENDPOINTS.ppkhQuery}?${params.toString()}`, {}, { retries: 2, timeoutMs: 15000 });
    const json = await resp.json();
    if (!json || json.error || !Array.isArray(json.features)) {
      throw new Error(json?.error?.message || "Respons BIG PPKH tidak valid");
    }

    let maxDate = null;
    const records = [];
    for (const f of json.features) {
      const a = f.attributes || {};
      const geometry = ringsToMultiPolygon(f.geometry?.rings, 0.0005);
      if (!geometry) continue;
      const skDate = epochToIsoDate(a.tgl_ppkh);
      if (skDate && (!maxDate || skDate > maxDate)) maxDate = skDate;
      const pCode = String(a.kode_prov || "").trim();
      const provMeta = resolveProvinceMeta("", pCode);
      records.push({
        id: `big-ppkh-${a.objectid}`,
        holderName: String(a.nama_ppkh || "").trim() || "Tidak tercatat",
        skNumber: String(a.no_ppkh || "").trim() || "Tidak tercatat",
        skDate,
        officialAreaHa: Number.isFinite(Number(a.luas_ppkh)) ? Number(a.luas_ppkh) : null,
        computedAreaHa: geometryAreaHa(geometry),
        region: provMeta?.region || "Lainnya",
        provinceCode: provMeta?.bpsCode || pCode || "00",
        province: provMeta?.name || "Indonesia",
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
    where: "1=1",
    outFields: "objectid,namaobj,luas,statuswil,tahapwil,remark,srs_id,metadata",
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: "4",
    maxAllowableOffset: "0.002",
    resultRecordCount: "200",
    f: "json"
  });

  try {
    const resp = await fetchWithRetry(`${BIG_ENDPOINTS.wkpQuery}?${params.toString()}`, {}, { retries: 2, timeoutMs: 14000 });
    const json = await resp.json();
    if (!json || json.error || !Array.isArray(json.features)) {
      throw new Error(json?.error?.message || "Respons BIG WKP tidak valid");
    }

    const records = [];
    for (const f of json.features) {
      const a = f.attributes || {};
      const geometry = ringsToMultiPolygon(f.geometry?.rings, 0.002);
      if (!geometry) continue;
      const bbox = computeBbox(geometry);
      records.push({
        id: `big-wkp-${a.objectid}`,
        name: String(a.namaobj || "").trim() || "WKP Panas Bumi",
        areaHa: Number.isFinite(Number(a.luas)) ? Number(a.luas) : geometryAreaHa(geometry),
        statusWilayah: String(a.statuswil || "").trim() || "Wilayah Kerja Panas Bumi",
        stage: String(a.tahapwil || "").trim() || "Panas Bumi",
        isMinerba: false,
        source_id: "big_onemap_wkp",
        source_name: "BIG One Map — Wilayah Kerja Panas Bumi (Layer Energi Terpisah)",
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
  fetchBigWiupByProvinceCodes,
  fetchOfficialBigWiup,
  fetchOfficialBigPpkh,
  fetchOfficialBigWkp
};
