/**
 * Pengujian Otomatis Portal GIS Pertambangan Multi-Komoditas (v2.1)
 * Jalankan: node tests/validate-portal.mjs (opsional: TEST_BASE_URL=https://webnikel.vercel.app)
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
await test("30 kab/kota (13 Sulteng + 17 Sultra) & 7 kelompok komoditas", () => {
  assert.equal(ref.PROVINCES.length, 2);
  assert.equal(ref.REGENCIES.length, 30);
  assert.equal(ref.COMMODITY_GROUPS.length, 7);
});

await test("Validasi koordinat EPSG:4326 & deteksi tertukar", () => {
  assert.equal(geo.validateGeoJSONGeometry({ type: "Point", coordinates: [122.1595, -2.8255] }).valid, true);
  assert.equal(geo.validateGeoJSONGeometry({ type: "Point", coordinates: [-2.8255, 122.1595] }).valid, false);
});

const baseUrl = process.env.TEST_BASE_URL;
if (baseUrl) {
  console.log(`\n=== 2. LIVE INTEGRATION, GEOSPATIAL & SECURITY TEST (${baseUrl}) ===`);

  await test("GET /api/official-wiup mengembalikan >400 poligon resmi BIG One Map Grade A", async () => {
    const j = await fetch(`${baseUrl}/api/official-wiup?geometry=0`).then((r) => r.json());
    assert.equal(j.ok, true);
    assert.equal(j.data_grade, "A");
    assert.ok(j.summary.totalPolygons >= 400);
    assert.ok(j.records[0].source_id && j.records[0].source_url && j.records[0].crs === "EPSG:4326");
  });

  await test("GET /api/check-coordinate mengembalikan verdict ketat (TERCATAT / BELUM DAPAT DIVERIFIKASI / TIDAK DITEMUKAN)", async () => {
    // Titik laut kosong di tengah Teluk Bone/Tolo -> TIDAK DITEMUKAN DALAM DATA YANG TERSEDIA (bukan ilegal)
    const j1 = await fetch(`${baseUrl}/api/check-coordinate?lat=-2.5000&lng=123.0000`).then((r) => r.json());
    assert.equal(j1.verdict_label, "TIDAK DITEMUKAN DALAM DATA YANG TERSEDIA");

    // Jika hanya ada Grade E -> BELUM DAPAT DIVERIFIKASI
    const j2 = await fetch(`${baseUrl}/api/check-coordinate?lat=-2.5000&lng=123.0000&onlyGradeE=1`).then((r) => r.json());
    assert.equal(j2.verdict_label, "BELUM DAPAT DIVERIFIKASI");
  });

  await test("GET /api/observations & /api/auth-session beroperasi tanpa localStorage", async () => {
    const o = await fetch(`${baseUrl}/api/observations`).then((r) => r.json());
    assert.equal(o.ok, true);
    const a = await fetch(`${baseUrl}/api/auth-session`).then((r) => r.json());
    assert.equal(a.ok, true);
    assert.equal(a.role, "publik");
  });

  await test("GET /api/live-status Monitoring Sumber tidak menyalahgunakan label LIVE", async () => {
    const st = await fetch(`${baseUrl}/api/live-status`).then((r) => r.json());
    assert.equal(st.ok, true);
    assert.ok(st.services.every((s) => s.labelPembaruan !== "LIVE"));
    assert.ok(st.services.some((s) => s.id === "big_onemap_wiup" && s.statusAkses === "publik"));
  });
}

console.log(`\nTotal lulus: ${passed}`);
