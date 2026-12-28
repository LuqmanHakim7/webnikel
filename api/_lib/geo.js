/**
 * Utilitas Validasi & Analisis Geospasial (WGS84 / EPSG:4326)
 * - Validasi urutan koordinat [lng, lat] dan rentang geografis Indonesia / Sulawesi
 * - Point-in-Polygon (ray-casting) terhadap poligon batas administrasi resmi KSP
 * - Perhitungan luas poligon sferis (hektare) & checksum SHA-256 untuk deduplikasi
 */

const crypto = require("crypto");

// Bounding box inklusif seluruh wilayah NKRI (Sabang–Merauke, Miangas–Rote, EPSG:4326)
const INDONESIA_BBOX = {
  minLng: 94.5,
  maxLng: 141.6,
  minLat: -11.5,
  maxLat: 6.5
};
// Alias kompatibilitas mundur
const SULTENG_SULTRA_BBOX = INDONESIA_BBOX;

function isValidCoord(lng, lat) {
  if (typeof lng !== "number" || typeof lat !== "number") return false;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return false;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return false;
  return true;
}

function isInIndonesiaBbox(lng, lat) {
  if (!isValidCoord(lng, lat)) return false;
  return (
    lng >= INDONESIA_BBOX.minLng &&
    lng <= INDONESIA_BBOX.maxLng &&
    lat >= INDONESIA_BBOX.minLat &&
    lat <= INDONESIA_BBOX.maxLat
  );
}

function isInStudyBbox(lng, lat) {
  return isInIndonesiaBbox(lng, lat);
}

function detectSwappedCoord(lng, lat) {
  // Jika nilai pertama di [-11, 6] dan kedua di [95, 142], besar kemungkinan lat & lng tertukar
  return lng >= -11 && lng <= 6 && lat >= 95 && lat <= 142;
}

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygonCoords(lng, lat, polyCoords) {
  if (!Array.isArray(polyCoords) || polyCoords.length === 0) return false;
  if (!pointInRing(lng, lat, polyCoords[0])) return false;
  // Cek lubang (holes)
  for (let h = 1; h < polyCoords.length; h++) {
    if (pointInRing(lng, lat, polyCoords[h])) return false;
  }
  return true;
}

function pointInGeometry(lng, lat, geometry) {
  if (!geometry || !geometry.type || !geometry.coordinates) return false;
  if (geometry.type === "Polygon") {
    return pointInPolygonCoords(lng, lat, geometry.coordinates);
  }
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.some((poly) => pointInPolygonCoords(lng, lat, poly));
  }
  return false;
}

function computeBbox(geometry) {
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
  const walk = (coords) => {
    if (!Array.isArray(coords) || coords.length === 0) return;
    if (typeof coords[0] === "number") {
      if (coords[0] < minLng) minLng = coords[0];
      if (coords[0] > maxLng) maxLng = coords[0];
      if (coords[1] < minLat) minLat = coords[1];
      if (coords[1] > maxLat) maxLat = coords[1];
      return;
    }
    for (const c of coords) walk(c);
  };
  walk(geometry?.coordinates);
  if (!Number.isFinite(minLng)) return null;
  return [minLng, minLat, maxLng, maxLat];
}

function bboxContains(bbox, lng, lat) {
  if (!bbox) return true;
  return lng >= bbox[0] && lng <= bbox[2] && lat >= bbox[1] && lat <= bbox[3];
}

function bboxesIntersect(a, b) {
  if (!a || !b) return true;
  return !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
}

/**
 * Temukan Kabupaten/Kota & Provinsi resmi berdasarkan poligon KSP.
 * Menerima daftar fitur GeoJSON yang sudah memiliki `_bbox` terhitung.
 */
function findAdminUnit(lng, lat, adminFeatures) {
  if (!isValidCoord(lng, lat) || !Array.isArray(adminFeatures)) return null;
  for (const feat of adminFeatures) {
    if (!bboxContains(feat._bbox, lng, lat)) continue;
    if (pointInGeometry(lng, lat, feat.geometry)) {
      return {
        province: feat.properties.province,
        regency: feat.properties.regency,
        bpsCode: feat.properties.bpsCode
      };
    }
  }
  return null;
}

/**
 * Hitung luas ring WGS84 dalam hektare (rumus sferis excess).
 */
function ringAreaHa(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return 0;
  const R = 6378137;
  const rad = Math.PI / 180;
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % ring.length];
    area += (p2[0] - p1[0]) * rad * (2 + Math.sin(p1[1] * rad) + Math.sin(p2[1] * rad));
  }
  return Math.abs((area * R * R) / 2) / 10000;
}

function geometryAreaHa(geometry) {
  if (!geometry) return 0;
  if (geometry.type === "Polygon") {
    const outer = ringAreaHa(geometry.coordinates[0] || []);
    const holes = (geometry.coordinates.slice(1) || []).reduce((s, r) => s + ringAreaHa(r), 0);
    return Math.max(0, Number((outer - holes).toFixed(2)));
  }
  if (geometry.type === "MultiPolygon") {
    return Number(
      geometry.coordinates
        .reduce((sum, poly) => sum + geometryAreaHa({ type: "Polygon", coordinates: poly }), 0)
        .toFixed(2)
    );
  }
  return 0;
}

/**
 * Validasi GeoJSON Geometry untuk impor terverifikasi & pengecekan kualitas.
 */
function validateGeoJSONGeometry(geometry) {
  const errors = [];
  if (!geometry || typeof geometry !== "object") {
    return { valid: false, errors: ["Geometri kosong atau bukan objek"] };
  }
  const allowed = ["Point", "MultiPoint", "Polygon", "MultiPolygon"];
  if (!allowed.includes(geometry.type)) {
    errors.push(`Tipe geometri '${geometry.type}' tidak didukung (harus Point/MultiPoint/Polygon/MultiPolygon)`);
  }
  if (!Array.isArray(geometry.coordinates) || geometry.coordinates.length === 0) {
    errors.push("Koordinat kosong");
  }

  let pointCount = 0;
  let swappedFound = false;
  let outOfStudy = false;

  const inspectPoint = (pt) => {
    if (!Array.isArray(pt) || pt.length < 2) {
      errors.push("Pasangan koordinat tidak lengkap");
      return;
    }
    const [lng, lat] = pt;
    pointCount++;
    if (!isValidCoord(lng, lat)) {
      errors.push(`Koordinat tidak valid: [${lng}, ${lat}]`);
      return;
    }
    if (detectSwappedCoord(lng, lat)) swappedFound = true;
    if (!isInStudyBbox(lng, lat)) outOfStudy = true;
  };

  if (geometry.type === "Point") {
    inspectPoint(geometry.coordinates);
  } else if (geometry.type === "MultiPoint") {
    geometry.coordinates.forEach(inspectPoint);
  } else if (geometry.type === "Polygon") {
    geometry.coordinates.forEach((ring) => {
      if (!Array.isArray(ring) || ring.length < 4) {
        errors.push("Ring poligon minimal memiliki 4 titik (tertutup)");
      } else {
        ring.forEach(inspectPoint);
      }
    });
  } else if (geometry.type === "MultiPolygon") {
    geometry.coordinates.forEach((poly) => {
      if (!Array.isArray(poly)) return;
      poly.forEach((ring) => {
        if (!Array.isArray(ring) || ring.length < 4) {
          errors.push("Ring MultiPolygon minimal memiliki 4 titik");
        } else {
          ring.forEach(inspectPoint);
        }
      });
    });
  }

  if (swappedFound) {
    errors.push("Terindikasi urutan latitude/longitude tertukar — gunakan format GeoJSON [longitude, latitude] EPSG:4326");
  }
  if (outOfStudy) {
    errors.push("Koordinat berada di luar batas wilayah NKRI (EPSG:4326: bujur 94.5°–141.6° BT, lintang -11.5°–6.5° LU)");
  }

  return {
    valid: errors.length === 0 && pointCount > 0,
    pointCount,
    areaHa: geometry.type.includes("Polygon") ? geometryAreaHa(geometry) : 0,
    bbox: computeBbox(geometry),
    errors: [...new Set(errors)]
  };
}

/**
 * Penyederhanaan ringan ring (stride berbasis toleransi derajat) untuk rendering cepat
 * sambil mempertahankan bentuk batas kabupaten/kota resmi.
 */
function simplifyRing(ring, toleranceDeg = 0.0015) {
  if (!Array.isArray(ring) || ring.length <= 6) return ring;
  const out = [ring[0]];
  let last = ring[0];
  for (let i = 1; i < ring.length - 1; i++) {
    const pt = ring[i];
    if (Math.abs(pt[0] - last[0]) >= toleranceDeg || Math.abs(pt[1] - last[1]) >= toleranceDeg) {
      out.push([Number(pt[0].toFixed(5)), Number(pt[1].toFixed(5))]);
      last = pt;
    }
  }
  const end = ring[ring.length - 1];
  out.push([Number(end[0].toFixed(5)), Number(end[1].toFixed(5))]);
  // Pastikan tertutup
  const first = out[0];
  const tail = out[out.length - 1];
  if (first[0] !== tail[0] || first[1] !== tail[1]) {
    out.push([first[0], first[1]]);
  }
  return out.length >= 4 ? out : ring;
}

function computeSha256(payload) {
  const str = typeof payload === "string" ? payload : JSON.stringify(payload);
  return crypto.createHash("sha256").update(str).digest("hex");
}

module.exports = {
  INDONESIA_BBOX,
  SULTENG_SULTRA_BBOX,
  isValidCoord,
  isInIndonesiaBbox,
  isInStudyBbox,
  detectSwappedCoord,
  pointInGeometry,
  computeBbox,
  bboxContains,
  bboxesIntersect,
  findAdminUnit,
  geometryAreaHa,
  validateGeoJSONGeometry,
  simplifyRing,
  computeSha256
};
