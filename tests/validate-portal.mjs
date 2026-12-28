/**
 * Pengujian Otomatis Portal GIS Pertambangan Multi-Komoditas
 * Jalankan: node tests/validate-portal.mjs (opsional: TEST_BASE_URL=https://webnikel.vercel.app)
 *
 * Cakupan:
 * 1. Unit test: 30 Kab/Kota (13 Sulteng + 17 Sultra), 7 kelompok komoditas, pemisahan MBLJT & Energi
 * 2. Geospatial test: EPSG:4326, deteksi tertukar lat/lng, luas poligon, point-in-polygon
 * 3. Integration & Security test (bila TEST_BASE_URL diset): seluruh endpoint /api/* + RBAC
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ref = require("../api/_lib/reference.js");
const geo = require("../api/_lib/geo.js");

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

console.log("=== 1. UNIT TEST: WILAYAH & KLASIFIKASI KOMODITAS ===");
await test("Mencakup tepat 2 provinsi & 30 kabupaten/kota (13 Sulteng + 17 Sultra)", () => {
  assert.equal(ref.PROVINCES.length, 2);
  assert.equal(ref.REGENCIES.length, 30);
  assert.equal(ref.REGENCIES.filter((r) => r.province === "Sulawesi Tengah").length, 13);
  assert.equal(ref.REGENCIES.filter((r) => r.province === "Sulawesi Tenggara").length, 17);
});

await test("Normalisasi ejaan KSP (Tojo Una Una, Toli Toli, Kota Bau Bau)", () => {
  assert.equal(ref.normalizeRegencyName("Sulawesi Tengah", "Tojo Una Una")?.name, "Kab. Tojo Una-Una");
  assert.equal(ref.normalizeRegencyName("Sulawesi Tengah", "Toli Toli")?.name, "Kab. Tolitoli");
  assert.equal(ref.normalizeRegencyName("Sulawesi Tenggara", "Kota Bau Bau")?.name, "Kota Baubau");
});

await test("Taksonomi memiliki 7 kelompok & Energi Non-Minerba terpisah dari Minerba", () => {
  assert.equal(ref.COMMODITY_GROUPS.length, 7);
  const energy = ref.COMMODITY_GROUPS.find((g) => g.code === "energi_non_minerba");
  assert.equal(energy.isMinerba, false);
  assert.equal(energy.isSeparateEnergy, true);
  assert.ok(ref.COMMODITY_GROUPS.some((g) => g.code === "mineral_bukan_logam_tertentu"));
});

await test("Klasifikasi komoditas ESDM memisahkan Logam, MBLJT, Batuan, Bitumen, & Energi", () => {
  assert.equal(ref.classifyEsdmCommodity("mineral_logam", "Nikel").groupCode, "mineral_logam");
  assert.equal(ref.classifyEsdmCommodity("non_logam_batuan", "Pasirkuarsa", "Mineral Industri").groupCode, "mineral_bukan_logam_tertentu");
  assert.equal(ref.classifyEsdmCommodity("non_logam_batuan", "Batugamping", "Mineral Industri").groupCode, "mineral_bukan_logam_tertentu");
  assert.equal(ref.classifyEsdmCommodity("non_logam_batuan", "Andesit", "Bahan Bangunan").groupCode, "batuan_mblb");
  assert.equal(ref.classifyEsdmCommodity("bitumen_padat", "Bitumen").groupCode, "batubara");
  const pb = ref.classifyEsdmCommodity("panas_bumi", "Panas Bumi");
  assert.equal(pb.groupCode, "energi_non_minerba");
  assert.equal(pb.isMinerba, false);
});

console.log("\n=== 2. GEOSPATIAL TEST: CRS, KOORDINAT, POLIGON, & LUAS ===");
await test("Validasi titik EPSG:4326 di Morowali lulus & mendeteksi lat/lng tertukar", () => {
  const ok = geo.validateGeoJSONGeometry({ type: "Point", coordinates: [122.1595, -2.8255] });
  assert.equal(ok.valid, true);
  const swapped = geo.validateGeoJSONGeometry({ type: "Point", coordinates: [-2.8255, 122.1595] });
  assert.equal(swapped.valid, false);
  assert.ok(swapped.errors.some((e) => e.toLowerCase().includes("tertukar")));
});

await test("Menolak titik di luar wilayah Sulteng & Sultra (mis. Jakarta)", () => {
  const oob = geo.validateGeoJSONGeometry({ type: "Point", coordinates: [106.8456, -6.2088] });
  assert.equal(oob.valid, false);
});

await test("Menghitung luas poligon WGS84 dalam hektare secara wajar", () => {
  const sq = {
    type: "Polygon",
    coordinates: [[[122.0, -2.8], [122.01, -2.8], [122.01, -2.81], [122.0, -2.81], [122.0, -2.8]]]
  };
  const check = geo.validateGeoJSONGeometry(sq);
  assert.equal(check.valid, true);
  assert.ok(check.areaHa > 100 && check.areaHa < 150, `Area diharapkan ~123 ha, hasil: ${check.areaHa}`);
});

const baseUrl = process.env.TEST_BASE_URL;
if (baseUrl) {
  console.log(`\n=== 3. INTEGRATION & SECURITY TEST (${baseUrl}) ===`);

  await test("GET /api/reference mengembalikan 30 kab/kota & 7 kelompok", async () => {
    const r = await fetch(`${baseUrl}/api/reference`);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.regencies.length, 30);
    assert.equal(j.commodityGroups.length, 7);
  });

  await test("GET /api/admin-boundaries mengembalikan 30 poligon resmi KSP Grade A", async () => {
    const r = await fetch(`${baseUrl}/api/admin-boundaries`);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.qualityGrade, "A");
    assert.equal(j.regencyCount, 30);
  });

  await test("GET /api/official-esdm mengembalikan titik Grade A & Energi terpisah", async () => {
    const r = await fetch(`${baseUrl}/api/official-esdm`);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.ok(j.summary.totalMinerbaPointsGradeA > 500);
    assert.ok(Array.isArray(j.energyLayers.panasBumi));
    assert.ok(Array.isArray(j.energyLayers.wkMigas));
  });

  await test("GET /api/satellite-catalog mengembalikan akuisisi Copernicus Sentinel-2", async () => {
    const r = await fetch(`${baseUrl}/api/satellite-catalog?regency=Kab.%20Morowali&limit=5`);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.ok(Array.isArray(j.scenes));
  });

  await test("GET /api/live-status melaporkan status konektor jujur + status DB", async () => {
    const r = await fetch(`${baseUrl}/api/live-status`);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.ok(j.services.some((s) => s.id === "momi_esdm" && s.authRequired === true));
  });

  await test("POST /api/import (validate) lulus untuk titik valid & menolak lat/lng tertukar", async () => {
    const r1 = await fetch(`${baseUrl}/api/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "validate",
        sourceName: "Uji Validasi Otomatis",
        qualityGrade: "B",
        geojson: {
          type: "FeatureCollection",
          features: [{ type: "Feature", properties: { name: "Test Morowali", kabupaten: "Kab. Morowali" }, geometry: { type: "Point", coordinates: [122.1595, -2.8255] } }]
        }
      })
    });
    const j1 = await r1.json();
    assert.equal(r1.status, 200);
    assert.equal(j1.acceptedCount, 1);

    const r2 = await fetch(`${baseUrl}/api/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "validate",
        sourceName: "Uji Tertukar",
        qualityGrade: "B",
        geojson: {
          type: "FeatureCollection",
          features: [{ type: "Feature", properties: { name: "Swapped" }, geometry: { type: "Point", coordinates: [-2.8255, 122.1595] } }]
        }
      })
    });
    const j2 = await r2.json();
    assert.equal(j2.rejectedCount, 1);
  });

  await test("Keamanan RBAC: POST /api/sync tanpa token ditolak (403 atau 503)", async () => {
    const r = await fetch(`${baseUrl}/api/sync`, { method: "POST" });
    assert.ok(r.status === 403 || r.status === 503, `Harus 403/503, aktual: ${r.status}`);
  });
}

console.log(`\nTotal lulus: ${passed} pengujian.`);
