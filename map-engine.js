/**
 * Leaflet Hybrid GIS Map Engine (Tanpa GOOGLE_MAPS_API_KEY)
 * Fitur Utama:
 * 1. Basemap Hybrid Gratis: Esri World Imagery + CARTO light_only_labels (top pane z=450)
 *    Switcher: Hybrid (Satelit + Label), Satelit Saja (Esri), & Peta Jalan (OSM) + Scale bar metrik kiri-bawah.
 *    Fokus awal: lat -2.8351187, lng 122.1078075, zoom 15 (~skala 2,7 km).
 * 2. Time Slider Historis (2010–2026) & Mode Perbandingan Split/Swipe:
 *    - 2010–2013: NASA GIBS MODIS Terra TrueColor (Arsip Regional 250 m)
 *    - 2014–2026: Esri World Imagery Wayback (Resolusi Tinggi ~0.5–1 m, release ID terverifikasi per tahun)
 *    - 2018–2025 (opsional sensor): EOX Sentinel-2 Cloudless (10 m bebas awan)
 * 3. Styling Poligon WIUP:
 *    - Warna unik deterministik per PT (palet kontras tinggi)
 *    - Arsiran diagonal transparan (SVG <pattern> di dalam <defs> Leaflet SVG)
 *    - Label Nama PT permanen di centroid poligon (muncul otomatis pada zoom >= 12) + text-halo gelap
 *    - Layer Lahan Warga terpisah (hijau #22c55e tanpa arsiran tebal)
 * 4. Klasifikasi 4 Kelas Audit Spasial–Temporal (Citra 2010–2026 vs. Izin IUP) & Popup Informatif
 */
(function () {
  "use strict";

  const DEFAULT_FOCUS = { lat: -2.8351187, lng: 122.1078075, zoom: 15 };
  const INDONESIA_OVERVIEW = { lat: -2.2, lng: 118.0, zoom: 5 };
  const REGION_OVERVIEW = { lat: -2.65, lng: 121.85, zoom: 7 };

  // Palet warna unik per PT/Perusahaan yang kontras di atas foto satelit
  const PT_PALETTE = [
    { key: "cyan", hex: "#06b6d4", stroke: "#22d3ee", name: "Cyan" },
    { key: "emerald", hex: "#10b981", stroke: "#34d399", name: "Hijau Zamrud" },
    { key: "amber", hex: "#f59e0b", stroke: "#fbbf24", name: "Oranye Emas" },
    { key: "purple", hex: "#a855f7", stroke: "#c084fc", name: "Ungu" },
    { key: "sky", hex: "#0ea5e9", stroke: "#38bdf8", name: "Biru Langit" },
    { key: "magenta", hex: "#ec4899", stroke: "#f472b6", name: "Magenta" },
    { key: "teal", hex: "#14b8a6", stroke: "#2dd4bf", name: "Teal" },
    { key: "indigo", hex: "#6366f1", stroke: "#818cf8", name: "Indigo" },
    { key: "lime", hex: "#84cc16", stroke: "#a3e635", name: "Hijau Limau" },
    { key: "coral", hex: "#fb7185", stroke: "#fda4af", name: "Koral" }
  ];

  // Release ID Esri World Imagery Wayback terverifikasi langsung dari waybackconfig.json (2014–2026)
  const ESRI_WAYBACK_RELEASES = {
    2014: { id: "5844", date: "2014-12-30" },
    2015: { id: "28163", date: "2015-12-16" },
    2016: { id: "18966", date: "2016-12-20" },
    2017: { id: "25521", date: "2017-11-16" },
    2018: { id: "23448", date: "2018-12-14" },
    2019: { id: "4756", date: "2019-12-12" },
    2020: { id: "29260", date: "2020-12-16" },
    2021: { id: "26120", date: "2021-12-21" },
    2022: { id: "45134", date: "2022-12-14" },
    2023: { id: "56102", date: "2023-12-07" },
    2024: { id: "16453", date: "2024-12-12" },
    2025: { id: "13192", date: "2025-12-18" },
    2026: { id: "12718", date: "2026-12-17" }
  };

  const AUDIT_CLASSES = {
    sesuai: {
      code: "sesuai",
      label: "Sesuai (Bukaan Berizin)",
      short: "Sesuai Berizin",
      badgeBg: "#ecfeff",
      badgeFg: "#0e7490",
      badgeBr: "#67e8f9",
      desc: "Bukaan lahan muncul pada/setelah tahun izin IUP terbit dan berada di dalam poligon WIUP resmi."
    },
    mendahului_izin: {
      code: "mendahului_izin",
      label: "Indikasi Bukaan Mendahului Izin",
      short: "Indikasi Mendahului Izin",
      badgeBg: "#fff7ed",
      badgeFg: "#c2410c",
      badgeBr: "#fdba74",
      desc: "Bukaan lahan teramati pada citra sebelum tahun terbit SK IUP tercatat (perlu cek riwayat SK awal/perpanjangan di MODI)."
    },
    tanpa_izin: {
      code: "tanpa_izin",
      label: "Indikasi Bukaan Tanpa Izin IUP (Non-WIUP)",
      short: "Indikasi Non-WIUP",
      badgeBg: "#fef2f2",
      badgeFg: "#b91c1c",
      badgeBr: "#fca5a5",
      desc: "Indikasi bukaan lahan di luar poligon WIUP resmi publik atau zona rilis penindakan/observasi satelit."
    },
    izin_belum_bukaan: {
      code: "izin_belum_bukaan",
      label: "Izin Ada, Belum Ada Bukaan Lahan",
      short: "Izin Belum Bukaan",
      badgeBg: "#f8fafc",
      badgeFg: "#334155",
      badgeBr: "#cbd5e1",
      desc: "Poligon WIUP resmi terdaftar (umumnya tahap Eksplorasi), belum tercatat indikasi bukaan produksi signifikan."
    }
  };

  const LEGAL_AUDIT_DISCLAIMER =
    'Status "Indikasi Bukaan Mendahului Izin" dan "Indikasi Bukaan Tanpa Izin IUP" merupakan hasil analisis indikatif berbasis citra satelit publik untuk kebutuhan pemantauan/verifikasi awal, bukan putusan hukum tetap.';

  function escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCompanyColor(companyKey) {
    const str = String(companyKey || "unknown").trim().toUpperCase();
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return PT_PALETTE[Math.abs(hash) % PT_PALETTE.length];
  }

  function shortenPtLabel(name) {
    let s = String(name || "").trim();
    if (s.length <= 26) return s;
    s = s.replace(/\s*\([^)]*\)\s*/g, " ").trim();
    return s.length > 26 ? `${s.slice(0, 24)}…` : s;
  }

  // Hitung centroid interior pada ring terluas MultiPolygon/Polygon agar label PT tepat di tengah poligon
  function computeVisualCentroid(geometry) {
    if (!geometry) return null;
    let rings = [];
    if (geometry.type === "Polygon" && Array.isArray(geometry.coordinates?.[0])) {
      rings = [geometry.coordinates[0]];
    } else if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
      rings = geometry.coordinates.map((p) => p?.[0]).filter((r) => Array.isArray(r) && r.length >= 3);
    }
    if (!rings.length) return null;

    let bestRing = rings[0];
    let maxArea = -1;
    for (const r of rings) {
      let a = 0;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
      }
      const absA = Math.abs(a);
      if (absA > maxArea) {
        maxArea = absA;
        bestRing = r;
      }
    }

    let area2 = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0, j = bestRing.length - 1; i < bestRing.length; j = i++) {
      const x0 = bestRing[j][0], y0 = bestRing[j][1];
      const x1 = bestRing[i][0], y1 = bestRing[i][1];
      const cross = x0 * y1 - x1 * y0;
      area2 += cross;
      cx += (x0 + x1) * cross;
      cy += (y0 + y1) * cross;
    }
    if (Math.abs(area2) > 1e-10) {
      return [cy / (3 * area2), cx / (3 * area2)]; // [lat, lng]
    }
    // Fallback rata-rata koordinat ring
    let sumLat = 0, sumLng = 0;
    for (const pt of bestRing) {
      sumLng += pt[0];
      sumLat += pt[1];
    }
    return [sumLat / bestRing.length, sumLng / bestRing.length];
  }

  function getImageryDescriptor(year, sensorPref = "wayback") {
    const y = Math.min(2026, Math.max(2010, Number(year) || 2026));
    if (y <= 2013) {
      return {
        year: y,
        provider: "NASA GIBS MODIS Terra",
        resolution: "Resolusi Regional 250 m",
        badge: `Arsip ${y} • NASA GIBS MODIS (250 m)`,
        url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${y}-08-15/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
        maxNativeZoom: 9,
        maxZoom: 19,
        attribution: `Citra Historis ${y} &copy; NASA GIBS MODIS Terra (250m)`
      };
    }
    if (sensorPref === "sentinel2" && y >= 2018 && y <= 2025) {
      return {
        year: y,
        provider: "EOX Sentinel-2 Cloudless",
        resolution: "Resolusi 10 m (Bebas Awan)",
        badge: `Citra ${y} • Sentinel-2 Cloudless (10 m)`,
        url: `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-${y}_3857/default/g/{z}/{y}/{x}.jpg`,
        maxNativeZoom: 15,
        maxZoom: 19,
        attribution: `Sentinel-2 Cloudless ${y} &copy; EOX IT Services`
      };
    }
    if (y === 2026 && sensorPref === "wayback") {
      return {
        year: 2026,
        provider: "Esri World Imagery (Terbaru / Wayback 2026)",
        resolution: "Resolusi Tinggi ~0.5–1 m",
        badge: "Citra 2026 • Esri World Imagery (~0.5–1 m)",
        url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        maxNativeZoom: 18,
        maxZoom: 19,
        attribution: "Citra 2026 &copy; Esri, Maxar, Earthstar Geographics"
      };
    }
    const wb = ESRI_WAYBACK_RELEASES[y] || ESRI_WAYBACK_RELEASES[2025];
    return {
      year: y,
      provider: `Esri World Imagery Wayback (${wb.date})`,
      resolution: "Resolusi Tinggi ~0.5–1 m",
      badge: `Citra ${y} • Esri Wayback ${wb.date} (~0.5–1 m)`,
      url: `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${wb.id}/{z}/{y}/{x}`,
      maxNativeZoom: 18,
      maxZoom: 19,
      attribution: `Esri Wayback ${wb.date} &copy; Esri, Maxar`
    };
  }

  function buildInfoWindowHtml(info) {
    const cls = AUDIT_CLASSES[info.auditClass] || null;
    const auditPill = cls
      ? `<span class="iw-pill" style="background:${cls.badgeBg};color:${cls.badgeFg};border-color:${cls.badgeBr};">${info.auditClass === "mendahului_izin" ? "⚠ " : ""}${escHtml(cls.label)}</span>`
      : "";
    const gradePill = `<span class="iw-pill" style="background:${info.isGradeE ? "#fef2f2" : "#ecfdf5"};color:${info.isGradeE ? "#b91c1c" : "#047857"};border-color:${info.isGradeE ? "#fca5a5" : "#6ee7b7"};">${escHtml(info.gradeLabel || "Grade A")}</span>`;
    const colorSwatch = info.ptColorHex
      ? `<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${escHtml(info.ptColorHex)};border:1px solid rgba(0,0,0,0.25);vertical-align:middle;margin-right:5px;"></span>`
      : "";

    const auditBlock = info.auditSummary
      ? `<div class="gis-iw-audit">
          <div class="gis-iw-audit-head">Ringkasan Audit Temporal (2010–2026)</div>
          <dl class="gis-iw-kv" style="margin-bottom:4px;">
            <dt>Tahun Izin Terbit</dt><dd class="mono"><strong>${escHtml(info.auditSummary.permitYearText)}</strong></dd>
            <dt>Tahun Bukaan</dt><dd class="mono"><strong>${escHtml(info.auditSummary.clearingYearText)}</strong></dd>
            <dt>Status di Tahun ${escHtml(info.auditSummary.sliderYear)}</dt><dd>${escHtml(info.auditSummary.statusAtSliderYear)}</dd>
          </dl>
          ${
            info.auditSummary.jumpYear
              ? `<button type="button" class="iw-jump-btn" onclick="window.__jumpToClearingYear && window.__jumpToClearingYear(${Number(info.auditSummary.jumpYear)}, ${Number(info.auditSummary.compareYear || 2026)})">🕒 ${escHtml(info.auditSummary.jumpLabel || `Lihat di Tahun Bukaan (${info.auditSummary.jumpYear})`)}</button>`
              : ""
          }
        </div>`
      : "";

    const detailBtn = info.detailKey
      ? `<button type="button" class="iw-detail-btn" onclick="window.__openMapDetail && window.__openMapDetail('${escHtml(info.detailKey)}')">Buka Detail &amp; Metadata Lengkap →</button>`
      : "";

    return `
      <div class="gis-iw">
        <div class="gis-iw-head">${gradePill} ${auditPill}</div>
        <h4 class="gis-iw-title">${colorSwatch}${escHtml(info.companyName || info.title || "Objek Spasial")}</h4>
        <dl class="gis-iw-kv">
          <dt>Nomor SK</dt><dd class="mono">${escHtml(info.permitNumber || "Tidak tercatat")}</dd>
          <dt>Komoditas</dt><dd><strong>${escHtml(info.commodity || "—")}</strong></dd>
          <dt>Status Izin</dt><dd>${escHtml(info.permitStatusLabel || "—")}</dd>
          <dt>Grade Kualitas</dt><dd><strong>${escHtml(info.gradeFull || info.gradeLabel || "—")}</strong></dd>
          ${info.extraLabel ? `<dt>${escHtml(info.extraLabel)}</dt><dd>${escHtml(info.extraValue || "—")}</dd>` : ""}
        </dl>
        ${auditBlock}
        ${info.note ? `<div class="gis-iw-note">${escHtml(info.note)}</div>` : ""}
        <div class="gis-iw-disclaimer">${escHtml(LEGAL_AUDIT_DISCLAIMER)}</div>
        ${detailBtn}
      </div>`;
  }

  // ===========================================================================
  // SVG <pattern> INJECTOR UNTUK ARSIRAN DIAGONAL & CROSS-HATCH DI LEAFLET
  // ===========================================================================
  function ensureHatchPatterns(svgEl) {
    if (!svgEl) return;
    const ns = "http://www.w3.org/2000/svg";
    let defs = svgEl.querySelector("defs[data-gis-hatches='1']");
    if (defs) return;
    defs = document.createElementNS(ns, "defs");
    defs.setAttribute("data-gis-hatches", "1");

    const addPattern = (id, width, height, rotateDeg, drawFn) => {
      const p = document.createElementNS(ns, "pattern");
      p.setAttribute("id", id);
      p.setAttribute("width", String(width));
      p.setAttribute("height", String(height));
      p.setAttribute("patternUnits", "userSpaceOnUse");
      if (rotateDeg) p.setAttribute("patternTransform", `rotate(${rotateDeg})`);
      drawFn(p, ns);
      defs.appendChild(p);
    };

    // 1. Arsiran 45° warna unik per PT (Kelas 1: Sesuai — Bukaan Berizin)
    for (const c of PT_PALETTE) {
      addPattern(`hatch45-${c.key}`, 9, 9, 45, (p, s) => {
        const bg = document.createElementNS(s, "rect");
        bg.setAttribute("width", "9");
        bg.setAttribute("height", "9");
        bg.setAttribute("fill", c.hex);
        bg.setAttribute("fill-opacity", "0.09");
        p.appendChild(bg);
        const line = document.createElementNS(s, "line");
        line.setAttribute("x1", "0");
        line.setAttribute("y1", "0");
        line.setAttribute("x2", "0");
        line.setAttribute("y2", "9");
        line.setAttribute("stroke", c.stroke);
        line.setAttribute("stroke-width", "2.1");
        line.setAttribute("stroke-opacity", "0.52");
        p.appendChild(line);
      });
    }

    // 2. Arsiran diagonal berlawanan -45° Oranye Tua (Kelas 2: Indikasi Bukaan Mendahului Izin)
    addPattern("hatchNeg45-orange", 9, 9, -45, (p, s) => {
      const bg = document.createElementNS(s, "rect");
      bg.setAttribute("width", "9");
      bg.setAttribute("height", "9");
      bg.setAttribute("fill", "#ea580c");
      bg.setAttribute("fill-opacity", "0.14");
      p.appendChild(bg);
      const line = document.createElementNS(s, "line");
      line.setAttribute("x1", "0");
      line.setAttribute("y1", "0");
      line.setAttribute("x2", "0");
      line.setAttribute("y2", "9");
      line.setAttribute("stroke", "#fb923c");
      line.setAttribute("stroke-width", "2.4");
      line.setAttribute("stroke-opacity", "0.68");
      p.appendChild(line);
    });

    // 3. Arsiran silang (cross-hatch) Merah Terang (Kelas 3: Indikasi Bukaan Tanpa Izin IUP / Non-WIUP)
    addPattern("crosshatch-red", 10, 10, 0, (p, s) => {
      const bg = document.createElementNS(s, "rect");
      bg.setAttribute("width", "10");
      bg.setAttribute("height", "10");
      bg.setAttribute("fill", "#dc2626");
      bg.setAttribute("fill-opacity", "0.14");
      p.appendChild(bg);
      const l1 = document.createElementNS(s, "path");
      l1.setAttribute("d", "M0,0 L10,10 M10,0 L0,10");
      l1.setAttribute("stroke", "#ef4444");
      l1.setAttribute("stroke-width", "1.7");
      l1.setAttribute("stroke-opacity", "0.66");
      p.appendChild(l1);
    });

    svgEl.insertBefore(defs, svgEl.firstChild);
  }

  function applyPatternFill(layer, patternId, opacityVal) {
    const apply = () => {
      const path = layer._path;
      if (!path) return;
      const svg = path.ownerSVGElement;
      if (svg) ensureHatchPatterns(svg);
      if (patternId) {
        path.setAttribute("fill", `url(#${patternId})`);
        path.setAttribute("fill-opacity", String(opacityVal));
      }
    };
    layer.on("add", () => requestAnimationFrame(apply));
    requestAnimationFrame(apply);
  }

  // ===========================================================================
  // LEAFLET HYBRID + TIME SLIDER (2010–2026) + SWIPE + HATCH + PT LABELS ENGINE
  // ===========================================================================
  function createLeafletHybridAdapter(containerId, callbacks = {}) {
    const svgRenderer = L.svg({ padding: 0.5 });
    const map = L.map(containerId, {
      center: [DEFAULT_FOCUS.lat, DEFAULT_FOCUS.lng],
      zoom: DEFAULT_FOCUS.zoom,
      zoomControl: true,
      preferCanvas: false,
      renderer: svgRenderer,
      maxZoom: 19
    });

    // Custom panes agar urutan layer selalu presisi:
    // tilePane (200) -> swipeRightPane (205) -> overlayPane (400, poligon SVG) -> cartoLabelsPane (450, label jalan/desa tajam!) -> markerPane (600)
    map.createPane("swipeRightPane");
    map.getPane("swipeRightPane").style.zIndex = 205;
    map.getPane("swipeRightPane").style.pointerEvents = "none";

    map.createPane("cartoLabelsPane");
    map.getPane("cartoLabelsPane").style.zIndex = 450;
    map.getPane("cartoLabelsPane").style.pointerEvents = "none";

    // Metric Scale Bar di pojok kiri bawah
    L.control.scale({ metric: true, imperial: false, maxWidth: 180, position: "bottomleft" }).addTo(map);

    // Overlay label jalan, desa, & pesisir bebas watermark (Esri Reference Transportation + Boundaries & Places)
    // Catatan: CARTO light_only_labels menampilkan watermark 'API KEY REQUIRED' pada domain publik, sehingga digunakan Esri Reference Labels resmi gratis.
    const hybridLabelsLayer = L.layerGroup([
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", {
        maxNativeZoom: 18,
        maxZoom: 19,
        opacity: 0.9,
        pane: "cartoLabelsPane",
        attribution: "Jalan &copy; Esri"
      }),
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {
        maxNativeZoom: 18,
        maxZoom: 19,
        pane: "cartoLabelsPane",
        attribution: "Label Desa &amp; Pesisir &copy; Esri"
      })
    ]);

    const osmRoadmapLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxNativeZoom: 19,
      maxZoom: 19,
      attribution: "Peta Jalan &copy; OpenStreetMap"
    });

    let currentMapType = "hybrid"; // "hybrid" | "satellite" | "roadmap"
    let currentYear = 2026;
    let currentSensor = "wayback"; // "wayback" | "sentinel2"
    let swipeEnabled = false;
    let swipeLeftYear = 2014;
    let swipeRightYear = 2026;
    let swipeRatio = 0.5;

    let baseSatelliteLayer = null;
    let swipeRightLayer = null;

    function createSatTileLayer(year, sensorPref, paneName) {
      const d = getImageryDescriptor(year, sensorPref);
      const opts = {
        maxNativeZoom: d.maxNativeZoom,
        maxZoom: d.maxZoom,
        attribution: d.attribution
      };
      if (paneName) opts.pane = paneName;
      return { layer: L.tileLayer(d.url, opts), desc: d };
    }

    function updateSwipeClip() {
      const rightPane = map.getPane("swipeRightPane");
      if (!rightPane) return;
      if (!swipeEnabled || currentMapType === "roadmap") {
        rightPane.style.clip = "";
        return;
      }
      const size = map.getSize();
      const nw = map.containerPointToLayerPoint([0, 0]);
      const se = map.containerPointToLayerPoint(size);
      const clipX = nw.x + Math.round(size.x * swipeRatio);
      rightPane.style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${clipX}px)`;
    }

    function rebuildBasemapLayers() {
      if (baseSatelliteLayer && map.hasLayer(baseSatelliteLayer)) map.removeLayer(baseSatelliteLayer);
      if (swipeRightLayer && map.hasLayer(swipeRightLayer)) map.removeLayer(swipeRightLayer);
      if (map.hasLayer(osmRoadmapLayer)) map.removeLayer(osmRoadmapLayer);
      if (map.hasLayer(hybridLabelsLayer)) map.removeLayer(hybridLabelsLayer);
      baseSatelliteLayer = null;
      swipeRightLayer = null;

      if (currentMapType === "roadmap") {
        osmRoadmapLayer.addTo(map);
        updateSwipeClip();
        if (callbacks.onImageryChange) {
          callbacks.onImageryChange({
            mode: "roadmap",
            badge: "Peta Jalan Standar • OpenStreetMap",
            swipeEnabled: false
          });
        }
        return;
      }

      if (swipeEnabled) {
        const left = createSatTileLayer(swipeLeftYear, currentSensor);
        const right = createSatTileLayer(swipeRightYear, currentSensor, "swipeRightPane");
        baseSatelliteLayer = left.layer.addTo(map);
        swipeRightLayer = right.layer.addTo(map);
        updateSwipeClip();
        if (callbacks.onImageryChange) {
          callbacks.onImageryChange({
            mode: currentMapType,
            swipeEnabled: true,
            leftDesc: left.desc,
            rightDesc: right.desc,
            badge: `Swipe: ${left.desc.year} (${left.desc.resolution}) ⇄ ${right.desc.year} (${right.desc.resolution})`
          });
        }
      } else {
        const single = createSatTileLayer(currentYear, currentSensor);
        baseSatelliteLayer = single.layer.addTo(map);
        updateSwipeClip();
        if (callbacks.onImageryChange) {
          callbacks.onImageryChange({
            mode: currentMapType,
            swipeEnabled: false,
            desc: single.desc,
            badge: single.desc.badge
          });
        }
      }

      if (currentMapType === "hybrid") {
        hybridLabelsLayer.addTo(map);
      }
    }

    map.on("move zoom resize", updateSwipeClip);

    // Zoom-based visibility untuk Label Nama PT (muncul jelas pada zoom >= 12)
    function syncZoomClasses() {
      const el = map.getContainer();
      if (!el) return;
      el.classList.toggle("pt-labels-hidden", map.getZoom() < 12);
    }
    map.on("zoomend", syncZoomClasses);
    syncZoomClasses();

    // Inisialisasi basemap default: Hybrid (Esri Imagery 2026 + CARTO light_only_labels)
    rebuildBasemapLayers();

    const layers = {
      admin: L.layerGroup().addTo(map),
      energy: L.layerGroup().addTo(map),
      gradeE: L.layerGroup().addTo(map),
      wiup: L.layerGroup().addTo(map),
      ptLabels: L.layerGroup().addTo(map),
      nonWiupAudit: L.layerGroup().addTo(map),
      ppkh: L.layerGroup().addTo(map),
      communityLand: L.layerGroup().addTo(map), // Data Layer terpisah: Lahan Warga
      esdmCluster: L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 42, spiderfyOnMaxZoom: true }).addTo(map),
      facilities: L.layerGroup().addTo(map),
      enforcements: L.layerGroup().addTo(map),
      observations: L.layerGroup().addTo(map),
      inspectPin: L.layerGroup().addTo(map)
    };

    const popup = L.popup({ className: "gis-infowindow-popup", maxWidth: 345, minWidth: 265, autoPanPadding: [45, 70] });

    function openInfoWindow(lat, lng, html) {
      setTimeout(() => {
        popup.setLatLng([lat, lng]).setContent(html).openOn(map);
      }, 0);
    }

    function bindPolyClick(layer, getInfoFn) {
      layer.on("click", (ev) => {
        L.DomEvent.stopPropagation(ev);
        if (ev.originalEvent) L.DomEvent.stopPropagation(ev.originalEvent);
        if (callbacks.isInspectMode && callbacks.isInspectMode()) {
          callbacks.onMapClick && callbacks.onMapClick(ev.latlng.lat, ev.latlng.lng);
          return;
        }
        const info = getInfoFn();
        openInfoWindow(ev.latlng.lat, ev.latlng.lng, buildInfoWindowHtml(info));
      });
    }

    map.on("mousemove", (e) => {
      if (callbacks.onMouseMove) callbacks.onMouseMove(e.latlng.lat, e.latlng.lng);
    });
    map.on("click", (e) => {
      if (callbacks.onMapClick) callbacks.onMapClick(e.latlng.lat, e.latlng.lng);
    });

    let _vpTimer = null;
    function getClampedBounds() {
      const b = map.getBounds();
      return {
        minLng: Number(Math.max(94.5, Math.min(141.6, b.getWest())).toFixed(5)),
        minLat: Number(Math.max(-11.5, Math.min(6.5, b.getSouth())).toFixed(5)),
        maxLng: Number(Math.max(94.5, Math.min(141.6, b.getEast())).toFixed(5)),
        maxLat: Number(Math.max(-11.5, Math.min(6.5, b.getNorth())).toFixed(5))
      };
    }
    if (callbacks.onViewportChange) {
      map.on("moveend zoomend", () => {
        clearTimeout(_vpTimer);
        _vpTimer = setTimeout(() => {
          callbacks.onViewportChange({ bbox: getClampedBounds(), zoom: Math.round(map.getZoom()) });
        }, 320);
      });
    }

    return {
      engineName: "leaflet_hybrid_timelapse",
      engineLabel: "Leaflet Hybrid (Esri Imagery + Esri Reference Labels • Time Slider 2010–2026)",
      getZoom: () => map.getZoom(),
      getBounds: getClampedBounds,
      setView: (lat, lng, zoom) => {
        map.setView([lat, lng], zoom, { animate: true });
        setTimeout(syncZoomClasses, 250);
      },
      fitGeoJsonBounds: (geojson) => {
        try {
          const tmp = L.geoJSON(geojson);
          const b = tmp.getBounds();
          if (b && b.isValid()) map.fitBounds(b, { padding: [36, 36], maxZoom: 16 });
        } catch {
          // ignore
        }
      },
      invalidateSize: () => {
        map.invalidateSize();
        updateSwipeClip();
      },
      closeInfoWindow: () => map.closePopup(),
      openInfoWindow,

      setMapType: (typeKey) => {
        if (!["hybrid", "satellite", "roadmap"].includes(typeKey)) return;
        currentMapType = typeKey;
        rebuildBasemapLayers();
      },
      getMapType: () => currentMapType,

      setTimelineState: ({ year, sensor, swipe, leftYear, rightYear }) => {
        if (typeof year === "number") currentYear = Math.min(2026, Math.max(2010, year));
        if (sensor) currentSensor = sensor;
        if (typeof swipe === "boolean") swipeEnabled = swipe;
        if (typeof leftYear === "number") swipeLeftYear = Math.min(2026, Math.max(2010, leftYear));
        if (typeof rightYear === "number") swipeRightYear = Math.min(2026, Math.max(2010, rightYear));
        rebuildBasemapLayers();
      },
      setSwipeRatio: (ratio) => {
        swipeRatio = Math.min(0.95, Math.max(0.05, Number(ratio) || 0.5));
        updateSwipeClip();
      },

      setAdminFeatures: (features, visible, highlightRegency) => {
        layers.admin.clearLayers();
        if (!visible || !features?.length) return;
        const regionStroke = {
          Sumatera: "#38bdf8",
          Jawa: "#a78bfa",
          "Bali-Nusa Tenggara": "#fbbf24",
          Kalimantan: "#34d399",
          Sulawesi: "#60a5fa",
          Maluku: "#f472b6",
          Papua: "#fb923c"
        };
        L.geoJSON(
          { type: "FeatureCollection", features },
          {
            renderer: svgRenderer,
            interactive: false,
            style: (feat) => ({
              renderer: svgRenderer,
              interactive: false,
              color: regionStroke[feat.properties.region] || "#38bdf8",
              weight: highlightRegency && feat.properties.regency === highlightRegency ? 2.2 : 1.0,
              opacity: 0.55,
              fill: false,
              dashArray: "4 4"
            })
          }
        ).addTo(layers.admin);
      },

      setWiupFeatures: (items, onClickInfo) => {
        layers.wiup.clearLayers();
        layers.ptLabels.clearLayers();
        if (!items?.length) return;

        for (const item of items) {
          const w = item.record;
          const ptColor = item.ptColor;
          const auditClass = item.auditClass; // "sesuai" | "mendahului_izin" | "izin_belum_bukaan"
          const notYetIssued = Boolean(item.notYetIssuedAtYear);

          let strokeColor = ptColor.stroke;
          let weight = 2;
          let dashArray = null;
          let fillOpacity = 0.28;
          let patternId = `hatch45-${ptColor.key}`;

          if (auditClass === "mendahului_izin") {
            strokeColor = "#ea580c";
            weight = 2.5;
            patternId = "hatchNeg45-orange";
            fillOpacity = 0.85; // opacity dikontrol oleh pattern internal (0.14 bg + 0.68 line)
          } else if (auditClass === "izin_belum_bukaan") {
            strokeColor = ptColor.stroke;
            weight = 1.4;
            patternId = null;
            fillOpacity = 0.08;
          } else {
            // Kelas 1: Sesuai — Bukaan Berizin (2px warna unik PT + arsiran 45° opacity 0.28)
            strokeColor = ptColor.stroke;
            weight = 2;
            patternId = `hatch45-${ptColor.key}`;
            fillOpacity = 0.78;
          }

          if (notYetIssued) {
            dashArray = "4 5";
            weight = 1.4;
            fillOpacity = 0.06;
            patternId = null;
          }

          const baseStyle = {
            renderer: svgRenderer,
            interactive: true,
            color: strokeColor,
            weight,
            opacity: notYetIssued ? 0.55 : 0.96,
            dashArray,
            fillColor: ptColor.hex,
            fillOpacity
          };

          const poly = L.geoJSON(
            { type: "Feature", properties: { id: w.id }, geometry: w.geometry },
            {
              renderer: svgRenderer,
              interactive: true,
              style: baseStyle,
              onEachFeature: (_feat, layer) => {
                if (patternId) applyPatternFill(layer, patternId, 1);
                layer.on("mouseover", () => {
                  layer.setStyle({ weight: weight + 1.1 });
                  if (patternId && layer._path) layer._path.setAttribute("fill", `url(#${patternId})`);
                });
                layer.on("mouseout", () => {
                  layer.setStyle({ weight });
                  if (patternId && layer._path) layer._path.setAttribute("fill", `url(#${patternId})`);
                });
                bindPolyClick(layer, () => onClickInfo(item));
              }
            }
          );
          poly.addTo(layers.wiup);

          // Label Nama PT permanen tepat di tengah/centroid poligon (zoom >= 12)
          const centroid = computeVisualCentroid(w.geometry) || w.center;
          if (centroid) {
            const warnPrefix = auditClass === "mendahului_izin" ? '<span class="pt-warn-ico" title="Indikasi Bukaan Mendahului Izin">⚠</span> ' : "";
            const subTag = notYetIssued ? `<span class="pt-sub-tag">Belum terbit (${item.permitYear})</span>` : "";
            const marker = L.circleMarker(centroid, { radius: 0, opacity: 0, fillOpacity: 0, interactive: false });
            marker.bindTooltip(
              `${warnPrefix}<span class="pt-dot" style="background:${escHtml(ptColor.stroke)};"></span>${escHtml(shortenPtLabel(w.companyName))}${subTag}`,
              {
                permanent: true,
                direction: "center",
                className: `pt-polygon-label ${auditClass === "mendahului_izin" ? "pt-label-warn" : ""} ${notYetIssued ? "pt-label-dim" : ""}`,
                interactive: false
              }
            );
            marker.addTo(layers.ptLabels);
          }
        }
      },

      // KELAS 3: INDIKASI BUKAAN TANPA IZIN IUP (NON-WIUP) — Merah Terang Putus-Putus (6 4) + Cross-Hatch Merah
      setNonWiupAuditZones: (zones, onClickInfo) => {
        layers.nonWiupAudit.clearLayers();
        if (!zones?.length) return;
        for (const z of zones) {
          let shape;
          if (Array.isArray(z.polygon) && z.polygon.length >= 3) {
            shape = L.polygon(z.polygon, {
              renderer: svgRenderer,
              interactive: true,
              color: "#dc2626",
              weight: 2.2,
              dashArray: "6 4",
              fillColor: "#dc2626",
              fillOpacity: 1
            });
          } else {
            shape = L.circle([z.lat, z.lng], {
              radius: 420,
              renderer: svgRenderer,
              interactive: true,
              color: "#dc2626",
              weight: 2.2,
              dashArray: "6 4",
              fillColor: "#dc2626",
              fillOpacity: 1
            });
          }
          applyPatternFill(shape, "crosshatch-red", 1);
          shape.bindTooltip(
            `<strong>⚠ [INDIKASI NON-WIUP / GRADE D]</strong><br/>${escHtml(z.title)}`,
            { sticky: true }
          );
          bindPolyClick(shape, () => onClickInfo(z));
          shape.addTo(layers.nonWiupAudit);
        }
      },

      setPpkhFeatures: (records, onClickInfo) => {
        layers.ppkh.clearLayers();
        if (!records?.length) return;
        for (const p of records) {
          const poly = L.geoJSON(
            { type: "Feature", properties: { id: p.id }, geometry: p.geometry },
            {
              renderer: svgRenderer,
              interactive: true,
              style: {
                renderer: svgRenderer,
                interactive: true,
                color: "#c084fc",
                weight: 2,
                opacity: 0.95,
                fillColor: "#a855f7",
                fillOpacity: 0.14
              },
              onEachFeature: (_feat, layer) => {
                layer.bindTooltip(`<strong>PPKH Resmi (Grade A): ${escHtml(p.holderName)}</strong>`, { sticky: true });
                bindPolyClick(layer, () => onClickInfo(p));
              }
            }
          );
          poly.addTo(layers.ppkh);
        }
      },

      // LAYER LAHAN WARGA TERPISAH (Hijau #22c55e tanpa arsiran tebal)
      setCommunityLandFeatures: (geojsonFC, visible, onClickInfo) => {
        layers.communityLand.clearLayers();
        if (!visible || !geojsonFC?.features?.length) return;
        L.geoJSON(geojsonFC, {
          renderer: svgRenderer,
          interactive: true,
          style: {
            renderer: svgRenderer,
            interactive: true,
            color: "#16a34a",
            weight: 2,
            opacity: 0.95,
            fillColor: "#22c55e",
            fillOpacity: 0.22
          },
          onEachFeature: (feat, layer) => {
            const name = feat.properties?.nama || feat.properties?.name || feat.properties?.pemilik || "Bidang Lahan Warga";
            layer.bindTooltip(`<strong>[LAHAN WARGA]</strong> ${escHtml(name)}`, { sticky: true });
            bindPolyClick(layer, () => onClickInfo(feat));
          }
        }).addTo(layers.communityLand);
      },

      setGradeEFeatures: (items, visible, onClickInfo) => {
        layers.gradeE.clearLayers();
        if (!visible || !items?.length) return;
        for (const item of items) {
          const poly = L.polygon(item.ringLatLng, {
            renderer: svgRenderer,
            interactive: true,
            color: "#f59e0b",
            weight: 2,
            dashArray: "7 5",
            fillColor: "#ef4444",
            fillOpacity: 0.1
          });
          poly.bindTooltip(`<strong>[ILUSTRASI GRADE E — BUKAN BATAS RESMI]</strong><br/>${escHtml(item.permit.companyName)}`, { sticky: true });
          bindPolyClick(poly, () => onClickInfo(item.permit, item.blok));
          poly.addTo(layers.gradeE);
        }
      },

      setEnergyFeatures: ({ panasBumi, wkp, wkMigas }, visible, handlers) => {
        layers.energy.clearLayers();
        if (!visible) return;
        for (const pb of panasBumi || []) {
          const m = L.circleMarker([pb.lat, pb.lng], { radius: 6, color: "#881337", weight: 1.5, fillColor: "#e11d48", fillOpacity: 0.85 });
          m.bindTooltip(`<strong>Panas Bumi (Non-Minerba)</strong>: ${escHtml(pb.name)} • Grade A`);
          m.on("click", () => handlers.onPanasBumiClick(pb));
          m.addTo(layers.energy);
        }
        for (const w of wkp || []) {
          const poly = L.geoJSON(
            { type: "Feature", properties: { id: w.id }, geometry: w.geometry },
            {
              renderer: svgRenderer,
              interactive: true,
              style: { renderer: svgRenderer, interactive: true, color: "#fb7185", weight: 2, fillColor: "#e11d48", fillOpacity: 0.14 },
              onEachFeature: (_feat, layer) => {
                layer.bindTooltip(`<strong>WKP Panas Bumi (Non-Minerba): ${escHtml(w.name)}</strong>`);
                bindPolyClick(layer, () => handlers.onWkpClick(w));
              }
            }
          );
          poly.addTo(layers.energy);
        }
        for (const mg of wkMigas || []) {
          const poly = L.geoJSON(
            { type: "Feature", properties: { id: mg.id }, geometry: mg.geometry },
            {
              renderer: svgRenderer,
              interactive: true,
              style: { renderer: svgRenderer, interactive: true, color: "#f43f5e", weight: 2, dashArray: "6 4", fillColor: "#fb7185", fillOpacity: 0.12 },
              onEachFeature: (_feat, layer) => {
                layer.bindTooltip(`<strong>WK Migas (Non-Minerba): ${escHtml(mg.name)}</strong>`);
                bindPolyClick(layer, () => handlers.onMigasClick(mg));
              }
            }
          );
          poly.addTo(layers.energy);
        }
      },

      setEsdmPoints: (sites, colorFn, onClick) => {
        layers.esdmCluster.clearLayers();
        if (!sites?.length) return;
        const markers = sites.map((s) => {
          const m = L.circleMarker([s.lat, s.lng], {
            radius: 5.5,
            color: "#ffffff",
            weight: 1.5,
            fillColor: colorFn(s.groupCode),
            fillOpacity: 0.92
          });
          m.bindTooltip(`<strong>${escHtml(s.commodity)}</strong> — ${escHtml(s.name)}<br/>${escHtml(s.regency)} • ESDM Grade A`);
          m.on("click", () => onClick(s));
          return m;
        });
        layers.esdmCluster.addLayers(markers);
      },

      setFacilities: (items, onClick) => {
        layers.facilities.clearLayers();
        for (const fac of items || []) {
          const icon = L.divIcon({
            className: "",
            html: '<div style="width:14px;height:14px;background:#4f46e5;border:2px solid #fff;border-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,0.5);"></div>',
            iconSize: [14, 14],
            iconAnchor: [7, 7]
          });
          const m = L.marker([fac.lat, fac.lng], { icon });
          m.bindTooltip(`<strong>${escHtml(fac.name)}</strong><br/>Grade C — Titik Fasilitas (Bukan Batas Izin)`);
          m.on("click", () => onClick(fac));
          m.addTo(layers.facilities);
        }
      },

      setEnforcements: (items, onClick) => {
        layers.enforcements.clearLayers();
        for (const z of items || []) {
          const m = L.circleMarker([z.lat, z.lng], { radius: 8, color: "#78350f", weight: 2, fillColor: "#f59e0b", fillOpacity: 0.9 });
          m.bindTooltip(`<strong>${escHtml(z.badgeText)}</strong>: ${escHtml(z.title)}<br/>Grade D — Rilis Penegakan Hukum`);
          m.on("click", () => onClick(z));
          m.addTo(layers.enforcements);
        }
      },

      setObservations: (items, onClick) => {
        layers.observations.clearLayers();
        for (const o of items || []) {
          const m = L.circleMarker([o.lat, o.lng], { radius: 7, color: "#4c1d95", weight: 2, dashArray: "3 3", fillColor: "#8b5cf6", fillOpacity: 0.78 });
          m.bindTooltip(`<strong>Observasi Satelit (Grade D)</strong>: ${escHtml(o.title)}`);
          m.on("click", () => onClick(o));
          m.addTo(layers.observations);
        }
      },

      setInspectPin: (lat, lng) => {
        layers.inspectPin.clearLayers();
        L.circleMarker([lat, lng], { radius: 8, color: "#0f172a", weight: 2.5, fillColor: "#38bdf8", fillOpacity: 0.96 }).addTo(layers.inspectPin);
      }
    };
  }

  window.GISMapEngine = {
    DEFAULT_FOCUS,
    INDONESIA_OVERVIEW,
    REGION_OVERVIEW,
    PT_PALETTE,
    AUDIT_CLASSES,
    LEGAL_AUDIT_DISCLAIMER,
    getCompanyColor,
    getImageryDescriptor,
    createLeafletHybridAdapter,
    buildInfoWindowHtml
  };
})();
