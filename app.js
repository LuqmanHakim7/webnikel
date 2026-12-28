(() => {
  "use strict";

  const STORAGE_COMPANIES_KEY = "webnikel_morowali_custom_companies_v2";
  const STORAGE_FINDINGS_KEY = "webnikel_morowali_findings_v1";

  const KECAMATAN_ANCHORS = {
    Bahodopi: [-2.82, 122.10],
    "Bungku Pesisir": [-3.01, 122.22],
    "Bungku Timur": [-2.72, 122.02],
    "Bungku Tengah": [-2.58, 121.95],
    Witaponda: [-2.25, 121.62],
    "Petasia (Morut)": [-2.01, 121.35]
  };

  function getLatestModisDate() {
    const d = new Date(Date.now() - 2 * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  }

  const REGION_BOUNDS = {
    all: { center: [-2.85, 121.45], zoom: 7 },
    morowali: { center: [-2.85, 122.10], zoom: 10 },
    morut: { center: [-2.02, 121.37], zoom: 11 },
    palu: { center: [-0.62, 119.95], zoom: 9 },
    konut: { center: [-3.54, 122.22], zoom: 10 },
    kolaka: { center: [-4.02, 121.45], zoom: 9 },
    buton: { center: [-5.30, 122.40], zoom: 9 }
  };

  const TILE_DEFS = {
    gibs_daily: {
      label: `NASA GIBS Harian (${getLatestModisDate()})`,
      url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${getLatestModisDate()}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
      options: { maxZoom: 14, maxNativeZoom: 9, attribution: "Imagery &copy; NASA EOSDIS GIBS (MODIS Harian)" }
    },
    satellite: {
      label: "Esri World Imagery (Terbaru)",
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      options: { maxZoom: 18, attribution: "Tiles &copy; Esri World Imagery" }
    },
    s2_2025: {
      label: "Sentinel-2 (2025)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2024: {
      label: "Sentinel-2 (2024)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2023: {
      label: "Sentinel-2 (2023)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2022: {
      label: "Sentinel-2 (2022)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2022_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2021: {
      label: "Sentinel-2 (2021)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2021_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2020: {
      label: "Sentinel-2 (2020)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2019: {
      label: "Sentinel-2 (2019)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2019_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2018: {
      label: "Sentinel-2 (2018)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2018_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2017: {
      label: "Sentinel-2 (2017)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2017_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    s2_2016: {
      label: "Sentinel-2 (2016)",
      url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2016_3857/default/g/{z}/{y}/{x}.jpg",
      options: { maxZoom: 17, maxNativeZoom: 14, attribution: "Sentinel-2 cloudless &copy; EOX IT Services GmbH" }
    },
    topo: {
      label: "Topografi SRTM",
      url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
      options: { maxZoom: 16, attribution: "&copy; OpenStreetMap, SRTM | OpenTopoMap" }
    },
    osm: {
      label: "Peta Jalan OSM",
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      options: { maxZoom: 18, attribution: "&copy; OpenStreetMap contributors" }
    }
  };

  const state = {
    portalTab: "gis",
    companies: [],
    illegalZones: [],
    findings: [],
    filtered: [],
    search: "",
    provinsiFilter: "",
    komoditasFilter: "",
    kecamatan: "",
    statusFilter: "",
    ownership: "",
    sortKey: "totalLuasHa",
    sortDir: "desc",
    dirView: "table",
    dirSubTab: "iup",
    sideFilter: "all",
    illegalFilter: "all",
    attrTab: "iup",
    basemap: "satellite",
    mapProvFilter: "",
    mapCommFilter: "",
    liveNewsItems: [],
    liveNewsFilter: "all",
    liveLoaded: false,
    layers: {
      resmi: true,
      evaluasi: true,
      dicabut: true,
      ilegal: true,
      pantau: true,
      userFindings: true,
      landmarks: true,
      labels: false
    },
    activeTool: null, // null | "check" | "measure" | "finding"
    mainSwipeActive: false,
    mainSwipeRatio: 0.5,
    satSwipeRatio: 0.5,
    satLeftKey: "s2_2020",
    satRightKey: "satellite",
    timelineYear: 2026,
    timelineSyncBasemap: true,
    strictClassify: true,
    classFilter: "all", // "all" | "tidak_ilegal" | "evaluasi" | "ilegal_dicabut"
    timelineTimer: null
  };

  // Main Map Refs
  let map = null;
  let mainBaseLayer = null;
  let mainSwipeLeftLayer = null;
  let mainSwipeRightLayer = null;
  let grpResmi, grpEval, grpDicabut, grpIlegal, grpPantau, grpFindings, grpLandmarks, grpLabels, grpTools;
  const companyPolyMap = new Map();
  const zonePolyMap = new Map();

  // Measure tool state
  let measurePts = [];
  let measureShape = null;
  let measureMarkers = [];

  // Satellite Compare Map Refs
  let satMap = null;
  let satLeftLayer = null;
  let satRightLayer = null;
  let satOverlayGroup = null;
  let satFindingGroup = null;

  // ---- Utilities ----
  const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function truncate(str, max = 38) {
    const s = String(str ?? "");
    return s.length > max ? s.slice(0, max - 1) + "…" : s;
  }

  function formatHa(val) {
    return nf.format(Number(val) || 0);
  }

  function wrapSvgText(text, maxChars) {
    const words = String(text ?? "").split(/\s+/);
    const lines = [];
    let current = "";
    for (const w of words) {
      if ((current + " " + w).trim().length <= maxChars) {
        current = (current + " " + w).trim();
      } else {
        if (current) lines.push(current);
        current = w.length > maxChars ? w.slice(0, maxChars - 1) + "…" : w;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function commBadgeHtml(cat, label) {
    const key = cat || "nikel";
    const text = label || (key === "emas" ? "Emas" : key === "aspal" ? "Aspal" : key === "batuan" ? "Batuan" : "Nikel");
    return `<span class="badge badge-comm-${escapeHtml(key)}">${escapeHtml(text)}</span>`;
  }

  function coordLinksHtml(center) {
    if (!Array.isArray(center) || center.length < 2) return "";
    const lat = Number(center[0]).toFixed(5);
    const lng = Number(center[1]).toFixed(5);
    const gmaps = `https://www.google.com/maps?q=${lat},${lng}`;
    return `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:3px">
      <span class="mono-val" style="font-size:0.69rem;color:#334155">${lat}, ${lng}</span>
      <button type="button" class="mini-link-btn" data-copy-coord="${lat}, ${lng}">Salin</button>
      <a class="mini-link-btn" href="${gmaps}" target="_blank" rel="noopener">GMaps &#8599;</a>
    </div>`;
  }

  function startWitaClock() {
    const tick = () => {
      const el = document.getElementById("headerWitaClock");
      if (!el) return;
      try {
        const t = new Intl.DateTimeFormat("id-ID", {
          timeZone: "Asia/Makassar",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit"
        }).format(new Date());
        el.textContent = `LIVE · ${t} WITA`;
      } catch {
        el.textContent = "LIVE";
      }
    };
    tick();
    setInterval(tick, 1000);
  }

  function populateKecamatanOptions() {
    const sel = document.getElementById("filterKecamatan");
    if (!sel) return;
    const set = new Set();
    for (const c of state.companies) {
      if (state.provinsiFilter && c.provinsi !== state.provinsiFilter) continue;
      if (c.kabupaten) set.add(c.kabupaten);
    }
    const prev = state.kecamatan;
    sel.innerHTML = `<option value="">Semua Kabupaten/Kota</option>` + [...set].sort().map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(k)}</option>`).join("");
    if ([...set].includes(prev)) sel.value = prev;
    else state.kecamatan = "";
  }

  function exportAllGeojson() {
    const features = [];
    for (const c of state.companies) {
      for (const iup of c.daftarIup || []) {
        if (!Array.isArray(iup.polygon) || iup.polygon.length < 3) continue;
        const ring = iup.polygon.map(([la, ln]) => [ln, la]);
        ring.push(ring[0]);
        features.push({
          type: "Feature",
          properties: {
            jenis: "IUP",
            nama: c.nama,
            provinsi: c.provinsi,
            kabupaten: c.kabupaten,
            komoditas: c.komoditas,
            kategori_hukum: c.kategoriHukum,
            tahun_terbit: c.tahunTerbitIup,
            tahun_cabut: c.tahunCabut,
            nomor_sk: iup.nomorSk,
            luas_ha: iup.luasHa,
            koordinat_pusat: c.center ? `${c.center[0]}, ${c.center[1]}` : ""
          },
          geometry: { type: "Polygon", coordinates: [ring] }
        });
      }
    }
    for (const z of state.illegalZones) {
      if (!Array.isArray(z.polygon) || z.polygon.length < 3) continue;
      const ring = z.polygon.map(([la, ln]) => [ln, la]);
      ring.push(ring[0]);
      features.push({
        type: "Feature",
        properties: {
          jenis: "KASUS_ATAU_PANTAU",
          nama: z.nama,
          provinsi: z.provinsi,
          kabupaten: z.kabupaten,
          komoditas: z.komoditas,
          status: z.badgeText,
          jenis_kasus: z.jenisKasus,
          luas_ha: z.luasHa,
          instansi: z.instansiPenindak
        },
        geometry: { type: "Polygon", coordinates: [ring] }
      });
    }
    downloadBlob(JSON.stringify({ type: "FeatureCollection", name: "Tambang_Sulteng_Sultra_WebNikel", features }, null, 2), "tambang-sulteng-sultra-lengkap.geojson", "application/geo+json");
    showToast(`GeoJSON lengkap (${features.length} fitur Sulteng & Sultra) diunduh.`);
  }

  async function loadLiveMonitor(forceToast = false) {
    const syncEl = document.getElementById("liveLastSync");
    if (syncEl) syncEl.textContent = "Menyinkronkan data live...";
    state.liveLoaded = true;

    try {
      const [statusRes, newsRes] = await Promise.allSettled([
        fetch("/api/live-status").then((r) => r.json()),
        fetch("/api/live-news").then((r) => r.json())
      ]);

      if (statusRes.status === "fulfilled" && statusRes.value?.ok) {
        const d = statusRes.value;
        document.getElementById("liveStatusNote").textContent = d.transparansi || "";
        document.getElementById("liveServiceSummary").textContent = `${d.onlineCount}/${d.totalCount} Layanan Online`;
        document.getElementById("liveServicesGrid").innerHTML = (d.services || [])
          .map(
            (s) => `
          <div class="svc-card ${s.online ? "" : s.authRequired ? "auth" : "offline"}">
            <div class="svc-card-top">
              <span>${escapeHtml(s.nama)}</span>
              <span class="badge ${s.online ? "badge-iupk" : s.authRequired ? "badge-eval" : "badge-ilegal"}">${s.online ? "ONLINE" : s.authRequired ? "BUTUH LOGIN" : "GANGGUAN"}</span>
            </div>
            <div class="mono-val" style="font-size:0.66rem;color:#64748b;margin:3px 0">HTTP ${s.status || "ERR"} · ${s.latencyMs} ms</div>
            <div style="font-size:0.7rem;color:#475569">${escapeHtml(s.catatan)}</div>
          </div>`
          )
          .join("");
        if (syncEl) syncEl.textContent = `Update: ${d.witaTime}`;
      } else {
        document.getElementById("liveServiceSummary").textContent = "Mode Lokal";
        document.getElementById("liveStatusNote").textContent = "Endpoint /api/live-status hanya aktif saat berjalan di Vercel.";
      }

      if (newsRes.status === "fulfilled" && newsRes.value?.ok) {
        state.liveNewsItems = newsRes.value.items || [];
        renderLiveNews();
        if (syncEl && newsRes.value.witaTime) syncEl.textContent = `Update: ${newsRes.value.witaTime}`;
        if (forceToast) showToast(`Data live diperbarui (${state.liveNewsItems.length} berita terbaru).`);
      } else {
        document.getElementById("liveNewsList").innerHTML = `<p class="muted small-text" style="padding:16px">Tidak dapat memuat RSS real-time saat ini. Coba tombol Refresh.</p>`;
      }
    } catch {
      if (forceToast) showToast("Gagal menyinkronkan data live.");
    }
  }

  function renderLiveNews() {
    const host = document.getElementById("liveNewsList");
    if (!host) return;
    const f = state.liveNewsFilter;
    const list = state.liveNewsItems.filter((it) => {
      if (f === "all") return true;
      return it.provinsi === f || it.kategori === f || it.komoditas === f;
    });
    if (!list.length) {
      host.innerHTML = `<p class="muted small-text" style="padding:16px">Belum ada berita terbaru untuk filter "${escapeHtml(f)}".</p>`;
      return;
    }
    host.innerHTML = list
      .map(
        (it) => `
      <a class="news-card ${it.kategori === "Penindakan / Ilegal" ? "cat-illegal" : ""}" href="${escapeHtml(it.link)}" target="_blank" rel="noopener noreferrer">
        <div style="display:flex;gap:5px;flex-wrap:wrap">
          <span class="badge ${it.kategori === "Penindakan / Ilegal" ? "badge-ilegal" : it.kategori === "Perizinan IUP" ? "badge-resmi" : "badge-eval"}">${escapeHtml(it.kategori)}</span>
          <span class="badge badge-dicabut">${escapeHtml(it.provinsi)}</span>
          <span class="badge badge-comm-nikel">${escapeHtml(it.komoditas)}</span>
        </div>
        <h3>${escapeHtml(it.title)}</h3>
        <div class="news-meta">
          <strong>${escapeHtml(it.source)}</strong>
          <span>${it.timestamp ? new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", dateStyle: "medium" }).format(new Date(it.timestamp)) : ""}</span>
        </div>
      </a>`
      )
      .join("");
  }

  function badgeMeta(c) {
    if (c.kategoriHukum === "dicabut" || c.statusTag === "dicabut") {
      return { cls: "badge-dicabut", label: "IUP Dicabut", popCls: "pop-dicabut" };
    }
    if (c.kategoriHukum === "evaluasi" || c.statusTag === "evaluasi") {
      return { cls: "badge-eval", label: "Evaluasi / PPKH", popCls: "pop-eval" };
    }
    if (c.statusTag === "iupk") {
      return { cls: "badge-iupk", label: "IUPK Resmi", popCls: "" };
    }
    return { cls: "badge-resmi", label: "Tidak Ilegal (Resmi)", popCls: "" };
  }

  function getCompanyStatusForYear(c, year = state.timelineYear) {
    const issued = Number(c.tahunTerbitIup) || 2010;
    const revoked = c.tahunCabut ? Number(c.tahunCabut) : null;
    if (year < issued) {
      return {
        code: "pra_izin",
        label: `Belum Ada IUP (${year})`,
        detail: `SK baru terbit ${issued} — cek bila ada bukaan lahan di citra ${year}!`,
        cls: "badge-praizin",
        popCls: "pop-illegal",
        stroke: "#e11d48",
        fill: "#f43f5e",
        dash: "6 4",
        fillOpacity: 0.34,
        isIllegalVisual: true
      };
    }
    if (revoked && year >= revoked) {
      return {
        code: "dicabut",
        label: `Dicabut (${revoked})`,
        detail: `Tidak berlaku sejak ${revoked} — ilegal jika beroperasi tanpa reaktivasi.`,
        cls: "badge-dicabut",
        popCls: "pop-dicabut",
        stroke: state.strictClassify ? "#dc2626" : "#475569",
        fill: state.strictClassify ? "#64748b" : "#475569",
        dash: "7 5",
        fillOpacity: 0.28,
        isIllegalVisual: true
      };
    }
    if (c.kategoriHukum === "evaluasi") {
      return {
        code: "evaluasi",
        label: year >= 2025 ? "Evaluasi / Penindakan" : `Aktif dgn Catatan (${year})`,
        detail: c.catatanTimeline || c.statusCnc || "",
        cls: "badge-eval",
        popCls: "pop-eval",
        stroke: "#d97706",
        fill: "#f59e0b",
        dash: null,
        fillOpacity: 0.32,
        isIllegalVisual: false
      };
    }
    return {
      code: "resmi",
      label: c.statusTag === "iupk" ? `Tidak Ilegal · IUPK (${year})` : `Tidak Ilegal · Resmi (${year})`,
      detail: `Berlaku sejak ${issued}${revoked ? ` s.d. dicabut ${revoked}` : ""}.`,
      cls: c.statusTag === "iupk" ? "badge-iupk" : "badge-resmi",
      popCls: "",
      stroke: state.strictClassify ? (c.statusTag === "iupk" ? "#0d9488" : "#0284c7") : c.warna,
      fill: state.strictClassify ? (c.statusTag === "iupk" ? "#14b8a6" : "#0ea5e9") : c.warna,
      dash: null,
      fillOpacity: 0.30,
      isIllegalVisual: false
    };
  }

  function timelineYearToBasemap(year) {
    if (year >= 2026) return "satellite";
    const key = `s2_${year}`;
    return TILE_DEFS[key] ? key : "satellite";
  }

  function setTimelineYear(year, opts = {}) {
    const y = Math.max(2016, Math.min(2026, Number(year) || 2026));
    state.timelineYear = y;

    const slider = document.getElementById("timelineSlider");
    if (slider) slider.value = String(y);
    const badge = document.getElementById("tlYearBadge");
    if (badge) badge.textContent = y >= 2026 ? "2026 (Terbaru)" : String(y);

    document.querySelectorAll("[data-tl-year]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.tlYear) === y);
    });

    const targetBm = timelineYearToBasemap(y);
    const hint = document.getElementById("tlBasemapHint");
    if (hint) hint.textContent = TILE_DEFS[targetBm]?.label || "";

    if (state.timelineSyncBasemap && !opts.skipBasemap && map && !state.mainSwipeActive) {
      if (state.basemap !== targetBm) {
        if (mainBaseLayer) map.removeLayer(mainBaseLayer);
        mainBaseLayer = createTileLayer(targetBm).addTo(map);
        mainBaseLayer.bringToBack();
        state.basemap = targetBm;
        document.querySelectorAll(".bm-card").forEach((btn) => {
          btn.classList.toggle("active", btn.dataset.basemap === targetBm);
        });
      }
    }

    renderMainMapLayers();
    renderSideIndexList();
    if (state.attrTab === "praizin" || state.attrTab === "iup") renderAttrDrawerTable();
    updateTimelineStats();
  }

  function updateTimelineStats() {
    const el = document.getElementById("tlStatsPill");
    if (!el) return;
    let berlaku = 0, praIzin = 0, dicabut = 0;
    for (const c of state.companies) {
      const st = getCompanyStatusForYear(c, state.timelineYear);
      if (st.code === "pra_izin") praIzin += 1;
      else if (st.code === "dicabut") dicabut += 1;
      else berlaku += 1;
    }
    el.textContent = `Resmi: ${berlaku} · Pra-Izin: ${praIzin} · Dicabut: ${dicabut}`;
  }

  function toggleTimelinePlay() {
    const icon = document.getElementById("tlPlayIcon");
    const label = document.getElementById("tlPlayLabel");
    if (state.timelineTimer) {
      clearInterval(state.timelineTimer);
      state.timelineTimer = null;
      if (icon) icon.innerHTML = "&#9654;";
      if (label) label.textContent = "Putar";
      return;
    }
    if (icon) icon.innerHTML = "&#10074;&#10074;";
    if (label) label.textContent = "Stop";
    if (state.timelineYear >= 2026) setTimelineYear(2016);
    state.timelineTimer = setInterval(() => {
      const next = state.timelineYear >= 2026 ? 2016 : state.timelineYear + 1;
      setTimelineYear(next);
    }, 1700);
  }

  function zoneBadgeMeta(z) {
    if (z.jenisKasus === "verifikasi_satelit") {
      return { cls: "badge-pantau", popCls: "pop-pantau", color: "#C026D3" };
    }
    if (z.jenisKasus === "penyidikan") {
      return { cls: "badge-eval", popCls: "pop-eval", color: "#D97706" };
    }
    return { cls: "badge-ilegal", popCls: "pop-illegal", color: "#DC2626" };
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 3000);
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function createTileLayer(key) {
    const def = TILE_DEFS[key] || TILE_DEFS.satellite;
    return L.tileLayer(def.url, { ...def.options });
  }

  // ---- Storage ----
  function loadJsonStorage(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveJsonStorage(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      // ignore quota error
    }
  }

  function initData() {
    const baseCompanies = Array.isArray(window.MOROWALI_COMPANIES) ? window.MOROWALI_COMPANIES : [];
    const customCompanies = loadJsonStorage(STORAGE_COMPANIES_KEY);
    state.companies = [...baseCompanies, ...customCompanies];
    state.illegalZones = Array.isArray(window.MOROWALI_ILLEGAL_ZONES) ? window.MOROWALI_ILLEGAL_ZONES : [];
    state.findings = loadJsonStorage(STORAGE_FINDINGS_KEY);

    const metaEl = document.getElementById("metaUpdated");
    if (metaEl && window.MOROWALI_META?.pembaruan) {
      metaEl.textContent = window.MOROWALI_META.pembaruan;
    }
    updateSummaryCounters();
  }

  function updateSummaryCounters() {
    const resmi = state.companies.filter((c) => c.kategoriHukum === "resmi").length;
    const evalC = state.companies.filter((c) => c.kategoriHukum === "evaluasi").length;
    const dicabut = state.companies.filter((c) => c.kategoriHukum === "dicabut").length;
    const ilegal = state.illegalZones.length;

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setTxt("chipResmiCount", resmi);
    setTxt("chipEvalCount", evalC);
    setTxt("chipDicabutCount", dicabut);
    setTxt("chipIlegalCount", ilegal + dicabut);
    setTxt("kpiResmi", resmi);
    setTxt("kpiEval", evalC);
    setTxt("kpiDicabut", dicabut);
    setTxt("kpiIlegal", ilegal);
    setTxt("navIllegalCount", ilegal + dicabut);
    setTxt("countSubIup", state.companies.length);
    setTxt("countSubIllegal", ilegal);
    setTxt("myFindingsCount", state.findings.length);
  }

  // ---- Geometry: Point-in-Polygon & Spherical Area ----
  function pointInPolygon(lat, lng, poly) {
    if (!Array.isArray(poly) || poly.length < 3) return false;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const yi = poly[i][0], xi = poly[i][1];
      const yj = poly[j][0], xj = poly[j][1];
      const intersect = (yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function sphericalAreaHa(latlngs) {
    if (latlngs.length < 3) return 0;
    const R = 6378137;
    const toRad = Math.PI / 180;
    let total = 0;
    for (let i = 0; i < latlngs.length; i++) {
      const p1 = latlngs[i];
      const p2 = latlngs[(i + 1) % latlngs.length];
      total += (p2.lng - p1.lng) * toRad * (2 + Math.sin(p1.lat * toRad) + Math.sin(p2.lat * toRad));
    }
    const m2 = Math.abs((total * R * R) / 2);
    return m2 / 10000;
  }

  function parseCoords(text) {
    const cleaned = String(text || "").trim();
    const m = cleaned.match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
    if (!m) return null;
    const a = parseFloat(m[1]);
    const b = parseFloat(m[2]);
    // Auto-detect lat/lng order for Indonesia (lat ~ -11..6, lng ~ 95..141)
    if (a >= 95 && a <= 141 && b >= -12 && b <= 7) {
      return { lat: b, lng: a };
    }
    if (a >= -12 && a <= 7 && b >= 95 && b <= 141) {
      return { lat: a, lng: b };
    }
    return { lat: a, lng: b };
  }

  function checkCoordinateStatus(lat, lng) {
    const hits = [];
    for (const z of state.illegalZones) {
      if (pointInPolygon(lat, lng, z.polygon)) {
        hits.push({ kind: "zone", item: z });
      }
    }
    for (const c of state.companies) {
      for (const iup of c.daftarIup || []) {
        if (pointInPolygon(lat, lng, iup.polygon)) {
          hits.push({ kind: "company", item: c, iup });
        }
      }
    }
    return hits;
  }

  function renderCheckResultHtml(lat, lng, hits) {
    const coordStr = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    const modLink = `<a href="https://momi.minerba.esdm.go.id/gisportal/home/" target="_blank" rel="noopener">MOMI ESDM &#8599;</a>`;

    if (!hits.length) {
      return `
        <div style="border-left:4px solid #dc2626;padding-left:9px">
          <span class="badge badge-ilegal">TIDAK TERDAFTAR / DI LUAR IUP</span>
          <div style="margin-top:5px"><strong>Koordinat:</strong> <span class="mono-val">${coordStr}</span></div>
          <p style="margin:5px 0 8px;color:#555">
            Titik ini <b>tidak berada di dalam</b> poligon IUP referensi mana pun. Jika pada citra satelit terlihat bukaan tanah cokelat kemerahan atau jalan hauling baru, berpotensi merupakan <b>tambang tanpa izin / di luar konsesi</b>.
          </p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn-esdm-danger btn-xs" data-prefill-finding="${lat},${lng}">+ Tandai Temuan</button>
            <span class="btn-esdm-outline btn-xs">${modLink}</span>
          </div>
        </div>`;
    }

    const blocks = hits
      .map((h) => {
        if (h.kind === "zone") {
          const z = h.item;
          const m = zoneBadgeMeta(z);
          return `
            <div style="border-left:4px solid ${m.color};padding-left:9px;margin-bottom:8px">
              <span class="badge ${m.cls}">${escapeHtml(z.badgeText)}</span>
              <div style="font-weight:700;margin-top:4px">${escapeHtml(z.nama)}</div>
              <div style="font-size:0.72rem;color:#555">${escapeHtml(z.rincianLuas)}</div>
            </div>`;
        }
        const c = h.item;
        const m = getCompanyStatusForYear(c, state.timelineYear);
        return `
          <div style="border-left:4px solid ${escapeHtml(m.stroke)};padding-left:9px;margin-bottom:8px">
            <span class="badge ${m.cls}">${escapeHtml(m.label)}</span>
            <div style="font-weight:700;margin-top:4px">${escapeHtml(c.nama)}</div>
            <div style="font-size:0.72rem;color:#555">SK: <span class="mono-val">${escapeHtml(h.iup.nomorSk)}</span> · Terbit ${escapeHtml(c.tahunTerbitIup || "-")}${c.tahunCabut ? ` · Cabut ${c.tahunCabut}` : ""} · ${formatHa(h.iup.luasHa)} ha</div>
            <div style="font-size:0.7rem;color:#666;margin-top:2px">${escapeHtml(m.detail)}</div>
            <button type="button" class="mini-link-btn" style="margin-top:4px" data-open-detail="${escapeHtml(c.id)}">Buka Detail &amp; Denah</button>
          </div>`;
      })
      .join("");

    return `
      <div style="margin-bottom:6px;font-size:0.72rem;color:#555">Koordinat: <span class="mono-val">${coordStr}</span> · Ditemukan <strong>${hits.length}</strong> lapisan cocok:</div>
      ${blocks}
      <div style="font-size:0.7rem;color:#666">Selalu konfirmasi batas kadastral resmi di ${modLink}.</div>`;
  }

  // ---- Swipe Clip Utility (works smoothly on Leaflet pan/zoom) ----
  function applySwipeClip(targetMap, leftLayer, rightLayer, dividerEl, ratio) {
    if (!targetMap || !leftLayer || !rightLayer) return;
    const clamped = Math.max(0.05, Math.min(0.95, ratio));
    const size = targetMap.getSize();
    const nw = targetMap.containerPointToLayerPoint([0, 0]);
    const se = targetMap.containerPointToLayerPoint(size);
    const clipX = nw.x + size.x * clamped;

    const leftEl = leftLayer.getContainer();
    const rightEl = rightLayer.getContainer();
    if (leftEl) leftEl.style.clip = `rect(${nw.y}px, ${clipX}px, ${se.y}px, ${nw.x}px)`;
    if (rightEl) rightEl.style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${clipX}px)`;
    if (dividerEl) dividerEl.style.left = `${(clamped * 100).toFixed(2)}%`;
  }

  function wireSwipeDrag(handleEl, containerEl, onRatio) {
    if (!handleEl || !containerEl) return;
    let dragging = false;

    const updateFromClientX = (clientX) => {
      const rect = containerEl.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = (clientX - rect.left) / rect.width;
      onRatio(Math.max(0.05, Math.min(0.95, ratio)));
    };

    handleEl.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      handleEl.setPointerCapture?.(e.pointerId);
    });
    window.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      updateFromClientX(e.clientX);
    });
    window.addEventListener("pointerup", () => {
      dragging = false;
    });
  }

  // ---- Main GIS Map ----
  function initMainMap() {
    const el = document.getElementById("morowaliMap");
    if (!el || typeof L === "undefined") return;

    map = L.map(el, {
      center: [-2.85, 121.45],
      zoom: 7,
      zoomControl: false
    });

    mainBaseLayer = createTileLayer(state.basemap).addTo(map);

    grpResmi = L.layerGroup().addTo(map);
    grpEval = L.layerGroup().addTo(map);
    grpDicabut = L.layerGroup().addTo(map);
    grpIlegal = L.layerGroup().addTo(map);
    grpPantau = L.layerGroup().addTo(map);
    grpFindings = L.layerGroup().addTo(map);
    grpLandmarks = L.layerGroup().addTo(map);
    grpLabels = L.layerGroup();
    grpTools = L.layerGroup().addTo(map);

    // Live cursor coords & zoom readout
    map.on("mousemove", (e) => {
      const elTxt = document.getElementById("cursorCoordText");
      if (elTxt) {
        elTxt.textContent = `${e.latlng.lat.toFixed(5)}°, ${e.latlng.lng.toFixed(5)}°`;
      }
    });
    map.on("zoomend", () => {
      const elScale = document.getElementById("scaleReadout");
      if (elScale) elScale.textContent = `Z: ${map.getZoom()}`;
    });
    map.on("move zoom resize", () => {
      if (state.mainSwipeActive) {
        applySwipeClip(map, mainSwipeLeftLayer, mainSwipeRightLayer, document.getElementById("mainSwipeLine"), state.mainSwipeRatio);
      }
    });
    map.on("click", handleMainMapClick);

    renderMainMapLayers();
    wireSwipeDrag(document.getElementById("mainSwipeHandle"), el, (ratio) => {
      state.mainSwipeRatio = ratio;
      applySwipeClip(map, mainSwipeLeftLayer, mainSwipeRightLayer, document.getElementById("mainSwipeLine"), ratio);
    });
  }

  function switchMainBasemap(key) {
    if (!map || !TILE_DEFS[key]) return;
    if (state.mainSwipeActive) toggleMainSwipe(false);
    if (mainBaseLayer) map.removeLayer(mainBaseLayer);
    mainBaseLayer = createTileLayer(key).addTo(map);
    mainBaseLayer.bringToBack();
    state.basemap = key;
    document.querySelectorAll(".bm-card").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.basemap === key);
    });
    showToast(`Peta dasar: ${TILE_DEFS[key].label}`);
  }

  function toggleMainSwipe(force) {
    if (!map) return;
    const next = typeof force === "boolean" ? force : !state.mainSwipeActive;
    state.mainSwipeActive = next;
    document.getElementById("toolSwipe").classList.toggle("active", next);
    document.getElementById("mainSwipeUI").classList.toggle("hidden", !next);

    if (next) {
      if (mainBaseLayer && map.hasLayer(mainBaseLayer)) map.removeLayer(mainBaseLayer);
      mainSwipeLeftLayer = createTileLayer("s2_2020").addTo(map);
      mainSwipeRightLayer = createTileLayer("satellite").addTo(map);
      mainSwipeLeftLayer.bringToBack();
      mainSwipeRightLayer.bringToBack();
      applySwipeClip(map, mainSwipeLeftLayer, mainSwipeRightLayer, document.getElementById("mainSwipeLine"), state.mainSwipeRatio);
      showToast("Mode Banding Satelit aktif: Kiri 2020 · Kanan Terbaru");
    } else {
      if (mainSwipeLeftLayer) {
        map.removeLayer(mainSwipeLeftLayer);
        mainSwipeLeftLayer = null;
      }
      if (mainSwipeRightLayer) {
        map.removeLayer(mainSwipeRightLayer);
        mainSwipeRightLayer = null;
      }
      if (mainBaseLayer && !map.hasLayer(mainBaseLayer)) {
        mainBaseLayer.addTo(map).bringToBack();
      }
    }
  }

  function setActiveTool(tool) {
    state.activeTool = state.activeTool === tool ? null : tool;
    document.getElementById("toolCheckPoint").classList.toggle("active", state.activeTool === "check");
    document.getElementById("toolMeasure").classList.toggle("active", state.activeTool === "measure");
    document.getElementById("toolMarkFinding").classList.toggle("active", state.activeTool === "finding");

    const banner = document.getElementById("toolModeBanner");
    const txt = document.getElementById("toolModeText");
    const finBtn = document.getElementById("toolModeFinish");

    clearMeasureArtifacts();

    if (!state.activeTool) {
      banner.classList.add("hidden");
      document.getElementById("morowaliMap").style.cursor = "";
      return;
    }

    banner.classList.remove("hidden");
    document.getElementById("morowaliMap").style.cursor = "crosshair";

    if (state.activeTool === "check") {
      txt.textContent = "Klik titik mana saja di peta untuk cek status IUP Resmi / Ilegal";
      finBtn.classList.add("hidden");
    } else if (state.activeTool === "measure") {
      txt.textContent = "Klik beberapa titik sudut lahan pada peta untuk ukur luas (Ha)";
      finBtn.classList.remove("hidden");
      finBtn.textContent = "Hitung Luas";
    } else if (state.activeTool === "finding") {
      txt.textContent = "Klik lokasi tanah terbuka baru di peta untuk menandai temuan";
      finBtn.classList.add("hidden");
    }
  }

  function clearMeasureArtifacts() {
    measurePts = [];
    if (measureShape && grpTools) grpTools.removeLayer(measureShape);
    measureShape = null;
    measureMarkers.forEach((m) => grpTools?.removeLayer(m));
    measureMarkers = [];
  }

  function handleMainMapClick(e) {
    if (!state.activeTool) return;
    const { lat, lng } = e.latlng;

    if (state.activeTool === "check") {
      const hits = checkCoordinateStatus(lat, lng);
      grpTools.clearLayers();
      L.circleMarker([lat, lng], {
        radius: 8,
        color: hits.length ? "#0079c1" : "#dc2626",
        fillColor: "#ffb300",
        fillOpacity: 0.9,
        weight: 2.5
      }).addTo(grpTools);

      document.getElementById("pointCheckTitle").textContent = "Hasil Cek Koordinat IUP";
      document.getElementById("pointCheckBody").innerHTML = renderCheckResultHtml(lat, lng, hits);
      document.getElementById("pointCheckCard").classList.remove("hidden");
      return;
    }

    if (state.activeTool === "finding") {
      openFindingModal(lat, lng);
      setActiveTool(null);
      return;
    }

    if (state.activeTool === "measure") {
      measurePts.push(e.latlng);
      const m = L.circleMarker(e.latlng, { radius: 4, color: "#fff", fillColor: "#ffb300", fillOpacity: 1, weight: 1.5 }).addTo(grpTools);
      measureMarkers.push(m);
      if (measureShape) grpTools.removeLayer(measureShape);

      if (measurePts.length >= 3) {
        measureShape = L.polygon(measurePts, { color: "#ffb300", weight: 2.5, fillColor: "#ffb300", fillOpacity: 0.28 }).addTo(grpTools);
        const areaHa = sphericalAreaHa(measurePts);
        document.getElementById("toolModeText").textContent = `${measurePts.length} titik · Estimasi luas: ${formatHa(areaHa)} ha`;
      } else if (measurePts.length === 2) {
        measureShape = L.polyline(measurePts, { color: "#ffb300", weight: 2.5 }).addTo(grpTools);
        const distM = measurePts[0].distanceTo(measurePts[1]);
        document.getElementById("toolModeText").textContent = `Jarak sementara: ${nf.format(distM / 1000)} km (tambah titik untuk luas)`;
      }
    }
  }

  function renderMainMapLayers() {
    if (!map) return;
    [grpResmi, grpEval, grpDicabut, grpIlegal, grpPantau, grpFindings, grpLandmarks, grpLabels].forEach((g) => g.clearLayers());
    companyPolyMap.clear();
    zonePolyMap.clear();

    // Companies (Resmi / Evaluasi / Dicabut) — dynamically styled by timelineYear & strictClassify
    for (const c of state.companies) {
      const cat = c.kategoriHukum || "resmi";
      const yrSt = getCompanyStatusForYear(c, state.timelineYear);
      const targetGrp = cat === "dicabut" ? grpDicabut : cat === "evaluasi" ? grpEval : grpResmi;
      const polys = [];

      // Apply top-center & right-panel filters
      if (state.mapProvFilter && c.provinsi !== state.mapProvFilter) continue;
      if (state.mapCommFilter && (c.komoditasKategori || "nikel") !== state.mapCommFilter) continue;
      if (state.classFilter === "tidak_ilegal" && yrSt.code !== "resmi") continue;
      if (state.classFilter === "evaluasi" && yrSt.code !== "evaluasi") continue;
      if (state.classFilter === "ilegal_dicabut" && !yrSt.isIllegalVisual) continue;

      for (const iup of c.daftarIup || []) {
        if (!Array.isArray(iup.polygon) || iup.polygon.length < 3) continue;
        const poly = L.polygon(iup.polygon, {
          color: yrSt.stroke,
          weight: yrSt.isIllegalVisual ? 2.8 : 2.3,
          dashArray: yrSt.dash,
          fillColor: yrSt.fill,
          fillOpacity: yrSt.fillOpacity
        });

        const ownerPreview = (c.pemilik || [])
          .slice(0, 2)
          .map((p) => `• ${escapeHtml(p.nama)}${p.porsi != null ? ` (${nf.format(p.porsi)}%)` : ""}`)
          .join("<br/>");
        const preYear = c.cekTahunPra || Math.max(2016, (Number(c.tahunTerbitIup) || 2018) - 1);

        poly.bindTooltip(
          `<strong>${escapeHtml(c.nama)}</strong><br/>${escapeHtml(yrSt.label)} · ${formatHa(iup.luasHa)} ha`,
          { sticky: true }
        );
        poly.bindPopup(
          `<div>
            <div class="esri-pop-head ${yrSt.popCls}">${escapeHtml(c.nama)}</div>
            <div class="esri-pop-body">
              <div style="margin-bottom:5px;display:flex;gap:4px;flex-wrap:wrap">
                <span class="badge ${yrSt.cls}">${escapeHtml(yrSt.label)}</span>
                ${commBadgeHtml(c.komoditasKategori)}
                <span class="badge badge-dicabut">Terbit: ${escapeHtml(c.tahunTerbitIup || "-")}${c.tahunCabut ? ` · Cabut: ${c.tahunCabut}` : ""}</span>
              </div>
              <div class="esri-pop-kv"><strong>Wilayah:</strong> ${escapeHtml(c.kabupaten || c.kecamatan)}, ${escapeHtml(c.provinsi || "Sulawesi Tengah")}</div>
              <div class="esri-pop-kv"><strong>Evaluasi Thn ${state.timelineYear}:</strong> ${escapeHtml(yrSt.detail)}</div>
              <div class="esri-pop-kv"><strong>SK IUP:</strong> <span class="mono-val">${escapeHtml(iup.nomorSk)}</span></div>
              <div class="esri-pop-kv"><strong>Luas:</strong> ${formatHa(iup.luasHa)} ha</div>
              <div class="esri-pop-kv"><strong>Titik GPS:</strong>${coordLinksHtml(c.center)}</div>
              <div class="esri-pop-owners"><strong>Pemilik / Saham:</strong><br/>${ownerPreview}</div>
            </div>
            <div class="esri-pop-foot">
              <button class="btn-esdm-primary btn-xs" type="button" data-open-detail="${escapeHtml(c.id)}">Detail</button>
              <button class="btn-esdm-danger btn-xs" type="button" data-check-pre="${escapeHtml(c.id)},${preYear}">Cek Thn ${preYear}</button>
              <button class="btn-esdm-outline btn-xs" type="button" data-jump-sat="${c.center[0]},${c.center[1]},13">Swipe</button>
            </div>
          </div>`
        );

        poly.addTo(targetGrp);
        polys.push(poly);
      }

      if (polys.length) companyPolyMap.set(c.id, polys);
      if (c.center) {
        L.marker(c.center, {
          interactive: false,
          icon: L.divIcon({
            className: "map-poly-label",
            html: `<span style="background:${yrSt.isIllegalVisual ? "rgba(185,28,28,0.9)" : "rgba(15,23,32,0.82)"};color:#fff;padding:1px 5px;border-radius:3px;font:700 10px 'JetBrains Mono',monospace;white-space:nowrap;border:1px solid rgba(255,255,255,0.5)">${escapeHtml(c.singkatan || truncate(c.nama, 6))}${yrSt.code === "pra_izin" ? " !" : ""}</span>`,
            iconSize: [0, 0]
          })
        }).addTo(grpLabels);
      }
    }

    // Illegal / Outside-IUP / Satellite Watch Zones
    for (const z of state.illegalZones) {
      if (state.mapProvFilter && z.provinsi !== state.mapProvFilter) continue;
      if (state.mapCommFilter && (z.komoditasKategori || "nikel") !== state.mapCommFilter) continue;
      if (state.classFilter === "tidak_ilegal" || state.classFilter === "evaluasi") continue;
      const zm = zoneBadgeMeta(z);
      const targetGrp = z.jenisKasus === "verifikasi_satelit" ? grpPantau : grpIlegal;
      if (!Array.isArray(z.polygon) || z.polygon.length < 3) continue;

      const poly = L.polygon(z.polygon, {
        color: zm.color,
        weight: 2.8,
        dashArray: z.jenisKasus === "verifikasi_satelit" ? "6 4" : "4 3",
        fillColor: zm.color,
        fillOpacity: z.jenisKasus === "verifikasi_satelit" ? 0.18 : 0.42
      });

      poly.bindTooltip(`<strong>${escapeHtml(z.badgeText)}</strong><br/>${escapeHtml(z.nama)}`, { sticky: true });
      poly.bindPopup(
        `<div>
          <div class="esri-pop-head ${zm.popCls}">${escapeHtml(z.badgeText)}</div>
          <div class="esri-pop-body">
            <div style="font-weight:800;margin-bottom:4px">${escapeHtml(z.nama)}</div>
            <div style="margin-bottom:4px;display:flex;gap:4px;flex-wrap:wrap">${commBadgeHtml(z.komoditasKategori)}<span class="badge badge-dicabut">${escapeHtml(z.provinsi || "Sulawesi Tengah")}</span></div>
            <div class="esri-pop-kv"><strong>Lokasi:</strong> ${escapeHtml(z.lokasi)}</div>
            <div class="esri-pop-kv"><strong>Titik GPS:</strong>${coordLinksHtml(z.center)}</div>
            <div class="esri-pop-kv"><strong>Rincian Luas:</strong> ${escapeHtml(z.rincianLuas)}</div>
            <div class="esri-pop-kv"><strong>Instansi:</strong> ${escapeHtml(z.instansiPenindak)}</div>
            <div class="esri-pop-kv"><strong>Tanggal:</strong> ${escapeHtml(z.tanggal)}</div>
            <div class="esri-pop-kv"><strong>Potensi Denda:</strong> ${escapeHtml(z.dendaPotensi)}</div>
          </div>
          <div class="esri-pop-foot">
            <button class="btn-esdm-danger btn-xs" type="button" data-jump-sat="${z.center[0]},${z.center[1]},13">Cek di Citra Satelit</button>
            <a class="btn-esdm-outline btn-xs" href="${escapeHtml(z.sumberUrl)}" target="_blank" rel="noopener">Sumber &#8599;</a>
          </div>
        </div>`
      );

      poly.addTo(targetGrp);
      zonePolyMap.set(z.id, poly);
    }

    // User Satellite Findings Pins
    for (const f of state.findings) {
      const marker = L.circleMarker([f.lat, f.lng], {
        radius: 8,
        color: "#ffffff",
        weight: 2,
        fillColor: "#dc2626",
        fillOpacity: 0.95
      });
      marker.bindPopup(
        `<div>
          <div class="esri-pop-head pop-illegal">Temuan Satelit Lokal</div>
          <div class="esri-pop-body">
            <div style="font-weight:800;margin-bottom:3px">${escapeHtml(f.judul)}</div>
            <div class="esri-pop-kv"><strong>Koordinat:</strong> <span class="mono-val">${Number(f.lat).toFixed(5)}, ${Number(f.lng).toFixed(5)}</span></div>
            <div class="esri-pop-kv"><strong>Est. Luas:</strong> ${f.luasHa ? `${formatHa(f.luasHa)} ha` : "-"}</div>
            <div class="esri-pop-kv"><strong>Citra:</strong> ${escapeHtml(f.citra || "-")}</div>
            <div class="esri-pop-kv">${escapeHtml(f.catatan || "")}</div>
          </div>
        </div>`
      );
      marker.addTo(grpFindings);
    }

    // Landmarks (PT IMIP & Cagar Alam)
    for (const lm of window.MOROWALI_LANDMARKS || []) {
      const isConservation = lm.id.includes("cagar");
      const poly = L.polygon(lm.polygon, {
        color: isConservation ? "#15803d" : "#f59e0b",
        weight: 2,
        dashArray: "6 5",
        fillColor: isConservation ? "#22c55e" : "#f59e0b",
        fillOpacity: 0.16
      });
      poly.bindPopup(
        `<div>
          <div class="esri-pop-head">${escapeHtml(lm.kategori)}</div>
          <div class="esri-pop-body">
            <div style="font-weight:800;margin-bottom:4px">${escapeHtml(lm.nama)}</div>
            <div class="esri-pop-kv"><strong>Lokasi:</strong> ${escapeHtml(lm.lokasi)}</div>
            <div class="esri-pop-kv">${escapeHtml(lm.deskripsi)}</div>
          </div>
        </div>`
      );
      poly.addTo(grpLandmarks);
    }

    syncLayerVisibility();
  }

  function syncLayerVisibility() {
    if (!map) return;
    const toggle = (grp, on) => {
      if (on && !map.hasLayer(grp)) grp.addTo(map);
      if (!on && map.hasLayer(grp)) map.removeLayer(grp);
    };
    toggle(grpResmi, state.layers.resmi);
    toggle(grpEval, state.layers.evaluasi);
    toggle(grpDicabut, state.layers.dicabut);
    toggle(grpIlegal, state.layers.ilegal);
    toggle(grpPantau, state.layers.pantau);
    toggle(grpFindings, state.layers.userFindings);
    toggle(grpLandmarks, state.layers.landmarks);
    toggle(grpLabels, state.layers.labels);
  }

  function fitAllMorowali() {
    if (!map) return;
    map.setView([-2.85, 121.45], 7);
  }

  function focusCompanyOnMap(id) {
    switchPortalTab("gis");
    const polys = companyPolyMap.get(id);
    if (polys && polys.length && map) {
      const grp = L.featureGroup(polys);
      map.fitBounds(grp.getBounds(), { padding: [70, 70], maxZoom: 13 });
      setTimeout(() => polys[0].openPopup(), 220);
    }
  }

  function focusZoneOnMap(id) {
    switchPortalTab("gis");
    const poly = zonePolyMap.get(id);
    if (poly && map) {
      map.fitBounds(poly.getBounds(), { padding: [90, 90], maxZoom: 13 });
      setTimeout(() => poly.openPopup(), 220);
    }
  }

  // ---- Dedicated Satellite Compare Studio (#satCompareMap) ----
  function initSatCompareMap() {
    if (satMap) {
      satMap.invalidateSize();
      return;
    }
    const el = document.getElementById("satCompareMap");
    if (!el || typeof L === "undefined") return;

    satMap = L.map(el, {
      center: [-3.062, 122.225],
      zoom: 12,
      zoomControl: true
    });

    satLeftLayer = createTileLayer(state.satLeftKey).addTo(satMap);
    satRightLayer = createTileLayer(state.satRightKey).addTo(satMap);
    satOverlayGroup = L.layerGroup().addTo(satMap);
    satFindingGroup = L.layerGroup().addTo(satMap);

    renderSatOverlays();
    applySwipeClip(satMap, satLeftLayer, satRightLayer, document.getElementById("satSwipeLine"), state.satSwipeRatio);

    satMap.on("move zoom resize", () => {
      applySwipeClip(satMap, satLeftLayer, satRightLayer, document.getElementById("satSwipeLine"), state.satSwipeRatio);
    });

    wireSwipeDrag(document.getElementById("satSwipeHandle"), el, (ratio) => {
      state.satSwipeRatio = ratio;
      applySwipeClip(satMap, satLeftLayer, satRightLayer, document.getElementById("satSwipeLine"), ratio);
    });
  }

  function updateSatImagery(side, key) {
    if (!satMap || !TILE_DEFS[key]) return;
    if (side === "left") {
      if (satLeftLayer) satMap.removeLayer(satLeftLayer);
      satLeftLayer = createTileLayer(key).addTo(satMap).bringToBack();
      state.satLeftKey = key;
      document.getElementById("satBadgeLeft").textContent = TILE_DEFS[key].label;
    } else {
      if (satRightLayer) satMap.removeLayer(satRightLayer);
      satRightLayer = createTileLayer(key).addTo(satMap).bringToBack();
      state.satRightKey = key;
      document.getElementById("satBadgeRight").textContent = TILE_DEFS[key].label;
    }
    applySwipeClip(satMap, satLeftLayer, satRightLayer, document.getElementById("satSwipeLine"), state.satSwipeRatio);
  }

  function renderSatOverlays() {
    if (!satMap || !satOverlayGroup) return;
    satOverlayGroup.clearLayers();
    satFindingGroup.clearLayers();

    for (const c of state.companies) {
      const cat = c.kategoriHukum || "resmi";
      const color = cat === "dicabut" ? "#cbd5e1" : cat === "evaluasi" ? "#fbbf24" : "#38bdf8";
      for (const iup of c.daftarIup || []) {
        if (!Array.isArray(iup.polygon) || iup.polygon.length < 3) continue;
        L.polygon(iup.polygon, {
          color,
          weight: 2.2,
          dashArray: cat === "dicabut" ? "6 5" : null,
          fillOpacity: 0.04
        })
          .bindTooltip(`${c.nama} (${badgeMeta(c).label})`, { sticky: true })
          .addTo(satOverlayGroup);
      }
    }

    for (const z of state.illegalZones) {
      const color = z.jenisKasus === "verifikasi_satelit" ? "#e879f9" : "#ef4444";
      L.polygon(z.polygon, {
        color,
        weight: 2.8,
        dashArray: "5 4",
        fillColor: color,
        fillOpacity: 0.16
      })
        .bindTooltip(`${z.badgeText}: ${z.nama}`, { sticky: true })
        .addTo(satOverlayGroup);
    }

    for (const f of state.findings) {
      L.circleMarker([f.lat, f.lng], {
        radius: 7,
        color: "#fff",
        weight: 2,
        fillColor: "#dc2626",
        fillOpacity: 1
      })
        .bindTooltip(f.judul, { sticky: true })
        .addTo(satFindingGroup);
    }
  }

  function jumpSatellite(lat, lng, zoom = 13) {
    switchPortalTab("satelit");
    setTimeout(() => {
      if (satMap) {
        satMap.setView([lat, lng], zoom);
        applySwipeClip(satMap, satLeftLayer, satRightLayer, document.getElementById("satSwipeLine"), state.satSwipeRatio);
      }
    }, 100);
  }

  // ---- Portal Navigation ----
  function switchPortalTab(tab) {
    state.portalTab = tab;
    const views = {
      gis: "viewGis",
      satelit: "viewSatelit",
      direktori: "viewDirektori",
      live: "viewLive",
      denah: "viewDenah",
      panduan: "viewPanduan"
    };
    Object.entries(views).forEach(([k, id]) => {
      document.getElementById(id)?.classList.toggle("active", k === tab);
      document.getElementById(id)?.classList.toggle("hidden", k !== tab);
    });
    document.querySelectorAll(".momi-nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.portalTab === tab);
    });

    if (tab === "gis" && map) {
      setTimeout(() => {
        map.invalidateSize();
        if (state.mainSwipeActive) {
          applySwipeClip(map, mainSwipeLeftLayer, mainSwipeRightLayer, document.getElementById("mainSwipeLine"), state.mainSwipeRatio);
        }
      }, 60);
    } else if (tab === "satelit") {
      setTimeout(() => initSatCompareMap(), 60);
    } else if (tab === "live") {
      if (!state.liveLoaded) loadLiveMonitor(false);
    } else if (tab === "denah") {
      renderCollectiveBlueprint();
    } else if (tab === "panduan") {
      renderCharts();
    }
  }

  function openSideTab(tabKey) {
    const dock = document.getElementById("rightDock");
    dock.classList.remove("closed", "collapsed");
    document.getElementById("btnReopenDock").classList.add("hidden");

    const titles = {
      layers: "Peta Aktif",
      list: "Daftar IUP & Kasus",
      legend: "Legenda Peta",
      info: "Informasi Portal"
    };
    document.getElementById("dockTitle").textContent = titles[tabKey] || "Panel";
    document.querySelectorAll(".dock-tab").forEach((b) => b.classList.toggle("active", b.dataset.sideTab === tabKey));
    document.getElementById("sidePaneLayers").classList.toggle("hidden", tabKey !== "layers");
    document.getElementById("sidePaneList").classList.toggle("hidden", tabKey !== "list");
    document.getElementById("sidePaneLegend").classList.toggle("hidden", tabKey !== "legend");
    document.getElementById("sidePaneInfo").classList.toggle("hidden", tabKey !== "info");
  }

  // ---- Side Index List ----
  function renderSideIndexList() {
    const host = document.getElementById("sideIndexList");
    if (!host) return;
    const f = state.sideFilter;
    const items = [];

    if (f === "all" || f === "ilegal") {
      for (const z of state.illegalZones) {
        if (state.mapProvFilter && z.provinsi !== state.mapProvFilter) continue;
        if (state.mapCommFilter && (z.komoditasKategori || "nikel") !== state.mapCommFilter) continue;
        const zm = zoneBadgeMeta(z);
        items.push(`
          <button type="button" class="idx-card" style="border-left-color:${zm.color}" data-focus-zone="${escapeHtml(z.id)}">
            <div class="idx-card-title">${escapeHtml(z.nama)}</div>
            <div class="idx-card-meta">
              <span class="badge ${zm.cls}">${escapeHtml(z.badgeText)}</span>
              ${commBadgeHtml(z.komoditasKategori)}
            </div>
            <div class="idx-card-meta">
              <span>${escapeHtml(z.kabupaten || z.kecamatan)}</span>
              <span>${escapeHtml(z.provinsi === "Sulawesi Tenggara" ? "Sultra" : "Sulteng")}</span>
            </div>
          </button>`);
      }
    }

    for (const c of state.companies) {
      if (state.mapProvFilter && c.provinsi !== state.mapProvFilter) continue;
      if (state.mapCommFilter && (c.komoditasKategori || "nikel") !== state.mapCommFilter) continue;
      if (f !== "all" && f !== "ilegal" && c.kategoriHukum !== f) continue;
      if (f === "ilegal") continue;
      const bm = badgeMeta(c);
      const borderColor = c.kategoriHukum === "dicabut" ? "#475569" : c.kategoriHukum === "evaluasi" ? "#d97706" : c.warna;
      items.push(`
        <button type="button" class="idx-card" style="border-left-color:${borderColor}" data-focus-company="${escapeHtml(c.id)}">
          <div class="idx-card-title">${escapeHtml(c.nama)}</div>
          <div class="idx-card-meta">
            <span class="badge ${bm.cls}">${escapeHtml(bm.label)}</span>
            ${commBadgeHtml(c.komoditasKategori)}
          </div>
          <div class="idx-card-meta">
            <span>${escapeHtml(c.kabupaten || c.kecamatan)}</span>
            <span class="mono-val">${formatHa(c.totalLuasHa)} ha</span>
          </div>
        </button>`);
    }

    host.innerHTML = items.join("") || `<p class="muted small-text">Tidak ada item sesuai filter.</p>`;
  }

  // ---- Attribute Table Drawer ----
  function renderAttrDrawerTable() {
    const head = document.getElementById("attrTableHead");
    const body = document.getElementById("attrTableBody");
    if (!head || !body) return;

    if (state.attrTab === "iup") {
      head.innerHTML = `<tr><th>Nama Perusahaan</th><th>Status (Thn ${state.timelineYear})</th><th>Terbit / Cabut</th><th>Kecamatan</th><th>Nomor SK / Pencabutan</th><th>Luas (Ha)</th><th>Aksi</th></tr>`;
      body.innerHTML = state.companies
        .map((c) => {
          const yrSt = getCompanyStatusForYear(c, state.timelineYear);
          const sk = c.daftarIup?.[0]?.nomorSk || "-";
          const preYr = c.cekTahunPra || Math.max(2016, (Number(c.tahunTerbitIup) || 2018) - 1);
          return `
            <tr data-focus-company="${escapeHtml(c.id)}">
              <td><strong>${escapeHtml(c.nama)}</strong></td>
              <td><span class="badge ${yrSt.cls}">${escapeHtml(yrSt.label)}</span></td>
              <td class="mono-val">${escapeHtml(c.tahunTerbitIup || "-")}${c.tahunCabut ? ` / ${c.tahunCabut}` : ""}</td>
              <td>${escapeHtml(c.kecamatan)}</td>
              <td class="mono-val">${escapeHtml(truncate(sk, 36))}</td>
              <td class="mono-val">${formatHa(c.totalLuasHa)}</td>
              <td><button type="button" class="btn-esdm-danger btn-xs" data-check-pre="${escapeHtml(c.id)},${preYr}">Cek ${preYr}</button></td>
            </tr>`;
        })
        .join("");
    } else if (state.attrTab === "praizin") {
      head.innerHTML = `<tr><th>Nama Perusahaan</th><th>Thn Terbit SK</th><th>Thn Cabut</th><th>Status Saat Ini (${state.timelineYear})</th><th>Panduan Cek Pembukaan Lahan Sebelum Izin</th><th>Aksi</th></tr>`;
      body.innerHTML = state.companies
        .map((c) => {
          const yrSt = getCompanyStatusForYear(c, state.timelineYear);
          const preYr = c.cekTahunPra || Math.max(2016, (Number(c.tahunTerbitIup) || 2018) - 1);
          return `
            <tr data-check-pre="${escapeHtml(c.id)},${preYr}">
              <td><strong>${escapeHtml(c.nama)}</strong></td>
              <td class="mono-val">${escapeHtml(c.tahunTerbitIup || "-")}</td>
              <td class="mono-val">${c.tahunCabut ? `<span style="color:#dc2626;font-weight:700">${c.tahunCabut}</span>` : "—"}</td>
              <td><span class="badge ${yrSt.cls}">${escapeHtml(yrSt.label)}</span></td>
              <td>${escapeHtml(c.catatanTimeline || "-")}</td>
              <td><button type="button" class="btn-esdm-primary btn-xs" data-check-pre="${escapeHtml(c.id)},${preYr}">Lompat Thn ${preYr}</button></td>
            </tr>`;
        })
        .join("");
    } else {
      head.innerHTML = `<tr><th>Kasus / Zona</th><th>Status</th><th>Kecamatan</th><th>Luas / Dampak</th><th>Instansi</th><th>Tanggal</th></tr>`;
      body.innerHTML = state.illegalZones
        .map((z) => {
          const zm = zoneBadgeMeta(z);
          return `
            <tr data-focus-zone="${escapeHtml(z.id)}">
              <td><strong>${escapeHtml(z.nama)}</strong></td>
              <td><span class="badge ${zm.cls}">${escapeHtml(z.badgeText)}</span></td>
              <td>${escapeHtml(z.kecamatan)}</td>
              <td>${escapeHtml(truncate(z.rincianLuas, 48))}</td>
              <td>${escapeHtml(truncate(z.instansiPenindak, 38))}</td>
              <td class="mono-val">${escapeHtml(z.tanggal)}</td>
            </tr>`;
        })
        .join("");
    }
  }

  // ---- Filtering & Rendering Directory ----
  function applyFilters() {
    const q = state.search.trim().toLowerCase();
    const list = state.companies.filter((c) => {
      if (state.provinsiFilter && c.provinsi !== state.provinsiFilter) return false;
      if (state.komoditasFilter && (c.komoditasKategori || "nikel") !== state.komoditasFilter) return false;
      if (state.kecamatan && c.kabupaten !== state.kecamatan && !(c.kecamatanList || [c.kecamatan]).some((k) => k.includes(state.kecamatan))) return false;
      if (state.statusFilter && c.kategoriHukum !== state.statusFilter) return false;
      if (state.ownership === "publik" && !c.kepemilikanPublik) return false;
      if (state.ownership === "tertutup" && c.kepemilikanPublik) return false;
      if (q) {
        const hay = [
          c.nama,
          c.subJudul,
          c.provinsi,
          c.kabupaten,
          c.komoditas,
          c.kecamatan,
          c.lokasiLengkap,
          c.statusCnc,
          ...(c.daftarIup || []).flatMap((i) => [i.blok, i.nomorSk, i.kodeWiup, i.letak]),
          ...(c.pemilik || []).flatMap((p) => [p.nama, p.peran])
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const dir = state.sortDir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      if (state.sortKey === "totalLuasHa") {
        return ((Number(a.totalLuasHa) || 0) - (Number(b.totalLuasHa) || 0)) * dir;
      }
      return String(a[state.sortKey] ?? "").localeCompare(String(b[state.sortKey] ?? ""), "id") * dir;
    });

    state.filtered = list;
    renderDirectory();
    if (state.portalTab === "denah") renderCollectiveBlueprint();
  }

  function renderDirectory() {
    const tbody = document.getElementById("companyTableBody");
    const cards = document.getElementById("cardsViewWrap");
    const empty = document.getElementById("emptyState");
    const totalHa = state.filtered.reduce((s, c) => s + (Number(c.totalLuasHa) || 0), 0);

    document.getElementById("dirShownCount").textContent = state.filtered.length;
    document.getElementById("dirShownArea").textContent = formatHa(totalHa);
    empty.classList.toggle("hidden", state.filtered.length > 0);

    tbody.innerHTML = state.filtered
      .map((c) => {
        const bm = badgeMeta(c);
        const iupsHtml = (c.daftarIup || [])
          .map(
            (i) => `
            <div class="iup-mini">
              <code>${escapeHtml(i.nomorSk)}</code>
              <div>${escapeHtml(i.blok)} · ${formatHa(i.luasHa)} ha</div>
            </div>`
          )
          .join("");
        const ownersHtml = (c.pemilik || [])
          .slice(0, 2)
          .map((p) => `<div>• <strong>${escapeHtml(p.nama)}</strong>${p.porsi != null ? ` (${nf.format(p.porsi)}%)` : ""}</div>`)
          .join("");
        const preYr = c.cekTahunPra || Math.max(2016, (Number(c.tahunTerbitIup) || 2018) - 1);
        return `
          <tr>
            <td>
              <div class="co-cell">
                <span class="co-dot" style="background:${escapeHtml(c.kategoriHukum === "dicabut" ? "#475569" : c.warna)}"></span>
                <div>
                  <div class="co-name">${escapeHtml(c.nama)}</div>
                  <div class="co-sub">${commBadgeHtml(c.komoditasKategori)} ${escapeHtml(c.subJudul || c.komoditas)}</div>
                </div>
              </div>
            </td>
            <td><span class="badge ${bm.cls}">${escapeHtml(bm.label)}</span><div class="co-sub" style="margin-top:3px">${escapeHtml(truncate(c.statusCnc, 34))}</div></td>
            <td class="mono-val" style="white-space:nowrap">
              <div><strong>Terbit:</strong> ${escapeHtml(c.tahunTerbitIup || "-")}</div>
              ${c.tahunCabut ? `<div style="color:#dc2626"><strong>Cabut:</strong> ${c.tahunCabut}</div>` : `<div class="co-sub">Aktif / Cek MODI</div>`}
            </td>
            <td><strong>${escapeHtml(c.kabupaten || c.kecamatan)}</strong><div class="co-sub">${escapeHtml(c.provinsi || "Sulawesi Tengah")}</div>${coordLinksHtml(c.center)}</td>
            <td>${iupsHtml}</td>
            <td class="num-col"><strong>${formatHa(c.totalLuasHa)}</strong></td>
            <td style="font-size:0.74rem">${ownersHtml}</td>
            <td>
              <div class="action-stack">
                <button class="btn-esdm-primary btn-xs" type="button" data-open-detail="${escapeHtml(c.id)}">Denah &amp; Detail</button>
                <button class="btn-esdm-danger btn-xs" type="button" data-check-pre="${escapeHtml(c.id)},${preYr}">Cek Thn ${preYr}</button>
                <button class="btn-esdm-outline btn-xs" type="button" data-focus-company="${escapeHtml(c.id)}">Lihat Peta</button>
              </div>
            </td>
          </tr>`;
      })
      .join("");

    cards.innerHTML = state.filtered
      .map((c) => {
        const bm = badgeMeta(c);
        const primarySk = c.daftarIup?.[0]?.nomorSk || "-";
        return `
          <article class="co-card cat-${escapeHtml(c.kategoriHukum || "resmi")}">
            <div class="co-card-top">
              <div>
                <span class="badge ${bm.cls}">${escapeHtml(bm.label)}</span>
                <h3 class="co-card-title">${escapeHtml(c.nama)}</h3>
                <div class="co-sub">${escapeHtml(c.kecamatan)}</div>
              </div>
              <div class="co-card-area">${formatHa(c.totalLuasHa)} ha</div>
            </div>
            <div class="iup-mini">
              <code>${escapeHtml(primarySk)}</code>
              <div>${escapeHtml(c.statusCnc || c.statusOperasi)}</div>
            </div>
            <div class="co-card-footer">
              <button class="btn-esdm-primary btn-xs" type="button" data-open-detail="${escapeHtml(c.id)}">Detail &amp; Denah</button>
              <button class="btn-esdm-outline btn-xs" type="button" data-focus-company="${escapeHtml(c.id)}">Peta GIS</button>
              <button class="btn-esdm-outline btn-xs" type="button" data-jump-sat="${c.center[0]},${c.center[1]},13">Cek Satelit</button>
            </div>
          </article>`;
      })
      .join("");
  }

  function renderIllegalCases() {
    const host = document.getElementById("illegalCasesGrid");
    if (!host) return;
    const list = state.illegalZones.filter((z) => state.illegalFilter === "all" || z.jenisKasus === state.illegalFilter);
    host.innerHTML = list
      .map((z) => {
        const zm = zoneBadgeMeta(z);
        return `
          <article class="illegal-card type-${escapeHtml(z.jenisKasus)}">
            <div class="illegal-card-head">
              <div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px">
                  <span class="badge ${zm.cls}">${escapeHtml(z.badgeText)}</span>
                  ${commBadgeHtml(z.komoditasKategori)}
                  <span class="badge badge-dicabut">${escapeHtml(z.provinsi || "Sulawesi Tengah")}</span>
                </div>
                <h3>${escapeHtml(z.nama)}</h3>
              </div>
              <span class="mono-val" style="font-size:0.74rem;color:#666;white-space:nowrap">${escapeHtml(z.tanggal)}</span>
            </div>
            <div class="il-kv"><strong>Status Verifikasi:</strong> ${escapeHtml(z.statusVerifikasi)}</div>
            <div class="il-kv"><strong>Lokasi:</strong> ${escapeHtml(z.lokasi)}</div>
            <div class="il-kv"><strong>Titik GPS:</strong>${coordLinksHtml(z.center)}</div>
            <div class="il-kv"><strong>Luas / Rincian:</strong> ${escapeHtml(z.rincianLuas)}</div>
            <div class="il-kv"><strong>Pihak Terkait:</strong> ${escapeHtml(z.pihakTerkait)}</div>
            <div class="il-kv"><strong>Modus / Temuan:</strong> ${escapeHtml(z.modus)}</div>
            <div class="il-kv"><strong>Instansi:</strong> ${escapeHtml(z.instansiPenindak)}</div>
            ${z.jenisKasus === "penindakan" ? `<div class="il-fine">Potensi Sanksi / Denda: ${escapeHtml(z.dendaPotensi)}</div>` : ""}
            <div class="il-footer">
              <button class="btn-esdm-primary btn-xs" type="button" data-focus-zone="${escapeHtml(z.id)}">Tampilkan di Peta</button>
              <button class="btn-esdm-danger btn-xs" type="button" data-jump-sat="${z.center[0]},${z.center[1]},13">Banding Citra Satelit</button>
              <a class="btn-esdm-outline btn-xs" href="${escapeHtml(z.sumberUrl)}" target="_blank" rel="noopener">Sumber &#8599;</a>
            </div>
          </article>`;
      })
      .join("");
  }

  function renderFindingsList() {
    const host = document.getElementById("myFindingsList");
    if (!host) return;
    if (!state.findings.length) {
      host.innerHTML = `<p class="muted small-text" style="margin:0">Belum ada titik temuan yang disimpan. Gunakan tombol <strong>+ Tandai Temuan Lahan Baru</strong> atau ikon segitiga merah di Peta GIS.</p>`;
      return;
    }
    host.innerHTML = state.findings
      .map(
        (f) => `
        <div class="finding-row">
          <div>
            <strong>${escapeHtml(f.judul)}</strong>
            <div class="mono-val" style="font-size:0.69rem;color:#666">${Number(f.lat).toFixed(5)}, ${Number(f.lng).toFixed(5)} · ${f.luasHa ? formatHa(f.luasHa) + " ha" : "-"}</div>
            <div style="color:#555;margin-top:2px">${escapeHtml(f.catatan || "")}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px">
            <button type="button" class="btn-esdm-outline btn-xs" data-jump-sat="${f.lat},${f.lng},14">Lihat</button>
            <button type="button" class="btn-esdm-outline btn-xs" data-del-finding="${escapeHtml(f.id)}">Hapus</button>
          </div>
        </div>`
      )
      .join("");
  }

  function renderGuideAndSources() {
    const guideHost = document.getElementById("satelliteGuideGrid");
    if (guideHost) {
      guideHost.innerHTML = (window.MOROWALI_META?.panduanSatelit || [])
        .map(
          (g) => `
          <div class="guide-card">
            <div class="guide-num">LANGKAH ${escapeHtml(g.langkah)}</div>
            <h3>${escapeHtml(g.judul)}</h3>
            <p>${escapeHtml(g.deskripsi)}</p>
            <div class="guide-ind">${escapeHtml(g.indikator)}</div>
          </div>`
        )
        .join("");
    }

    const srcHost = document.getElementById("sourcesGrid");
    if (srcHost) {
      srcHost.innerHTML = (window.MOROWALI_META?.sumberResmi || [])
        .map(
          (s) => `
          <a class="source-card" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">
            <strong>${escapeHtml(s.nama)} &#8599;</strong>
            <span>${escapeHtml(s.desc)}</span>
            <code>${escapeHtml(s.url.replace("https://", ""))}</code>
          </a>`
        )
        .join("");
    }
  }

  // ---- Charts ----
  function renderCharts() {
    const topHost = document.getElementById("topAreaChart");
    const kecHost = document.getElementById("kecamatanChart");
    if (topHost) {
      const sorted = [...state.companies].sort((a, b) => (b.totalLuasHa || 0) - (a.totalLuasHa || 0)).slice(0, 10);
      const maxVal = sorted[0]?.totalLuasHa || 1;
      topHost.innerHTML = sorted
        .map((c) => {
          const barColor = c.kategoriHukum === "dicabut" ? "#64748b" : c.kategoriHukum === "evaluasi" ? "#d97706" : c.warna;
          return `
            <button type="button" class="bar-row" data-focus-company="${escapeHtml(c.id)}">
              <span class="bar-label" title="${escapeHtml(c.nama)}">${escapeHtml(c.nama)}</span>
              <span class="bar-track"><span class="bar-fill" style="width:${Math.max(3, (c.totalLuasHa / maxVal) * 100).toFixed(1)}%;background:${barColor}"></span></span>
              <span class="bar-val">${formatHa(c.totalLuasHa)} ha</span>
            </button>`;
        })
        .join("");
    }

    if (kecHost) {
      const agg = new Map();
      for (const c of state.companies) {
        const provShort = c.provinsi === "Sulawesi Tenggara" ? "Sultra" : "Sulteng";
        const key = `${c.kabupaten || c.kecamatan || "Lainnya"} (${provShort})`;
        const cur = agg.get(key) || { resmi: 0, eval: 0, dicabut: 0, total: 0, count: 0 };
        cur.count += 1;
        cur.total += Number(c.totalLuasHa) || 0;
        if (c.kategoriHukum === "dicabut") cur.dicabut += Number(c.totalLuasHa) || 0;
        else if (c.kategoriHukum === "evaluasi") cur.eval += Number(c.totalLuasHa) || 0;
        else cur.resmi += Number(c.totalLuasHa) || 0;
        agg.set(key, cur);
      }
      const rows = [...agg.entries()].sort((a, b) => b[1].total - a[1].total);
      const maxHa = rows[0]?.[1]?.total || 1;
      kecHost.innerHTML = rows
        .map(
          ([name, info]) => `
          <div class="kec-item">
            <div class="kec-top">
              <strong>${escapeHtml(name)}</strong>
              <span class="kec-stats">${info.count} PT · ${formatHa(info.total)} ha</span>
            </div>
            <div class="bar-track" style="display:flex">
              <div style="width:${((info.resmi / maxHa) * 100).toFixed(1)}%;background:#0284c7"></div>
              <div style="width:${((info.eval / maxHa) * 100).toFixed(1)}%;background:#d97706"></div>
              <div style="width:${((info.dicabut / maxHa) * 100).toFixed(1)}%;background:#64748b"></div>
            </div>
            <div style="display:flex;gap:10px;font-size:0.68rem;color:#666;margin-top:4px">
              <span>Resmi: ${formatHa(info.resmi)} ha</span>
              <span>Evaluasi: ${formatHa(info.eval)} ha</span>
              <span>Dicabut: ${formatHa(info.dicabut)} ha</span>
            </div>
          </div>`
        )
        .join("");
    }
  }

  // ---- Blueprint SVG Helpers ----
  function projectMultiPolygonsToBox(iupList, x, y, w, h, pad = 16) {
    const allPts = iupList.flatMap((i) => i.polygon || []);
    if (!allPts.length) return [];
    const lats = allPts.map((p) => p[0]);
    const lngs = allPts.map((p) => p[1]);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(maxLat - minLat, 0.005);
    const spanLng = Math.max(maxLng - minLng, 0.005);
    const scale = Math.min((w - pad * 2) / spanLng, (h - pad * 2) / spanLat);
    const ox = x + (w - spanLng * scale) / 2;
    const oy = y + (h - spanLat * scale) / 2;

    return iupList.map((iup) => {
      const pts = (iup.polygon || []).map(([lat, lng]) => [ox + (lng - minLng) * scale, oy + (maxLat - lat) * scale]);
      const cx = pts.reduce((s, p) => s + p[0], 0) / (pts.length || 1);
      const cy = pts.reduce((s, p) => s + p[1], 0) / (pts.length || 1);
      return { iup, pointsStr: pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" "), cx, cy };
    });
  }

  function buildCollectiveBlueprintSvg(companies) {
    const cols = 4, cardW = 285, cardH = 228, gap = 18, padX = 28, headerH = 92, footerH = 44;
    const rows = Math.max(1, Math.ceil(companies.length / cols));
    const totalW = padX * 2 + cols * cardW + (cols - 1) * gap;
    const totalH = headerH + rows * cardH + (rows - 1) * gap + footerH + 20;

    const cardsSvg = companies
      .map((c, idx) => {
        const cx = padX + (idx % cols) * (cardW + gap);
        const cy = headerH + Math.floor(idx / cols) * (cardH + gap);
        const accent = c.kategoriHukum === "dicabut" ? "#64748b" : c.kategoriHukum === "evaluasi" ? "#f59e0b" : c.warna;
        const statusShort = c.kategoriHukum === "dicabut" ? "DICABUT" : c.kategoriHukum === "evaluasi" ? "EVALUASI" : "RESMI";
        const projected = projectMultiPolygonsToBox(c.daftarIup || [], cx + 12, cy + 60, cardW - 24, 72, 8);
        const polysMarkup = projected
          .map((p) => `<polygon points="${p.pointsStr}" fill="${accent}" fill-opacity="0.38" stroke="#e0f2fe" stroke-width="1.6" ${c.kategoriHukum === "dicabut" ? 'stroke-dasharray="4 3"' : ""} />`)
          .join("");
        const primarySk = c.daftarIup?.[0]?.nomorSk || "-";
        const ownersText = (c.pemilik || []).slice(0, 2).map((p) => p.nama).join(" · ");
        const ownerLines = wrapSvgText(ownersText, 38).slice(0, 2);

        return `
        <g class="bp-card-hit" data-open-detail="${escapeHtml(c.id)}">
          <rect class="bp-card-bg" x="${cx}" y="${cy}" width="${cardW}" height="${cardH}" rx="8" fill="rgba(12, 42, 62, 0.8)" stroke="rgba(125,211,252,0.36)" stroke-width="1.2" />
          <rect x="${cx}" y="${cy}" width="6" height="${cardH}" rx="3" fill="${accent}" />
          <text x="${cx + 14}" y="${cy + 20}" fill="#f0f9ff" font-family="Plus Jakarta Sans, sans-serif" font-size="11.5" font-weight="700">${escapeHtml(truncate(c.nama, 26))}</text>
          <text x="${cx + cardW - 12}" y="${cy + 20}" text-anchor="end" fill="${accent}" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">${statusShort}</text>
          <text x="${cx + 14}" y="${cy + 35}" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="9">${escapeHtml(c.kecamatan)} · ${formatHa(c.totalLuasHa)} ha</text>
          <rect x="${cx + 12}" y="${cy + 46}" width="${cardW - 24}" height="88" rx="5" fill="#071722" stroke="rgba(125,211,252,0.22)" stroke-dasharray="3 3" />
          ${polysMarkup}
          <text x="${cx + 14}" y="${cy + 150}" fill="#93c5fd" font-family="JetBrains Mono, monospace" font-size="8.2">SK: ${escapeHtml(truncate(primarySk, 36))}</text>
          <line x1="${cx + 14}" y1="${cy + 158}" x2="${cx + cardW - 14}" y2="${cy + 158}" stroke="rgba(125,211,252,0.22)" />
          <text x="${cx + 14}" y="${cy + 172}" fill="#fde68a" font-family="Plus Jakarta Sans, sans-serif" font-size="8.4" font-weight="700">PEMILIK / STATUS:</text>
          ${ownerLines.map((l, li) => `<text x="${cx + 14}" y="${cy + 186 + li * 13}" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="8.8">${escapeHtml(l)}</text>`).join("")}
        </g>`;
      })
      .join("");

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">
      <rect width="${totalW}" height="${totalH}" fill="#0a1c28" />
      <text x="${padX}" y="42" fill="#f0f9ff" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="800">DENAH SKETSA IUP NIKEL — RESMI, EVALUASI &amp; DICABUT</text>
      <text x="${padX}" y="63" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="11">KABUPATEN MOROWALI &amp; PERBATASAN · ${companies.length} PERUSAHAAN · ADAPTASI MOMI ESDM</text>
      <line x1="${padX}" y1="76" x2="${totalW - padX}" y2="76" stroke="rgba(125,211,252,0.35)" />
      ${cardsSvg}
      <text x="${padX}" y="${totalH - 20}" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="9">Catatan: Poligon bersifat sketsa ilustratif — verifikasi batas kadastral resmi di momi.minerba.esdm.go.id</text>
    </svg>`;
  }

  function buildCompanyBlueprintSvg(c) {
    const W = 900, H = 410;
    const accent = c.kategoriHukum === "dicabut" ? "#64748b" : c.kategoriHukum === "evaluasi" ? "#f59e0b" : c.warna;
    const projected = projectMultiPolygonsToBox(c.daftarIup || [], 28, 80, 495, 275, 34);
    const polysSvg = projected
      .map(
        (p, idx) => `
      <polygon points="${p.pointsStr}" fill="${accent}" fill-opacity="0.4" stroke="#f0f9ff" stroke-width="2.4" ${c.kategoriHukum === "dicabut" ? 'stroke-dasharray="6 4"' : ""} />
      <circle cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="4" fill="#fde047" />
      <text x="${p.cx.toFixed(1)}" y="${(p.cy + 18).toFixed(1)}" text-anchor="middle" fill="#f0f9ff" font-family="JetBrains Mono, monospace" font-size="8.6" font-weight="700">BLOK ${idx + 1} · ${formatHa(p.iup.luasHa)} ha</text>`
      )
      .join("");
    const primarySk = c.daftarIup?.[0]?.nomorSk || "-";
    const ownerItems = (c.pemilik || [])
      .slice(0, 4)
      .map(
        (p, i) => `
      <text x="560" y="${214 + i * 34}" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="10.2" font-weight="700">${escapeHtml(truncate(p.nama, 36))}</text>
      <text x="560" y="${227 + i * 34}" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="8.5">${escapeHtml(truncate(p.peran || "-", 44))}</text>`
      )
      .join("");

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <rect width="${W}" height="${H}" fill="#091a26" />
      <rect x="28" y="22" width="6" height="42" rx="3" fill="${accent}" />
      <text x="44" y="40" fill="#f0f9ff" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="800">${escapeHtml(truncate(c.nama, 50))}</text>
      <text x="44" y="59" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="10">${escapeHtml(badgeMeta(c).label.toUpperCase())} · ${escapeHtml(c.kecamatan)} · ${formatHa(c.totalLuasHa)} HA</text>
      <rect x="28" y="80" width="495" height="275" rx="6" fill="#06141e" stroke="rgba(125,211,252,0.4)" />
      ${polysSvg}
      <rect x="546" y="80" width="326" height="275" rx="6" fill="rgba(12,42,62,0.82)" stroke="rgba(125,211,252,0.35)" />
      <text x="560" y="104" fill="#5eead4" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">INFORMASI IZIN</text>
      <text x="560" y="124" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="8.8">SK: ${escapeHtml(truncate(primarySk, 38))}</text>
      <text x="560" y="142" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="9">Tahap: ${escapeHtml(truncate(c.statusOperasi, 44))}</text>
      <text x="560" y="160" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="9">Total Luas: ${formatHa(c.totalLuasHa)} ha</text>
      <line x1="560" y1="176" x2="858" y2="176" stroke="rgba(125,211,252,0.28)" />
      <text x="560" y="194" fill="#fde68a" font-family="JetBrains Mono, monospace" font-size="9.2" font-weight="700">PEMILIK / PEMEGANG SAHAM</text>
      ${ownerItems}
      <text x="28" y="${H - 22}" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="8.4">Sketsa ilustratif berbasis koordinat desa &amp; luas publik · WebNikel Morowali</text>
    </svg>`;
  }

  function renderCollectiveBlueprint() {
    const host = document.getElementById("collectiveBlueprintHost");
    if (host) host.innerHTML = buildCollectiveBlueprintSvg(state.companies);
  }

  // ---- Detail Modal ----
  function openDetailModal(id) {
    const c = state.companies.find((x) => x.id === id);
    if (!c) return;
    const bm = badgeMeta(c);
    const badge = document.getElementById("detailModalBadge");
    badge.className = `badge ${bm.cls}`;
    badge.textContent = `${bm.label} · ${c.statusCnc || c.statusOperasi}`;
    document.getElementById("detailModalTitle").textContent = c.nama;
    document.getElementById("detailModalSub").textContent = `${c.kabupaten || c.kecamatan}, ${c.provinsi || "Sulawesi Tengah"} · Komoditas: ${c.komoditas || "-"} · Kantor: ${c.kantorPusat || "-"}`;

    const svgMarkup = buildCompanyBlueprintSvg(c);
    const iupsHtml = (c.daftarIup || [])
      .map(
        (i, idx) => `
      <div class="iup-detail-card">
        <div style="display:flex;justify-content:space-between;gap:8px">
          <strong>Blok ${idx + 1}: ${escapeHtml(i.blok)}</strong>
          <span class="badge ${bm.cls}">${formatHa(i.luasHa)} ha</span>
        </div>
        <div class="sk-line">${escapeHtml(i.nomorSk)}</div>
        <div><strong>Kode / Ref:</strong> ${escapeHtml(i.kodeWiup || "-")}</div>
        <div><strong>Penerbit:</strong> ${escapeHtml(i.penerbit || "-")}</div>
        <div><strong>Masa Berlaku:</strong> ${escapeHtml(i.masaBerlaku || "-")}</div>
        <div><strong>Kawasan:</strong> ${escapeHtml(i.kawasan || "-")}</div>
      </div>`
      )
      .join("");

    const ownersHtml = (c.pemilik || [])
      .map(
        (p) => `
      <div class="owner-row">
        <div class="owner-row-head">
          <span>${escapeHtml(p.nama)}</span>
          <span class="mono-val">${p.porsi != null ? `${nf.format(p.porsi)}%` : "—"}</span>
        </div>
        <div class="muted" style="font-size:0.72rem">${escapeHtml(p.peran || "-")}</div>
        ${p.porsi != null ? `<div class="owner-bar"><div class="owner-bar-fill" style="width:${Math.min(100, p.porsi)}%;background:${escapeHtml(c.warna)}"></div></div>` : ""}
      </div>`
      )
      .join("");

    document.getElementById("detailModalBody").innerHTML = `
      <div class="blueprint-sheet-box">${svgMarkup}</div>
      <div class="detail-actions">
        <button class="btn-esdm-primary btn-xs" type="button" id="btnDlSvg">Unduh Denah (SVG)</button>
        <button class="btn-esdm-outline btn-xs" type="button" id="btnDetailFocus">Fokus di Peta GIS</button>
        <button class="btn-esdm-danger btn-xs" type="button" data-jump-sat="${c.center[0]},${c.center[1]},13">Cek di Citra Satelit</button>
        <a class="btn-esdm-outline btn-xs" href="https://modi.esdm.go.id" target="_blank" rel="noopener">Verifikasi MODI &#8599;</a>
      </div>
      <div class="detail-grid">
        <div class="detail-box"><h4>Daftar SK IUP</h4><div class="detail-list">${iupsHtml}</div></div>
        <div class="detail-box">
          <h4>Pemilik / Pemegang Saham</h4>
          <div class="detail-list">${ownersHtml}</div>
          ${c.catatanManajemen ? `<p class="small-text muted" style="margin:8px 0 0">${escapeHtml(c.catatanManajemen)}</p>` : ""}
        </div>
        <div class="detail-box detail-box-full">
          <h4>Titik Koordinat, Akurasi &amp; Sumber Rujukan</h4>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px">
            <span class="small-text"><strong>Akurasi:</strong> ${escapeHtml(c.akurasiKoordinat || "Referensi Desa/Kecamatan")}</span>
            ${coordLinksHtml(c.center)}
          </div>
          <p class="small-text" style="margin:0 0 6px">${escapeHtml(c.catatan || "-")}</p>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            ${(c.sumber || []).map((s) => `<span class="badge badge-dicabut">${escapeHtml(s)}</span>`).join("")}
          </div>
        </div>
      </div>`;

    document.getElementById("btnDlSvg").addEventListener("click", () => {
      downloadBlob(svgMarkup, `denah-iup-${c.id}.svg`, "image/svg+xml;charset=utf-8");
      showToast(`Denah SVG ${c.nama} diunduh.`);
    });
    document.getElementById("btnDetailFocus").addEventListener("click", () => {
      document.getElementById("detailModal").classList.add("hidden");
      focusCompanyOnMap(c.id);
    });
    document.getElementById("detailModal").classList.remove("hidden");
  }

  function openFindingModal(lat = -2.875, lng = 122.025) {
    document.getElementById("findingLat").value = Number(lat).toFixed(6);
    document.getElementById("findingLng").value = Number(lng).toFixed(6);
    document.getElementById("findingModal").classList.remove("hidden");
  }

  // ---- Exports ----
  function exportCompaniesCsv(list = state.filtered) {
    const headers = ["Nama Perusahaan", "Kategori Hukum", "Kecamatan", "Lokasi", "Status", "Luas (Ha)", "Daftar SK", "Pemilik", "Sumber"];
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = list.map((c) => [
      c.nama,
      c.kategoriHukum,
      c.kecamatan,
      c.lokasiLengkap,
      c.statusOperasi,
      c.totalLuasHa,
      (c.daftarIup || []).map((i) => `${i.nomorSk} (${i.luasHa} ha)`).join(" | "),
      (c.pemilik || []).map((p) => `${p.nama}${p.porsi != null ? ` ${p.porsi}%` : ""}`).join(" | "),
      (c.sumber || []).join(" | ")
    ]);
    downloadBlob("\uFEFF" + [headers.map(q).join(","), ...rows.map((r) => r.map(q).join(","))].join("\n"), "data-iup-nikel-morowali-resmi-dicabut.csv", "text/csv;charset=utf-8");
    showToast(`Berhasil mengekspor ${list.length} entitas IUP.`);
  }

  function exportIllegalCsv() {
    const headers = ["Nama Kasus / Zona", "Jenis", "Badge", "Kecamatan", "Lokasi", "Rincian Luas", "Potensi Denda", "Instansi", "Tanggal", "Sumber"];
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = state.illegalZones.map((z) => [z.nama, z.jenisKasus, z.badgeText, z.kecamatan, z.lokasi, z.rincianLuas, z.dendaPotensi, z.instansiPenindak, z.tanggal, z.sumberNama]);
    downloadBlob("\uFEFF" + [headers.map(q).join(","), ...rows.map((r) => r.map(q).join(","))].join("\n"), "daftar-kasus-ilegal-satgas-pkh-morowali.csv", "text/csv;charset=utf-8");
    showToast(`Berhasil mengekspor ${state.illegalZones.length} catatan kasus/pantauan.`);
  }

  function exportFindingsGeojson() {
    if (!state.findings.length) {
      showToast("Belum ada temuan satelit untuk diekspor.");
      return;
    }
    const fc = {
      type: "FeatureCollection",
      features: state.findings.map((f) => ({
        type: "Feature",
        properties: { judul: f.judul, luas_ha: f.luasHa || 0, citra: f.citra, catatan: f.catatan, dibuat: f.createdAt },
        geometry: { type: "Point", coordinates: [Number(f.lng), Number(f.lat)] }
      }))
    };
    downloadBlob(JSON.stringify(fc, null, 2), "temuan-satelit-webnikel-morowali.geojson", "application/geo+json");
    showToast("Temuan satelit berhasil diekspor ke GeoJSON.");
  }

  // ---- Search Bar on GIS Map ----
  function handleGisSearchInput() {
    const q = document.getElementById("gisSearchInput").value.trim();
    const host = document.getElementById("gisSearchResults");
    if (!q) {
      host.classList.add("hidden");
      return;
    }

    const ql = q.toLowerCase();
    const results = [];

    const coords = parseCoords(q);
    if (coords) {
      results.push(`<button type="button" class="sr-item" data-search-coord="${coords.lat},${coords.lng}"><div><strong>Cek Koordinat ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}</strong><small>Uji otomatis masuk IUP Resmi / Dicabut / Tidak Terdaftar</small></div></button>`);
    }

    for (const c of state.companies) {
      const hay = `${c.nama} ${c.kecamatan} ${c.lokasiLengkap} ${(c.daftarIup || []).map((i) => i.nomorSk).join(" ")}`.toLowerCase();
      if (hay.includes(ql)) {
        const bm = badgeMeta(c);
        results.push(`<button type="button" class="sr-item" data-focus-company="${escapeHtml(c.id)}"><div><strong>${escapeHtml(c.nama)}</strong><small><span class="badge ${bm.cls}" style="font-size:0.6rem">${bm.label}</span> · ${escapeHtml(c.kecamatan)}</small></div></button>`);
      }
    }
    for (const z of state.illegalZones) {
      if (`${z.nama} ${z.lokasi} ${z.pihakTerkait}`.toLowerCase().includes(ql)) {
        const zm = zoneBadgeMeta(z);
        results.push(`<button type="button" class="sr-item" data-focus-zone="${escapeHtml(z.id)}"><div><strong>${escapeHtml(z.nama)}</strong><small><span class="badge ${zm.cls}" style="font-size:0.6rem">${z.badgeText}</span></small></div></button>`);
      }
    }

    host.innerHTML = results.slice(0, 8).join("") || `<div class="sr-item"><small>Tidak ditemukan. Coba nama PT, desa, atau koordinat <code>-3.068, 122.214</code>.</small></div>`;
    host.classList.remove("hidden");
  }

  // ---- Wire Events ----
  function bindEvents() {
    // Portal Tabs
    document.querySelectorAll("[data-portal-tab]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        switchPortalTab(btn.dataset.portalTab);
      });
    });

    // Header right icon buttons
    document.querySelectorAll("[data-open-side]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchPortalTab("gis");
        openSideTab(btn.dataset.openSide);
      });
    });
    document.getElementById("btnHdrAdd").addEventListener("click", () => {
      document.getElementById("addModal").classList.remove("hidden");
    });
    document.getElementById("btnMobilePanel").addEventListener("click", () => openSideTab("layers"));

    // Dock controls
    document.querySelectorAll(".dock-tab").forEach((b) => {
      b.addEventListener("click", () => openSideTab(b.dataset.sideTab));
    });
    document.getElementById("btnDockCollapse").addEventListener("click", () => {
      document.getElementById("rightDock").classList.toggle("collapsed");
    });
    document.getElementById("btnDockClose").addEventListener("click", () => {
      document.getElementById("rightDock").classList.add("closed");
      document.getElementById("btnReopenDock").classList.remove("hidden");
    });
    document.getElementById("btnReopenDock").addEventListener("click", () => openSideTab("layers"));

    // Province quick chips on map
    document.querySelectorAll("[data-prov-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mapProvFilter = btn.dataset.provFilter;
        document.querySelectorAll("[data-prov-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        renderMainMapLayers();
        renderSideIndexList();
        if (map) {
          if (state.mapProvFilter === "Sulawesi Tengah") map.setView([-1.65, 121.0], 7);
          else if (state.mapProvFilter === "Sulawesi Tenggara") map.setView([-4.15, 122.1], 8);
          else map.setView([-2.85, 121.45], 7);
        }
      });
    });

    // Commodity quick chips inside Right Dock
    document.querySelectorAll("[data-comm-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mapCommFilter = btn.dataset.commFilter;
        document.querySelectorAll("[data-comm-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        renderMainMapLayers();
        renderSideIndexList();
        showToast(`Komoditas: ${btn.textContent.trim()}`);
      });
    });

    // Region jump buttons inside Right Dock
    document.querySelectorAll("[data-region-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const reg = REGION_BOUNDS[btn.dataset.regionJump];
        if (reg && map) map.setView(reg.center, reg.zoom);
      });
    });

    // Live Monitor Refresh & News Filters
    document.getElementById("btnRefreshLive")?.addEventListener("click", () => loadLiveMonitor(true));
    document.querySelectorAll("[data-news-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.liveNewsFilter = btn.dataset.newsFilter;
        document.querySelectorAll("[data-news-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        renderLiveNews();
      });
    });

    // Directory Province & Commodity dropdowns
    document.getElementById("filterProvinsi")?.addEventListener("change", (e) => {
      state.provinsiFilter = e.target.value;
      populateKecamatanOptions();
      applyFilters();
    });
    document.getElementById("filterKomoditas")?.addEventListener("change", (e) => {
      state.komoditasFilter = e.target.value;
      applyFilters();
    });

    // Dynamic GeoJSON export
    document.getElementById("btnAttrExportGeojson")?.addEventListener("click", exportAllGeojson);

    // Quick Classification Filter Chips on map top-center
    document.querySelectorAll("[data-class-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.classFilter = btn.dataset.classFilter;
        document.querySelectorAll("[data-class-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        renderMainMapLayers();
        showToast(`Filter tampilan peta: ${btn.textContent.trim()}`);
      });
    });

    // Strict Classification Green Toggle Switch
    document.getElementById("chkStrictClassify")?.addEventListener("change", (e) => {
      state.strictClassify = e.target.checked;
      renderMainMapLayers();
      showToast(state.strictClassify ? "Mode Klasifikasi Tegas aktif (Hijau/Biru vs Merah)" : "Mode warna per perusahaan aktif");
    });

    // Timeline Slider (2016-2026)
    document.getElementById("timelineSlider")?.addEventListener("input", (e) => {
      setTimelineYear(Number(e.target.value));
    });
    document.querySelectorAll("[data-tl-year]").forEach((btn) => {
      btn.addEventListener("click", () => setTimelineYear(Number(btn.dataset.tlYear)));
    });
    document.getElementById("chkTimelineSyncBasemap")?.addEventListener("change", (e) => {
      state.timelineSyncBasemap = e.target.checked;
      if (state.timelineSyncBasemap) setTimelineYear(state.timelineYear);
    });
    document.getElementById("btnTimelinePlay")?.addEventListener("click", toggleTimelinePlay);

    // Side index filters
    document.querySelectorAll("[data-side-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sideFilter = btn.dataset.sideFilter;
        document.querySelectorAll("[data-side-filter]").forEach((p) => p.classList.toggle("active", p === btn));
        renderSideIndexList();
      });
    });

    // Layer checkboxes
    const layerMap = {
      lyrResmi: "resmi",
      lyrEvaluasi: "evaluasi",
      lyrDicabut: "dicabut",
      lyrIlegal: "ilegal",
      lyrPantau: "pantau",
      lyrUserFindings: "userFindings",
      lyrLandmarks: "landmarks",
      lyrLabels: "labels"
    };
    Object.entries(layerMap).forEach(([id, key]) => {
      document.getElementById(id)?.addEventListener("change", (e) => {
        state.layers[key] = e.target.checked;
        syncLayerVisibility();
      });
    });

    // GIS Toolbar Buttons
    document.getElementById("toolBasemap").addEventListener("click", () => {
      document.getElementById("basemapPanel").classList.toggle("hidden");
    });
    document.getElementById("btnCloseBasemap").addEventListener("click", () => {
      document.getElementById("basemapPanel").classList.add("hidden");
    });
    document.querySelectorAll(".bm-card").forEach((btn) => {
      btn.addEventListener("click", () => switchMainBasemap(btn.dataset.basemap));
    });
    document.getElementById("toolSwipe").addEventListener("click", () => toggleMainSwipe());
    document.getElementById("toolCheckPoint").addEventListener("click", () => setActiveTool("check"));
    document.getElementById("toolMeasure").addEventListener("click", () => setActiveTool("measure"));
    document.getElementById("toolMarkFinding").addEventListener("click", () => setActiveTool("finding"));
    document.getElementById("toolModeCancel").addEventListener("click", () => setActiveTool(null));
    document.getElementById("toolModeFinish").addEventListener("click", () => {
      if (measurePts.length >= 3) {
        const ha = sphericalAreaHa(measurePts);
        showToast(`Estimasi luas bukaan terukur: ${formatHa(ha)} ha`);
      }
      setActiveTool(null);
    });
    document.getElementById("btnClosePointCheck").addEventListener("click", () => {
      document.getElementById("pointCheckCard").classList.add("hidden");
      grpTools.clearLayers();
    });

    // Map Zoom / Home / Locate / Fullscreen
    document.getElementById("btnZoomIn").addEventListener("click", () => map?.zoomIn());
    document.getElementById("btnZoomOut").addEventListener("click", () => map?.zoomOut());
    document.getElementById("btnMapHome").addEventListener("click", fitAllMorowali);
    document.getElementById("btnMapLocate").addEventListener("click", () => {
      if (!navigator.geolocation) return showToast("Browser tidak mendukung geolokasi.");
      navigator.geolocation.getCurrentPosition(
        (pos) => map?.setView([pos.coords.latitude, pos.coords.longitude], 13),
        () => showToast("Izin lokasi ditolak.")
      );
    });
    document.getElementById("btnMapFullscreen").addEventListener("click", () => {
      const stage = document.querySelector(".gis-stage");
      if (!document.fullscreenElement) stage?.requestFullscreen?.();
      else document.exitFullscreen?.();
    });

    // GIS Search Bar
    document.getElementById("gisSearchInput").addEventListener("input", handleGisSearchInput);
    document.getElementById("gisSearchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const q = document.getElementById("gisSearchInput").value.trim();
      const coords = parseCoords(q);
      if (coords) {
        document.getElementById("gisSearchResults").classList.add("hidden");
        runPointCheckAndZoom(coords.lat, coords.lng);
      } else {
        handleGisSearchInput();
      }
    });

    // Bottom Attribute Drawer
    document.getElementById("btnToggleAttrDrawer").addEventListener("click", () => {
      const drawer = document.getElementById("attrDrawer");
      const stage = document.querySelector(".gis-stage");
      drawer.classList.toggle("collapsed");
      const isOpen = !drawer.classList.contains("collapsed");
      stage?.classList.toggle("attr-drawer-open", isOpen);
      document.getElementById("attrDrawerIcon").innerHTML = isOpen ? "&#9660;" : "&#9650;";
    });
    document.querySelectorAll("[data-attr-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.attrTab = btn.dataset.attrTab;
        document.querySelectorAll("[data-attr-tab]").forEach((b) => b.classList.toggle("active", b === btn));
        renderAttrDrawerTable();
      });
    });
    document.getElementById("btnAttrExportCsv").addEventListener("click", () => {
      if (state.attrTab === "iup") exportCompaniesCsv(state.companies);
      else exportIllegalCsv();
    });

    // Satellite Studio Controls
    document.getElementById("satLeftLayer").addEventListener("change", (e) => updateSatImagery("left", e.target.value));
    document.getElementById("satRightLayer").addEventListener("change", (e) => updateSatImagery("right", e.target.value));
    document.getElementById("btnSatAddFinding").addEventListener("click", () => {
      const c = satMap ? satMap.getCenter() : { lat: -3.068, lng: 122.214 };
      openFindingModal(c.lat, c.lng);
    });
    document.getElementById("coordCheckForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = document.getElementById("coordCheckInput").value;
      const coords = parseCoords(raw);
      if (!coords) {
        document.getElementById("coordFormResult").innerHTML = `<span style="color:#b91c1c">Format tidak dikenali. Contoh: <code>-3.068, 122.214</code></span>`;
        return;
      }
      const hits = checkCoordinateStatus(coords.lat, coords.lng);
      document.getElementById("coordFormResult").innerHTML = renderCheckResultHtml(coords.lat, coords.lng, hits);
      if (satMap) satMap.setView([coords.lat, coords.lng], 13);
    });
    document.querySelectorAll("[data-test-coord]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("coordCheckInput").value = btn.dataset.testCoord;
        document.getElementById("coordCheckForm").dispatchEvent(new Event("submit"));
      });
    });
    document.getElementById("btnExportFindingsGeojson").addEventListener("click", exportFindingsGeojson);

    // Directory Sub-Tabs & Filters
    document.getElementById("subTabIup").addEventListener("click", () => {
      document.getElementById("subTabIup").classList.add("active");
      document.getElementById("subTabIllegal").classList.remove("active");
      document.getElementById("dirPaneIup").classList.remove("hidden");
      document.getElementById("dirPaneIllegal").classList.add("hidden");
    });
    document.getElementById("subTabIllegal").addEventListener("click", () => {
      document.getElementById("subTabIllegal").classList.add("active");
      document.getElementById("subTabIup").classList.remove("active");
      document.getElementById("dirPaneIllegal").classList.remove("hidden");
      document.getElementById("dirPaneIup").classList.add("hidden");
    });
    document.querySelectorAll("[data-illegal-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.illegalFilter = btn.dataset.illegalFilter;
        document.querySelectorAll("[data-illegal-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        renderIllegalCases();
      });
    });
    document.getElementById("btnExportIllegalCsv").addEventListener("click", exportIllegalCsv);

    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      applyFilters();
    });
    document.getElementById("filterKecamatan").addEventListener("change", (e) => {
      state.kecamatan = e.target.value;
      applyFilters();
    });
    document.getElementById("filterStatus").addEventListener("change", (e) => {
      state.statusFilter = e.target.value;
      applyFilters();
    });
    document.getElementById("filterOwnership")?.addEventListener("change", (e) => {
      state.ownership = e.target.value;
      applyFilters();
    });
    document.getElementById("btnResetFilters").addEventListener("click", () => {
      state.search = ""; state.provinsiFilter = ""; state.komoditasFilter = ""; state.kecamatan = ""; state.statusFilter = ""; state.ownership = "";
      document.getElementById("searchInput").value = "";
      if (document.getElementById("filterProvinsi")) document.getElementById("filterProvinsi").value = "";
      if (document.getElementById("filterKomoditas")) document.getElementById("filterKomoditas").value = "";
      populateKecamatanOptions();
      document.getElementById("filterKecamatan").value = "";
      document.getElementById("filterStatus").value = "";
      if (document.getElementById("filterOwnership")) document.getElementById("filterOwnership").value = "";
      applyFilters();
    });
    document.getElementById("btnExportCsv").addEventListener("click", () => exportCompaniesCsv(state.filtered));
    document.getElementById("btnViewTable").addEventListener("click", () => {
      document.getElementById("btnViewTable").classList.add("active");
      document.getElementById("btnViewCards").classList.remove("active");
      document.getElementById("tableViewWrap").classList.remove("hidden");
      document.getElementById("cardsViewWrap").classList.add("hidden");
    });
    document.getElementById("btnViewCards").addEventListener("click", () => {
      document.getElementById("btnViewCards").classList.add("active");
      document.getElementById("btnViewTable").classList.remove("active");
      document.getElementById("cardsViewWrap").classList.remove("hidden");
      document.getElementById("tableViewWrap").classList.add("hidden");
    });
    document.querySelectorAll(".sort-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.sort;
        if (state.sortKey === key) state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        else {
          state.sortKey = key;
          state.sortDir = key === "totalLuasHa" ? "desc" : "asc";
        }
        document.querySelectorAll(".sort-btn").forEach((b) => b.classList.remove("active", "desc"));
        btn.classList.add("active");
        if (state.sortDir === "desc") btn.classList.add("desc");
        applyFilters();
      });
    });

    // Blueprint collective download
    document.getElementById("btnDownloadAllBlueprint").addEventListener("click", () => {
      downloadBlob(buildCollectiveBlueprintSvg(state.companies), "denah-sketsa-iup-morowali.svg", "image/svg+xml;charset=utf-8");
      showToast("Denah kolektif SVG diunduh.");
    });

    // Modals close
    document.getElementById("btnCloseDetail").addEventListener("click", () => document.getElementById("detailModal").classList.add("hidden"));
    document.getElementById("btnCloseAdd").addEventListener("click", () => document.getElementById("addModal").classList.add("hidden"));
    document.getElementById("btnCancelAdd").addEventListener("click", () => document.getElementById("addModal").classList.add("hidden"));
    document.getElementById("btnCloseFinding").addEventListener("click", () => document.getElementById("findingModal").classList.add("hidden"));
    document.getElementById("btnCancelFinding").addEventListener("click", () => document.getElementById("findingModal").classList.add("hidden"));

    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.classList.add("hidden");
      });
    });

    // Add Company Submit
    document.getElementById("addCompanyForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nama = String(fd.get("nama") || "").trim();
      const provinsi = String(fd.get("provinsi") || "Sulawesi Tengah");
      const komoditasKategori = String(fd.get("komoditasKategori") || "nikel");
      const komoditasLabel = { nikel: "Nikel", emas: "Emas", aspal: "Aspal (Asbuton)", batuan: "Batuan / MBLB" }[komoditasKategori] || "Nikel";
      const kecamatan = String(fd.get("kecamatan") || "Bahodopi");
      const desa = String(fd.get("desa") || "").trim();
      const nomorSk = String(fd.get("nomorSk") || "").trim();
      const luasHa = Number(fd.get("luasHa")) || 100;
      const statusTag = String(fd.get("statusTag") || "aktif");
      const kategoriHukum = statusTag === "dicabut" ? "dicabut" : statusTag === "evaluasi" ? "evaluasi" : "resmi";
      const anchorMap = {
        ...KECAMATAN_ANCHORS,
        "Mantikulore (Palu)": [-0.8827, 119.9169],
        "Kasimbar (Parimo)": [-0.14503, 120.03081],
        "Molawe (Konut)": [-3.6127, 122.1956],
        "Pomalaa (Kolaka)": [-4.177, 121.6178],
        "Lasalimu / Lawele": [-5.2688, 122.9496]
      };
      const anchor = anchorMap[kecamatan] || (provinsi === "Sulawesi Tenggara" ? [-3.95, 122.1] : [-2.85, 122.10]);
      const cLat = anchor[0] + (Math.random() - 0.5) * 0.03;
      const cLng = anchor[1] + (Math.random() - 0.5) * 0.03;
      const d = Math.max(0.008, Math.min(0.05, Math.sqrt(luasHa / 100) * 0.004));
      const newCo = {
        id: `custom-${Date.now()}`,
        nama,
        subJudul: `Input Lokal · ${desa}`,
        singkatan: nama.replace(/[^A-Z]/g, "").slice(0, 4) || "LOK",
        warna: kategoriHukum === "dicabut" ? "#475569" : kategoriHukum === "evaluasi" ? "#d97706" : "#0284c7",
        provinsi,
        kabupaten: kecamatan,
        kecamatan,
        kecamatanList: [kecamatan],
        lokasiLengkap: `${desa}, ${kecamatan}, ${provinsi}`,
        kantorPusat: "Input lokal pengguna",
        komoditas: komoditasLabel,
        komoditasKategori,
        jenisIzin: statusTag === "iupk" ? "IUPK" : "IUP OP",
        statusOperasi: badgeMeta({ kategoriHukum, statusTag }).label,
        statusTag,
        kategoriHukum,
        tahunTerbitIup: 2026,
        tahunCabut: statusTag === "dicabut" ? 2026 : null,
        cekTahunPra: 2025,
        statusCnc: "Input Lokal (Verifikasi MODI)",
        akurasiKoordinat: "Jangkar Kecamatan (Input Lokal)",
        totalLuasHa: luasHa,
        center: [cLat, cLng],
        daftarIup: [
          {
            blok: `Blok ${desa}`,
            nomorSk,
            kodeWiup: "Input lokal",
            tahap: statusTag,
            penerbit: "Verifikasi ESDM",
            luasHa,
            masaBerlaku: String(fd.get("masaBerlaku") || "Cek MODI ESDM"),
            letak: `${desa}, Kec. ${kecamatan}`,
            kawasan: "Sketsa lokal",
            polygon: [
              [cLat + d, cLng - d],
              [cLat + d * 0.85, cLng + d],
              [cLat - d * 0.9, cLng + d * 0.9],
              [cLat - d, cLng - d * 0.8]
            ]
          }
        ],
        kepemilikanPublik: true,
        pemilik: String(fd.get("pemilik") || "").split(",").map((s) => ({ nama: s.trim(), porsi: null, peran: "Input lokal" })).filter((p) => p.nama),
        catatan: String(fd.get("catatan") || "Data ditambahkan secara lokal oleh pengguna."),
        sumber: ["Input Lokal Pengguna"]
      };
      const custom = loadJsonStorage(STORAGE_COMPANIES_KEY);
      custom.push(newCo);
      saveJsonStorage(STORAGE_COMPANIES_KEY, custom);
      state.companies.push(newCo);
      e.target.reset();
      document.getElementById("addModal").classList.add("hidden");
      updateSummaryCounters();
      renderMainMapLayers();
      renderSatOverlays();
      renderSideIndexList();
      renderAttrDrawerTable();
      applyFilters();
      showToast(`${nama} berhasil ditambahkan!`);
      focusCompanyOnMap(newCo.id);
    });

    // Finding Form Submit
    document.getElementById("findingForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const item = {
        id: `fnd-${Date.now()}`,
        judul: String(fd.get("judul") || "").trim(),
        lat: parseFloat(fd.get("lat")),
        lng: parseFloat(fd.get("lng")),
        luasHa: parseFloat(fd.get("luasHa")) || 0,
        citra: String(fd.get("citra") || ""),
        catatan: String(fd.get("catatan") || "").trim(),
        createdAt: new Date().toISOString()
      };
      state.findings.unshift(item);
      saveJsonStorage(STORAGE_FINDINGS_KEY, state.findings);
      e.target.reset();
      document.getElementById("findingModal").classList.add("hidden");
      updateSummaryCounters();
      renderFindingsList();
      renderMainMapLayers();
      renderSatOverlays();
      showToast("Pin temuan satelit tersimpan di browser Anda.");
    });

    // Delegated Global Clicks
    document.body.addEventListener("click", (e) => {
      const openDet = e.target.closest("[data-open-detail]");
      if (openDet) {
        e.stopPropagation();
        openDetailModal(openDet.dataset.openDetail);
        return;
      }
      const focusCo = e.target.closest("[data-focus-company]");
      if (focusCo) {
        document.getElementById("gisSearchResults").classList.add("hidden");
        focusCompanyOnMap(focusCo.dataset.focusCompany);
        return;
      }
      const focusZn = e.target.closest("[data-focus-zone]");
      if (focusZn) {
        document.getElementById("gisSearchResults").classList.add("hidden");
        focusZoneOnMap(focusZn.dataset.focusZone);
        return;
      }
      const satJump = e.target.closest("[data-sat-jump]");
      if (satJump) {
        const [la, ln, zm] = satJump.dataset.satJump.split(",").map(Number);
        jumpSatellite(la, ln, zm || 13);
        return;
      }
      const jumpSat = e.target.closest("[data-jump-sat]");
      if (jumpSat) {
        document.getElementById("detailModal").classList.add("hidden");
        const [la, ln, zm] = jumpSat.dataset.jumpSat.split(",").map(Number);
        jumpSatellite(la, ln, zm || 13);
        return;
      }
      const srCoord = e.target.closest("[data-search-coord]");
      if (srCoord) {
        const [la, ln] = srCoord.dataset.searchCoord.split(",").map(Number);
        document.getElementById("gisSearchResults").classList.add("hidden");
        runPointCheckAndZoom(la, ln);
        return;
      }
      const prefill = e.target.closest("[data-prefill-finding]");
      if (prefill) {
        const [la, ln] = prefill.dataset.prefillFinding.split(",").map(Number);
        openFindingModal(la, ln);
        return;
      }
      const checkPre = e.target.closest("[data-check-pre]");
      if (checkPre) {
        e.stopPropagation();
        const [cid, yr] = checkPre.dataset.checkPre.split(",");
        switchPortalTab("gis");
        setTimelineYear(Number(yr) || 2018);
        setTimeout(() => focusCompanyOnMap(cid), 150);
        showToast(`Timeline diarahkan ke Tahun ${yr} untuk cek bukaan lahan sebelum/pasca izin.`);
        return;
      }
      const copyCoord = e.target.closest("[data-copy-coord]");
      if (copyCoord) {
        e.stopPropagation();
        const txt = copyCoord.dataset.copyCoord;
        navigator.clipboard?.writeText(txt).then(
          () => showToast(`Koordinat disalin: ${txt}`),
          () => showToast(`Koordinat: ${txt}`)
        );
        return;
      }
      const delF = e.target.closest("[data-del-finding]");
      if (delF) {
        state.findings = state.findings.filter((x) => x.id !== delF.dataset.delFinding);
        saveJsonStorage(STORAGE_FINDINGS_KEY, state.findings);
        updateSummaryCounters();
        renderFindingsList();
        renderMainMapLayers();
        renderSatOverlays();
        showToast("Temuan lokal dihapus.");
      }
    });
  }

  function runPointCheckAndZoom(lat, lng) {
    switchPortalTab("gis");
    if (!map) return;
    map.setView([lat, lng], 13);
    const hits = checkCoordinateStatus(lat, lng);
    grpTools.clearLayers();
    L.circleMarker([lat, lng], { radius: 8, color: hits.length ? "#0079c1" : "#dc2626", fillColor: "#ffb300", fillOpacity: 0.9, weight: 2.5 }).addTo(grpTools);
    document.getElementById("pointCheckTitle").textContent = "Hasil Cek Koordinat IUP";
    document.getElementById("pointCheckBody").innerHTML = renderCheckResultHtml(lat, lng, hits);
    document.getElementById("pointCheckCard").classList.remove("hidden");
  }

  // ---- Boot ----
  document.addEventListener("DOMContentLoaded", () => {
    initData();
    populateKecamatanOptions();
    initMainMap();
    updateTimelineStats();
    renderSideIndexList();
    renderAttrDrawerTable();
    renderIllegalCases();
    renderFindingsList();
    renderGuideAndSources();
    applyFilters();
    bindEvents();
    startWitaClock();
    // Auto-refresh live monitor feed every 5 minutes if user opened the tab
    setInterval(() => {
      if (state.liveLoaded) loadLiveMonitor(false);
    }, 300000);
  });
})();
