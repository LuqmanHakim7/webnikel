(() => {
  "use strict";

  const STORAGE_KEY = "webnikel_morowali_custom_companies_v1";

  const KECAMATAN_ANCHORS = {
    Bahodopi: [-2.82, 122.10],
    "Bungku Pesisir": [-3.01, 122.22],
    "Bungku Timur": [-2.72, 122.02],
    "Bungku Tengah": [-2.58, 121.95]
  };

  const CUSTOM_PALETTE = ["#0284C7", "#15803D", "#C2410C", "#6D28D9", "#BE123C", "#0E7490"];

  const state = {
    companies: [],
    filtered: [],
    search: "",
    kecamatan: "",
    statusTag: "",
    ownership: "",
    sortKey: "totalLuasHa",
    sortDir: "desc",
    mapMode: "geo", // "geo" | "blueprint"
    dirView: "table", // "table" | "cards"
    basemap: "topo",
    showImip: true,
    activeCompanyId: null
  };

  let map = null;
  let baseLayers = {};
  let iupLayerGroup = null;
  let landmarkLayerGroup = null;
  const polygonMap = new Map();

  // ---- Utilities ----
  const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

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

  function formatHa(val) {
    return nf.format(Number(val) || 0);
  }

  function badgeClass(tag) {
    if (tag === "iupk") return "badge-teal";
    if (tag === "evaluasi") return "badge-danger";
    return "badge-teal";
  }

  function badgeLabel(tag) {
    if (tag === "iupk") return "IUPK Nasional";
    if (tag === "evaluasi") return "Catatan Evaluasi";
    return "IUP OP Aktif";
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 2800);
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

  // ---- Data Loading & Persistence ----
  function loadCustomCompanies() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCustomCompanies(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore quota errors
    }
  }

  function initData() {
    const base = Array.isArray(window.MOROWALI_COMPANIES) ? window.MOROWALI_COMPANIES : [];
    const custom = loadCustomCompanies();
    state.companies = [...base, ...custom];
    const metaEl = document.getElementById("metaUpdated");
    if (metaEl && window.MOROWALI_META?.pembaruan) {
      metaEl.textContent = window.MOROWALI_META.pembaruan;
    }
  }

  // ---- Filtering & Sorting ----
  function applyFilters() {
    const q = state.search.trim().toLowerCase();
    const list = state.companies.filter((c) => {
      if (state.kecamatan && !(c.kecamatanList || [c.kecamatan]).some((k) => k.includes(state.kecamatan))) {
        return false;
      }
      if (state.statusTag && c.statusTag !== state.statusTag) {
        return false;
      }
      if (state.ownership === "publik" && !c.kepemilikanPublik) return false;
      if (state.ownership === "tertutup" && c.kepemilikanPublik) return false;
      if (q) {
        const hay = [
          c.nama,
          c.subJudul,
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
      const k = state.sortKey;
      if (k === "totalLuasHa") {
        return ((Number(a.totalLuasHa) || 0) - (Number(b.totalLuasHa) || 0)) * dir;
      }
      return String(a[k] ?? "").localeCompare(String(b[k] ?? ""), "id") * dir;
    });

    state.filtered = list;
    renderAll();
  }

  // ---- KPIs ----
  function renderKpis() {
    const items = state.filtered;
    const totalIups = items.reduce((s, c) => s + (c.daftarIup?.length || 0), 0);
    const totalArea = items.reduce((s, c) => s + (Number(c.totalLuasHa) || 0), 0);
    const publicOwners = items.filter((c) => c.kepemilikanPublik).length;

    document.getElementById("kpiCompanies").textContent = items.length;
    document.getElementById("kpiCompaniesSub").textContent = `dari ${state.companies.length} total entitas terdata`;
    document.getElementById("kpiIups").textContent = totalIups;
    document.getElementById("kpiArea").textContent = formatHa(totalArea);
    document.getElementById("kpiAreaKm").textContent = `≈ ${nf.format(totalArea / 100)} km² wilayah izin`;
    document.getElementById("kpiOwners").textContent = `${publicOwners} PT`;
    document.getElementById("legendCount").textContent = `${items.length} PT`;
    document.getElementById("dirShownCount").textContent = items.length;
  }

  // ---- Leaflet Map ----
  function initMap() {
    const el = document.getElementById("morowaliMap");
    if (!el || typeof L === "undefined") return;

    map = L.map(el, {
      center: [-2.85, 122.12],
      zoom: 10,
      zoomControl: true
    });

    baseLayers = {
      topo: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        maxZoom: 16,
        attribution: "&copy; OpenStreetMap, SRTM | OpenTopoMap"
      }),
      satellite: L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          maxZoom: 18,
          attribution: "Tiles &copy; Esri World Imagery"
        }
      ),
      osm: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "&copy; OpenStreetMap contributors"
      })
    };

    baseLayers.topo.addTo(map);
    iupLayerGroup = L.layerGroup().addTo(map);
    landmarkLayerGroup = L.layerGroup().addTo(map);
    renderLandmarks();
  }

  function switchBasemap(key) {
    if (!map || !baseLayers[key]) return;
    Object.values(baseLayers).forEach((layer) => {
      if (map.hasLayer(layer)) map.removeLayer(layer);
    });
    baseLayers[key].addTo(map);
    state.basemap = key;
    document.querySelectorAll("[data-basemap]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.basemap === key);
    });
  }

  function renderLandmarks() {
    if (!landmarkLayerGroup) return;
    landmarkLayerGroup.clearLayers();
    if (!state.showImip) return;

    for (const lm of window.MOROWALI_LANDMARKS || []) {
      const poly = L.polygon(lm.polygon, {
        color: "#F59E0B",
        weight: 2,
        dashArray: "6 5",
        fillColor: "#F59E0B",
        fillOpacity: 0.22
      });
      poly.bindPopup(
        `<div>
          <span class="badge badge-amber" style="margin-bottom:5px">${escapeHtml(lm.kategori)}</span>
          <h4 class="popup-title">${escapeHtml(lm.nama)}</h4>
          <div class="popup-sub">${escapeHtml(lm.lokasi)}</div>
          <div class="popup-kv">${escapeHtml(lm.deskripsi)}</div>
        </div>`
      );
      poly.bindTooltip(lm.nama, { sticky: true });
      poly.addTo(landmarkLayerGroup);
    }
  }

  function renderMapLayers() {
    if (!map || !iupLayerGroup) return;
    iupLayerGroup.clearLayers();
    polygonMap.clear();

    const bounds = [];

    for (const c of state.filtered) {
      const polys = [];
      for (const iup of c.daftarIup || []) {
        if (!Array.isArray(iup.polygon) || iup.polygon.length < 3) continue;
        const isActive = state.activeCompanyId === c.id;
        const layer = L.polygon(iup.polygon, {
          color: isActive ? "#111827" : c.warna,
          weight: isActive ? 3.5 : 2,
          fillColor: c.warna,
          fillOpacity: isActive ? 0.52 : 0.30
        });

        const ownerSummary = (c.pemilik || [])
          .slice(0, 3)
          .map((p) => `• ${escapeHtml(p.nama)}${p.porsi != null ? ` (${nf.format(p.porsi)}%)` : ""}`)
          .join("<br/>");

        layer.bindTooltip(
          `<strong>${escapeHtml(c.nama)}</strong><br/>${escapeHtml(iup.blok)} · ${formatHa(iup.luasHa)} ha`,
          { sticky: true }
        );

        layer.bindPopup(
          `<div>
            <span class="badge ${badgeClass(c.statusTag)}" style="margin-bottom:5px">${escapeHtml(badgeLabel(c.statusTag))}</span>
            <h4 class="popup-title">${escapeHtml(c.nama)}</h4>
            <div class="popup-sub">${escapeHtml(c.kecamatan)} · ${escapeHtml(iup.blok)}</div>
            <div class="popup-kv"><strong>SK IUP:</strong> <span class="mono-val">${escapeHtml(iup.nomorSk)}</span></div>
            <div class="popup-kv"><strong>Luas:</strong> ${formatHa(iup.luasHa)} ha (total PT: ${formatHa(c.totalLuasHa)} ha)</div>
            <div class="popup-owners"><strong>Pemilik / Pemegang Saham:</strong><br/>${ownerSummary}</div>
            <div class="popup-actions">
              <button class="btn btn-sm btn-primary" type="button" data-open-detail="${escapeHtml(c.id)}">Sketsa Denah &amp; Detail</button>
            </div>
          </div>`
        );

        layer.on("click", () => {
          state.activeCompanyId = c.id;
          highlightLegend(c.id);
        });

        layer.addTo(iupLayerGroup);
        polys.push(layer);
        bounds.push(...iup.polygon);
      }

      if (polys.length) polygonMap.set(c.id, polys);
    }

    renderMapLegend();
    if (bounds.length && !state.activeCompanyId) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 12 });
    }
  }

  function renderMapLegend() {
    const host = document.getElementById("mapLegendList");
    if (!host) return;
    host.innerHTML = state.filtered
      .map(
        (c) => `
      <button type="button" class="legend-item ${state.activeCompanyId === c.id ? "active" : ""}" data-focus-id="${escapeHtml(c.id)}">
        <span class="legend-swatch" style="background:${escapeHtml(c.warna)}"></span>
        <span class="legend-item-info">
          <div class="legend-item-name">${escapeHtml(c.nama)}</div>
          <div class="legend-item-meta">
            <span>${escapeHtml(c.kecamatan)}</span>
            <span class="mono-val">${formatHa(c.totalLuasHa)} ha</span>
          </div>
        </span>
      </button>`
      )
      .join("");
  }

  function highlightLegend(id) {
    document.querySelectorAll(".legend-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.focusId === id);
    });
  }

  function focusCompanyOnMap(id) {
    state.activeCompanyId = id;
    if (state.mapMode !== "geo") setMapMode("geo");
    renderMapLayers();
    const layers = polygonMap.get(id);
    if (layers && layers.length && map) {
      const group = L.featureGroup(layers);
      map.fitBounds(group.getBounds(), { padding: [60, 60], maxZoom: 13 });
      layers[0].openPopup();
    }
    document.getElementById("peta-denah")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function fitAllFiltered() {
    state.activeCompanyId = null;
    if (!map) return;
    const bounds = [];
    for (const c of state.filtered) {
      for (const iup of c.daftarIup || []) {
        if (Array.isArray(iup.polygon)) bounds.push(...iup.polygon);
      }
    }
    if (bounds.length) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 12 });
    renderMapLayers();
  }

  // ---- Blueprint Polygon Normalizer ----
  function projectPolygonToBox(poly, x, y, w, h, pad = 10) {
    const lats = poly.map((p) => p[0]);
    const lngs = poly.map((p) => p[1]);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(maxLat - minLat, 0.005);
    const spanLng = Math.max(maxLng - minLng, 0.005);
    const availW = w - pad * 2;
    const availH = h - pad * 2;
    const scale = Math.min(availW / spanLng, availH / spanLat);
    const drawW = spanLng * scale;
    const drawH = spanLat * scale;
    const ox = x + (w - drawW) / 2;
    const oy = y + (h - drawH) / 2;

    return poly
      .map(([lat, lng]) => {
        const px = ox + (lng - minLng) * scale;
        const py = oy + (maxLat - lat) * scale; // north up
        return `${px.toFixed(1)},${py.toFixed(1)}`;
      })
      .join(" ");
  }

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
    const availW = w - pad * 2;
    const availH = h - pad * 2;
    const scale = Math.min(availW / spanLng, availH / spanLat);
    const drawW = spanLng * scale;
    const drawH = spanLat * scale;
    const ox = x + (w - drawW) / 2;
    const oy = y + (h - drawH) / 2;

    return iupList.map((iup) => {
      const pts = (iup.polygon || []).map(([lat, lng]) => {
        const px = ox + (lng - minLng) * scale;
        const py = oy + (maxLat - lat) * scale;
        return [px, py];
      });
      const cx = pts.reduce((s, p) => s + p[0], 0) / (pts.length || 1);
      const cy = pts.reduce((s, p) => s + p[1], 0) / (pts.length || 1);
      return { iup, pointsStr: pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" "), cx, cy };
    });
  }

  // ---- Collective Blueprint Denah SVG ----
  function buildCollectiveBlueprintSvg(companies) {
    const cols = 4;
    const cardW = 285;
    const cardH = 228;
    const gap = 18;
    const padX = 28;
    const headerH = 92;
    const footerH = 44;
    const rows = Math.max(1, Math.ceil(companies.length / cols));
    const totalW = padX * 2 + cols * cardW + (cols - 1) * gap;
    const totalH = headerH + rows * cardH + (rows - 1) * gap + footerH + 20;

    const cardsSvg = companies
      .map((c, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = padX + col * (cardW + gap);
        const cy = headerH + row * (cardH + gap);

        const polyBoxX = cx + 12;
        const polyBoxY = cy + 46;
        const polyBoxW = cardW - 24;
        const polyBoxH = 88;

        const projected = projectMultiPolygonsToBox(c.daftarIup || [], polyBoxX, polyBoxY + 14, polyBoxW, polyBoxH - 16, 8);
        const polysMarkup = projected
          .map(
            (p) => `
            <polygon points="${p.pointsStr}" fill="${escapeHtml(c.warna)}" fill-opacity="0.38" stroke="#e0f2fe" stroke-width="1.6" stroke-linejoin="round" />
            <circle cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="2.8" fill="#fef08a" />`
          )
          .join("");

        const primarySk = c.daftarIup?.[0]?.nomorSk || "-";
        const ownersText = (c.pemilik || [])
          .slice(0, 2)
          .map((p) => `${p.nama}${p.porsi != null ? ` (${nf.format(p.porsi)}%)` : ""}`)
          .join(" · ");
        const ownerLines = wrapSvgText(ownersText, 40).slice(0, 2);

        return `
        <g class="bp-card-hit" data-bp-company="${escapeHtml(c.id)}">
          <rect class="bp-card-bg" x="${cx}" y="${cy}" width="${cardW}" height="${cardH}" rx="8" fill="rgba(12, 42, 62, 0.78)" stroke="rgba(125, 211, 252, 0.36)" stroke-width="1.2" />
          <rect x="${cx}" y="${cy}" width="6" height="${cardH}" rx="3" fill="${escapeHtml(c.warna)}" />
          <text x="${cx + 14}" y="${cy + 20}" fill="#f0f9ff" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="700">${escapeHtml(truncate(c.nama, 30))}</text>
          <text x="${cx + 14}" y="${cy + 35}" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="9.2">${escapeHtml(c.kecamatan)} · ${formatHa(c.totalLuasHa)} ha</text>
          <rect x="${polyBoxX}" y="${polyBoxY}" width="${polyBoxW}" height="${polyBoxH}" rx="5" fill="#071722" stroke="rgba(125,211,252,0.22)" stroke-dasharray="3 3" />
          <text x="${polyBoxX + 6}" y="${polyBoxY + 12}" fill="rgba(125,211,252,0.65)" font-family="JetBrains Mono, monospace" font-size="7.5">U ↑ · SKETSA IUP (${(c.daftarIup || []).length} BLOK)</text>
          ${polysMarkup}
          <text x="${cx + 14}" y="${cy + 150}" fill="#93c5fd" font-family="JetBrains Mono, monospace" font-size="8.6">SK: ${escapeHtml(truncate(primarySk, 36))}</text>
          <line x1="${cx + 14}" y1="${cy + 158}" x2="${cx + cardW - 14}" y2="${cy + 158}" stroke="rgba(125,211,252,0.22)" />
          <text x="${cx + 14}" y="${cy + 172}" fill="#fde68a" font-family="Plus Jakarta Sans, sans-serif" font-size="8.6" font-weight="700">PEMILIK / PEMEGANG SAHAM:</text>
          ${ownerLines
            .map(
              (line, li) =>
                `<text x="${cx + 14}" y="${cy + 186 + li * 13}" fill="#e2e8f0" font-family="Plus Jakarta Sans, sans-serif" font-size="9">${escapeHtml(line)}</text>`
            )
            .join("")}
          <text x="${cx + cardW - 14}" y="${cy + cardH - 10}" text-anchor="end" fill="#5eead4" font-family="JetBrains Mono, monospace" font-size="7.8">Klik → Denah Detail</text>
        </g>`;
      })
      .join("");

    const totalHa = companies.reduce((s, c) => s + (Number(c.totalLuasHa) || 0), 0);

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" role="img" aria-label="Denah gambar sketsa IUP perusahaan nikel Kabupaten Morowali">
      <defs>
        <pattern id="bpGridPattern" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(125, 211, 252, 0.1)" stroke-width="0.7" />
        </pattern>
      </defs>
      <rect width="${totalW}" height="${totalH}" fill="#0a1c28" />
      <rect width="${totalW}" height="${totalH}" fill="url(#bpGridPattern)" />
      <rect x="12" y="12" width="${totalW - 24}" height="${totalH - 24}" rx="10" fill="none" stroke="rgba(125,211,252,0.4)" stroke-width="1.4" />
      <text x="${padX}" y="42" fill="#f0f9ff" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="800">DENAH GAMBAR SKETSA IUP NIKEL — KABUPATEN MOROWALI</text>
      <text x="${padX}" y="63" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="11">SULAWESI TENGAH · ${companies.length} PERUSAHAAN · TOTAL ${formatHa(totalHa)} HA · PEMILIK &amp; SK IUP TERINTEGRASI</text>
      <g transform="translate(${totalW - 88}, 30)">
        <circle cx="24" cy="24" r="21" fill="rgba(12,42,62,0.9)" stroke="#7dd3fc" stroke-width="1.2" />
        <polygon points="24,8 30,27 24,22 18,27" fill="#5eead4" />
        <text x="24" y="40" text-anchor="middle" fill="#e0f2fe" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">U</text>
      </g>
      <line x1="${padX}" y1="76" x2="${totalW - padX}" y2="76" stroke="rgba(125,211,252,0.35)" />
      ${companies.length ? cardsSvg : `<text x="${totalW / 2}" y="${headerH + 80}" text-anchor="middle" fill="#93c5fd" font-family="Plus Jakarta Sans, sans-serif" font-size="14">Tidak ada perusahaan sesuai filter aktif.</text>`}
      <line x1="${padX}" y1="${totalH - footerH}" x2="${totalW - padX}" y2="${totalH - footerH}" stroke="rgba(125,211,252,0.28)" />
      <text x="${padX}" y="${totalH - 22}" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="9">Catatan: Bentuk poligon merupakan sketsa ilustratif berbasis koordinat desa &amp; luas hektare publik (bukan batas kadastral resmi MOMI ESDM).</text>
      <text x="${totalW - padX}" y="${totalH - 22}" text-anchor="end" fill="#5eead4" font-family="JetBrains Mono, monospace" font-size="9">WebNikel Morowali · Rujukan Publik ESDM/MODI</text>
    </svg>`;
  }

  function renderCollectiveBlueprint() {
    const host = document.getElementById("collectiveBlueprintHost");
    if (!host) return;
    host.innerHTML = buildCollectiveBlueprintSvg(state.filtered);
  }

  // ---- Individual Company Blueprint Sheet SVG ----
  function buildCompanyBlueprintSvg(c) {
    const W = 900;
    const H = 430;
    const mapX = 28;
    const mapY = 82;
    const mapW = 500;
    const mapH = 290;

    const projected = projectMultiPolygonsToBox(c.daftarIup || [], mapX, mapY, mapW, mapH, 34);
    const polysSvg = projected
      .map(
        (p, idx) => `
      <polygon points="${p.pointsStr}" fill="${escapeHtml(c.warna)}" fill-opacity="0.4" stroke="#f0f9ff" stroke-width="2.4" stroke-linejoin="round" />
      <circle cx="${p.cx.toFixed(1)}" cy="${p.cy.toFixed(1)}" r="4.5" fill="#fde047" stroke="#0b1c29" stroke-width="1.2" />
      <rect x="${(p.cx - 58).toFixed(1)}" y="${(p.cy + 8).toFixed(1)}" width="116" height="28" rx="4" fill="rgba(7,23,34,0.88)" stroke="rgba(125,211,252,0.5)" stroke-width="0.9" />
      <text x="${p.cx.toFixed(1)}" y="${(p.cy + 20).toFixed(1)}" text-anchor="middle" fill="#f0f9ff" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="700">BLOK ${idx + 1} · ${formatHa(p.iup.luasHa)} ha</text>
      <text x="${p.cx.toFixed(1)}" y="${(p.cy + 31).toFixed(1)}" text-anchor="middle" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="7.3">${escapeHtml(truncate(p.iup.blok, 20))}</text>`
      )
      .join("");

    // Owner panel on right side inside blueprint
    const panelX = 550;
    const panelY = 82;
    const panelW = 322;
    const owners = c.pemilik || [];
    const ownerItems = owners
      .slice(0, 5)
      .map((p, idx) => {
        const oy = panelY + 138 + idx * 42;
        const barW = p.porsi != null ? Math.max(8, Math.round((p.porsi / 100) * (panelW - 30))) : 0;
        return `
        <text x="${panelX + 14}" y="${oy}" fill="#f8fafc" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" font-weight="700">${escapeHtml(truncate(p.nama, 36))}</text>
        ${p.porsi != null ? `<text x="${panelX + panelW - 14}" y="${oy}" text-anchor="end" fill="#5eead4" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">${nf.format(p.porsi)}%</text>` : ""}
        <text x="${panelX + 14}" y="${oy + 13}" fill="#94a3b8" font-family="Plus Jakarta Sans, sans-serif" font-size="8.6">${escapeHtml(truncate(p.peran || "-", 48))}</text>
        <rect x="${panelX + 14}" y="${oy + 18}" width="${panelW - 28}" height="5" rx="2.5" fill="rgba(125,211,252,0.16)" />
        ${barW ? `<rect x="${panelX + 14}" y="${oy + 18}" width="${barW}" height="5" rx="2.5" fill="${escapeHtml(c.warna)}" />` : ""}`;
      })
      .join("");

    const centerLat = (c.center?.[0] ?? -2.85).toFixed(4);
    const centerLng = (c.center?.[1] ?? 122.12).toFixed(4);
    const primarySk = c.daftarIup?.[0]?.nomorSk || "-";

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sketsa denah IUP ${escapeHtml(c.nama)}">
      <defs>
        <pattern id="indBpGrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(125,211,252,0.12)" stroke-width="0.7" />
        </pattern>
      </defs>
      <rect width="${W}" height="${H}" fill="#091a26" />
      <rect width="${W}" height="${H}" fill="url(#indBpGrid)" />
      <rect x="12" y="12" width="${W - 24}" height="${H - 24}" rx="8" fill="none" stroke="rgba(125,211,252,0.45)" stroke-width="1.5" />

      <!-- Title Block -->
      <rect x="28" y="24" width="6" height="42" rx="3" fill="${escapeHtml(c.warna)}" />
      <text x="44" y="42" fill="#f0f9ff" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="800">${escapeHtml(truncate(c.nama, 52))}</text>
      <text x="44" y="61" fill="#7dd3fc" font-family="JetBrains Mono, monospace" font-size="10.2">SKETSA DENAH IUP · ${escapeHtml(c.kecamatan)} · KAB. MOROWALI, SULTENG · ${formatHa(c.totalLuasHa)} HA</text>
      <g transform="translate(${W - 82}, 22)">
        <circle cx="22" cy="22" r="20" fill="rgba(12,42,62,0.9)" stroke="#7dd3fc" stroke-width="1.2" />
        <polygon points="22,7 27,25 22,20 17,25" fill="#5eead4" />
        <text x="22" y="37" text-anchor="middle" fill="#e0f2fe" font-family="JetBrains Mono, monospace" font-size="8" font-weight="700">U</text>
      </g>

      <!-- Map Frame -->
      <rect x="${mapX}" y="${mapY}" width="${mapW}" height="${mapH}" rx="6" fill="#06141e" stroke="rgba(125,211,252,0.4)" stroke-width="1.2" />
      <text x="${mapX + 12}" y="${mapY + 20}" fill="#93c5fd" font-family="JetBrains Mono, monospace" font-size="8.6">REF. KOORDINAT: ${centerLat}° LS, ${centerLng}° BT</text>
      <text x="${mapX + mapW - 12}" y="${mapY + 20}" text-anchor="end" fill="#fde68a" font-family="JetBrains Mono, monospace" font-size="8">SKETSA PROPORSI LUAS HA</text>
      ${polysSvg}
      <!-- Scale bar -->
      <g transform="translate(${mapX + 14}, ${mapY + mapH - 22})">
        <line x1="0" y1="6" x2="72" y2="6" stroke="#7dd3fc" stroke-width="2" />
        <line x1="0" y1="2" x2="0" y2="10" stroke="#7dd3fc" stroke-width="2" />
        <line x1="72" y1="2" x2="72" y2="10" stroke="#7dd3fc" stroke-width="2" />
        <text x="80" y="9" fill="#93c5fd" font-family="JetBrains Mono, monospace" font-size="8">Indikatif (non-kadastral)</text>
      </g>

      <!-- Metadata & Owner Panel -->
      <rect x="${panelX}" y="${panelY}" width="${panelW}" height="290" rx="6" fill="rgba(12,42,62,0.82)" stroke="rgba(125,211,252,0.35)" stroke-width="1.2" />
      <text x="${panelX + 14}" y="${panelY + 22}" fill="#5eead4" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="700">INFORMASI IZIN &amp; KONSESI</text>
      <text x="${panelX + 14}" y="${panelY + 40}" fill="#e2e8f0" font-family="JetBrains Mono, monospace" font-size="9">SK: ${escapeHtml(truncate(primarySk, 36))}</text>
      <text x="${panelX + 14}" y="${panelY + 56}" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="9.2">Tahap: ${escapeHtml(c.statusOperasi)}</text>
      <text x="${panelX + 14}" y="${panelY + 72}" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="9.2">Total Luas: ${formatHa(c.totalLuasHa)} ha (${(c.daftarIup || []).length} blok)</text>
      <text x="${panelX + 14}" y="${panelY + 88}" fill="#cbd5e1" font-family="Plus Jakarta Sans, sans-serif" font-size="9.2">Komoditas: ${escapeHtml(c.komoditas)}</text>
      <line x1="${panelX + 14}" y1="${panelY + 102}" x2="${panelX + panelW - 14}" y2="${panelY + 102}" stroke="rgba(125,211,252,0.28)" />
      <text x="${panelX + 14}" y="${panelY + 119}" fill="#fde68a" font-family="JetBrains Mono, monospace" font-size="9.3" font-weight="700">PEMILIK / PEMEGANG SAHAM</text>
      ${ownerItems}

      <!-- Footer -->
      <line x1="28" y1="${H - 42}" x2="${W - 28}" y2="${H - 42}" stroke="rgba(125,211,252,0.25)" />
      <text x="28" y="${H - 23}" fill="#94a3b8" font-family="JetBrains Mono, monospace" font-size="8.6">Sumber rujukan: ${escapeHtml(truncate((c.sumber || []).join(" · "), 78))}</text>
      <text x="${W - 28}" y="${H - 23}" text-anchor="end" fill="#5eead4" font-family="JetBrains Mono, monospace" font-size="8.6">WebNikel Morowali</text>
    </svg>`;
  }

  // ---- Analytics Charts ----
  function renderCharts() {
    const topHost = document.getElementById("topAreaChart");
    const kecHost = document.getElementById("kecamatanChart");
    if (topHost) {
      const sorted = [...state.filtered].sort((a, b) => (b.totalLuasHa || 0) - (a.totalLuasHa || 0)).slice(0, 8);
      const maxVal = sorted[0]?.totalLuasHa || 1;
      topHost.innerHTML = sorted.length
        ? sorted
            .map(
              (c) => `
          <button type="button" class="bar-row" data-focus-id="${escapeHtml(c.id)}">
            <span class="bar-label" title="${escapeHtml(c.nama)}">${escapeHtml(c.nama)}</span>
            <span class="bar-track"><span class="bar-fill" style="width:${Math.max(3, (c.totalLuasHa / maxVal) * 100).toFixed(1)}%;background:${escapeHtml(c.warna)}"></span></span>
            <span class="bar-val">${formatHa(c.totalLuasHa)} ha</span>
          </button>`
            )
            .join("")
        : `<p class="muted small-text">Tidak ada data untuk ditampilkan.</p>`;
    }

    if (kecHost) {
      const agg = new Map();
      for (const c of state.filtered) {
        const key = c.kecamatan || "Lainnya";
        const cur = agg.get(key) || { count: 0, ha: 0 };
        cur.count += 1;
        cur.ha += Number(c.totalLuasHa) || 0;
        agg.set(key, cur);
      }
      const rows = [...agg.entries()].sort((a, b) => b[1].ha - a[1].ha);
      const totalHa = rows.reduce((s, r) => s + r[1].ha, 0) || 1;

      kecHost.innerHTML = rows.length
        ? rows
            .map(
              ([name, info]) => `
          <div class="kec-item">
            <div class="kec-top">
              <span class="kec-name">${escapeHtml(name)}</span>
              <span class="kec-stats">${info.count} PT · ${formatHa(info.ha)} ha (${nf.format((info.ha / totalHa) * 100)}%)</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${Math.max(4, (info.ha / totalHa) * 100).toFixed(1)}%;background:#0F766E"></div>
            </div>
          </div>`
            )
            .join("")
        : `<p class="muted small-text">Tidak ada data kecamatan.</p>`;
    }
  }

  // ---- Directory Table & Cards ----
  function renderDirectory() {
    const tbody = document.getElementById("companyTableBody");
    const cardsHost = document.getElementById("cardsViewWrap");
    const empty = document.getElementById("emptyState");

    const hasItems = state.filtered.length > 0;
    empty.classList.toggle("hidden", hasItems);

    tbody.innerHTML = state.filtered
      .map((c) => {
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
          .slice(0, 3)
          .map(
            (p) =>
              `<li><strong>${escapeHtml(p.nama)}</strong>${p.porsi != null ? ` (${nf.format(p.porsi)}%)` : ""}</li>`
          )
          .join("");
        const extraOwners = (c.pemilik || []).length > 3 ? `<div class="co-sub">+${c.pemilik.length - 3} lainnya</div>` : "";

        return `
        <tr>
          <td>
            <div class="co-cell">
              <span class="co-dot" style="background:${escapeHtml(c.warna)}"></span>
              <div>
                <div class="co-name">${escapeHtml(c.nama)}</div>
                <div class="co-sub">${escapeHtml(c.subJudul || c.komoditas)}</div>
                <div style="margin-top:5px">
                  <span class="badge ${badgeClass(c.statusTag)}">${escapeHtml(badgeLabel(c.statusTag))}</span>
                </div>
              </div>
            </div>
          </td>
          <td>
            <strong>${escapeHtml(c.kecamatan)}</strong>
            <div class="co-sub">${escapeHtml(c.lokasiLengkap)}</div>
          </td>
          <td><div class="iup-pill-list">${iupsHtml}</div></td>
          <td class="num-col"><strong>${formatHa(c.totalLuasHa)}</strong></td>
          <td>
            <div class="owner-list-cell">
              <span class="badge ${c.kepemilikanPublik ? "badge-teal" : "badge-slate"}">${escapeHtml(c.labelKepemilikan || (c.kepemilikanPublik ? "Publik" : "Tertutup"))}</span>
              <ul>${ownersHtml}</ul>
              ${extraOwners}
            </div>
          </td>
          <td>
            <div class="action-stack">
              <button class="btn btn-sm btn-primary" type="button" data-open-detail="${escapeHtml(c.id)}">Denah IUP</button>
              <button class="btn btn-sm btn-ghost" type="button" data-focus-id="${escapeHtml(c.id)}">Lihat Peta</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    cardsHost.innerHTML = state.filtered
      .map((c) => {
        const primarySk = c.daftarIup?.[0]?.nomorSk || "-";
        const ownersSummary = (c.pemilik || [])
          .slice(0, 2)
          .map((p) => `${p.nama}${p.porsi != null ? ` (${nf.format(p.porsi)}%)` : ""}`)
          .join("; ");
        return `
        <article class="co-card">
          <div class="co-card-top">
            <div>
              <span class="badge ${badgeClass(c.statusTag)}">${escapeHtml(badgeLabel(c.statusTag))}</span>
              <h3 class="co-card-title" style="margin-top:6px">${escapeHtml(c.nama)}</h3>
              <div class="co-sub">${escapeHtml(c.kecamatan)}</div>
            </div>
            <div class="co-card-area">${formatHa(c.totalLuasHa)} ha</div>
          </div>
          <div class="iup-mini">
            <code>${escapeHtml(primarySk)}</code>
            <div>${(c.daftarIup || []).length} blok IUP · ${escapeHtml(c.komoditas)}</div>
          </div>
          <div class="small-text">
            <strong>Pemilik:</strong> ${escapeHtml(ownersSummary)}
          </div>
          <div class="co-card-footer">
            <button class="btn btn-sm btn-primary" type="button" data-open-detail="${escapeHtml(c.id)}">Sketsa Denah</button>
            <button class="btn btn-sm btn-ghost" type="button" data-focus-id="${escapeHtml(c.id)}">Peta</button>
            <a class="btn btn-sm btn-ghost" href="https://modi.esdm.go.id" target="_blank" rel="noopener">Cek MODI ↗</a>
          </div>
        </article>`;
      })
      .join("");
  }

  // ---- Sources Section ----
  function renderSources() {
    const host = document.getElementById("sourcesGrid");
    if (!host) return;
    host.innerHTML = (window.MOROWALI_META?.sumberResmi || [])
      .map(
        (s) => `
      <a class="source-card" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">
        <strong>${escapeHtml(s.nama)} ↗</strong>
        <span>${escapeHtml(s.desc)}</span>
        <code>${escapeHtml(s.url.replace("https://", ""))}</code>
      </a>`
      )
      .join("");
  }

  // ---- Detail Modal ----
  function openDetailModal(id) {
    const c = state.companies.find((x) => x.id === id);
    if (!c) return;

    const modal = document.getElementById("detailModal");
    const badge = document.getElementById("detailModalBadge");
    badge.className = `badge ${badgeClass(c.statusTag)}`;
    const baseLabel = badgeLabel(c.statusTag);
    const cncExtra = c.statusCnc && !c.statusCnc.toLowerCase().includes(baseLabel.toLowerCase()) ? ` · ${c.statusCnc}` : "";
    badge.textContent = `${baseLabel}${cncExtra}`;
    document.getElementById("detailModalTitle").textContent = c.nama;
    document.getElementById("detailModalSub").textContent = `${c.lokasiLengkap} · Kantor: ${c.kantorPusat || "-"}`;

    const svgMarkup = buildCompanyBlueprintSvg(c);
    const iupsHtml = (c.daftarIup || [])
      .map(
        (i, idx) => `
      <div class="iup-detail-card">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
          <strong>Blok ${idx + 1}: ${escapeHtml(i.blok)}</strong>
          <span class="badge badge-slate">${formatHa(i.luasHa)} ha</span>
        </div>
        <div class="sk-line">SK: ${escapeHtml(i.nomorSk)}</div>
        <div><strong>Kode/Ref:</strong> ${escapeHtml(i.kodeWiup || "-")}</div>
        <div><strong>Penerbit:</strong> ${escapeHtml(i.penerbit || "-")}</div>
        <div><strong>Masa Berlaku:</strong> ${escapeHtml(i.masaBerlaku || "-")}</div>
        <div><strong>Letak IUP:</strong> ${escapeHtml(i.letak || "-")}</div>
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
        <div class="muted small-text">${escapeHtml(p.peran || "-")}</div>
        ${
          p.porsi != null
            ? `<div class="owner-bar"><div class="owner-bar-fill" style="width:${Math.min(100, p.porsi)}%;background:${escapeHtml(c.warna)}"></div></div>`
            : ""
        }
      </div>`
      )
      .join("");

    document.getElementById("detailModalBody").innerHTML = `
      <div class="blueprint-sheet-box" id="detailBlueprintBox">${svgMarkup}</div>
      <div class="detail-actions">
        <button class="btn btn-secondary btn-sm" type="button" id="btnDownloadSingleSvg">Unduh Denah Gambar (SVG)</button>
        <button class="btn btn-primary btn-sm" type="button" id="btnDetailFocusMap">Fokus di Peta GIS</button>
        <a class="btn btn-ghost btn-sm" href="https://modi.esdm.go.id" target="_blank" rel="noopener">Verifikasi di MODI ESDM ↗</a>
        <a class="btn btn-ghost btn-sm" href="https://ahu.go.id" target="_blank" rel="noopener">Cek Akta di AHU ↗</a>
      </div>
      <div class="detail-grid">
        <div class="detail-box">
          <h4>Daftar IUP &amp; Letak (${(c.daftarIup || []).length} Blok)</h4>
          <div class="detail-list">${iupsHtml}</div>
        </div>
        <div class="detail-box">
          <h4>Pemilik / Pemegang Saham</h4>
          <div style="margin-bottom:8px">
            <span class="badge ${c.kepemilikanPublik ? "badge-teal" : "badge-slate"}">${escapeHtml(c.labelKepemilikan || "")}</span>
          </div>
          <div class="detail-list">${ownersHtml}</div>
          ${c.catatanManajemen ? `<p class="small-text muted" style="margin:10px 0 0">${escapeHtml(c.catatanManajemen)}</p>` : ""}
        </div>
        <div class="detail-box detail-box-full">
          <h4>Catatan Validitas &amp; Sumber Rujukan</h4>
          <p class="small-text" style="margin:0 0 8px">${escapeHtml(c.catatan || "-")}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${(c.sumber || []).map((s) => `<span class="badge badge-slate">${escapeHtml(s)}</span>`).join("")}
          </div>
        </div>
      </div>`;

    document.getElementById("btnDownloadSingleSvg").addEventListener("click", () => {
      downloadBlob(svgMarkup, `denah-iup-${c.id}.svg`, "image/svg+xml;charset=utf-8");
      showToast(`Denah SVG untuk ${c.nama} berhasil diunduh.`);
    });

    document.getElementById("btnDetailFocusMap").addEventListener("click", () => {
      closeModal("detailModal");
      focusCompanyOnMap(c.id);
    });

    modal.classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.add("hidden");
  }

  // ---- View Mode Switching ----
  function setMapMode(mode) {
    state.mapMode = mode;
    const isGeo = mode === "geo";
    document.getElementById("geoMapView").classList.toggle("hidden", !isGeo);
    document.getElementById("blueprintView").classList.toggle("hidden", isGeo);
    document.getElementById("tabGeoMap").classList.toggle("active", isGeo);
    document.getElementById("tabBlueprint").classList.toggle("active", !isGeo);
    document.getElementById("tabGeoMap").setAttribute("aria-selected", String(isGeo));
    document.getElementById("tabBlueprint").setAttribute("aria-selected", String(!isGeo));
    if (isGeo && map) {
      setTimeout(() => map.invalidateSize(), 60);
    } else {
      renderCollectiveBlueprint();
    }
  }

  function setDirView(view) {
    state.dirView = view;
    const isTable = view === "table";
    document.getElementById("tableViewWrap").classList.toggle("hidden", !isTable);
    document.getElementById("cardsViewWrap").classList.toggle("hidden", isTable);
    document.getElementById("btnViewTable").classList.toggle("active", isTable);
    document.getElementById("btnViewCards").classList.toggle("active", !isTable);
  }

  // ---- CSV Export ----
  function exportCsv() {
    const headers = [
      "Nama Perusahaan",
      "Kecamatan",
      "Lokasi Lengkap",
      "Jenis Izin",
      "Status",
      "Total Luas (Ha)",
      "Daftar SK IUP",
      "Pemilik / Pemegang Saham",
      "Sumber Rujukan"
    ];
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = state.filtered.map((c) => [
      c.nama,
      c.kecamatan,
      c.lokasiLengkap,
      c.jenisIzin,
      c.statusOperasi,
      c.totalLuasHa,
      (c.daftarIup || []).map((i) => `${i.nomorSk} (${i.luasHa} ha)`).join(" | "),
      (c.pemilik || []).map((p) => `${p.nama}${p.porsi != null ? ` ${p.porsi}%` : ""}`).join(" | "),
      (c.sumber || []).join(" | ")
    ]);
    const csv = "\uFEFF" + [headers.map(q).join(","), ...rows.map((r) => r.map(q).join(","))].join("\n");
    downloadBlob(csv, "data-perusahaan-nikel-morowali.csv", "text/csv;charset=utf-8");
    showToast(`Berhasil mengekspor ${state.filtered.length} perusahaan ke CSV.`);
  }

  // ---- Add Company Form ----
  function handleAddCompanySubmit(ev) {
    ev.preventDefault();
    const fd = new FormData(ev.target);
    const nama = String(fd.get("nama") || "").trim();
    const kecamatan = String(fd.get("kecamatan") || "Bahodopi");
    const desa = String(fd.get("desa") || "").trim();
    const nomorSk = String(fd.get("nomorSk") || "").trim();
    const luasHa = Number(fd.get("luasHa")) || 100;
    const statusTag = String(fd.get("statusTag") || "aktif");
    const masaBerlaku = String(fd.get("masaBerlaku") || "").trim() || "Verifikasi di MODI ESDM";
    const pemilikRaw = String(fd.get("pemilik") || "").trim();
    const catatan = String(fd.get("catatan") || "").trim() || "Data ditambahkan secara lokal oleh pengguna.";

    const anchor = KECAMATAN_ANCHORS[kecamatan] || [-2.85, 122.10];
    const jitterLat = (Math.random() - 0.5) * 0.04;
    const jitterLng = (Math.random() - 0.5) * 0.04;
    const cLat = anchor[0] + jitterLat;
    const cLng = anchor[1] + jitterLng;
    // Scale side length proportionally to sqrt(ha)
    const halfDeg = Math.max(0.008, Math.min(0.06, Math.sqrt(luasHa / 100) * 0.0045));

    const polygon = [
      [cLat + halfDeg, cLng - halfDeg],
      [cLat + halfDeg * 0.85, cLng + halfDeg * 1.1],
      [cLat - halfDeg * 0.9, cLng + halfDeg],
      [cLat - halfDeg, cLng - halfDeg * 0.85]
    ];

    const pemilik = pemilikRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((entry) => {
        const m = entry.match(/^(.*?)\s*\(([\d.,]+)\s*%\)$/);
        if (m) return { nama: m[1].trim(), porsi: parseFloat(m[2].replace(",", ".")), peran: "Pemegang Saham (input lokal)" };
        return { nama: entry, porsi: null, peran: "Pemilik / Pengurus (input lokal)" };
      });

    const id = `custom-${Date.now()}`;
    const warna = CUSTOM_PALETTE[state.companies.length % CUSTOM_PALETTE.length];

    const newCompany = {
      id,
      nama,
      subJudul: `Input Lokal · ${desa}`,
      singkatan: nama.slice(0, 4).toUpperCase(),
      warna,
      kecamatan,
      kecamatanList: [kecamatan],
      lokasiLengkap: `${desa}, Kec. ${kecamatan}, Kab. Morowali, Sulawesi Tengah`,
      kantorPusat: "Input lokal pengguna",
      komoditas: "Nikel",
      jenisIzin: statusTag === "iupk" ? "IUPK" : "IUP OP",
      statusOperasi: badgeLabel(statusTag),
      statusTag,
      statusCnc: "Perlu Verifikasi MODI ESDM",
      totalLuasHa: luasHa,
      center: [cLat, cLng],
      daftarIup: [
        {
          blok: `Blok ${desa}`,
          nomorSk,
          kodeWiup: "Input lokal",
          tahap: badgeLabel(statusTag),
          penerbit: "Verifikasi ESDM / DPMPTSP",
          luasHa,
          masaBerlaku,
          letak: `${desa}, Kec. ${kecamatan}, Kab. Morowali`,
          kawasan: "Sketsa lokasi indikatif",
          polygon
        }
      ],
      kepemilikanPublik: true,
      labelKepemilikan: "Input Lokal Pengguna",
      pemilik: pemilik.length ? pemilik : [{ nama: "Belum diisi", porsi: null, peran: "-" }],
      catatanManajemen: "Tersimpan secara lokal di browser Anda (localStorage).",
      catatan,
      sumber: ["Input Lokal Pengguna (verifikasi ke MODI ESDM)"],
      modiQuery: nama
    };

    const customList = loadCustomCompanies();
    customList.push(newCompany);
    saveCustomCompanies(customList);
    state.companies.push(newCompany);

    ev.target.reset();
    closeModal("addModal");
    applyFilters();
    showToast(`${nama} berhasil ditambahkan ke daftar & peta.`);
    focusCompanyOnMap(id);
  }

  // ---- Master Render ----
  function renderAll() {
    renderKpis();
    renderMapLayers();
    if (state.mapMode === "blueprint") renderCollectiveBlueprint();
    renderCharts();
    renderDirectory();
  }

  // ---- Event Wiring ----
  function bindEvents() {
    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      state.activeCompanyId = null;
      applyFilters();
    });

    document.getElementById("filterKecamatan").addEventListener("change", (e) => {
      state.kecamatan = e.target.value;
      state.activeCompanyId = null;
      applyFilters();
    });

    document.getElementById("filterStatus").addEventListener("change", (e) => {
      state.statusTag = e.target.value;
      state.activeCompanyId = null;
      applyFilters();
    });

    document.getElementById("filterOwnership").addEventListener("change", (e) => {
      state.ownership = e.target.value;
      state.activeCompanyId = null;
      applyFilters();
    });

    document.getElementById("btnResetFilters").addEventListener("click", () => {
      state.search = "";
      state.kecamatan = "";
      state.statusTag = "";
      state.ownership = "";
      state.activeCompanyId = null;
      document.getElementById("searchInput").value = "";
      document.getElementById("filterKecamatan").value = "";
      document.getElementById("filterStatus").value = "";
      document.getElementById("filterOwnership").value = "";
      applyFilters();
    });

    document.getElementById("tabGeoMap").addEventListener("click", () => setMapMode("geo"));
    document.getElementById("tabBlueprint").addEventListener("click", () => setMapMode("blueprint"));
    document.getElementById("btnViewTable").addEventListener("click", () => setDirView("table"));
    document.getElementById("btnViewCards").addEventListener("click", () => setDirView("cards"));

    document.querySelectorAll("[data-basemap]").forEach((btn) => {
      btn.addEventListener("click", () => switchBasemap(btn.dataset.basemap));
    });

    document.getElementById("toggleImip").addEventListener("change", (e) => {
      state.showImip = e.target.checked;
      renderLandmarks();
    });

    document.getElementById("btnFitBounds").addEventListener("click", fitAllFiltered);
    document.getElementById("btnExportCsv").addEventListener("click", exportCsv);

    document.getElementById("btnDownloadAllBlueprint").addEventListener("click", () => {
      const svg = buildCollectiveBlueprintSvg(state.filtered);
      downloadBlob(svg, "denah-sketsa-iup-nikel-morowali.svg", "image/svg+xml;charset=utf-8");
      showToast("Denah kolektif IUP (SVG) berhasil diunduh.");
    });

    // Sort buttons
    document.querySelectorAll(".sort-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.sort;
        if (state.sortKey === key) {
          state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
        } else {
          state.sortKey = key;
          state.sortDir = key === "totalLuasHa" ? "desc" : "asc";
        }
        document.querySelectorAll(".sort-btn").forEach((b) => b.classList.remove("active", "desc"));
        btn.classList.add("active");
        if (state.sortDir === "desc") btn.classList.add("desc");
        applyFilters();
      });
    });

    // Modals
    document.getElementById("btnAddCompany").addEventListener("click", () => {
      document.getElementById("addModal").classList.remove("hidden");
    });
    document.getElementById("btnCloseAdd").addEventListener("click", () => closeModal("addModal"));
    document.getElementById("btnCancelAdd").addEventListener("click", () => closeModal("addModal"));
    document.getElementById("btnCloseDetail").addEventListener("click", () => closeModal("detailModal"));
    document.getElementById("addCompanyForm").addEventListener("submit", handleAddCompanySubmit);

    // Close modals on backdrop click or Escape
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => {
        if (e.target === bd) bd.classList.add("hidden");
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal("detailModal");
        closeModal("addModal");
      }
    });

    // Delegated clicks for detail modal, map focus, and blueprint cards
    document.body.addEventListener("click", (e) => {
      const detailBtn = e.target.closest("[data-open-detail]");
      if (detailBtn) {
        openDetailModal(detailBtn.dataset.openDetail);
        return;
      }
      const focusBtn = e.target.closest("[data-focus-id]");
      if (focusBtn) {
        focusCompanyOnMap(focusBtn.dataset.focusId);
        return;
      }
      const bpCard = e.target.closest("[data-bp-company]");
      if (bpCard) {
        openDetailModal(bpCard.dataset.bpCompany);
      }
    });
  }

  // ---- Boot ----
  document.addEventListener("DOMContentLoaded", () => {
    initData();
    renderSources();
    initMap();
    bindEvents();
    applyFilters();
  });
})();
