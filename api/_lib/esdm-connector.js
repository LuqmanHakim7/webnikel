/**
 * Konektor Resmi Geoportal ESDM (ArcGIS REST API Publik — WGS84 EPSG:4326)
 *
 * Layanan yang terverifikasi publik & dapat diquery secara sah:
 * 1. gis1/SJN/Batas_Administrasi_KSP_Area/MapServer/1  -> Batas 30 Kab/Kota Sulteng & Sultra (Polygon, Grade A)
 * 2. gis4/BGD_TU/Potensi_Sumber_Daya_dan_Cadangan_Mineral_Logam/MapServer/0 -> Potensi Mineral Logam (Point, Grade A)
 * 3. gis4/BGD_TU/Potensi_Mineral_Bukan_Logam_dan_Batuan/MapServer/0 -> Potensi MBL, MBLJT & Batuan (Point, Grade A)
 * 4. gis4/BGD_TU/Potensi_Batubara/MapServer/0 -> Potensi Batubara (Point, Grade A)
 * 5. gis4/BGD_TU/Bitumen_Padat/MapServer/0 -> Bitumen Padat / Aspal Buton (Point, Grade A)
 * 6. gis4/BGD_TU/Potensi_Sumber_Daya_dan_Cadangan_Panas_Bumi/MapServer/0 -> Energi Panas Bumi (Layer Terpisah, Grade A)
 * 7. gis3/DMEW/Wilayah_Kerja_Migas_Konvensional/MapServer/0 -> Energi WK Migas (Layer Terpisah, Polygon, Grade A)
 *
 * Fallback: Bila Geoportal ESDM gagal diakses, mempertahankan snapshot valid terakhir (tidak mengganti dengan dummy).
 */

const { REGENCIES, COMMODITY_GROUPS, classifyEsdmCommodity, normalizeRegencyName } = require("./reference");
const {
  SULTENG_SULTRA_BBOX,
  isValidCoord,
  computeBbox,
  bboxesIntersect,
  findAdminUnit,
  geometryAreaHa,
  simplifyRing,
  computeSha256
} = require("./geo");
const { fetchWithRetry } = require("./auth");

const BBOX_PARAM = `${SULTENG_SULTRA_BBOX.minLng},${SULTENG_SULTRA_BBOX.minLat},${SULTENG_SULTRA_BBOX.maxLng},${SULTENG_SULTRA_BBOX.maxLat}`;

const ENDPOINTS = {
  adminBoundaries:
    "https://geoportal.esdm.go.id/gis1/rest/services/SJN/Batas_Administrasi_KSP_Area/MapServer/1/query",
  mineralLogam:
    "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Sumber_Daya_dan_Cadangan_Mineral_Logam/MapServer/0/query",
  nonLogamBatuan:
    "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Mineral_Bukan_Logam_dan_Batuan/MapServer/0/query",
  batubara:
    "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Batubara/MapServer/0/query",
  bitumenPadat:
    "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Bitumen_Padat/MapServer/0/query",
  panasBumi:
    "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Sumber_Daya_dan_Cadangan_Panas_Bumi/MapServer/0/query",
  wkMigas:
    "https://geoportal.esdm.go.id/gis3/rest/services/DMEW/Wilayah_Kerja_Migas_Konvensional/MapServer/0/query"
};

// In-memory last-valid snapshot cache (hangat selama instance serverless aktif)
let ADMIN_CACHE = null;
let ESDM_CACHE = null;
const CACHE_TTL_MS = 1000 * 60 * 60; // 60 menit (selaras siklus auto-sync 1 jam)

function esriRingsToMultiPolygonCoords(rings, toleranceDeg = 0.0022) {
  if (!Array.isArray(rings) || rings.length === 0) return [];
  const polys = [];
  for (const ring of rings) {
    if (!Array.isArray(ring) || ring.length < 4) continue;
    const simp = simplifyRing(ring, toleranceDeg);
    if (simp.length >= 4) polys.push([simp]);
  }
  return polys;
}

async function fetchOfficialAdminBoundaries({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && ADMIN_CACHE && now - ADMIN_CACHE.fetchedMs < CACHE_TTL_MS) {
    return { ...ADMIN_CACHE.data, fromCache: true };
  }

  const params = new URLSearchParams({
    where: "wadmpr IN ('Sulawesi Tengah','Sulawesi Tenggara')",
    outFields: "wadmpr,wadmkk,kdbbps",
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: "4",
    maxAllowableOffset: "0.0025",
    f: "json"
  });

  try {
    const resp = await fetchWithRetry(`${ENDPOINTS.adminBoundaries}?${params.toString()}`, {}, { retries: 2, timeoutMs: 12000 });
    const json = await resp.json();
    if (!json || json.error || !Array.isArray(json.features)) {
      throw new Error(json?.error?.message || "Respons Geoportal KSP tidak valid");
    }

    // Gabungkan bagian pulau (mis. Buton, Muna, Wakatobi) menjadi tepat 30 MultiPolygon baku
    const grouped = new Map();
    for (const feat of json.features) {
      const prov = feat.attributes?.wadmpr;
      const rawKab = feat.attributes?.wadmkk;
      const norm = normalizeRegencyName(prov, rawKab);
      if (!norm) continue;
      const key = norm.bpsCode;
      if (!grouped.has(key)) {
        grouped.set(key, {
          reg: norm,
          multiCoords: []
        });
      }
      const parts = esriRingsToMultiPolygonCoords(feat.geometry?.rings, 0.0022);
      grouped.get(key).multiCoords.push(...parts);
    }

    const features = [];
    for (const reg of REGENCIES) {
      const entry = grouped.get(reg.bpsCode);
      if (!entry || entry.multiCoords.length === 0) continue;
      const geometry = {
        type: "MultiPolygon",
        coordinates: entry.multiCoords
      };
      const bbox = computeBbox(geometry);
      features.push({
        type: "Feature",
        properties: {
          bpsCode: reg.bpsCode,
          province: reg.province,
          regency: reg.name,
          kind: reg.kind,
          crs: "EPSG:4326",
          qualityGrade: "A",
          sourceName: "Geoportal ESDM — SJN Batas Administrasi KSP (BIG)",
          areaHaApprox: geometryAreaHa(geometry)
        },
        geometry,
        _bbox: bbox
      });
    }

    const fetchedAt = new Date().toISOString();
    const payload = {
      type: "FeatureCollection",
      crs: "EPSG:4326",
      qualityGrade: "A",
      sourceName: "Geoportal ESDM — SJN Batas Administrasi KSP Area",
      sourceUrl: "https://geoportal.esdm.go.id/gis1/rest/services/SJN/Batas_Administrasi_KSP_Area/MapServer/1",
      fetchedAt,
      sourceUpdatedAt: null,
      updateCadence: "Berkala instansi (BIG / ESDM)",
      regencyCount: features.length,
      expectedRegencyCount: REGENCIES.length,
      isFallbackSnapshot: false,
      checksum: computeSha256(features.map((f) => `${f.properties.bpsCode}:${f.geometry.coordinates.length}`)),
      features
    };

    ADMIN_CACHE = { fetchedMs: now, data: payload };
    return { ...payload, fromCache: false };
  } catch (err) {
    if (ADMIN_CACHE) {
      return {
        ...ADMIN_CACHE.data,
        fromCache: true,
        isFallbackSnapshot: true,
        stalenessWarning: `Sumber Geoportal ESDM gagal dihubungi (${err.message}); menampilkan snapshot valid terakhir.`
      };
    }
    return {
      type: "FeatureCollection",
      crs: "EPSG:4326",
      qualityGrade: "A",
      sourceName: "Geoportal ESDM — SJN Batas Administrasi KSP Area",
      sourceUrl: "https://geoportal.esdm.go.id/gis1/rest/services/SJN/Batas_Administrasi_KSP_Area/MapServer/1",
      fetchedAt: new Date().toISOString(),
      regencyCount: 0,
      expectedRegencyCount: REGENCIES.length,
      isFallbackSnapshot: false,
      error: String(err?.message || err),
      features: []
    };
  }
}

async function queryEsriLayer(url, outFields, { returnGeometry = true, maxOffset = null } = {}) {
  const params = new URLSearchParams({
    geometry: BBOX_PARAM,
    geometryType: "esriGeometryEnvelope",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields,
    returnGeometry: returnGeometry ? "true" : "false",
    outSR: "4326",
    f: "json"
  });
  if (maxOffset) params.set("maxAllowableOffset", String(maxOffset));
  const resp = await fetchWithRetry(`${url}?${params.toString()}`, {}, { retries: 2, timeoutMs: 12000 });
  const json = await resp.json();
  if (!json || json.error) {
    throw new Error(json?.error?.message || "ArcGIS REST error");
  }
  return Array.isArray(json.features) ? json.features : [];
}

function nearestCoastalRegency(lng, lat, adminFeatures) {
  // Toleransi sangat ketat (<= 0.035 derajat ~3.8 km) khusus untuk titik pesisir/pulau kecil
  // akibat generalisasi garis pantai KSP; titik provinsi tetangga (>4 km di luar) tetap dibuang.
  let best = null;
  let bestDist = 0.035;
  for (const f of adminFeatures) {
    const b = f._bbox;
    if (!b) continue;
    const dx = lng < b[0] ? b[0] - lng : lng > b[2] ? lng - b[2] : 0;
    const dy = lat < b[1] ? b[1] - lat : lat > b[3] ? lat - b[3] : 0;
    const dist = Math.hypot(dx, dy);
    if (dist < bestDist) {
      bestDist = dist;
      best = {
        province: f.properties.province,
        regency: f.properties.regency,
        bpsCode: f.properties.bpsCode
      };
    }
  }
  return best;
}

function resolvePointAdmin(lng, lat, adminFeatures, hintProv = "", hintKab = "") {
  if (hintProv || hintKab) {
    const provLow = String(hintProv || "").toLowerCase();
    if (provLow && provLow !== "sulawesi tengah" && provLow !== "sulawesi tenggara") {
      return null; // Jelas bukan Sulteng/Sultra (mis. Sulsel / Malut)
    }
    const byName = normalizeRegencyName(hintProv, hintKab);
    if (byName) {
      return { province: byName.province, regency: byName.name, bpsCode: byName.bpsCode };
    }
  }
  if (adminFeatures && adminFeatures.length > 0) {
    const exact = findAdminUnit(lng, lat, adminFeatures);
    if (exact) return exact;
    return nearestCoastalRegency(lng, lat, adminFeatures);
  }
  return null;
}

function cleanNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function mapStageToActivityStatus(rawStage) {
  const s = String(rawStage || "").toLowerCase();
  if (s.includes("operasi") || s.includes("produksi")) return "operasi_produksi";
  if (s.includes("konstruksi")) return "konstruksi";
  if (s.includes("eksplorasi") || s.includes("prospeksi") || s.includes("survei")) return "eksplorasi";
  if (s.includes("pasca")) return "pascatambang";
  return "tidak_diketahui";
}

async function fetchOfficialEsdmDatasets({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && ESDM_CACHE && now - ESDM_CACHE.fetchedMs < CACHE_TTL_MS) {
    return { ...ESDM_CACHE.data, fromCache: true };
  }

  const fetchedAt = new Date().toISOString();
  const adminData = await fetchOfficialAdminBoundaries({ forceRefresh: false });
  const adminFeatures = adminData.features || [];

  const layerResults = {};
  const errors = [];

  const settled = await Promise.allSettled([
    queryEsriLayer(
      ENDPOINTS.mineralLogam,
      "objectid,namobj,lokasilgm,jnskom,kellgm,lbunsur,bjhhip,bjhtrka,bjhtjuk,bjhtkur,bjhtkira,bjhtbkt,statdiklgm,remark"
    ),
    queryEsriLayer(
      ENDPOINTS.nonLogamBatuan,
      "objectid,namobj,lokasibl,jnskombl,kelkombl,lbunsurbl,hipbl,trekabl,statdikbl,remark"
    ),
    queryEsriLayer(
      ENDPOINTS.batubara,
      "objectid,namobj,idinstansi,klsbb,totsdbb,totcadbb,statdikbb,remark"
    ),
    queryEsriLayer(
      ENDPOINTS.bitumenPadat,
      "objectid,nama,provinsi,kabupaten,kandungan,sumberdaya,total_sd,tahun,lintang,bujur"
    ),
    queryEsriLayer(
      ENDPOINTS.panasBumi,
      "objectid,namobj,klstmp,spekpb,temprsv,statdikpb,remark"
    ),
    queryEsriLayer(
      ENDPOINTS.wkMigas,
      "objectid,namobj,oprblk,effdat,expdat,status,srs_id,remark",
      { returnGeometry: true, maxOffset: 0.004 }
    )
  ]);

  const keys = ["mineralLogam", "nonLogamBatuan", "batubara", "bitumenPadat", "panasBumi", "wkMigas"];
  settled.forEach((res, idx) => {
    const k = keys[idx];
    if (res.status === "fulfilled") {
      layerResults[k] = res.value;
    } else {
      layerResults[k] = [];
      errors.push({ layer: k, message: String(res.reason?.message || res.reason) });
    }
  });

  // Jika semua layer gagal dan ada snapshot valid terakhir, pertahankan snapshot lama
  if (errors.length === keys.length && ESDM_CACHE) {
    return {
      ...ESDM_CACHE.data,
      fromCache: true,
      isFallbackSnapshot: true,
      errors,
      stalenessWarning: "Seluruh endpoint Geoportal ESDM gagal merespons; menampilkan snapshot valid terakhir yang tersimpan."
    };
  }

  const minerbaSites = [];
  const energyGeothermal = [];
  const energyMigasPolygons = [];
  const dedupKeys = new Set();
  let excludedOutsideStudy = 0;
  let invalidCoordCount = 0;

  function pushPoint(layerType, rawFeat, mapper) {
    const x = cleanNum(rawFeat.geometry?.x);
    const y = cleanNum(rawFeat.geometry?.y);
    if (!isValidCoord(x, y)) {
      invalidCoordCount++;
      return;
    }
    const mapped = mapper(rawFeat.attributes || {}, x, y);
    const admin = resolvePointAdmin(x, y, adminFeatures, mapped.hintProv, mapped.hintKab);
    if (!admin) {
      excludedOutsideStudy++;
      return;
    }
    const dedup = `${layerType}:${mapped.objectId}:${x.toFixed(5)}:${y.toFixed(5)}`;
    if (dedupKeys.has(dedup)) return;
    dedupKeys.add(dedup);

    const cls = classifyEsdmCommodity(layerType, mapped.rawCommodity, mapped.rawSubgroup);
    const record = {
      id: `esdm-${layerType}-${mapped.objectId}`,
      layerType,
      name: mapped.name || `${cls.standardName} (${admin.regency})`,
      locationNote: mapped.locationNote || admin.regency,
      province: admin.province,
      regency: admin.regency,
      bpsCode: admin.bpsCode,
      groupCode: cls.groupCode,
      commodity: cls.standardName,
      rawCommodity: mapped.rawCommodity || cls.standardName,
      rawSubgroup: mapped.rawSubgroup || null,
      isMinerba: cls.isMinerba,
      resourceStage: mapped.stage || "Tidak tercatat di sumber",
      activityStatus: mapStageToActivityStatus(mapped.stage),
      permitStatus: "tidak_diketahui",
      // 6 Status Hukum Terpisah
      status_izin: "bukan_data_perizinan_sk",
      status_kegiatan: mapStageToActivityStatus(mapped.stage),
      status_pencabutan: "tidak_relevan_sumber_daya_geologi",
      catatan_pengawasan: "Data Badan Geologi ESDM merepresentasikan potensi/sumber daya geologi, bukan status SK IUP.",
      status_penindakan: "tidak_ada",
      observasi_satelit: "tidak_tersedia",
      entityKind: cls.isMinerba ? "Titik Potensi / Sumber Daya ESDM" : "Titik Potensi Energi Panas Bumi ESDM",
      lat: Number(y.toFixed(6)),
      lng: Number(x.toFixed(6)),
      // 9 Metadata Sumber & Kualitas Wajib
      source_id: cls.isMinerba ? `geoportal_esdm_${layerType}` : "geoportal_esdm_panas_bumi",
      source_url: mapped.sourceUrl,
      source_updated_at: mapped.sourceUpdatedAt || null,
      fetched_at: fetchedAt,
      last_verified_at: fetchedAt,
      crs: "EPSG:4326",
      geometry_type: "Point",
      data_grade: "A",
      verification_status: "terverifikasi_geoportal_esdm",
      qualityGrade: "A",
      acquisitionMethod: "ArcGIS REST API Resmi Geoportal ESDM",
      sourceName: mapped.sourceName,
      sourceUrl: mapped.sourceUrl,
      sourceUpdatedAt: mapped.sourceUpdatedAt || null,
      fetchedAt,
      metrics: mapped.metrics || {}
    };

    if (cls.isMinerba) minerbaSites.push(record);
    else energyGeothermal.push(record);
  }

  // 1. Mineral Logam
  for (const f of layerResults.mineralLogam) {
    pushPoint("mineral_logam", f, (a) => ({
      objectId: a.objectid,
      name: a.namobj || a.lokasilgm,
      locationNote: a.lokasilgm || a.namobj,
      rawCommodity: a.jnskom,
      rawSubgroup: a.kellgm,
      stage: a.statdiklgm,
      sourceName: "Geoportal ESDM — Badan Geologi (Potensi Sumber Daya & Cadangan Mineral Logam)",
      sourceUrl: "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Sumber_Daya_dan_Cadangan_Mineral_Logam/MapServer/0",
      metrics: {
        unsur: a.lbunsur || null,
        bijihTereka: cleanNum(a.bjhtrka),
        bijihTertunjuk: cleanNum(a.bjhtjuk),
        bijihTerukur: cleanNum(a.bjhtkur),
        bijihTerbukti: cleanNum(a.bjhtbkt)
      }
    }));
  }

  // 2. Mineral Bukan Logam, MBL Jenis Tertentu, & Batuan/MBLB
  for (const f of layerResults.nonLogamBatuan) {
    pushPoint("non_logam_batuan", f, (a) => ({
      objectId: a.objectid,
      name: a.namobj || a.lokasibl,
      locationNote: a.lokasibl || a.namobj,
      rawCommodity: a.jnskombl,
      rawSubgroup: a.kelkombl,
      stage: a.statdikbl,
      sourceName: "Geoportal ESDM — Badan Geologi (Potensi Mineral Bukan Logam & Batuan)",
      sourceUrl: "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Mineral_Bukan_Logam_dan_Batuan/MapServer/0",
      metrics: {
        unsur: a.lbunsurbl || null,
        hipotetik: cleanNum(a.hipbl),
        tereka: cleanNum(a.trekabl)
      }
    }));
  }

  // 3. Batubara
  for (const f of layerResults.batubara) {
    pushPoint("batubara", f, (a) => ({
      objectId: a.objectid,
      name: a.namobj,
      locationNote: a.namobj,
      rawCommodity: "Batubara",
      rawSubgroup: a.klsbb,
      stage: a.statdikbb,
      sourceName: "Geoportal ESDM — Badan Geologi (Potensi Batubara)",
      sourceUrl: "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Batubara/MapServer/0",
      metrics: {
        kelasKalori: a.klsbb || null,
        totalSumberDaya: cleanNum(a.totsdbb),
        totalCadangan: cleanNum(a.totcadbb)
      }
    }));
  }

  // 4. Bitumen Padat (Asbuton)
  for (const f of layerResults.bitumenPadat) {
    pushPoint("bitumen_padat", f, (a) => ({
      objectId: a.objectid,
      name: a.nama ? `Bitumen Padat — ${a.nama}` : "Bitumen Padat",
      locationNote: [a.nama, a.kabupaten, a.provinsi].filter(Boolean).join(", "),
      hintProv: a.provinsi,
      hintKab: a.kabupaten,
      rawCommodity: "Bitumen Padat (Asbuton)",
      rawSubgroup: "Bitumen Padat",
      stage: "Inventarisasi Sumber Daya Badan Geologi",
      sourceUpdatedAt: a.tahun ? `${a.tahun}-01-01` : null,
      sourceName: "Geoportal ESDM — Badan Geologi (Bitumen Padat)",
      sourceUrl: "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Bitumen_Padat/MapServer/0",
      metrics: {
        kandunganBitumen: a.kandungan || null,
        totalSumberDaya: cleanNum(a.total_sd),
        tahunData: a.tahun || null
      }
    }));
  }

  // 5. Energi Non-Minerba — Panas Bumi (TERPISAH)
  for (const f of layerResults.panasBumi) {
    pushPoint("panas_bumi", f, (a) => ({
      objectId: a.objectid,
      name: a.namobj || "Potensi Panas Bumi",
      locationNote: a.namobj,
      rawCommodity: "Panas Bumi (Geothermal)",
      rawSubgroup: a.klstmp || "Geothermal",
      stage: a.statdikpb || "Inventarisasi Panas Bumi",
      sourceName: "Geoportal ESDM — Badan Geologi (Potensi Panas Bumi — Layer Energi Terpisah)",
      sourceUrl: "https://geoportal.esdm.go.id/gis4/rest/services/BGD_TU/Potensi_Sumber_Daya_dan_Cadangan_Panas_Bumi/MapServer/0",
      metrics: {
        kelasTemperatur: a.klstmp || null,
        temperaturReservoir: cleanNum(a.temprsv),
        spekulatifMW: cleanNum(a.spekpb)
      }
    }));
  }

  // 6. Energi Non-Minerba — Wilayah Kerja Migas Konvensional (Poligon Resmi Grade A, TERPISAH)
  const studyProvincesBboxes = adminFeatures.map((f) => ({ bbox: f._bbox, province: f.properties.province, regency: f.properties.regency }));
  for (const f of layerResults.wkMigas) {
    const a = f.attributes || {};
    const multiCoords = esriRingsToMultiPolygonCoords(f.geometry?.rings, 0.003);
    if (multiCoords.length === 0) continue;
    const geometry = { type: "MultiPolygon", coordinates: multiCoords };
    const polyBbox = computeBbox(geometry);

    // Filter hanya WK Migas yang benar-benar beririsan dengan Sulawesi Tengah atau Sulawesi Tenggara
    const matchedUnits = studyProvincesBboxes.filter((u) => bboxesIntersect(polyBbox, u.bbox));
    // Cek titik centroid poligon atau nama WK agar WK Sengkang (Sulsel) tidak ikut
    const nameUpper = String(a.namobj || "").toUpperCase();
    if (nameUpper.includes("SENGKANG") || matchedUnits.length === 0) {
      excludedOutsideStudy++;
      continue;
    }
    const provSet = [...new Set(matchedUnits.map((u) => u.province))];
    const regSet = [...new Set(matchedUnits.map((u) => u.regency))];

    energyMigasPolygons.push({
      id: `esdm-migas-${a.objectid}`,
      name: a.namobj || "Wilayah Kerja Migas",
      operator: a.oprblk || "Tidak tercatat di atribut",
      status: a.status || "Tidak diketahui",
      effectiveDate: a.effdat ? new Date(a.effdat).toISOString().slice(0, 10) : null,
      expiryDate: a.expdat ? new Date(a.expdat).toISOString().slice(0, 10) : null,
      provinces: provSet,
      regencies: regSet.slice(0, 6),
      areaHa: geometryAreaHa(geometry),
      groupCode: "energi_non_minerba",
      commodity: "Minyak & Gas Bumi (WK Migas)",
      isMinerba: false,
      source_id: "geoportal_esdm_migas",
      source_url: "https://geoportal.esdm.go.id/gis3/rest/services/DMEW/Wilayah_Kerja_Migas_Konvensional/MapServer/0",
      source_updated_at: a.effdat ? new Date(a.effdat).toISOString().slice(0, 10) : null,
      fetched_at: fetchedAt,
      last_verified_at: fetchedAt,
      crs: "EPSG:4326",
      geometry_type: "MultiPolygon",
      data_grade: "A",
      verification_status: "terverifikasi_geoportal_esdm",
      qualityGrade: "A",
      acquisitionMethod: "ArcGIS REST API Resmi Geoportal ESDM (Ditjen Migas)",
      sourceName: "Geoportal ESDM — Ditjen Migas (Wilayah Kerja Migas Konvensional — Layer Energi Terpisah)",
      sourceUrl: "https://geoportal.esdm.go.id/gis3/rest/services/DMEW/Wilayah_Kerja_Migas_Konvensional/MapServer/0",
      fetchedAt,
      geometry
    });
  }

  // Agregasi per 30 Kabupaten/Kota dan per 7 Kelompok Komoditas
  const byRegency = {};
  for (const r of REGENCIES) {
    byRegency[r.name] = {
      bpsCode: r.bpsCode,
      province: r.province,
      regency: r.name,
      kind: r.kind,
      lat: r.lat,
      lng: r.lng,
      minerbaCount: 0,
      energyGeothermalCount: 0,
      energyMigasCount: 0,
      groups: {},
      commodities: {}
    };
  }
  const byGroup = {};
  for (const g of COMMODITY_GROUPS) {
    byGroup[g.code] = {
      code: g.code,
      name: g.name,
      isMinerba: g.isMinerba,
      isSeparateEnergy: g.isSeparateEnergy,
      count: 0,
      commodities: {}
    };
  }

  for (const s of minerbaSites) {
    if (byRegency[s.regency]) {
      byRegency[s.regency].minerbaCount++;
      byRegency[s.regency].groups[s.groupCode] = (byRegency[s.regency].groups[s.groupCode] || 0) + 1;
      byRegency[s.regency].commodities[s.commodity] = (byRegency[s.regency].commodities[s.commodity] || 0) + 1;
    }
    if (byGroup[s.groupCode]) {
      byGroup[s.groupCode].count++;
      byGroup[s.groupCode].commodities[s.commodity] = (byGroup[s.groupCode].commodities[s.commodity] || 0) + 1;
    }
  }
  for (const e of energyGeothermal) {
    if (byRegency[e.regency]) byRegency[e.regency].energyGeothermalCount++;
    byGroup.energi_non_minerba.count++;
    byGroup.energi_non_minerba.commodities["Panas Bumi (Geothermal)"] =
      (byGroup.energi_non_minerba.commodities["Panas Bumi (Geothermal)"] || 0) + 1;
  }
  for (const m of energyMigasPolygons) {
    for (const rn of m.regencies) {
      if (byRegency[rn]) byRegency[rn].energyMigasCount++;
    }
    byGroup.energi_non_minerba.count++;
    byGroup.energi_non_minerba.commodities["Minyak & Gas Bumi (WK Migas)"] =
      (byGroup.energi_non_minerba.commodities["Minyak & Gas Bumi (WK Migas)"] || 0) + 1;
  }

  const checksum = computeSha256({
    minerbaCount: minerbaSites.length,
    geoCount: energyGeothermal.length,
    migasCount: energyMigasPolygons.length
  });

  const payload = {
    ok: true,
    fetchedAt,
    sourceUpdatedAt: null,
    updateMode: "Sinkronisasi Berkala Layanan Publik Resmi (Bukan Live Streaming)",
    crs: "EPSG:4326",
    qualityGrade: "A",
    isFallbackSnapshot: false,
    checksum,
    summary: {
      totalMinerbaPointsGradeA: minerbaSites.length,
      totalEnergyGeothermalPointsGradeA: energyGeothermal.length,
      totalEnergyMigasPolygonsGradeA: energyMigasPolygons.length,
      regenciesTotal: REGENCIES.length,
      regenciesWithMinerbaData: Object.values(byRegency).filter((r) => r.minerbaCount > 0).length,
      regenciesWithoutMinerbaData: Object.values(byRegency).filter((r) => r.minerbaCount === 0).length,
      excludedOutsideStudyArea: excludedOutsideStudy,
      invalidCoordinatesSkipped: invalidCoordCount,
      distinctMinerbaCommodities: Object.values(byGroup)
        .filter((g) => g.isMinerba)
        .reduce((acc, g) => acc + Object.keys(g.commodities).length, 0)
    },
    byGroup,
    byRegency,
    minerbaSites,
    energyLayers: {
      disclaimer:
        "Layer Panas Bumi dan Wilayah Kerja Migas adalah sektor Energi non-Minerba (UU Panas Bumi & UU Migas). Tidak digabungkan ke statistik IUP / komoditas Minerba.",
      panasBumi: energyGeothermal,
      wkMigas: energyMigasPolygons
    },
    errors
  };

  ESDM_CACHE = { fetchedMs: now, data: payload };
  return { ...payload, fromCache: false };
}

module.exports = {
  ENDPOINTS,
  fetchOfficialAdminBoundaries,
  fetchOfficialEsdmDatasets
};
