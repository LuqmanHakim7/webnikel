/**
 * Portal GIS Pertambangan Multi-Komoditas — Sulawesi Tengah & Sulawesi Tenggara
 * Integrasi server-side resmi tanpa login:
 * - BIG One Map KSP: 413 Poligon WIUP (Grade A) + PPKH (Grade A) + WKP Panas Bumi (Terpisah)
 * - Geoportal ESDM: 30 Batas Kab/Kota KSP + Badan Geologi + Ditjen Migas (Grade A)
 * - Copernicus Data Space STAC + NASA GIBS + Google News RSS
 * - Cek Koordinat ketat berbasis geometri resmi Grade A (/api/check-coordinate)
 * - Penyimpanan observasi lintas perangkat di server (/api/observations) & login cookie HttpOnly (/api/auth-session)
 */

(function () {
  "use strict";

  const REF = window.PORTAL_REF || { REGIONS: [], PROVINCES: [], REGENCIES: [], COMMODITY_GROUPS: [], QUALITY_GRADES: {}, GLOSSARY: [] };
  const CURATED = window.PORTAL_CURATED || { permits: [], facilities: [], enforcements: [], observations: [] };

  const GROUP_MAP = Object.fromEntries(REF.COMMODITY_GROUPS.map((g) => [g.code, g]));
  const REGION_MAP = Object.fromEntries((REF.REGIONS || []).map((r) => [r.id || r.name, r]));
  const PROVINCE_MAP = Object.fromEntries((REF.PROVINCES || []).map((p) => [p.name, p]));
  const REGENCY_MAP = Object.fromEntries(REF.REGENCIES.map((r) => [r.name, r]));
  const DEFAULT_VIEW = { center: [-2.8351187, 122.1078075], zoom: 15 };
  const INDONESIA_VIEW = { center: [-2.2, 118.0], zoom: 5 };

  const STATE = {
    activeView: "dashboard",
    adminGeoJSON: null,
    esdmData: null,
    wiupSummary: null,
    wiupData: null,
    tableWiupRecords: null,
    statusData: null,
    syncData: null,
    newsData: null,
    authState: { authenticated: false, role: "publik", actorId: "publik" },
    serverObservations: [],
    obsStorageNotice: "",
    dirTab: "esdm",
    permTab: "official",
    dirPage: 1,
    permPage: 1,
    anaPage: 1,
    pageSize: 20,
    map: null,
    _pendingView: null,
    activeBasemap: "hybrid",
    inspectMode: false,
    obsPickMode: false,
    communityLandGeoJSON: null,
    detailRegistry: new Map(),
    _vpAbort: null,
    _tableAbort: null,
    _lastScopeKey: "",
    timeline: {
      year: 2026,
      sensor: "wayback",
      swipe: false,
      leftYear: 2014,
      rightYear: 2026,
      ratio: 0.5,
      playing: false,
      playTimer: null
    }
  };

  const $ = (id) => document.getElementById(id);

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(n) {
    if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
    return new Intl.NumberFormat("id-ID").format(Number(n));
  }

  function fmtWita(iso) {
    if (!iso) return "Belum tersedia";
    try {
      return (
        new Intl.DateTimeFormat("id-ID", {
          timeZone: "Asia/Makassar",
          dateStyle: "medium",
          timeStyle: "short"
        }).format(new Date(iso)) + " WITA"
      );
    } catch {
      return String(iso);
    }
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add("hidden"), 4000);
  }

  function getAllObservations() {
    return [...STATE.serverObservations, ...CURATED.observations];
  }

  function gradeBadge(grade) {
    const g = REF.QUALITY_GRADES[grade] || REF.QUALITY_GRADES.E;
    return `<span class="grade-pill grade-${esc(g.grade)}" title="${esc(g.desc)}">Grade ${esc(g.grade)} — ${esc(g.label)}</span>`;
  }

  function statusAksesBadge(st) {
    const map = {
      publik: ["Publik (Tanpa Login)", "badge-ok"],
      visualisasi_saja: ["Visualisasi Saja", "badge-info"],
      memerlukan_token: ["Memerlukan Token / Login", "badge-warn"],
      unduhan_manual: ["Unduhan Manual", "badge-warn"],
      gagal: ["Gagal / Error", "badge-err"]
    };
    const [label, cls] = map[st] || [st || "Tidak Diketahui", "badge-neutral"];
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  }

  function updateLabelBadge(lbl) {
    const map = {
      "PEMBARUAN BERKALA": "badge-info",
      "NEAR REAL-TIME": "badge-ok",
      "LIVE": "badge-ok",
      "TERBATAS / AUTENTIKASI": "badge-warn",
      "PORTAL WEB / MANUAL": "badge-warn",
      "UNDUHAN MANUAL": "badge-warn"
    };
    return `<span class="badge ${map[lbl] || "badge-neutral"}">${esc(lbl || "PEMBARUAN BERKALA")}</span>`;
  }

  function statusIzinBadge(s) {
    const map = {
      tercatat_aktif_pada_snapshot_ksp_2022: ["Tercatat Aktif (Snapshot KSP 2022)", "badge-ok"],
      masa_berlaku_terlampaui_pada_snapshot_ksp: ["Masa Berlaku Terlampaui (Snapshot KSP)", "badge-warn"],
      berlaku_terkurasi: ["Berlaku (Terkurasi)", "badge-ok"],
      berlaku: ["Berlaku", "badge-ok"],
      dicabut: ["Dicabut (BKPM/ESDM)", "badge-err"],
      tercatat_dengan_catatan_penindakan: ["Ada Catatan Penindakan", "badge-warn"],
      dalam_proses: ["Catatan / Proses", "badge-warn"]
    };
    const [label, cls] = map[s] || [s || "Tidak Tercatat", "badge-neutral"];
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  }

  function statusKegiatanLabel(s) {
    const map = {
      operasi_produksi: "Operasi Produksi",
      eksplorasi: "Eksplorasi / Prospeksi",
      konstruksi: "Konstruksi",
      pascatambang: "Pascatambang",
      tidak_beroperasi: "Tidak Beroperasi",
      tidak_diketahui: "Tidak Diketahui"
    };
    return map[s] || s || "Tidak Diketahui";
  }

  function triggerDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function csvCell(v) {
    const s = String(v ?? "").replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  }

  function renderProvenanceBlock(obj) {
    return `
      <div class="detail-box">
        <strong>Metadata Sumber &amp; Kualitas Wajib</strong>
        <dl class="detail-kv" style="margin-top:6px;">
          <dt>source_id</dt><dd class="mono">${esc(obj.source_id || "—")}</dd>
          <dt>source_url</dt><dd>${obj.source_url ? `<a href="${esc(obj.source_url)}" target="_blank" rel="noopener">${esc(obj.source_url)} ↗</a>` : "—"}</dd>
          <dt>source_updated_at</dt><dd class="mono">${esc(obj.source_updated_at || "Berkala instansi")}</dd>
          <dt>fetched_at</dt><dd class="mono">${esc(fmtWita(obj.fetched_at || obj.fetchedAt))}</dd>
          <dt>last_verified_at</dt><dd class="mono">${esc(obj.last_verified_at ? fmtWita(obj.last_verified_at) : "Belum diverifikasi")}</dd>
          <dt>CRS &amp; Geometri</dt><dd class="mono">${esc(obj.crs || "EPSG:4326")} • ${esc(obj.geometry_type || "—")}</dd>
          <dt>data_grade</dt><dd>${gradeBadge(obj.data_grade || obj.qualityGrade || "E")}</dd>
          <dt>verification_status</dt><dd class="mono">${esc(obj.verification_status || "—")}</dd>
        </dl>
      </div>`;
  }

  // ===========================================================================
  // NAVIGASI & PENCARIAN GLOBAL (8 TAB)
  // ===========================================================================
  const VALID_VIEWS = new Set(["dashboard", "map", "directory", "permits", "analytics", "quality", "news", "admin"]);

  function switchView(viewId) {
    const safeView = VALID_VIEWS.has(viewId) ? viewId : "dashboard";
    STATE.activeView = safeView;
    document.querySelectorAll(".view-section").forEach((s) => s.classList.remove("active"));
    $(`view-${safeView}`)?.classList.add("active");
    document.querySelectorAll(".nav-tab").forEach((t) => t.classList.toggle("active", t.dataset.view === safeView));

    if (safeView === "map") {
      ensureMainMap();
      setTimeout(() => STATE.map && STATE.map.invalidateSize(), 80);
    } else if (safeView === "directory" || safeView === "permits") {
      if (!STATE.tableWiupRecords) fetchNationalTableWiup();
    } else if (safeView === "news" && !STATE.newsData) {
      fetchLiveNews();
    } else if (safeView === "admin") {
      fetchAuthAndSync();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setupGlobalSearch() {
    const input = $("global-search");
    const box = $("global-search-results");
    if (!input || !box) return;

    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) {
        box.classList.add("hidden");
        return;
      }
      const hits = [];

      for (const r of REF.REGENCIES) {
        if (r.name.toLowerCase().includes(q) || r.province.toLowerCase().includes(q) || (r.region || "").toLowerCase().includes(q)) {
          hits.push({ type: "regency", title: r.name, sub: `${r.province} (${r.region || "NKRI"}) • BPS ${r.bpsCode}`, badge: "Wilayah", data: r });
          if (hits.length >= 6) break;
        }
      }
      const wiupPool = STATE.tableWiupRecords?.length ? STATE.tableWiupRecords : STATE.wiupData?.records || [];
      for (const w of wiupPool) {
        if (`${w.companyName} ${w.permitNumber} ${w.wiupCode || ""} ${w.commodity} ${w.rawCommodity || ""} ${w.regency} ${w.province}`.toLowerCase().includes(q)) {
          hits.push({ type: "wiup", title: w.companyName, sub: `WIUP Resmi • ${w.commodity} • ${w.regency}, ${w.province}`, badge: "WIUP Grade A", data: w });
          if (hits.length >= 11) break;
        }
      }
      for (const s of STATE.esdmData?.minerbaSites || []) {
        if (`${s.name} ${s.commodity} ${s.regency}`.toLowerCase().includes(q)) {
          hits.push({ type: "esdm", title: s.name, sub: `${s.commodity} • ${s.regency} • ESDM`, badge: "ESDM Grade A", data: s });
          if (hits.length >= 15) break;
        }
      }

      if (hits.length === 0) {
        box.innerHTML = '<div class="empty-state-sm">Tidak ditemukan hasil yang cocok.</div>';
      } else {
        box.innerHTML = hits
          .slice(0, 12)
          .map(
            (h, idx) => `
          <button type="button" class="search-hit" data-hit-idx="${idx}">
            <div><strong>${esc(h.title)}</strong><small>${esc(h.sub)}</small></div>
            <span class="badge badge-neutral">${esc(h.badge)}</span>
          </button>`
          )
          .join("");
        box.querySelectorAll(".search-hit").forEach((btn) => {
          btn.addEventListener("click", () => {
            const h = hits[Number(btn.dataset.hitIdx)];
            box.classList.add("hidden");
            input.value = "";
            if (h.type === "regency") {
              focusRegencyOnMap(h.data.province, h.data.name);
            } else if (h.type === "wiup") {
              switchView("map");
              $("lyr-wiup-official").checked = true;
              renderMapLayers();
              setTimeout(() => {
                if (h.data.center) mapSetView(h.data.center[0], h.data.center[1], 13);
                openDetailPanel(buildWiupOfficialDetail(h.data));
              }, 160);
            } else if (h.type === "esdm") {
              switchView("map");
              setTimeout(() => {
                mapSetView(h.data.lat, h.data.lng, 13);
                openDetailPanel(buildEsdmDetail(h.data));
              }, 160);
            }
          });
        });
      }
      box.classList.remove("hidden");
    });

    document.addEventListener("click", (ev) => {
      if (!box.contains(ev.target) && ev.target !== input) box.classList.add("hidden");
    });
  }

  function populateRegionSelect(selId, includeAll = true) {
    const sel = $(selId);
    if (!sel) return;
    const opts = includeAll ? ['<option value="all">Seluruh Indonesia (7 Pulau)</option>'] : [];
    for (const reg of REF.REGIONS) {
      const regKey = reg.id || reg.name;
      const cnt = REF.PROVINCES.filter((p) => p.region === regKey).length;
      opts.push(`<option value="${esc(regKey)}">${esc(reg.name)} (${cnt} Provinsi)</option>`);
    }
    sel.innerHTML = opts.join("");
  }

  function updateCascadingProvinces(regSelId, provSelId, kabSelId, includeAll = true) {
    const region = $(regSelId)?.value || "all";
    const provSel = $(provSelId);
    if (provSel) {
      const prev = provSel.value;
      const provs = region === "all" ? REF.PROVINCES : REF.PROVINCES.filter((p) => p.region === region);
      provSel.innerHTML =
        (includeAll ? `<option value="all">Semua (${provs.length} Provinsi)</option>` : "") +
        provs.map((p) => `<option value="${esc(p.name)}">${esc(p.name)} (${p.regencyCount} Kab/Kota)</option>`).join("");
      if (provs.some((p) => p.name === prev)) provSel.value = prev;
    }
    if (kabSelId) updateCascadingRegencies(regSelId, provSelId, kabSelId, includeAll);
  }

  function updateCascadingRegencies(regSelId, provSelId, kabSelId, includeAll = true) {
    const region = regSelId ? $(regSelId)?.value || "all" : "all";
    const prov = $(provSelId)?.value || "all";
    const regSel = $(kabSelId);
    if (!regSel) return;
    const prev = regSel.value;
    let list = REF.REGENCIES;
    if (prov !== "all") list = list.filter((r) => r.province === prov);
    else if (region !== "all") list = list.filter((r) => r.region === region);

    const head = includeAll ? `<option value="all">Semua (${list.length} Kab/Kota)</option>` : "";
    if (prov === "all" && list.length > 40) {
      // Group by province for easy browsing across 514 Kab/Kota
      const byProv = new Map();
      for (const r of list) {
        if (!byProv.has(r.province)) byProv.set(r.province, []);
        byProv.get(r.province).push(r);
      }
      const chunks = [head];
      for (const [pName, items] of byProv.entries()) {
        chunks.push(`<optgroup label="${esc(pName)} (${items.length})">`);
        for (const r of items) chunks.push(`<option value="${esc(r.name)}">${esc(r.name)} (${esc(r.bpsCode)})</option>`);
        chunks.push("</optgroup>");
      }
      regSel.innerHTML = chunks.join("");
    } else {
      regSel.innerHTML =
        head + list.map((r) => `<option value="${esc(r.name)}">${esc(r.name)} (${esc(r.bpsCode)})</option>`).join("");
    }
    if (list.some((r) => r.name === prev)) regSel.value = prev;
  }

  function populateReferenceSelects() {
    populateRegionSelect("f-region", true);
    updateCascadingProvinces("f-region", "f-province", "f-regency", true);

    populateRegionSelect("dir-region", true);
    updateCascadingProvinces("dir-region", "dir-province", "dir-regency", true);

    populateRegionSelect("perm-region", true);
    updateCascadingProvinces("perm-region", "perm-province", "perm-regency", true);

    populateRegionSelect("ana-region-filter", true);
    updateCascadingProvinces("ana-region-filter", "ana-prov-filter", null, true);

    // Observation drawer cascading select (default Sulawesi -> Sulawesi Tengah -> Kab. Morowali)
    populateRegionSelect("obs-region", false);
    if ($("obs-region")) $("obs-region").value = "Sulawesi";
    updateCascadingProvinces("obs-region", "obs-province", "obs-regency", false);
    if ($("obs-province")) {
      $("obs-province").value = "Sulawesi Tengah";
      updateCascadingRegencies("obs-region", "obs-province", "obs-regency", false);
    }
    if ($("obs-regency")) $("obs-regency").value = "Kab. Morowali";

    for (const id of ["f-group", "dir-group"]) {
      const sel = $(id);
      if (!sel) continue;
      const opts = ['<option value="all">Semua Kelompok Minerba (6 Kategori)</option>'];
      for (const g of REF.COMMODITY_GROUPS.filter((x) => x.isMinerba)) {
        opts.push(`<option value="${esc(g.code)}">${esc(g.name)}</option>`);
      }
      sel.innerHTML = opts.join("");
    }

    if ($("glossary-body")) {
      $("glossary-body").innerHTML = REF.GLOSSARY.map(
        (g) => `<div class="glossary-item"><strong>${esc(g.term)}</strong><span>${esc(g.desc)}</span></div>`
      ).join("");
    }
  }

  function updateDynamicFilters() {
    const grp = $("f-group")?.value || "all";
    const commSel = $("f-commodity");
    if (commSel) {
      const prev = commSel.value;
      const set = new Set();
      for (const w of STATE.wiupData?.records || []) if (grp === "all" || w.groupCode === grp) set.add(w.commodity);
      for (const s of STATE.esdmData?.minerbaSites || []) if (grp === "all" || s.groupCode === grp) set.add(s.commodity);
      const sorted = [...set].sort((a, b) => a.localeCompare(b));
      commSel.innerHTML = '<option value="all">Semua Komoditas</option>' + sorted.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
      if (sorted.includes(prev)) commSel.value = prev;
    }

    const compSel = $("f-company");
    if (compSel) {
      const prev = compSel.value;
      const names = [...new Set([...(STATE.wiupData?.records || []).map((w) => w.companyName), ...CURATED.permits.map((p) => p.companyName)])].sort((a, b) =>
        a.localeCompare(b)
      );
      compSel.innerHTML =
        '<option value="all">Semua Perusahaan</option>' +
        names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
      if (names.includes(prev)) compSel.value = prev;
    }
  }

  // ===========================================================================
  // PENGAMBILAN DATA DARI KONEKTOR BACKEND (POSTGIS BBOX + SUMMARY HEMAT EGRESS)
  // ===========================================================================
  async function fetchViewportWiup(bbox, zoom) {
    if (STATE._vpAbort) STATE._vpAbort.abort();
    const ac = new AbortController();
    STATE._vpAbort = ac;

    const params = new URLSearchParams({
      zoom: String(Math.round(zoom || 15)),
      limit: String(zoom < 9 ? 450 : 700)
    });
    if (bbox) {
      params.set("bbox", `${bbox.minLng},${bbox.minLat},${bbox.maxLng},${bbox.maxLat}`);
    }
    const region = $("f-region")?.value || "all";
    const province = $("f-province")?.value || "all";
    const regency = $("f-regency")?.value || "all";
    const group = $("f-group")?.value || "all";
    if (region !== "all") params.set("region", region);
    if (province !== "all") params.set("province", province);
    if (regency !== "all") params.set("regency", regency);
    if (group !== "all") params.set("group", group);

    try {
      const resp = await fetch(`/api/official-wiup?${params.toString()}`, { signal: ac.signal });
      const data = await resp.json();
      if (data?.ok) {
        STATE.wiupData = data;
        if ($("map-source-stamp")) {
          const modeTxt = data.simplified
            ? `PostGIS BBox • ST_SimplifyPreserveTopology (Z${Math.round(zoom)})`
            : `PostGIS BBox • Geometri Penuh (Z${Math.round(zoom)})`;
          $("map-source-stamp").textContent = `${modeTxt} • ${fmtNum(data.records?.length || 0)} WIUP di layar (Total NKRI: ${fmtNum(data.summary?.totalPolygons || 0)})`;
        }
        updateDynamicFilters();
        renderMapLayers();
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        // pertahankan layer terakhir di layar
      }
    }
  }

  async function fetchRegionalEsdmAndAdmin(region, province) {
    const scopeKey = province && province !== "all" ? `prov:${province}` : region && region !== "all" ? `reg:${region}` : "default:SultengSultra";
    if (STATE._lastScopeKey === scopeKey && STATE.esdmData) return;
    STATE._lastScopeKey = scopeKey;
    const qs = new URLSearchParams();
    if (province && province !== "all") qs.set("province", province);
    else if (region && region !== "all") qs.set("region", region);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";

    const [esdmRes, adminRes] = await Promise.allSettled([
      fetch(`/api/official-esdm${suffix}`).then((r) => r.json()),
      fetch(`/api/admin-boundaries${suffix}`).then((r) => r.json())
    ]);
    if (esdmRes.status === "fulfilled" && esdmRes.value?.ok) STATE.esdmData = esdmRes.value;
    if (adminRes.status === "fulfilled" && Array.isArray(adminRes.value?.features)) STATE.adminGeoJSON = adminRes.value;
    updateDynamicFilters();
    renderAdminLayer();
    renderMapLayers();
    renderDirectory();
    renderAnalytics();
  }

  async function fetchNationalTableWiup() {
    if (STATE._tableAbort) STATE._tableAbort.abort();
    const ac = new AbortController();
    STATE._tableAbort = ac;

    const isPerm = STATE.activeView === "permits";
    const region = $(isPerm ? "perm-region" : "dir-region")?.value || "all";
    const province = $(isPerm ? "perm-province" : "dir-province")?.value || "all";
    const regency = $(isPerm ? "perm-regency" : "dir-regency")?.value || "all";

    const qs = new URLSearchParams({ geometry: "0", limit: "1500" });
    if (region !== "all") qs.set("region", region);
    if (province !== "all") qs.set("province", province);
    if (regency !== "all") qs.set("regency", regency);

    try {
      const data = await fetch(`/api/official-wiup?${qs.toString()}`, { signal: ac.signal }).then((r) => r.json());
      if (data?.ok) {
        STATE.tableWiupRecords = data.records || [];
        renderDirectory();
        renderPermitsTable();
      }
    } catch {
      // ignore abort
    }
  }

  async function loadCoreBackendData(force = false) {
    const dot = $("header-sync-dot");
    const txt = $("header-sync-text");
    if (dot) dot.className = "sync-dot loading";
    if (txt) txt.textContent = "Memuat data PostGIS nasional...";

    const q = force ? "&refresh=1" : "";
    const [sumRes, wiupInitRes, esdmRes, statusRes, adminRes, obsRes, authRes, syncRes] = await Promise.allSettled([
      fetch("/api/official-wiup?summary=1").then((r) => r.json()),
      fetch(`/api/official-wiup?bbox=121.85,-3.10,122.35,-2.55&zoom=15&limit=500${q}`).then((r) => r.json()),
      fetch(`/api/official-esdm${force ? "?refresh=1" : ""}`).then((r) => r.json()),
      fetch("/api/live-status").then((r) => r.json()),
      fetch(`/api/admin-boundaries${force ? "?refresh=1" : ""}`).then((r) => r.json()),
      fetch("/api/observations").then((r) => r.json()),
      fetch("/api/auth-session", { credentials: "same-origin" }).then((r) => r.json()),
      fetch("/api/sync?auto=1", { credentials: "same-origin" }).then((r) => r.json())
    ]);

    if (sumRes.status === "fulfilled" && sumRes.value?.ok) STATE.wiupSummary = sumRes.value;
    if (wiupInitRes.status === "fulfilled" && wiupInitRes.value?.ok) STATE.wiupData = wiupInitRes.value;
    if (esdmRes.status === "fulfilled" && esdmRes.value?.ok) STATE.esdmData = esdmRes.value;
    if (statusRes.status === "fulfilled" && statusRes.value?.ok) STATE.statusData = statusRes.value;
    if (adminRes.status === "fulfilled" && Array.isArray(adminRes.value?.features)) STATE.adminGeoJSON = adminRes.value;
    if (obsRes.status === "fulfilled" && obsRes.value?.ok) {
      STATE.serverObservations = obsRes.value.items || [];
      STATE.obsStorageNotice = obsRes.value.storageNotice || "";
    }
    if (authRes.status === "fulfilled" && authRes.value?.ok) STATE.authState = authRes.value;
    if (syncRes.status === "fulfilled" && syncRes.value?.ok) {
      STATE.syncData = syncRes.value;
      if (syncRes.value.autoTriggered) {
        showToast("Sinkronisasi otomatis 1 jam memperbarui chunk wilayah di PostGIS.");
      }
    }

    updateHeaderStatus();
    updateDynamicFilters();
    renderDashboard();
    renderDirectory();
    renderPermitsTable();
    renderAnalytics();
    renderQualityView();
    renderObservationList();
    renderAdminView();
    updateCountdownTick();
    if (STATE.map) {
      renderAdminLayer();
      renderMapLayers();
    }
  }

  async function fetchServerObservations() {
    try {
      const r = await fetch("/api/observations");
      const j = await r.json();
      if (j?.ok) {
        STATE.serverObservations = j.items || [];
        STATE.obsStorageNotice = j.storageNotice || "";
        renderObservationList();
      }
    } catch {
      // keep existing
    }
  }

  function updateHeaderStatus() {
    const dot = $("header-sync-dot");
    const txt = $("header-sync-text");
    if (!dot || !txt) return;
    const wiupN = STATE.wiupSummary?.summary?.totalPolygons || STATE.wiupData?.summary?.totalPolygons || 0;
    const esdmN = STATE.esdmData?.summary?.totalMinerbaPointsGradeA || 0;

    if (wiupN > 0 || esdmN > 0) {
      const fallback = Boolean(STATE.wiupData?.isFallbackSnapshot || STATE.esdmData?.isFallbackSnapshot);
      dot.className = `sync-dot ${fallback ? "warn" : "ok"}`;
      txt.textContent = fallback
        ? `Snapshot: ${fmtNum(wiupN)} WIUP • 38 Prov`
        : `PostGIS NKRI: ${fmtNum(wiupN)} WIUP • 38 Prov`;
    } else {
      dot.className = "sync-dot err";
      txt.textContent = "Sumber resmi sedang terkendala";
    }
  }

  // ===========================================================================
  // VIEW 1: DASHBOARD (NASIONAL 38 PROVINSI / 514 KAB/KOTA)
  // ===========================================================================
  function computeGradeCounts() {
    const totalWiup = STATE.wiupSummary?.summary?.totalPolygons || STATE.wiupData?.summary?.totalPolygons || 0;
    const totalPpkh = STATE.statusData?.database?.persistedPpkhCount || STATE.wiupData?.ppkh?.count || 0;
    const wiupA = totalWiup + totalPpkh + (STATE.wiupData?.wkpEnergy?.count || 0);
    const esdmA =
      (STATE.esdmData?.summary?.totalMinerbaPointsGradeA || 0) +
      (STATE.esdmData?.summary?.totalEnergyGeothermalPointsGradeA || 0) +
      (STATE.esdmData?.summary?.totalEnergyMigasPolygonsGradeA || 0);
    const gradeA = wiupA + esdmA;
    const gradeB = 0;
    const gradeC = CURATED.facilities.length;
    const gradeD = CURATED.enforcements.length + getAllObservations().length;
    const gradeE = CURATED.permits.length;
    const total = gradeA + gradeB + gradeC + gradeD + gradeE;
    const verifiedAC = gradeA + gradeB + gradeC;
    const completenessPct = total > 0 ? ((verifiedAC / total) * 100).toFixed(1) : "0.0";
    return { A: gradeA, B: gradeB, C: gradeC, D: gradeD, E: gradeE, total, verifiedAC, completenessPct };
  }

  function renderDashboard() {
    const esdm = STATE.esdmData;
    const sum = STATE.wiupSummary || STATE.wiupData;
    const st = STATE.statusData;
    const grades = computeGradeCounts();
    const totalWiup = sum?.summary?.totalPolygons || 0;
    const syncedProvs = (sum?.regionSyncStatus || st?.regionSyncStatus || []).filter((r) => r.status === "success").length;
    const provsWithWiup = Object.keys(sum?.byProvince || {}).length;
    const regsWithWiup = Object.keys(sum?.byRegency || {}).length;

    const bannerSummary = $("dash-sync-summary");
    const staleBadge = $("dash-staleness-badge");
    if (bannerSummary && staleBadge) {
      const dbLabel = st?.database?.connected
        ? `${st.database.provider || "Supabase PostgreSQL"} (${st.database.postgisAvailable ? "PostGIS 3.3 Aktif" : "PostGIS Belum Aktif"})`
        : "Menghubungkan ke Supabase PostgreSQL + PostGIS...";
      bannerSummary.textContent =
        `Nasional NKRI: ${fmtNum(totalWiup)} poligon WIUP resmi BIG One Map (Grade A) tersebar di ${provsWithWiup} provinsi / ${regsWithWiup} kab/kota • Progres sinkronisasi chunked: ${syncedProvs}/38 provinsi • Diambil: ${fmtWita(st?.lastSyncIso || sum?.fetched_at)} • Database: ${dbLabel}.`;
      staleBadge.className = "badge badge-info";
      staleBadge.textContent = `${syncedProvs}/38 PROV TERSINKRON`;
    }

    $("kpi-esdm-minerba").textContent = esdm?.ok ? fmtNum(esdm.summary.totalMinerbaPointsGradeA) : "Belum tersedia";
    $("kpi-esdm-minerba-sub").textContent = esdm?.ok
      ? `${esdm.summary.distinctMinerbaCommodities} komoditas resmi (cakupan wilayah aktif) • Grade A`
      : "Menunggu respons Geoportal ESDM";

    $("kpi-regencies").textContent = `${REF.REGENCIES.length} Kab/Kota`;
    $("kpi-regencies-sub").textContent = `${REF.PROVINCES.length} Provinsi • 7 Pulau/Region (${regsWithWiup} kab/kota tercatat WIUP PostGIS)`;

    $("kpi-permits").textContent = totalWiup > 0 ? fmtNum(totalWiup) : "Belum tersedia";
    $("kpi-permits-sub").textContent = totalWiup > 0
      ? `${fmtNum(sum?.summary?.distinctCompanies || 0)} badan usaha di ${provsWithWiup} provinsi (snapshot KSP ${sum?.source_updated_at || "2022-06-28"})`
      : "Memuat ringkasan WIUP PostGIS nasional";

    $("kpi-completeness").textContent = `${grades.completenessPct}%`;
    $("kpi-completeness-sub").textContent = `${fmtNum(grades.verifiedAC)} fitur Grade A–C dari ${fmtNum(grades.total)} total objek`;

    const pbN = esdm?.summary?.totalEnergyGeothermalPointsGradeA || 0;
    const mgN = esdm?.summary?.totalEnergyMigasPolygonsGradeA || 0;
    const wkpN = STATE.wiupData?.wkpEnergy?.count || 0;
    $("kpi-energy").textContent = esdm?.ok || STATE.wiupData?.ok ? fmtNum(pbN + mgN + wkpN) : "—";
    $("kpi-energy-sub").textContent = `${pbN} titik Panas Bumi • ${wkpN} poligon WKP • ${mgN} poligon WK Migas`;

    if (st?.ok) {
      $("kpi-connectors").textContent = `${st.activeCount} / ${st.totalCount}`;
      $("kpi-connectors-sub").textContent = `${st.activeCount} publik/aktif • ${st.authRequiredCount} butuh token/manual • ${st.failedCount} gangguan`;
      $("kpi-conn-badge").className = `badge ${st.failedCount > 0 ? "badge-warn" : "badge-ok"}`;
      $("kpi-conn-badge").textContent = `${st.activeCount} Aktif`;
    }

    // Bar komoditas Minerba (Grade A: WIUP Nasional PostGIS + ESDM)
    const commHost = $("dash-commodity-bars");
    if (commHost) {
      const minerbaGroups = REF.COMMODITY_GROUPS.filter((g) => g.isMinerba);
      const maxVal = Math.max(1, ...minerbaGroups.map((g) => (sum?.byGroup?.[g.code] || 0) + (esdm?.byGroup?.[g.code]?.count || 0)));
      commHost.innerHTML = minerbaGroups
        .map((g) => {
          const esdmCnt = esdm?.byGroup?.[g.code]?.count || 0;
          const wiupCnt = sum?.byGroup?.[g.code] || 0;
          const pct = Math.round(((wiupCnt + esdmCnt) / maxVal) * 100);
          const lbl =
            esdmCnt > 0 || wiupCnt > 0
              ? `${fmtNum(wiupCnt)} poligon WIUP • ${fmtNum(esdmCnt)} titik ESDM`
              : "Belum ditemukan data resmi";
          return `
            <div class="bar-item" data-filter-group="${esc(g.code)}">
              <div class="bar-row"><span><strong>${esc(g.name)}</strong></span><span class="${esdmCnt + wiupCnt === 0 ? "text-muted" : ""}">${esc(lbl)}</span></div>
              <div class="bar-track"><div class="bar-fill" style="width:${esdmCnt + wiupCnt > 0 ? Math.max(4, pct) : 0}%;background:${g.color};"></div></div>
            </div>`;
        })
        .join("");
      commHost.querySelectorAll(".bar-item").forEach((el) => {
        el.addEventListener("click", () => {
          switchView("map");
          $("f-group").value = el.dataset.filterGroup;
          updateDynamicFilters();
          if (STATE.map) fetchViewportWiup(STATE.map.getBounds(), STATE.map.getZoom());
          renderMapLayers();
        });
      });
    }

    // Bar Grade A-E
    const gradeHost = $("dash-grade-bars");
    if (gradeHost) {
      const maxG = Math.max(1, grades.A, grades.B, grades.C, grades.D, grades.E);
      gradeHost.innerHTML = ["A", "B", "C", "D", "E"]
        .map((k) => {
          const info = REF.QUALITY_GRADES[k];
          const val = grades[k];
          const pct = Math.round((val / maxG) * 100);
          return `
            <div class="bar-item" data-grade-click="${k}">
              <div class="bar-row"><span><span class="grade-pill grade-${k}">Grade ${k}</span> ${esc(info.label)}</span><strong>${fmtNum(val)}</strong></div>
              <div class="bar-track"><div class="bar-fill" style="width:${val > 0 ? Math.max(3, pct) : 0}%;background:${info.color};"></div></div>
            </div>`;
        })
        .join("");
      gradeHost.querySelectorAll(".bar-item").forEach((el) => el.addEventListener("click", () => switchView("quality")));
    }

    // Top Regencies Nasional (PostGIS WIUP + ESDM)
    const regHost = $("dash-top-regencies");
    if (regHost) {
      const byRegWiup = sum?.byRegency || {};
      const byRegEsdm = esdm?.byRegency || {};
      const list = REF.REGENCIES
        .map((r) => ({
          region: r.region,
          province: r.province,
          regency: r.name,
          wiupCount: byRegWiup[r.name] || 0,
          minerbaCount: byRegEsdm[r.name]?.minerbaCount || 0
        }))
        .filter((x) => x.wiupCount > 0 || x.minerbaCount > 0)
        .sort((a, b) => b.wiupCount - a.wiupCount || b.minerbaCount - a.minerbaCount)
        .slice(0, 8);
      const maxR = Math.max(1, list[0] ? list[0].wiupCount + list[0].minerbaCount : 1);
      regHost.innerHTML = list.length
        ? list
            .map((r) => {
              const pct = Math.round(((r.wiupCount + r.minerbaCount) / maxR) * 100);
              return `
                <div class="bar-item" data-reg-region="${esc(r.region)}" data-reg-prov="${esc(r.province)}" data-reg-name="${esc(r.regency)}">
                  <div class="bar-row">
                    <span><strong>${esc(r.regency)}</strong> <small class="text-muted">(${esc(r.province)})</small></span>
                    <strong>${fmtNum(r.wiupCount)} WIUP • ${fmtNum(r.minerbaCount)} ESDM</strong>
                  </div>
                  <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, pct)}%;background:var(--primary);"></div></div>
                </div>`;
            })
            .join("")
        : '<div class="empty-state-sm">Memuat agregasi wilayah nasional dari PostGIS...</div>';
      regHost.querySelectorAll(".bar-item").forEach((el) => {
        el.addEventListener("click", () => focusRegencyOnMap(el.dataset.regProv, el.dataset.regName, el.dataset.regRegion));
      });
    }

    const connHost = $("dash-connector-summary");
    if (connHost && st?.services) {
      connHost.innerHTML = st.services
        .slice(0, 7)
        .map(
          (s) => `
        <div class="mini-row">
          <div><strong>${esc(s.nama)}</strong><small>${esc(s.jenisLayanan)} • ${esc(s.labelPembaruan)}</small></div>
          ${statusAksesBadge(s.statusAkses)}
        </div>`
        )
        .join("");
    }
  }

  // ===========================================================================
  // VIEW 2: PETA TAMBANG INTERAKTIF (DUAL-ENGINE GOOGLE MAPS HYBRID & ESRI HYBRID)
  // ===========================================================================
  function mapSetView(lat, lng, zoom) {
    if (STATE.map) {
      STATE.map.setView(lat, lng, zoom);
    } else {
      STATE._pendingView = { lat, lng, zoom };
    }
  }

  function syncBasemapButtons(typeKey) {
    STATE.activeBasemap = typeKey;
    document.querySelectorAll(".basemap-btn, .map-type-pill-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.basemap === typeKey);
    });
  }

  function registerDetailSpec(key, specBuilder) {
    STATE.detailRegistry.set(key, specBuilder);
    return key;
  }

  window.__openMapDetail = (key) => {
    const fn = STATE.detailRegistry.get(key);
    if (typeof fn === "function") openDetailPanel(fn());
  };

  function statusIzinTextPlain(st) {
    const map = {
      tercatat_aktif_pada_snapshot_ksp_2022: "Aktif (Snapshot KSP 2022)",
      masa_berlaku_terlampaui_pada_snapshot_ksp: "Masa Berlaku KSP Terlampaui (Cek MODI)",
      berlaku: "Berlaku",
      dicabut: "Dicabut",
      dalam_proses: "Dalam Proses / Perlu Verifikasi",
      tidak_diketahui: "Belum Tercatat"
    };
    return map[st] || st || "—";
  }

  function buildCommunityLandDetail(feat) {
    const p = feat?.properties || {};
    const name = p.nama || p.name || p.pemilik || p.owner || "Bidang Lahan Warga";
    return {
      title: name,
      badges: ['<span class="badge badge-ok">LAHAN WARGA (DATA LAYER TERPISAH)</span>', '<span class="badge badge-neutral">Non-Konsesi WIUP</span>'],
      html: `
        <div class="detail-box" style="background:#f0fdf4;border-color:#86efac;color:#14532d;">
          <strong>Pemisahan Layer Resmi:</strong> Bidang ini berada pada <em>Data Layer Lahan Warga</em> tersendiri (warna hijau transparan) dan <strong>tidak pernah digabungkan</strong> ke dalam poligon konsesi resmi WIUP pemerintah.
        </div>
        <dl class="detail-kv">
          <dt>Nama / Pemilik</dt><dd><strong>${esc(name)}</strong></dd>
          <dt>Nomor Bidang / SKT</dt><dd class="mono">${esc(p.nomor || p.skt || p.nib || p.id || "Sesuai berkas unggahan")}</dd>
          <dt>Penggunaan Lahan</dt><dd>${esc(p.penggunaan || p.komoditas || p.jenis || "Lahan Masyarakat / Pertanian / Pemukiman")}</dd>
          <dt>Luas (bila tercatat)</dt><dd>${p.luas_ha || p.luas ? `${esc(p.luas_ha || p.luas)} ha` : "Hitung sesuai dokumen bidang"}</dd>
          <dt>Keterangan</dt><dd>${esc(p.keterangan || p.catatan || "Diunggah pengguna sebagai layer pembanding lokal.")}</dd>
        </dl>`
    };
  }

  function parseYearFromIso(isoStr) {
    const m = String(isoStr || "").match(/(19|20)\d{2}/);
    return m ? Number(m[0]) : null;
  }

  function computeWiupTemporalAudit(w, sliderYear) {
    const ptColor = window.GISMapEngine.getCompanyColor(w.companyName || w.id);
    const permitYear = parseYearFromIso(w.validFrom);
    const expiryYear = parseYearFromIso(w.validUntil);
    const notYetIssuedAtYear = Boolean(permitYear && sliderYear < permitYear);
    const expiredAtYear = Boolean(expiryYear && sliderYear > expiryYear);

    let statusAtSliderYear = `Berlaku pada tahun ${sliderYear}`;
    if (notYetIssuedAtYear) {
      statusAtSliderYear = `Belum terbit pada tahun ${sliderYear} (SK tercatat terbit ${permitYear})`;
    } else if (expiredAtYear) {
      statusAtSliderYear = `Masa berlaku KSP terlampaui pada ${sliderYear} (berakhir ${expiryYear} — cek perpanjangan MODI)`;
    } else if (!permitYear) {
      statusAtSliderYear = `Tanggal SK tidak tercatat pada snapshot KSP`;
    }

    let auditClass = "sesuai";
    let clearingYear = null;
    let clearingYearText = "Belum terdeteksi bukaan signifikan";
    let jumpYear = permitYear ? Math.max(2010, permitYear) : 2026;
    let jumpLabel = `Lihat Citra Tahun ${jumpYear}`;

    if (w.status_kegiatan === "eksplorasi") {
      auditClass = "izin_belum_bukaan";
      clearingYear = null;
      clearingYearText = "Belum ada indikasi bukaan produksi (Tahap Eksplorasi)";
      jumpYear = permitYear ? Math.max(2014, permitYear) : 2024;
      jumpLabel = `Tinjau Citra Tahun Izin (${jumpYear})`;
    } else if (permitYear && permitYear >= 2021 && w.status_kegiatan === "operasi_produksi") {
      // SK KSP terbit 2021–2022 pada koridor operasi produksi aktif: tandai indikatif untuk cek apakah bukaan mendahului SK / merupakan SK perpanjangan
      auditClass = "mendahului_izin";
      clearingYear = Math.max(2014, permitYear - 3);
      clearingYearText = `Indikasi koridor terbuka ≤ ${clearingYear} (sebelum SK KSP ${permitYear} — cek riwayat SK awal/perpanjangan di MODI)`;
      jumpYear = clearingYear;
      jumpLabel = `Lihat di Tahun Bukaan (${clearingYear})`;
    } else {
      auditClass = "sesuai";
      clearingYear = permitYear ? Math.min(2026, Math.max(2014, permitYear)) : 2016;
      clearingYearText = `${clearingYear} (Sesuai / pasca terbit SK ${permitYear || "—"} — verifikasi via Time Slider)`;
      jumpYear = clearingYear;
      jumpLabel = `Lihat di Tahun Bukaan (${clearingYear})`;
    }

    return {
      record: w,
      ptColor,
      permitYear,
      expiryYear,
      notYetIssuedAtYear,
      expiredAtYear,
      statusAtSliderYear,
      auditClass,
      clearingYear,
      clearingYearText,
      jumpYear,
      jumpLabel
    };
  }

  function applyTimelineToMap() {
    const tl = STATE.timeline;
    if ($("time-year-badge")) $("time-year-badge").textContent = tl.swipe ? `${tl.leftYear}⇄${tl.rightYear}` : String(tl.year);
    if ($("time-slider-year")) $("time-slider-year").value = String(tl.year);
    if ($("swipe-year-left")) $("swipe-year-left").value = String(tl.leftYear);
    if ($("swipe-year-right")) $("swipe-year-right").value = String(tl.rightYear);
    if ($("swipe-pill-left")) $("swipe-pill-left").textContent = String(tl.leftYear);
    if ($("swipe-pill-right")) $("swipe-pill-right").textContent = String(tl.rightYear);
    if ($("btn-time-swipe")) $("btn-time-swipe").setAttribute("aria-pressed", String(tl.swipe));
    $("time-single-controls")?.classList.toggle("hidden", tl.swipe);
    $("time-swipe-controls")?.classList.toggle("hidden", !tl.swipe);
    $("map-swipe-divider")?.classList.toggle("hidden", !tl.swipe || STATE.activeBasemap === "roadmap");

    if (STATE.map) {
      STATE.map.setTimelineState({
        year: tl.year,
        sensor: tl.sensor,
        swipe: tl.swipe,
        leftYear: tl.leftYear,
        rightYear: tl.rightYear
      });
      STATE.map.setSwipeRatio(tl.ratio);
    }
    renderMapLayers();
  }

  function setSwipePositionRatio(ratio) {
    const r = Math.min(0.95, Math.max(0.05, Number(ratio) || 0.5));
    STATE.timeline.ratio = r;
    const pct = Math.round(r * 100);
    if ($("map-swipe-divider")) $("map-swipe-divider").style.left = `${pct}%`;
    if ($("swipe-divider-range")) $("swipe-divider-range").value = String(pct);
    STATE.map?.setSwipeRatio(r);
  }

  window.__jumpToClearingYear = (targetYear, compareYear) => {
    const yr = Math.min(2026, Math.max(2010, Number(targetYear) || 2016));
    if (STATE.activeBasemap === "roadmap") {
      STATE.map?.setMapType("hybrid");
      syncBasemapButtons("hybrid");
    }
    if (STATE.timeline.swipe) {
      STATE.timeline.leftYear = yr;
      STATE.timeline.rightYear = Math.min(2026, Math.max(yr, Number(compareYear) || 2026));
    } else {
      STATE.timeline.year = yr;
    }
    applyTimelineToMap();
    const desc = window.GISMapEngine.getImageryDescriptor(yr, STATE.timeline.sensor);
    showToast(`Time Slider digeser ke tahun ${yr} (${desc.provider} • ${desc.resolution}).`);
  };

  function ensureMainMap() {
    if (STATE.map) return Promise.resolve(STATE.map);

    const callbacks = {
      isInspectMode: () => STATE.inspectMode || STATE.obsPickMode,
      onMouseMove: (lat, lng) => {
        if ($("map-cursor-coords")) {
          const z = STATE.map ? Math.round(STATE.map.getZoom()) : DEFAULT_VIEW.zoom;
          $("map-cursor-coords").textContent = `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)} • Zoom ${z} • EPSG:4326 (WGS84)`;
        }
      },
      onMapClick: (lat, lng) => {
        if (STATE.obsPickMode) {
          STATE.obsPickMode = false;
          if ($("obs-pick-map-btn")) $("obs-pick-map-btn").setAttribute("aria-pressed", "false");
          if ($("obs-lat")) $("obs-lat").value = lat.toFixed(6);
          if ($("obs-lng")) $("obs-lng").value = lng.toFixed(6);
          STATE.map?.setInspectPin(lat, lng);
          // Auto-pilih kab/kota terdekat dari 514 Kab/Kota
          let bestReg = null, bestD = Infinity;
          for (const r of REF.REGENCIES) {
            const d = (r.lat - lat) ** 2 + (r.lng - lng) ** 2;
            if (d < bestD) { bestD = d; bestReg = r; }
          }
          if (bestReg && $("obs-region")) {
            $("obs-region").value = bestReg.region;
            updateCascadingProvinces("obs-region", "obs-province", "obs-regency", false);
            $("obs-province").value = bestReg.province;
            updateCascadingRegencies("obs-region", "obs-province", "obs-regency", false);
            $("obs-regency").value = bestReg.name;
          }
          $("map-obs-drawer")?.classList.remove("hidden");
          showToast(`Koordinat observasi diisi: ${lat.toFixed(5)}, ${lng.toFixed(5)} (${bestReg?.name || ""})`);
          return;
        }
        if (STATE.inspectMode) inspectCoordinate(lat, lng);
      },
      onViewportChange: ({ bbox, zoom }) => {
        fetchViewportWiup(bbox, zoom);
      },
      onImageryChange: (info) => {
        if ($("time-source-badge") && info?.badge) {
          $("time-source-badge").textContent = info.badge;
        }
        $("map-swipe-divider")?.classList.toggle("hidden", !STATE.timeline.swipe || info?.mode === "roadmap");
      }
    };

    STATE.map = window.GISMapEngine.createLeafletHybridAdapter("main-map", callbacks);
    syncBasemapButtons("hybrid");
    updateMapEngineStatus();
    if (STATE._pendingView) {
      const pv = STATE._pendingView;
      STATE._pendingView = null;
      STATE.map.setView(pv.lat, pv.lng, pv.zoom);
    }
    setTimeout(() => {
      if (STATE.map) {
        STATE.map.invalidateSize();
        fetchViewportWiup(STATE.map.getBounds(), STATE.map.getZoom());
      }
    }, 140);
    requestAnimationFrame(() => {
      renderAdminLayer();
      renderMapLayers();
    });
    return Promise.resolve(STATE.map);
  }

  function updateMapEngineStatus() {
    if (!STATE.map) return;
    if ($("map-source-stamp")) {
      $("map-source-stamp").textContent = "PostGIS BBox • Leaflet Hybrid (Esri Imagery + Label Jalan/Desa) • 38 Provinsi";
    }
  }

  function renderAdminLayer() {
    if (!STATE.map) return;
    const visible = Boolean($("lyr-admin")?.checked);
    const selRegion = $("f-region")?.value || "all";
    const selProv = $("f-province")?.value || "all";
    const selReg = $("f-regency")?.value || "all";
    const feats = (STATE.adminGeoJSON?.features || []).filter((feat) => {
      if (selRegion !== "all" && feat.properties.region && feat.properties.region !== selRegion) return false;
      if (selProv !== "all" && feat.properties.province !== selProv) return false;
      if (selReg !== "all" && feat.properties.regency !== selReg) return false;
      return true;
    });
    STATE.map.setAdminFeatures(feats, visible, selReg !== "all" ? selReg : null);
  }

  function getMapFilters() {
    return {
      search: ($("f-map-search")?.value || "").trim().toLowerCase(),
      region: $("f-region")?.value || "all",
      province: $("f-province")?.value || "all",
      regency: $("f-regency")?.value || "all",
      group: $("f-group")?.value || "all",
      commodity: $("f-commodity")?.value || "all",
      company: $("f-company")?.value || "all",
      permitType: $("f-permit-type")?.value || "all",
      permitStatus: $("f-permit-status")?.value || "all",
      activityStatus: $("f-activity-status")?.value || "all",
      grade: $("f-grade")?.value || "all",
      auditSesuai: $("flt-audit-sesuai") ? $("flt-audit-sesuai").checked : true,
      auditMendahului: $("flt-audit-mendahului") ? $("flt-audit-mendahului").checked : true,
      auditTanpaIzin: $("flt-audit-tanpa-izin") ? $("flt-audit-tanpa-izin").checked : true,
      auditBelumBukaan: $("flt-audit-belum-bukaan") ? $("flt-audit-belum-bukaan").checked : true
    };
  }

  let _renderFrameId = null;
  function renderMapLayers() {
    if (!STATE.map) return;
    if (_renderFrameId) cancelAnimationFrame(_renderFrameId);
    _renderFrameId = requestAnimationFrame(renderMapLayersNow);
  }

  function renderMapLayersNow() {
    _renderFrameId = null;
    if (!STATE.map) return;
    const f = getMapFilters();
    const activeYear = STATE.timeline.swipe ? STATE.timeline.rightYear : STATE.timeline.year;

    const showWiup = Boolean($("lyr-wiup-official")?.checked);
    const showPpkh = Boolean($("lyr-ppkh-official")?.checked);
    const showCommunity = Boolean($("lyr-community-land")?.checked);
    const showEsdm = Boolean($("lyr-esdm-minerba")?.checked);
    const showFac = Boolean($("lyr-facilities")?.checked);
    const showEnf = Boolean($("lyr-enforcement")?.checked);
    const showObs = Boolean($("lyr-observations")?.checked);
    const showEnergy = Boolean($("lyr-energy")?.checked);
    const showGradeE = Boolean($("lyr-grade-e")?.checked);

    $("map-grade-e-banner")?.classList.toggle("hidden", !showGradeE);
    $("map-energy-banner")?.classList.toggle("hidden", !showEnergy);

    STATE.detailRegistry.clear();
    let visibleCount = 0;

    // 1. POLIGON RESMI WIUP — WARNA UNIK PER PT + ARSIRAN DIAGONAL SVG + LABEL PT CENTROID + SINKRONISASI TIME SLIDER
    const auditCounts = { sesuai: 0, mendahului_izin: 0, tanpa_izin: 0, izin_belum_bukaan: 0 };
    let activeAtYearCnt = 0;
    let unissuedAtYearCnt = 0;
    let expiredAtYearCnt = 0;
    const wiupRenderItems = [];
    const ptLegendMap = new Map();

    if (showWiup && (f.grade === "all" || f.grade === "A") && f.permitType !== "POTENSI_ESDM") {
      for (const w of STATE.wiupData?.records || []) {
        if (f.region !== "all" && w.region && w.region !== f.region) continue;
        if (f.province !== "all" && w.province !== f.province) continue;
        if (f.regency !== "all" && w.regency !== f.regency) continue;
        if (f.group !== "all" && w.groupCode !== f.group) continue;
        if (f.commodity !== "all" && w.commodity !== f.commodity) continue;
        if (f.company !== "all" && w.companyName !== f.company) continue;
        if (f.permitType !== "all" && !w.permitType.toUpperCase().includes(f.permitType)) continue;
        if (f.activityStatus !== "all" && w.status_kegiatan !== f.activityStatus) continue;
        if (f.permitStatus === "berlaku" && !w.status_izin.includes("aktif")) continue;
        if (f.permitStatus === "dicabut" && !w.status_izin.includes("dicabut")) continue;
        if (f.search && !`${w.companyName} ${w.permitNumber} ${w.wiupCode || ""} ${w.commodity} ${w.rawCommodity || ""} ${w.regency}`.toLowerCase().includes(f.search)) continue;

        const audited = computeWiupTemporalAudit(w, activeYear);
        auditCounts[audited.auditClass]++;

        if (audited.notYetIssuedAtYear) unissuedAtYearCnt++;
        else if (audited.expiredAtYear) expiredAtYearCnt++;
        else activeAtYearCnt++;

        // Filter berdasarkan 4 centang klasifikasi audit
        if (audited.auditClass === "sesuai" && !f.auditSesuai) continue;
        if (audited.auditClass === "mendahului_izin" && !f.auditMendahului) continue;
        if (audited.auditClass === "izin_belum_bukaan" && !f.auditBelumBukaan) continue;

        wiupRenderItems.push(audited);
        if (!ptLegendMap.has(w.companyName) && ptLegendMap.size < 14) {
          ptLegendMap.set(w.companyName, audited.ptColor.stroke);
        }
      }
    }

    STATE.map.setWiupFeatures(wiupRenderItems, (item) => {
      const w = item.record;
      const detailKey = registerDetailSpec(`wiup:${w.id}`, () => buildWiupOfficialDetail(w));
      return {
        companyName: w.companyName,
        ptColorHex: item.ptColor.stroke,
        permitNumber: w.permitNumber,
        commodity: `${w.commodity} (${w.permitType})`,
        permitStatusLabel: statusIzinTextPlain(w.status_izin),
        auditClass: item.auditClass,
        gradeLabel: "Grade A",
        gradeFull: "Grade A — Resmi BIG One Map / ESDM",
        extraLabel: "Wilayah & Luas",
        extraValue: `${w.regency} • ${w.officialAreaHa ? `${fmtNum(w.officialAreaHa)} ha` : "—"}`,
        auditSummary: {
          permitYearText: item.permitYear ? `${item.permitYear} (${w.validFrom})` : "Tidak tercatat",
          clearingYearText: item.clearingYearText,
          sliderYear: activeYear,
          statusAtSliderYear: item.statusAtSliderYear,
          jumpYear: item.jumpYear,
          compareYear: 2026,
          jumpLabel: item.jumpLabel
        },
        detailKey
      };
    });
    visibleCount += wiupRenderItems.length;

    // 1B. KELAS 3: INDIKASI BUKAAN TANPA IZIN IUP (NON-WIUP) — MERAH PUTUS-PUTUS (6 4) + CROSS-HATCH MERAH
    const nonWiupZones = [];
    if (f.grade === "all" || f.grade === "D") {
      const allNonWiup = [
        ...CURATED.enforcements.map((z) => ({
          id: z.id,
          title: z.title,
          province: z.province,
          regency: z.regency,
          commodity: z.commodity,
          permitNumber: "Non-WIUP / Rilis Pengawasan",
          detectedYear: z.detectedYear || 2025,
          lat: z.lat,
          lng: z.lng,
          polygon: z.polygon,
          areaHa: z.reportedAreaHa,
          sourceRef: z.sourceName,
          raw: z,
          kind: "enforcement"
        })),
        ...getAllObservations().map((o) => ({
          id: o.id,
          title: o.title,
          province: o.province,
          regency: o.regency,
          commodity: o.commodity || "Observasi Tutupan Lahan",
          permitNumber: "Belum cocok WIUP resmi",
          detectedYear: o.detectedYear || parseYearFromIso(o.created_at) || 2025,
          lat: o.lat,
          lng: o.lng,
          polygon: o.polygon || null,
          areaHa: o.reportedAreaHa || null,
          sourceRef: o.satelliteSource || "Observasi Citra Satelit",
          raw: o,
          kind: "observation"
        }))
      ];
      for (const z of allNonWiup) {
        if (f.province !== "all" && z.province !== f.province) continue;
        if (f.regency !== "all" && z.regency !== f.regency) continue;
        if (f.search && !`${z.title} ${z.commodity} ${z.regency}`.toLowerCase().includes(f.search)) continue;
        auditCounts.tanpa_izin++;
        if (f.auditTanpaIzin) nonWiupZones.push(z);
      }
    }
    STATE.map.setNonWiupAuditZones(nonWiupZones, (z) => {
      const detailKey = registerDetailSpec(
        `nonwiup:${z.id}`,
        () => (z.kind === "enforcement" ? buildEnforcementDetail(z.raw) : buildObservationDetail(z.raw))
      );
      return {
        companyName: z.title,
        ptColorHex: "#dc2626",
        permitNumber: z.permitNumber,
        commodity: z.commodity,
        permitStatusLabel: "Tidak ditemukan dalam poligon WIUP resmi publik",
        auditClass: "tanpa_izin",
        gradeLabel: "Grade D",
        gradeFull: "Grade D — Rilis Penindakan / Observasi Satelit",
        extraLabel: "Wilayah & Sumber",
        extraValue: `${z.regency} • ${z.sourceRef}`,
        auditSummary: {
          permitYearText: "Tidak ada SK WIUP cocok",
          clearingYearText: `${z.detectedYear} (${z.sourceRef})`,
          sliderYear: activeYear,
          statusAtSliderYear: `Indikasi zona pantauan / penindakan Non-WIUP (tahun acuan ${z.detectedYear})`,
          jumpYear: z.detectedYear,
          compareYear: 2026,
          jumpLabel: `Lihat di Tahun Bukaan (${z.detectedYear})`
        },
        detailKey
      };
    });
    visibleCount += nonWiupZones.length;

    // Perbarui penghitung 4 kelas audit, ringkasan temporal Time Slider, & Legenda Warna PT
    if ($("cnt-audit-sesuai")) $("cnt-audit-sesuai").textContent = fmtNum(auditCounts.sesuai);
    if ($("cnt-audit-mendahului")) $("cnt-audit-mendahului").textContent = fmtNum(auditCounts.mendahului_izin);
    if ($("cnt-audit-tanpa-izin")) $("cnt-audit-tanpa-izin").textContent = fmtNum(auditCounts.tanpa_izin);
    if ($("cnt-audit-belum-bukaan")) $("cnt-audit-belum-bukaan").textContent = fmtNum(auditCounts.izin_belum_bukaan);

    if ($("time-permit-summary")) {
      $("time-permit-summary").innerHTML = `<span><strong>Sinkronisasi Izin Tahun ${activeYear}:</strong> ${fmtNum(activeAtYearCnt)} WIUP Berlaku • ${fmtNum(unissuedAtYearCnt)} Belum Terbit • ${fmtNum(expiredAtYearCnt)} Terlampaui KSP</span><span>Label PT otomatis muncul pada Zoom ≥ 12</span>`;
    }
    if ($("pt-color-legend")) {
      $("pt-color-legend").innerHTML = ptLegendMap.size
        ? [...ptLegendMap.entries()]
            .map(([name, hex]) => `<span class="pt-legend-chip" title="${esc(name)}"><span class="pt-legend-dot" style="background:${esc(hex)};"></span>${esc(name)}</span>`)
            .join("")
        : '<span class="small-note text-muted">Aktifkan layer WIUP untuk melihat legenda warna unik tiap PT.</span>';
    }

    // 2. POLIGON RESMI PPKH — BIG KEHUTANAN LAYER 10 (Grade A)
    const ppkhFiltered = [];
    if (showPpkh && (f.grade === "all" || f.grade === "A") && f.company === "all") {
      for (const p of STATE.wiupData?.ppkh?.records || []) {
        if (f.province !== "all" && p.province !== f.province) continue;
        if (f.search && !`${p.holderName} ${p.skNumber}`.toLowerCase().includes(f.search)) continue;
        ppkhFiltered.push(p);
      }
    }
    STATE.map.setPpkhFeatures(ppkhFiltered, (p) => {
      const detailKey = registerDetailSpec(`ppkh:${p.id}`, () => buildPpkhDetail(p));
      return {
        companyName: p.holderName,
        permitNumber: p.skNumber,
        commodity: "Persetujuan Penggunaan Kawasan Hutan (PPKH)",
        permitStatusLabel: "Tercatat PPKH Eksplorasi (BIG Layer 10)",
        statusBadgeText: "PPKH Resmi",
        gradeLabel: "Grade A",
        gradeFull: "Grade A — BIG Kehutanan Layer 10",
        extraLabel: "Luas & Provinsi",
        extraValue: `${p.officialAreaHa ? `${fmtNum(p.officialAreaHa)} ha` : "—"} • ${p.province}`,
        detailKey
      };
    });
    visibleCount += ppkhFiltered.length;

    // 3. DATA LAYER TERPISAH: LAHAN WARGA (Hijau Transparan — Tidak Pernah Tercampur Konsesi WIUP)
    const commCount = showCommunity ? STATE.communityLandGeoJSON?.features?.length || 0 : 0;
    STATE.map.setCommunityLandFeatures(STATE.communityLandGeoJSON, showCommunity, (feat) => {
      const props = feat?.properties || {};
      const key = registerDetailSpec(`comm:${props.id || props.nama || Math.random().toString(36).slice(2)}`, () => buildCommunityLandDetail(feat));
      return {
        companyName: props.nama || props.name || props.pemilik || "Bidang Lahan Warga",
        permitNumber: props.nomor || props.skt || props.nib || "Non-IUP (Bidang Masyarakat)",
        commodity: props.penggunaan || props.jenis || "Lahan Masyarakat / Kebun / Pemukiman",
        permitStatusLabel: "Bukan Konsesi Tambang (Data Layer Terpisah)",
        statusBadgeText: "LAHAN WARGA",
        gradeLabel: "Lahan Warga",
        gradeFull: "Data Layer Terpisah (Unggahan GeoJSON Pengguna)",
        note: "Layer hijau transparan ini dipisahkan secara ketat dari batas resmi WIUP.",
        detailKey: key
      };
    });
    visibleCount += commCount;

    // 4. TITIK POTENSI MINERAL ESDM (Grade A — Clustered)
    const esdmFiltered = [];
    if (showEsdm && (f.grade === "all" || f.grade === "A") && f.company === "all" && (f.permitType === "all" || f.permitType === "POTENSI_ESDM")) {
      for (const s of STATE.esdmData?.minerbaSites || []) {
        if (f.province !== "all" && s.province !== f.province) continue;
        if (f.regency !== "all" && s.regency !== f.regency) continue;
        if (f.group !== "all" && s.groupCode !== f.group) continue;
        if (f.commodity !== "all" && s.commodity !== f.commodity) continue;
        if (f.activityStatus !== "all" && s.activityStatus !== f.activityStatus) continue;
        if (f.search && !`${s.name} ${s.commodity} ${s.rawCommodity || ""} ${s.regency} ${s.locationNote}`.toLowerCase().includes(f.search)) continue;
        esdmFiltered.push(s);
      }
    }
    STATE.map.setEsdmPoints(esdmFiltered, (grp) => GROUP_MAP[grp]?.color || "#059669", (s) => openDetailPanel(buildEsdmDetail(s)));
    visibleCount += esdmFiltered.length;

    // 5. FASILITAS INDUSTRI & SMELTER (Grade C)
    const facFiltered = [];
    if (showFac && (f.grade === "all" || f.grade === "C") && f.company === "all") {
      for (const fac of CURATED.facilities) {
        if (f.province !== "all" && fac.province !== f.province) continue;
        if (f.regency !== "all" && fac.regency !== f.regency) continue;
        if (f.search && !`${fac.name} ${fac.regency}`.toLowerCase().includes(f.search)) continue;
        facFiltered.push(fac);
      }
    }
    STATE.map.setFacilities(facFiltered, (fac) => openDetailPanel(buildFacilityDetail(fac)));
    visibleCount += facFiltered.length;

    // 6. CATATAN PENINDAKAN RESMI (Grade D — Wajib Referensi)
    const enfFiltered = [];
    if (showEnf && (f.grade === "all" || f.grade === "D") && f.company === "all") {
      for (const z of CURATED.enforcements) {
        if (f.province !== "all" && z.province !== f.province) continue;
        if (f.regency !== "all" && z.regency !== f.regency) continue;
        if (f.group !== "all" && z.groupCode !== f.group) continue;
        if (f.search && !`${z.title} ${z.agency} ${z.parties} ${z.regency}`.toLowerCase().includes(f.search)) continue;
        enfFiltered.push(z);
      }
    }
    STATE.map.setEnforcements(enfFiltered, (z) => openDetailPanel(buildEnforcementDetail(z)));
    visibleCount += enfFiltered.length;

    // 7. OBSERVASI CITRA SATELIT (Grade D)
    const obsFiltered = [];
    if (showObs && (f.grade === "all" || f.grade === "D") && f.company === "all") {
      for (const o of getAllObservations()) {
        if (f.province !== "all" && o.province !== f.province) continue;
        if (f.regency !== "all" && o.regency !== f.regency) continue;
        if (f.search && !`${o.title} ${o.regency}`.toLowerCase().includes(f.search)) continue;
        obsFiltered.push(o);
      }
    }
    STATE.map.setObservations(obsFiltered, (o) => openDetailPanel(buildObservationDetail(o)));
    visibleCount += obsFiltered.length;

    // 8. LAYER ENERGI NON-MINERBA TERPISAH (Grade A)
    const pbList = showEnergy
      ? (STATE.esdmData?.energyLayers?.panasBumi || []).filter(
          (pb) => (f.province === "all" || pb.province === f.province) && (f.regency === "all" || pb.regency === f.regency)
        )
      : [];
    const wkpList = showEnergy ? STATE.wiupData?.wkpEnergy?.records || [] : [];
    const migasList = showEnergy
      ? (STATE.esdmData?.energyLayers?.wkMigas || []).filter((mg) => f.province === "all" || (mg.provinces || []).includes(f.province))
      : [];
    STATE.map.setEnergyFeatures(
      { panasBumi: pbList, wkp: wkpList, wkMigas: migasList },
      showEnergy,
      {
        onPanasBumiClick: (pb) => openDetailPanel(buildEsdmDetail(pb)),
        onWkpClick: (w) => ({
          companyName: w.name,
          permitNumber: w.stage || "WKP Panas Bumi",
          commodity: "Panas Bumi (Energi Non-Minerba)",
          permitStatusLabel: w.status || "Wilayah Kerja Panas Bumi",
          statusBadgeText: "Energi Non-Minerba",
          gradeLabel: "Grade A",
          gradeFull: "Grade A — BIG Layer 19 (Non-Minerba)",
          detailKey: registerDetailSpec(`wkp:${w.id}`, () => buildWkpDetail(w))
        }),
        onMigasClick: (mg) => ({
          companyName: mg.name,
          permitNumber: mg.operator || "Ditjen Migas ESDM",
          commodity: "Minyak & Gas Bumi (Energi Non-Minerba)",
          permitStatusLabel: mg.stage || "Wilayah Kerja Migas",
          statusBadgeText: "Energi Non-Minerba",
          gradeLabel: "Grade A",
          gradeFull: "Grade A — Geoportal ESDM Migas",
          detailKey: registerDetailSpec(`migas:${mg.id}`, () => buildMigasDetail(mg))
        })
      }
    );
    visibleCount += pbList.length + wkpList.length + migasList.length;

    // 9. SKETSA ILUSTRASI GRADE E (TERKARANTINA — Amber/Merah Putus-Putus, OFF by default)
    const gradeEItems = [];
    if (showGradeE && (f.grade === "all" || f.grade === "E")) {
      for (const p of CURATED.permits) {
        if (f.province !== "all" && p.province !== f.province) continue;
        if (f.regency !== "all" && p.regency !== f.regency) continue;
        if (f.group !== "all" && p.groupCode !== f.group) continue;
        if (f.company !== "all" && p.companyName !== f.company) continue;
        if (f.search && !`${p.companyName} ${p.commodity} ${p.regency}`.toLowerCase().includes(f.search)) continue;
        for (const blk of p.illustrativePolygons || []) {
          gradeEItems.push({ permit: p, blok: blk.blok, ringLatLng: blk.ringLatLng });
        }
      }
    }
    STATE.map.setGradeEFeatures(gradeEItems, showGradeE, (p, blok) => ({
      companyName: p.companyName,
      permitNumber: p.permitNumber || "Referensi Kurasi",
      commodity: `${p.commodity} — ${blok}`,
      permitStatusLabel: statusIzinTextPlain(p.status_izin),
      statusBadgeText: "ILUSTRASI NON-RESMI",
      isGradeE: true,
      isWarning: true,
      gradeLabel: "Grade E",
      gradeFull: "Grade E — Perkiraan / Ilustrasi (Bukan Batas Resmi)",
      note: "Garis amber/merah putus-putus ini BUKAN batas resmi WIUP.",
      detailKey: registerDetailSpec(`gradeE:${p.id}`, () => buildCuratedPermitDetail(p))
    }));
    visibleCount += gradeEItems.length;

    if ($("map-visible-count")) {
      $("map-visible-count").textContent = `${fmtNum(visibleCount)} objek ditampilkan`;
    }
  }

  function handleCommunityGeoJsonUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        let features = [];
        if (parsed?.type === "FeatureCollection" && Array.isArray(parsed.features)) {
          features = parsed.features;
        } else if (parsed?.type === "Feature" && parsed.geometry) {
          features = [parsed];
        } else if (parsed?.type === "Polygon" || parsed?.type === "MultiPolygon") {
          features = [{ type: "Feature", properties: { nama: file.name }, geometry: parsed }];
        }
        const validPolys = features.filter((ft) => ft?.geometry && ["Polygon", "MultiPolygon"].includes(ft.geometry.type));
        if (validPolys.length === 0) {
          showToast("File tidak memuat geometri Polygon/MultiPolygon EPSG:4326 yang valid.");
          return;
        }
        STATE.communityLandGeoJSON = { type: "FeatureCollection", features: validPolys };
        if ($("lyr-community-land")) $("lyr-community-land").checked = true;
        if ($("community-land-status")) {
          $("community-land-status").textContent = `${fmtNum(validPolys.length)} bidang lahan warga dimuat dari "${file.name}" (hijau transparan, terpisah dari WIUP).`;
        }
        $("btn-clear-community-land")?.classList.remove("hidden");
        renderMapLayersNow();
        STATE.map?.fitGeoJsonBounds(STATE.communityLandGeoJSON);
        showToast(`${validPolys.length} bidang Lahan Warga dimuat ke Data Layer terpisah.`);
      } catch {
        showToast("Format GeoJSON Lahan Warga tidak valid.");
      }
    };
    reader.readAsText(file);
  }

  // ---------- CEK KOORDINAT KETAT (SERVER-SIDE GRADE A ONLY) ----------
  function pointInsideLatLngRing(lat, lng, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][1], yi = ring[i][0];
      const xj = ring[j][1], yj = ring[j][0];
      const hit = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
      if (hit) inside = !inside;
    }
    return inside;
  }

  function hasOnlyGradeEAtPoint(lat, lng) {
    return CURATED.permits.some((p) => (p.illustrativePolygons || []).some((b) => pointInsideLatLngRing(lat, lng, b.ringLatLng)));
  }

  async function inspectCoordinate(lat, lng) {
    await ensureMainMap();
    STATE.map.setInspectPin(lat, lng);
    STATE.map.setView(lat, lng, Math.max(STATE.map.getZoom(), 14));

    openDetailPanel({
      title: `Memeriksa Koordinat (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      badges: ['<span class="badge badge-info">Memverifikasi Geometri Resmi Grade A...</span>'],
      html: '<div class="empty-state-sm">Menjalankan uji point-in-polygon PostGIS (ST_Contains + GIST) terhadap seluruh poligon WIUP resmi nasional &amp; PPKH...</div>'
    });

    const onlyGradeE = hasOnlyGradeEAtPoint(lat, lng) ? "1" : "0";
    try {
      const resp = await fetch(`/api/check-coordinate?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&onlyGradeE=${onlyGradeE}`);
      const res = await resp.json();
      if (!res.ok) {
        openDetailPanel({
          title: "BELUM DAPAT DIVERIFIKASI",
          badges: ['<span class="badge badge-warn">BELUM DAPAT DIVERIFIKASI</span>'],
          html: `<div class="detail-box detail-box-amber">${esc(res.error || "Koordinat tidak dapat diperiksa.")}</div>`
        });
        return;
      }

      const vBadgeCls =
        res.verdict_code === "TERCATAT_WIUP_RESMI"
          ? "badge-ok"
          : res.verdict_code === "BELUM_DAPAT_DIVERIFIKASI"
            ? "badge-warn"
            : "badge-info";

      const wiupHtml = res.matches?.wiup?.length
        ? `<div class="mini-list">${res.matches.wiup
            .map(
              (w) => `
            <div class="detail-box">
              <div class="badge-row">${gradeBadge(w.data_grade)} ${statusIzinBadge(w.status_izin)}</div>
              <strong>${esc(w.companyName)}</strong>
              <dl class="detail-kv" style="margin-top:6px;">
                <dt>Nomor SK</dt><dd class="mono">${esc(w.permitNumber)}</dd>
                <dt>Kode WIUP</dt><dd class="mono">${esc(w.wiupCode || "—")}</dd>
                <dt>Komoditas</dt><dd>${esc(w.commodity)} (${esc(w.permitType)})</dd>
                <dt>Luas SK</dt><dd>${w.officialAreaHa ? `${fmtNum(w.officialAreaHa)} ha` : "—"}</dd>
                <dt>Masa Berlaku</dt><dd class="mono">${esc(w.validFrom || "—")} s.d. ${esc(w.validUntil || "—")}</dd>
                <dt>Status Kegiatan</dt><dd>${esc(statusKegiatanLabel(w.status_kegiatan))}</dd>
                <dt>Pembaruan Sumber</dt><dd class="mono">${esc(w.source_updated_at || "2022-06-28")} (BIG KSP)</dd>
              </dl>
            </div>`
            )
            .join("")}</div>`
        : "";

      const ppkhHtml = res.matches?.ppkh?.length
        ? `<div class="detail-box"><strong>Irisan PPKH Resmi (Grade A):</strong> ${res.matches.ppkh
            .map((p) => `${esc(p.holderName)} (${esc(p.skNumber)})`)
            .join("; ")}</div>`
        : '<div class="small-note text-muted">Irisan PPKH pada data publik BIG Kehutanan Layer 10: Tidak ditemukan (tidak otomatis berarti pelanggaran kawasan hutan).</div>';

      const energyHtml = res.matches?.energy?.length
        ? `<div class="detail-box"><strong>Irisan Layer Energi Non-Minerba (Grade A):</strong> ${res.matches.energy
            .map((e) => `${esc(e.kind)} — ${esc(e.name)}`)
            .join("; ")}</div>`
        : "";

      const nearbyHtml = res.matches?.nearbyEsdmPoints?.length
        ? `<div class="mini-list">${res.matches.nearbyEsdmPoints
            .map(
              (n) => `<div class="mini-row"><div><strong>${esc(n.commodity)} — ${esc(n.name)}</strong><small>${esc(n.regency)} • Potensi ESDM (bukan WIUP)</small></div><span class="badge badge-neutral">${n.distanceKm} km</span></div>`
            )
            .join("")}</div>`
        : "";

      openDetailPanel({
        title: res.verdict_label,
        badges: [`<span class="badge ${vBadgeCls}">${esc(res.verdict_label)}</span>`, '<span class="badge badge-neutral">EPSG:4326</span>'],
        html: `
          <div class="detail-box ${res.verdict_code === "BELUM_DAPAT_DIVERIFIKASI" ? "detail-box-amber" : ""}">
            ${esc(res.explanation)}
          </div>
          <dl class="detail-kv">
            <dt>Koordinat WGS84</dt><dd class="mono">${res.coordinate.lat.toFixed(6)}, ${res.coordinate.lng.toFixed(6)}</dd>
            <dt>Wilayah KSP Resmi</dt><dd><strong>${esc(res.adminUnit?.regency || "—")}</strong>, ${esc(res.adminUnit?.province || "—")}</dd>
            <dt>Waktu Cek</dt><dd class="mono">${esc(fmtWita(res.checkedAt))}</dd>
          </dl>
          ${wiupHtml}
          ${ppkhHtml}
          ${energyHtml}
          ${nearbyHtml ? `<h4 class="mini-heading">Titik Potensi ESDM Terdekat (≤ 10 km, Bukan Batas Izin)</h4>${nearbyHtml}` : ""}
          <div class="detail-box detail-box-amber">
            <strong>Disclaimer Hukum:</strong> ${esc(res.legalDisclaimer)}
          </div>
          <div class="input-action-row">
            <button type="button" class="btn btn-outline btn-xs" onclick="window.__copyCoord('${res.coordinate.lat.toFixed(6)}, ${res.coordinate.lng.toFixed(6)}')">Salin Koordinat</button>
            <a class="btn btn-outline btn-xs" href="https://www.google.com/maps?q=${res.coordinate.lat.toFixed(6)},${res.coordinate.lng.toFixed(6)}" target="_blank" rel="noopener">Google Maps ↗</a>
            <a class="btn btn-primary btn-xs" href="https://minerbaone.esdm.go.id/publik/badan-usaha/" target="_blank" rel="noopener">Konfirmasi di MODI ↗</a>
          </div>`
      });
    } catch {
      openDetailPanel({
        title: "BELUM DAPAT DIVERIFIKASI",
        badges: ['<span class="badge badge-warn">BELUM DAPAT DIVERIFIKASI</span>'],
        html: '<div class="detail-box detail-box-amber">Endpoint verifikasi koordinat sementara tidak merespons.</div>'
      });
    }
  }

  // ---------- BUILDER PANEL DETAIL (9 METADATA WAJIB + 6 STATUS HUKUM TERPISAH) ----------
  function buildWiupOfficialDetail(w) {
    return {
      title: w.companyName,
      badges: [gradeBadge("A"), statusIzinBadge(w.status_izin)],
      html: `
        <dl class="detail-kv">
          <dt>Jenis &amp; Nomor SK</dt><dd><strong>${esc(w.permitType)}</strong> • <span class="mono">${esc(w.permitNumber)}</span></dd>
          <dt>Kode WIUP</dt><dd class="mono">${esc(w.wiupCode || "—")}</dd>
          <dt>Penerbit Izin</dt><dd>${esc(w.issuer)}</dd>
          <dt>Komoditas</dt><dd><strong>${esc(w.commodity)}</strong> (${esc(GROUP_MAP[w.groupCode]?.name || w.groupCode)})</dd>
          <dt>Wilayah</dt><dd>${esc(w.regency)}, ${esc(w.province)} — ${esc(w.locationDesc)}</dd>
          <dt>Luas SK / Geometri</dt><dd>${w.officialAreaHa ? `${fmtNum(w.officialAreaHa)} ha` : "—"} / ${fmtNum(w.computedAreaHa)} ha (hitung WGS84)</dd>
          <dt>Masa Berlaku SK</dt><dd class="mono">${esc(w.validFrom || "—")} s.d. ${esc(w.validUntil || "—")}</dd>
        </dl>
        <div class="detail-box">
          <strong>Pemisahan 6 Status Hukum</strong>
          <dl class="detail-kv" style="margin-top:6px;">
            <dt>1. Status Izin</dt><dd>${statusIzinBadge(w.status_izin)}</dd>
            <dt>2. Status Kegiatan</dt><dd>${esc(statusKegiatanLabel(w.status_kegiatan))}</dd>
            <dt>3. Status Pencabutan</dt><dd>${esc(w.status_pencabutan)}</dd>
            <dt>4. Catatan Pengawasan</dt><dd>${esc(w.catatan_pengawasan)}</dd>
            <dt>5. Status Penindakan</dt><dd>${esc(w.status_penindakan)}</dd>
            <dt>6. Observasi Satelit</dt><dd>${esc(w.observasi_satelit)}</dd>
          </dl>
        </div>
        ${renderProvenanceBlock(w)}
        <div class="input-action-row">
          ${w.center ? `<button type="button" class="btn btn-outline btn-xs" onclick="window.__copyCoord('${w.center[0]}, ${w.center[1]}')">Salin Titik Tengah</button>` : ""}
          <a class="btn btn-primary btn-xs" href="https://minerbaone.esdm.go.id/publik/badan-usaha/" target="_blank" rel="noopener">Cek SK Terbaru di MODI ↗</a>
        </div>`
    };
  }

  function buildPpkhDetail(p) {
    return {
      title: `PPKH: ${p.holderName}`,
      badges: [gradeBadge("A"), '<span class="badge badge-ok">PPKH Resmi BIG Kehutanan</span>'],
      html: `
        <dl class="detail-kv">
          <dt>Nomor SK PPKH</dt><dd class="mono">${esc(p.skNumber)}</dd>
          <dt>Tanggal SK</dt><dd class="mono">${esc(p.skDate || "—")}</dd>
          <dt>Luas SK / Geometri</dt><dd>${p.officialAreaHa ? `${fmtNum(p.officialAreaHa)} ha` : "—"} / ${fmtNum(p.computedAreaHa)} ha</dd>
          <dt>Provinsi</dt><dd>${esc(p.province)}</dd>
        </dl>
        ${renderProvenanceBlock(p)}`
    };
  }

  function buildWkpDetail(wkp) {
    return {
      title: `WKP Panas Bumi: ${wkp.name}`,
      badges: [gradeBadge("A"), '<span class="badge badge-energy">Layer Energi Non-Minerba</span>'],
      html: `
        <div class="detail-box detail-box-amber">Wilayah Kerja Panas Bumi (UU Panas Bumi) dipisahkan dari statistik perizinan Minerba.</div>
        <dl class="detail-kv">
          <dt>Status &amp; Tahap</dt><dd>${esc(wkp.statusWilayah)} • ${esc(wkp.tahapWilayah)}</dd>
          <dt>Luas Resmi</dt><dd>${wkp.officialAreaHa ? `${fmtNum(wkp.officialAreaHa)} ha` : "—"}</dd>
        </dl>
        ${renderProvenanceBlock(wkp)}`
    };
  }

  function buildEsdmDetail(s) {
    return {
      title: s.name,
      badges: [gradeBadge("A"), s.isMinerba ? `<span class="badge badge-info">${esc(GROUP_MAP[s.groupCode]?.name || s.groupCode)}</span>` : '<span class="badge badge-energy">Energi Non-Minerba</span>'],
      html: `
        <dl class="detail-kv">
          <dt>Komoditas</dt><dd><strong>${esc(s.commodity)}</strong></dd>
          <dt>Wilayah</dt><dd>${esc(s.regency)}, ${esc(s.province)} (BPS ${esc(s.bpsCode)})</dd>
          <dt>Tahap Penyelidikan</dt><dd>${esc(s.resourceStage)}</dd>
          <dt>Koordinat WGS84</dt><dd class="mono">${s.lat.toFixed(6)}, ${s.lng.toFixed(6)}</dd>
        </dl>
        ${renderProvenanceBlock(s)}
        <div class="input-action-row">
          <button type="button" class="btn btn-outline btn-xs" onclick="window.__copyCoord('${s.lat.toFixed(6)}, ${s.lng.toFixed(6)}')">Salin Koordinat</button>
          <a class="btn btn-outline btn-xs" href="https://www.google.com/maps?q=${s.lat.toFixed(6)},${s.lng.toFixed(6)}" target="_blank" rel="noopener">Google Maps ↗</a>
        </div>`
    };
  }

  function buildMigasDetail(mg) {
    return {
      title: `WK Migas: ${mg.name}`,
      badges: [gradeBadge("A"), '<span class="badge badge-energy">Layer Energi Non-Minerba</span>'],
      html: `
        <div class="detail-box detail-box-amber">Wilayah Kerja Migas (UU Migas) tidak digabungkan ke statistik Minerba.</div>
        <dl class="detail-kv">
          <dt>Operator</dt><dd><strong>${esc(mg.operator)}</strong></dd>
          <dt>Status</dt><dd>${esc(mg.status)}</dd>
          <dt>Luas Geometri</dt><dd>${fmtNum(mg.areaHa)} ha</dd>
        </dl>
        ${renderProvenanceBlock(mg)}`
    };
  }

  function buildFacilityDetail(fac) {
    return {
      title: fac.name,
      badges: [gradeBadge("C"), '<span class="badge badge-info">Titik Fasilitas — Bukan Konsesi</span>'],
      html: `
        <dl class="detail-kv">
          <dt>Jenis</dt><dd>${esc(fac.facilityType)}</dd>
          <dt>Wilayah</dt><dd>${esc(fac.regency)}, ${esc(fac.province)}</dd>
          <dt>Koordinat</dt><dd class="mono">${fac.lat.toFixed(6)}, ${fac.lng.toFixed(6)}</dd>
          <dt>Deskripsi</dt><dd>${esc(fac.description)}</dd>
        </dl>
        ${renderProvenanceBlock(fac)}`
    };
  }

  function buildEnforcementDetail(z) {
    return {
      title: z.title,
      badges: [gradeBadge("D"), `<span class="badge badge-warn">${esc(z.badgeText)}</span>`],
      html: `
        <div class="detail-box detail-box-amber"><strong>Disclaimer Hukum:</strong> ${esc(z.legalDisclaimer)}</div>
        <dl class="detail-kv">
          <dt>Instansi</dt><dd><strong>${esc(z.agency)}</strong></dd>
          <dt>Pihak Terkait</dt><dd>${esc(z.parties)}</dd>
          <dt>Status Penindakan</dt><dd>${esc(z.status_penindakan)}</dd>
          <dt>Referensi Resmi</dt><dd><a href="${esc(z.source_url)}" target="_blank" rel="noopener">${esc(z.referensi_dokumen_resmi)} ↗</a></dd>
          <dt>Tanggal</dt><dd>${esc(z.actionDate)}</dd>
          <dt>Ringkasan</dt><dd>${esc(z.summary)}</dd>
        </dl>
        ${renderProvenanceBlock(z)}`
    };
  }

  function buildObservationDetail(o) {
    return {
      title: o.title,
      badges: [gradeBadge("D"), `<span class="badge badge-warn">${esc(o.observation_status || o.observationStatus)}</span>`],
      html: `
        <div class="detail-box detail-box-amber"><strong>Disclaimer Observasi:</strong> ${esc(o.disclaimer)}</div>
        <dl class="detail-kv">
          <dt>Wilayah</dt><dd>${esc(o.regency)}, ${esc(o.province)}</dd>
          <dt>Sumber Citra</dt><dd>${esc(o.satelliteSource)}</dd>
          <dt>Keyakinan</dt><dd>${esc(o.confidenceLevel)}</dd>
          <dt>Koordinat</dt><dd class="mono">${Number(o.lat).toFixed(6)}, ${Number(o.lng).toFixed(6)}</dd>
          <dt>Metode</dt><dd>${esc(o.methodNotes)}</dd>
        </dl>
        ${renderProvenanceBlock(o)}`
    };
  }

  function buildCuratedPermitDetail(p) {
    return {
      title: p.companyName,
      badges: [gradeBadge("E"), statusIzinBadge(p.status_izin)],
      html: `
        <div class="detail-box detail-box-warn">
          <strong>Peringatan Grade E (Terkarantina):</strong> Sketsa poligon ini BUKAN batas izin resmi dan tidak digunakan pada fitur Cek Koordinat. Gunakan layer <em>Poligon Resmi WIUP (BIG One Map — Grade A)</em>.
        </div>
        <div class="detail-box">
          <strong>Pemisahan 6 Status Hukum</strong>
          <dl class="detail-kv" style="margin-top:6px;">
            <dt>1. Status Izin</dt><dd>${statusIzinBadge(p.status_izin)}</dd>
            <dt>2. Status Kegiatan</dt><dd>${esc(statusKegiatanLabel(p.status_kegiatan))}</dd>
            <dt>3. Pencabutan</dt><dd>${esc(p.status_pencabutan)}</dd>
            <dt>4. Pengawasan</dt><dd>${esc(p.catatan_pengawasan)}</dd>
            <dt>5. Penindakan</dt><dd>${esc(p.status_penindakan)}</dd>
            <dt>6. Observasi</dt><dd>${esc(p.observasi_satelit)}</dd>
            <dt>Referensi Resmi</dt><dd>${esc(p.referensi_dokumen_resmi)}</dd>
          </dl>
        </div>
        ${renderProvenanceBlock(p)}`
    };
  }

  function openDetailPanel(spec) {
    $("map-obs-drawer")?.classList.add("hidden");
    $("detail-badges").innerHTML = (spec.badges || []).join(" ");
    $("detail-title").textContent = spec.title || "Detail Objek";
    $("detail-body").innerHTML = spec.html || "";
    $("map-detail-panel").classList.remove("hidden");
  }

  function openObsDrawer() {
    $("map-detail-panel")?.classList.add("hidden");
    $("map-obs-drawer")?.classList.remove("hidden");
    fetchServerObservations();
  }

  function focusRegencyOnMap(province, regencyName, regionName) {
    switchView("map");
    const reg = REGENCY_MAP[regencyName];
    const effRegion = regionName || reg?.region || PROVINCE_MAP[province]?.region || "all";
    if ($("f-region")) $("f-region").value = effRegion;
    updateCascadingProvinces("f-region", "f-province", "f-regency", true);
    if ($("f-province")) $("f-province").value = province || "all";
    updateCascadingRegencies("f-region", "f-province", "f-regency", true);
    if ($("f-regency")) $("f-regency").value = regencyName || "all";
    fetchRegionalEsdmAndAdmin(effRegion, province || "all");
    renderAdminLayer();
    renderMapLayers();
    if (reg) setTimeout(() => mapSetView(reg.lat, reg.lng, 11), 160);
  }

  window.__copyCoord = (text) => navigator.clipboard?.writeText(text).then(() => showToast(`Koordinat disalin: ${text}`));

  // ===========================================================================
  // VIEW 3: DIREKTORI (NASIONAL 38 PROVINSI / 514 KAB/KOTA)
  // ===========================================================================
  function getFilteredDirectoryRows() {
    const q = ($("dir-search")?.value || "").trim().toLowerCase();
    const region = $("dir-region")?.value || "all";
    const prov = $("dir-province")?.value || "all";
    const reg = $("dir-regency")?.value || "all";
    const grp = $("dir-group")?.value || "all";
    const sort = $("dir-sort")?.value || "name_asc";

    let rows = [];
    if (STATE.dirTab === "esdm") {
      rows = (STATE.esdmData?.minerbaSites || []).map((s) => ({
        name: s.name,
        region: s.region || REGENCY_MAP[s.regency]?.region || "Sulawesi",
        province: s.province,
        regency: s.regency,
        groupCode: s.groupCode,
        groupName: GROUP_MAP[s.groupCode]?.name || s.groupCode,
        commodity: s.commodity,
        stage: s.resourceStage,
        coord: `${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`,
        grade: "A",
        source: s.sourceName,
        raw: s
      }));
    } else if (STATE.dirTab === "companies") {
      const pool = STATE.tableWiupRecords?.length ? STATE.tableWiupRecords : STATE.wiupData?.records || [];
      rows = pool.map((w) => ({
        name: w.companyName,
        region: w.region || REGENCY_MAP[w.regency]?.region || "Indonesia",
        province: w.province,
        regency: w.regency,
        groupCode: w.groupCode,
        groupName: GROUP_MAP[w.groupCode]?.name || w.groupCode,
        commodity: w.commodity,
        stage: `${w.permitType} • ${statusKegiatanLabel(w.status_kegiatan)} • ${w.officialAreaHa ? `${fmtNum(w.officialAreaHa)} ha` : ""}`,
        coord: w.center ? `${w.center[0].toFixed(4)}, ${w.center[1].toFixed(4)} (Poligon)` : "Poligon Grade A",
        grade: "A",
        source: `BIG One Map WIUP (${w.source_updated_at || "2022-06-28"})`,
        raw: w
      }));
    } else {
      rows = CURATED.facilities.map((fac) => ({
        name: fac.name,
        region: fac.region || "Sulawesi",
        province: fac.province,
        regency: fac.regency,
        groupCode: "mineral_logam",
        groupName: fac.facilityType,
        commodity: "Hilirisasi / Smelter",
        stage: fac.location,
        coord: `${fac.lat.toFixed(5)}, ${fac.lng.toFixed(5)}`,
        grade: "C",
        source: fac.sourceName,
        raw: fac
      }));
    }

    rows = rows.filter((r) => {
      if (region !== "all" && r.region !== region) return false;
      if (prov !== "all" && r.province !== prov) return false;
      if (reg !== "all" && r.regency !== reg) return false;
      if (grp !== "all" && STATE.dirTab !== "facilities" && r.groupCode !== grp) return false;
      if (q && !`${r.name} ${r.regency} ${r.province} ${r.commodity} ${r.stage} ${r.source}`.toLowerCase().includes(q)) return false;
      return true;
    });

    rows.sort((a, b) => {
      if (sort === "regency_asc") return a.regency.localeCompare(b.regency) || a.name.localeCompare(b.name);
      if (sort === "commodity_asc") return a.commodity.localeCompare(b.commodity) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
    return rows;
  }

  function renderDirectory() {
    const rows = getFilteredDirectoryRows();
    const totalPages = Math.max(1, Math.ceil(rows.length / STATE.pageSize));
    if (STATE.dirPage > totalPages) STATE.dirPage = 1;
    const start = (STATE.dirPage - 1) * STATE.pageSize;
    const slice = rows.slice(start, start + STATE.pageSize);

    $("dir-count-label").textContent = `Menampilkan ${slice.length} dari ${fmtNum(rows.length)} entri (Halaman ${STATE.dirPage}/${totalPages})`;
    $("dir-thead").innerHTML = `<tr><th>Nama Objek / Perusahaan</th><th>Kab/Kota &amp; Provinsi</th><th>Kelompok &amp; Komoditas</th><th>Tahap / Luas</th><th>Geometri (EPSG:4326) &amp; Grade</th><th>Aksi</th></tr>`;
    $("dir-tbody").innerHTML = slice.length
      ? slice
          .map(
            (r, i) => `
        <tr>
          <td><strong>${esc(r.name)}</strong><br/><small class="text-muted">${esc(r.source)}</small></td>
          <td>${esc(r.regency)}<br/><small class="text-muted">${esc(r.province)}</small></td>
          <td><strong>${esc(r.commodity)}</strong><br/><small class="text-muted">${esc(r.groupName)}</small></td>
          <td>${esc(r.stage)}</td>
          <td><span class="mono">${esc(r.coord)}</span><br/>${gradeBadge(r.grade)}</td>
          <td><button class="btn btn-outline btn-xs" type="button" data-dir-open="${start + i}">Peta</button></td>
        </tr>`
          )
          .join("")
      : '<tr><td colspan="6" class="text-center text-muted">Belum ditemukan data yang sesuai filter pada wilayah ini.</td></tr>';

    $("dir-tbody").querySelectorAll("[data-dir-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = rows[Number(btn.dataset.dirOpen)];
        if (!item) return;
        switchView("map");
        if (STATE.dirTab === "companies") {
          $("lyr-wiup-official").checked = true;
          renderMapLayers();
          setTimeout(() => {
            if (item.raw.center) mapSetView(item.raw.center[0], item.raw.center[1], 13);
            openDetailPanel(buildWiupOfficialDetail(item.raw));
          }, 160);
        } else if (STATE.dirTab === "esdm") {
          setTimeout(() => {
            mapSetView(item.raw.lat, item.raw.lng, 13);
            openDetailPanel(buildEsdmDetail(item.raw));
          }, 160);
        } else {
          setTimeout(() => {
            mapSetView(item.raw.lat, item.raw.lng, 13);
            openDetailPanel(buildFacilityDetail(item.raw));
          }, 160);
        }
      });
    });

    renderPagination("dir-pagination", STATE.dirPage, totalPages, (p) => {
      STATE.dirPage = p;
      renderDirectory();
    });
  }

  function renderPagination(containerId, page, totalPages, onChange) {
    const host = $(containerId);
    if (!host) return;
    host.innerHTML = `<span>Halaman ${page} dari ${totalPages}</span><div class="page-btns"><button class="btn btn-outline btn-xs" type="button" ${page <= 1 ? "disabled" : ""} data-pg="${page - 1}">← Sebelumnya</button><button class="btn btn-outline btn-xs" type="button" ${page >= totalPages ? "disabled" : ""} data-pg="${page + 1}">Berikutnya →</button></div>`;
    host.querySelectorAll("[data-pg]").forEach((b) => b.addEventListener("click", () => onChange(Number(b.dataset.pg))));
  }

  // ===========================================================================
  // VIEW 4: DATA PERIZINAN (POLIGON RESMI GRADE A vs ARSIP TERKURASI + 6 STATUS)
  // ===========================================================================
  function getFilteredPermits() {
    const q = ($("perm-search")?.value || "").trim().toLowerCase();
    const region = $("perm-region")?.value || "all";
    const prov = $("perm-province")?.value || "all";
    const reg = $("perm-regency")?.value || "all";
    const st = $("perm-status")?.value || "all";
    const act = $("perm-activity")?.value || "all";

    const officialPool = STATE.tableWiupRecords?.length ? STATE.tableWiupRecords : STATE.wiupData?.records || [];
    const source = STATE.permTab === "official" ? officialPool : CURATED.permits;
    return source.filter((p) => {
      if (region !== "all" && (p.region || REGENCY_MAP[p.regency]?.region) !== region) return false;
      if (prov !== "all" && p.province !== prov) return false;
      if (reg !== "all" && p.regency !== reg) return false;
      if (act !== "all" && p.status_kegiatan !== act) return false;
      if (st === "tercatat_aktif" && !p.status_izin.includes("aktif") && !p.status_izin.includes("berlaku")) return false;
      if (st === "terlampaui" && !p.status_izin.includes("terlampaui")) return false;
      if (st === "dicabut" && p.status_izin !== "dicabut") return false;
      if (st === "catatan" && !p.status_izin.includes("penindakan")) return false;
      if (q && !`${p.companyName} ${p.permitNumber} ${p.wiupCode || ""} ${p.commodity} ${p.rawCommodity || ""} ${p.regency} ${p.province}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderPermitsTable() {
    const rows = getFilteredPermits();
    const totalPages = Math.max(1, Math.ceil(rows.length / STATE.pageSize));
    if (STATE.permPage > totalPages) STATE.permPage = 1;
    const start = (STATE.permPage - 1) * STATE.pageSize;
    const slice = rows.slice(start, start + STATE.pageSize);

    const isOfficial = STATE.permTab === "official";
    $("perm-count-label").textContent = isOfficial
      ? `Menampilkan ${slice.length} dari ${fmtNum(rows.length)} Poligon WIUP Resmi BIG One Map (Grade A)`
      : `Menampilkan ${slice.length} dari ${fmtNum(rows.length)} Arsip Perizinan Terkurasi (Grade E — Bukan Batas Resmi)`;

    $("perm-tbody").innerHTML = slice.length
      ? slice
          .map(
            (p, i) => `
        <tr>
          <td>
            <strong>${esc(p.companyName)}</strong><br/>
            <small class="text-muted">${esc(p.regency)}, ${esc(p.province)}</small><br/>
            <small class="mono text-muted">SK: ${esc(p.permitNumber)}</small>
            ${p.wiupCode ? `<br/><small class="mono text-muted">WIUP: ${esc(p.wiupCode)}</small>` : ""}
          </td>
          <td>
            <strong>${esc(p.commodity)}</strong><br/>
            <small class="text-muted">${esc(p.permitType)} • ${p.officialAreaHa ? `${fmtNum(p.officialAreaHa)} ha` : "—"}</small>
            ${p.validUntil ? `<br/><small class="mono text-muted">s.d. ${esc(p.validUntil)}</small>` : ""}
          </td>
          <td>
            ${statusIzinBadge(p.status_izin)}<br/>
            <small><strong>Kegiatan:</strong> ${esc(statusKegiatanLabel(p.status_kegiatan))}</small>
          </td>
          <td>
            <small><strong>Pencabutan:</strong> ${esc(p.status_pencabutan)}</small><br/>
            <small class="text-muted"><strong>Pengawasan:</strong> ${esc(String(p.catatan_pengawasan || "").slice(0, 95))}</small>
          </td>
          <td>
            <small><strong>Penindakan:</strong> ${esc(p.status_penindakan)}</small><br/>
            <small class="text-muted"><strong>Observasi:</strong> ${esc(p.observasi_satelit)}</small>
          </td>
          <td>
            ${gradeBadge(p.data_grade)}<br/>
            <small class="mono text-muted">${esc(p.source_id)} (${esc(p.source_updated_at || "—")})</small>
          </td>
          <td>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <button class="btn btn-outline btn-xs" type="button" data-perm-open="${start + i}">Detail</button>
              <a class="btn btn-ghost btn-xs" href="https://minerbaone.esdm.go.id/publik/badan-usaha/" target="_blank" rel="noopener">Cek MODI ↗</a>
            </div>
          </td>
        </tr>`
          )
          .join("")
      : '<tr><td colspan="7" class="text-center text-muted">Belum ditemukan data pada filter ini.</td></tr>';

    $("perm-tbody").querySelectorAll("[data-perm-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = rows[Number(btn.dataset.permOpen)];
        if (!p) return;
        switchView("map");
        if (isOfficial) {
          $("lyr-wiup-official").checked = true;
          renderMapLayers();
          setTimeout(() => {
            if (p.center) mapSetView(p.center[0], p.center[1], 13);
            openDetailPanel(buildWiupOfficialDetail(p));
          }, 160);
        } else {
          $("lyr-grade-e").checked = true;
          renderMapLayers();
          setTimeout(() => {
            if (p.anchorCenter) mapSetView(p.anchorCenter[0], p.anchorCenter[1], 13);
            openDetailPanel(buildCuratedPermitDetail(p));
          }, 160);
        }
      });
    });

    renderPagination("perm-pagination", STATE.permPage, totalPages, (pg) => {
      STATE.permPage = pg;
      renderPermitsTable();
    });
  }

  // ===========================================================================
  // OBSERVASI SERVER (/api/observations — DRAWER PETA TAMBANG)
  // ===========================================================================
  function renderObservationList() {
    const host = $("obs-list");
    if (!host) return;
    if ($("obs-storage-notice") && STATE.obsStorageNotice) {
      $("obs-storage-notice").textContent = STATE.obsStorageNotice;
    }
    const canVerify = ["admin", "verifikator"].includes(STATE.authState.role);
    const all = getAllObservations();
    host.innerHTML = all
      .map(
        (o) => `
      <div class="mini-row">
        <div>
          <strong>${esc(o.title)}</strong>
          <small>${esc(o.regency)}, ${esc(o.province || "")} • <span class="mono">${Number(o.lat).toFixed(4)}, ${Number(o.lng).toFixed(4)}</span> • Keyakinan: ${esc(o.confidenceLevel)}</small>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="grade-pill grade-D">${esc(o.observation_status || o.observationStatus)}</span>
          ${
            canVerify && String(o.id).startsWith("obs-")
              ? `<button class="btn btn-outline btn-xs" type="button" data-verify-obs="${esc(o.id)}" data-verify-st="terverifikasi">Verifikasi</button>`
              : ""
          }
        </div>
      </div>`
      )
      .join("");

    host.querySelectorAll("[data-verify-obs]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const resp = await fetch("/api/observations", {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: btn.dataset.verifyObs, status: btn.dataset.verifySt })
        });
        const j = await resp.json();
        showToast(j.ok ? "Status observasi diperbarui & dicatat pada audit log." : j.error || "Gagal memverifikasi.");
        fetchServerObservations();
      });
    });
  }

  // ===========================================================================
  // VIEW 5: ANALITIK WILAYAH NASIONAL (38 PROVINSI / 514 KAB/KOTA + PAGINASI)
  // ===========================================================================
  function getFilteredAnalyticsRegencies() {
    const regFilter = $("ana-region-filter")?.value || "all";
    const provFilter = $("ana-prov-filter")?.value || "all";
    const q = ($("ana-search")?.value || "").trim().toLowerCase();
    const byRegWiup = (STATE.wiupSummary || STATE.wiupData)?.byRegency || {};
    const byRegEsdm = STATE.esdmData?.byRegency || {};

    return REF.REGENCIES
      .filter((r) => {
        if (regFilter !== "all" && r.region !== regFilter) return false;
        if (provFilter !== "all" && r.province !== provFilter) return false;
        if (q && !`${r.name} ${r.province} ${r.region} ${r.bpsCode}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const wa = byRegWiup[a.name] || 0;
        const wb = byRegWiup[b.name] || 0;
        if (wb !== wa) return wb - wa;
        const ea = byRegEsdm[a.name]?.minerbaCount || 0;
        const eb = byRegEsdm[b.name]?.minerbaCount || 0;
        if (eb !== ea) return eb - ea;
        return a.bpsCode.localeCompare(b.bpsCode);
      });
  }

  function renderAnalytics() {
    const esdm = STATE.esdmData;
    const wiup = STATE.wiupSummary || STATE.wiupData;
    const regs = getFilteredAnalyticsRegencies();
    const anaPageSize = 25;
    const totalPages = Math.max(1, Math.ceil(regs.length / anaPageSize));
    if (STATE.anaPage > totalPages) STATE.anaPage = 1;
    const start = (STATE.anaPage - 1) * anaPageSize;
    const slice = regs.slice(start, start + anaPageSize);

    const enfCountByReg = {};
    for (const e of CURATED.enforcements) enfCountByReg[e.regency] = (enfCountByReg[e.regency] || 0) + 1;

    if ($("ana-count-label")) {
      $("ana-count-label").textContent = `Menampilkan ${slice.length} dari ${fmtNum(regs.length)} Kabupaten/Kota (Total Nasional: 514 • Halaman ${STATE.anaPage}/${totalPages})`;
    }

    $("ana-regency-tbody").innerHTML = slice.length
      ? slice
          .map((r) => {
            const rs = esdm?.byRegency?.[r.name];
            const mCnt = rs?.minerbaCount || 0;
            const wCnt = wiup?.byRegency?.[r.name] || 0;
            const eCnt = enfCountByReg[r.name] || 0;
            const comms = rs ? Object.entries(rs.commodities || {}).sort((a, b) => b[1] - a[1]).slice(0, 4) : [];
            const commHtml = comms.length
              ? comms.map(([c, n]) => `<span class="comm-tag">${esc(c)} (${n})</span>`).join(" ")
              : wCnt > 0
                ? '<span class="badge badge-ok">WIUP PostGIS Terdata</span>'
                : '<span class="badge badge-neutral">Belum ditemukan data resmi</span>';

            return `
              <tr>
                <td class="mono">${esc(r.bpsCode)}</td>
                <td><strong>${esc(r.name)}</strong></td>
                <td>${esc(r.province)}<br/><small class="text-muted">${esc(r.region || "Indonesia")}</small></td>
                <td>${wCnt > 0 ? `<strong>${fmtNum(wCnt)}</strong> <small class="text-muted">(Grade A)</small>` : '<span class="text-muted">Belum ditemukan</span>'}</td>
                <td>${mCnt > 0 ? `<strong>${fmtNum(mCnt)}</strong>` : '<span class="text-muted">—</span>'}</td>
                <td>${eCnt > 0 ? `<span class="badge badge-warn">${eCnt} rilis</span>` : '<span class="text-muted">—</span>'}</td>
                <td>${commHtml}</td>
                <td><button class="btn btn-outline btn-xs" type="button" data-ana-zoom="${esc(r.name)}" data-ana-prov="${esc(r.province)}" data-ana-region="${esc(r.region || "all")}">Peta</button></td>
              </tr>`;
          })
          .join("")
      : '<tr><td colspan="8" class="text-center text-muted">Tidak ditemukan kabupaten/kota yang cocok dengan pencarian.</td></tr>';

    $("ana-regency-tbody").querySelectorAll("[data-ana-zoom]").forEach((btn) => {
      btn.addEventListener("click", () => focusRegencyOnMap(btn.dataset.anaProv, btn.dataset.anaZoom, btn.dataset.anaRegion));
    });

    renderPagination("ana-pagination", STATE.anaPage, totalPages, (pg) => {
      STATE.anaPage = pg;
      renderAnalytics();
    });

    const commCards = $("ana-commodity-cards");
    if (commCards) {
      commCards.innerHTML = REF.COMMODITY_GROUPS.filter((g) => g.isMinerba)
        .map((g) => {
          const gd = esdm?.byGroup?.[g.code];
          const cnt = gd?.count || 0;
          const wCnt = wiup?.byGroup?.[g.code] || 0;
          const entries = Object.entries(gd?.commodities || {}).sort((a, b) => b[1] - a[1]);
          return `
            <div class="comm-box">
              <div class="comm-box-head">
                <strong style="color:${g.color};">${esc(g.name)}</strong>
                <span class="badge ${cnt + wCnt > 0 ? "badge-ok" : "badge-neutral"}">${cnt + wCnt > 0 ? `${fmtNum(wCnt)} WIUP • ${fmtNum(cnt)} ESDM` : "Belum ditemukan data resmi"}</span>
              </div>
              <small class="text-muted">${esc(g.legalBasis)}</small>
              <div class="comm-tags">
                ${entries.length ? entries.map(([name, n]) => `<span class="comm-tag">${esc(name)}: <strong>${n}</strong></span>`).join("") : '<span class="text-muted small-note">Tidak ada data resmi terverifikasi pada wilayah ini.</span>'}
              </div>
            </div>`;
        })
        .join("");
    }

    const energyGrid = $("ana-energy-grid");
    if (energyGrid) {
      const pb = esdm?.energyLayers?.panasBumi || [];
      const wkp = wiup?.wkpEnergy?.records || [];
      const mg = esdm?.energyLayers?.wkMigas || [];
      energyGrid.innerHTML = `
        <div class="comm-box">
          <div class="comm-box-head"><strong>Panas Bumi (Titik ESDM &amp; Poligon WKP BIG)</strong><span class="grade-pill grade-A">${fmtNum(pb.length)} titik • ${wkp.length} WKP</span></div>
          <p class="small-note text-muted">Sektor Energi Non-Minerba (UU Panas Bumi). Dikeluarkan dari statistik Minerba.</p>
          <div class="comm-tags">
            ${wkp.map((x) => `<span class="comm-tag"><strong>${esc(x.name)}</strong> (${fmtNum(x.officialAreaHa)} ha)</span>`).join("")}
            ${pb.slice(0, 6).map((x) => `<span class="comm-tag">${esc(x.name)} (${esc(x.regency)})</span>`).join("")}
          </div>
        </div>
        <div class="comm-box">
          <div class="comm-box-head"><strong>Wilayah Kerja Migas Konvensional (Ditjen Migas)</strong><span class="grade-pill grade-A">${mg.length} poligon Grade A</span></div>
          <p class="small-note text-muted">Sektor Energi Non-Minerba (UU Migas).</p>
          <div class="mini-list">
            ${mg.map((m) => `<div class="mini-row"><div><strong>${esc(m.name)}</strong><small>${esc(m.operator)} • ${fmtNum(m.areaHa)} ha</small></div><span class="badge badge-energy">${esc(m.status)}</span></div>`).join("") || '<span class="text-muted small-note">Memuat...</span>'}
          </div>
        </div>`;
    }
  }

  // ===========================================================================
  // VIEW 6: MONITORING SUMBER & KUALITAS DATA GIS
  // ===========================================================================
  function renderQualityView() {
    const grades = computeGradeCounts();
    const esdm = STATE.esdmData;
    const wiup = STATE.wiupSummary || STATE.wiupData;
    const st = STATE.statusData;

    $("qual-kpi-grid").innerHTML = `
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Poligon WIUP Nasional (PostGIS)</span><span class="grade-pill grade-A">Grade A</span></div><div class="kpi-value">${fmtNum(wiup?.summary?.totalPolygons || 0)}</div><div class="kpi-meta">BIG One Map Layer 4 • ${st?.syncedProvinceCount ?? 0}/38 provinsi tersinkron</div></article>
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Cakupan Wilayah PostGIS</span><span class="grade-pill grade-A">38 Prov / 514 Kab</span></div><div class="kpi-value">${fmtNum(REF.REGENCIES.length)}</div><div class="kpi-meta">GIST spatial index + B-tree index kode_provinsi &amp; region</div></article>
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Fasilitas (C) &amp; Observasi/Penindakan (D)</span><span class="grade-pill grade-C">C &amp; D</span></div><div class="kpi-value">${fmtNum(grades.C + grades.D)}</div><div class="kpi-meta">${grades.C} titik fasilitas • ${grades.D} rilis penindakan &amp; observasi</div></article>
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Sketsa Ilustrasi Terkarantina</span><span class="grade-pill grade-E">Grade E</span></div><div class="kpi-value">${fmtNum(grades.E)}</div><div class="kpi-meta">OFF default &amp; ditolak pada Cek Koordinat resmi</div></article>
    `;

    if (st?.services) {
      $("qual-last-check").textContent = `Diperiksa: ${st.witaTime} • Jadwal sinkronisasi server: ${st.syncSchedule} (berikutnya: ${fmtWita(st.nextScheduledSyncIso)})`;
      $("qual-connectors-tbody").innerHTML = st.services
        .map(
          (s) => `
        <tr>
          <td><strong><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.nama)} ↗</a></strong><br/><small class="text-muted">${esc(s.agency)}</small></td>
          <td><small>${esc(s.jenisLayanan)}</small></td>
          <td>${statusAksesBadge(s.statusAkses)}</td>
          <td>${updateLabelBadge(s.labelPembaruan)}</td>
          <td class="mono">${s.jumlahDataDiambil !== null && s.jumlahDataDiambil !== undefined ? fmtNum(s.jumlahDataDiambil) : "Katalog / Tile"}</td>
          <td>
            <small><strong>Sumber:</strong> ${esc(s.tanggalPembaruanSumber || "—")}</small><br/>
            <small class="text-muted"><strong>Ambil:</strong> ${esc(fmtWita(s.waktuPengambilanTerakhir))}</small>
          </td>
          <td><small>${esc(s.jadwalSinkronisasi)}</small></td>
          <td>
            ${s.pesanError ? `<div class="badge badge-err" style="white-space:normal;border-radius:6px;margin-bottom:4px;">${esc(s.pesanError)}</div><br/>` : ""}
            <small class="text-muted">${esc(s.catatan)}</small>
          </td>
        </tr>`
        )
        .join("");
    }

    const issues = [
      {
        code: "wiup_snapshot_cadence",
        sev: "sedang",
        entity: `BIG One Map WIUP (${wiup?.summary?.totalPolygons || 0} poligon Grade A)`,
        desc: `Poligon resmi WIUP publik tersedia tanpa login hingga tanggal pembaruan sumber ${wiup?.source_updated_at || "2022-06-28"}. Perubahan SK/pencabutan pasca-2022 diverifikasi di MODI/MOMI.`,
        status: "terverifikasi"
      },
      {
        code: "source_auth_required",
        sev: "tinggi",
        entity: "MOMI WIUP_Publish & MODI / MinerbaOne CAS",
        desc: "Endpoint internal MOMI (CONT_0001) & autentikasi CAS MinerbaOne tidak dibypass. Pembaruan kadastral pasca-2022 didukung melalui modul Impor GeoJSON Terverifikasi.",
        status: "menunggu_dokumen"
      },
      {
        code: "quarantined_grade_e",
        sev: "sedang",
        entity: `${CURATED.permits.length} sketsa arsip terkurasi (Grade E)`,
        desc: "Seluruh sketsa ilustrasi Grade E dikarantina (OFF by default) dan tidak pernah dipakai dalam verifikasi Cek Koordinat.",
        status: "terverifikasi"
      },
      {
        code: "database_persistence",
        sev: (STATE.syncData?.database?.tablesReady || st?.database?.tablesReady) ? "rendah" : "tinggi",
        entity: STATE.syncData?.database?.provider || st?.database?.provider || "PostgreSQL + PostGIS",
        desc: STATE.syncData?.database?.message || st?.database?.message || "Memeriksa koneksi database...",
        status: (STATE.syncData?.database?.tablesReady || st?.database?.tablesReady) ? "terverifikasi" : "belum_diperiksa"
      }
    ];
    const sevCls = { kritis: "badge-err", tinggi: "badge-warn", sedang: "badge-info", rendah: "badge-ok" };
    $("qual-issues-tbody").innerHTML = issues
      .map((it) => `<tr><td class="mono">${esc(it.code)}</td><td><span class="badge ${sevCls[it.sev]}">${esc(it.sev)}</span></td><td><strong>${esc(it.entity)}</strong></td><td>${esc(it.desc)}</td><td><span class="badge badge-neutral">${esc(it.status)}</span></td></tr>`)
      .join("");
  }

  // ===========================================================================
  // VIEW 8: BERITA & INFORMASI
  // ===========================================================================
  async function fetchLiveNews() {
    const grid = $("news-grid");
    if (grid) grid.innerHTML = '<div class="empty-state-sm">Mengambil umpan berita RSS...</div>';
    try {
      STATE.newsData = await fetch("/api/live-news").then((r) => r.json());
      renderNews();
    } catch {
      if (grid) grid.innerHTML = '<div class="empty-state-sm">Umpan berita RSS sedang tidak terjangkau.</div>';
    }
  }

  function renderNews() {
    const grid = $("news-grid");
    if (!grid || !STATE.newsData?.ok) return;
    $("news-fetched-stamp").textContent = `NEAR REAL-TIME (Polling RSS 5 mnt) • Diambil: ${STATE.newsData.witaTime}`;
    const q = ($("news-search")?.value || "").trim().toLowerCase();
    const prov = $("news-province")?.value || "all";
    const cat = $("news-category")?.value || "all";
    const items = (STATE.newsData.items || []).filter((it) => {
      if (prov !== "all" && it.provinsi !== prov && it.provinsi !== "Nasional (Indonesia)") return false;
      if (cat !== "all" && it.kategori !== cat) return false;
      if (q && !`${it.title} ${it.source} ${it.komoditas}`.toLowerCase().includes(q)) return false;
      return true;
    });
    grid.innerHTML = items.length
      ? items
          .map(
            (it) => `
        <article class="news-card">
          <div>
            <div class="badge-row"><span class="badge badge-neutral">${esc(it.kategori)}</span><span class="badge badge-neutral">${esc(it.provinsi)}</span></div>
            <h4><a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.title)} ↗</a></h4>
          </div>
          <div class="news-meta"><span>${esc(it.source)}</span><span>${it.timestamp ? esc(fmtWita(new Date(it.timestamp).toISOString())) : ""}</span></div>
        </article>`
          )
          .join("")
      : '<div class="empty-state-sm">Tidak ada berita cocok dengan filter.</div>';
  }

  // ===========================================================================
  // VIEW 9: ADMINISTRASI, DB POSTGIS & SINKRONISASI OTOMATIS 1 JAM REALTIME
  // ===========================================================================
  let AUTO_SYNC_RUNNING = false;
  let AUTO_SYNC_COOLDOWN_UNTIL = 0;

  function fmtCountdown(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h > 0 ? `${pad(h)}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function updateCountdownTick() {
    const sync = STATE.syncData;
    if (!sync?.nextSyncIso) return;
    const intervalSec = Number(sync.intervalSeconds || 3600);
    const nextMs = Date.parse(sync.nextSyncIso);
    const remSec = Math.max(0, Math.ceil((nextMs - Date.now()) / 1000));
    const elapsedPct = Math.min(100, Math.max(0, ((intervalSec - remSec) / intervalSec) * 100));

    if ($("adm-countdown-clock")) {
      $("adm-countdown-clock").textContent = AUTO_SYNC_RUNNING
        ? "Menyinkronkan otomatis..."
        : `${fmtCountdown(remSec)} lagi`;
    }
    if ($("adm-sync-progress")) {
      $("adm-sync-progress").style.width = `${elapsedPct.toFixed(1)}%`;
    }
    if ($("header-sync-text") && (STATE.wiupSummary?.ok || STATE.wiupData?.ok)) {
      const wiupN = STATE.wiupSummary?.summary?.totalPolygons || STATE.wiupData?.summary?.totalPolygons || 0;
      $("header-sync-text").textContent = AUTO_SYNC_RUNNING
        ? "Auto-Sync Chunk berjalan..."
        : `PostGIS NKRI: ${fmtNum(wiupN)} WIUP • 38 Prov • Auto ${fmtCountdown(remSec)}`;
    }

    // Trigger otomatis tanpa klik manual begitu countdown 1 jam mencapai 00:00 (dengan backoff 30 dtk)
    if (remSec <= 0 && !AUTO_SYNC_RUNNING && Date.now() >= AUTO_SYNC_COOLDOWN_UNTIL) {
      triggerAutomaticHourlySync();
    }
  }

  async function triggerAutomaticHourlySync() {
    if (AUTO_SYNC_RUNNING) return;
    AUTO_SYNC_RUNNING = true;
    AUTO_SYNC_COOLDOWN_UNTIL = Date.now() + 30_000;
    if ($("adm-sync-feedback")) {
      $("adm-sync-feedback").innerHTML = '<span class="badge badge-info">Auto-Sync 1 Jam</span> Sedang menyinkronkan BIG One Map &amp; Geoportal ESDM ke PostgreSQL/PostGIS secara otomatis...';
    }
    updateCountdownTick();
    try {
      const resp = await fetch("/api/sync?auto=1", { credentials: "same-origin" });
      const data = await resp.json();
      if (data?.ok) {
        STATE.syncData = data;
        if (data.autoTriggered) {
          if ($("adm-sync-feedback")) {
            $("adm-sync-feedback").innerHTML = `<span class="badge badge-ok">Sinkronisasi Otomatis Selesai</span> ${fmtNum(data.lastAutoRun?.records_fetched || 0)} data resmi diperbarui pada ${esc(fmtWita(data.lastSyncIso))}.`;
          }
          showToast("Sinkronisasi otomatis 1 jam selesai — data terbaru dimuat.");
          await loadCoreBackendData(false);
        } else {
          renderAdminView();
        }
      }
    } catch {
      // retry setelah cooldown 30 detik
    } finally {
      AUTO_SYNC_RUNNING = false;
      updateCountdownTick();
    }
  }

  function startHourlyAutoSyncLoop() {
    if (STATE._syncTimerStarted) return;
    STATE._syncTimerStarted = true;
    setInterval(updateCountdownTick, 1000);
  }

  async function fetchAuthAndSync() {
    try {
      const [auth, sync] = await Promise.all([
        fetch("/api/auth-session", { credentials: "same-origin" }).then((r) => r.json()),
        fetch("/api/sync?auto=1", { credentials: "same-origin" }).then((r) => r.json())
      ]);
      if (auth?.ok) STATE.authState = auth;
      if (sync?.ok) STATE.syncData = sync;
      renderAdminView();
      renderQualityView();
      renderObservationList();
      updateCountdownTick();
    } catch {
      // ignore
    }
  }

  function renderAdminView() {
    const sync = STATE.syncData;
    const db = sync?.database || STATE.statusData?.database;
    const role = STATE.authState?.role || sync?.actorRole || "publik";
    const roleMap = {
      publik: "Publik (Tanpa Login — Baca Data Publik)",
      operator: "Operator Data (Cookie HttpOnly Aktif)",
      verifikator: "Verifikator GIS (Cookie HttpOnly Aktif)",
      admin: "Administrator (Cookie HttpOnly Aktif)"
    };
    $("adm-role-label").textContent = roleMap[role] || role;

    if ($("adm-db-status") && db) {
      const badge = db.connected
        ? db.postgisAvailable && db.tablesReady
          ? '<span class="badge badge-ok">PostgreSQL + PostGIS Aktif</span>'
          : '<span class="badge badge-warn">Terhubung — Perlu Migrasi</span>'
        : '<span class="badge badge-err">Koneksi Database Bermasalah</span>';

      const metricsHtml = db.connected
        ? `<div class="db-metrics-grid">
            <div class="db-metric-chip"><small>PostGIS</small><strong class="mono">${esc((db.postgisVersion || "3.3").split(" ")[0])}</strong></div>
            <div class="db-metric-chip"><small>Provinsi</small><strong>${fmtNum(db.provinceCount || 38)}</strong></div>
            <div class="db-metric-chip"><small>Kab/Kota</small><strong>${fmtNum(db.regencyCount || 514)}</strong></div>
            <div class="db-metric-chip"><small>WIUP PostGIS</small><strong>${fmtNum(db.persistedWiupCount || 0)}</strong></div>
            <div class="db-metric-chip"><small>PPKH PostGIS</small><strong>${fmtNum(db.persistedPpkhCount || 0)}</strong></div>
            <div class="db-metric-chip"><small>Observasi</small><strong>${fmtNum(db.persistedObservationCount || 0)}</strong></div>
          </div>`
        : "";

      $("adm-db-status").innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap;">
          <strong>${esc(db.provider || "PostgreSQL + PostGIS")}</strong>
          ${badge}
        </div>
        <div>${esc(db.message)}</div>
        ${db.pgVersion ? `<div class="small-note mono text-muted">${esc(String(db.pgVersion).split(",")[0])}</div>` : ""}
        ${metricsHtml}`;
    }

    if (sync) {
      $("adm-cron-info").textContent = `${sync.cronSchedule}`;
      if ($("adm-last-sync-text")) $("adm-last-sync-text").textContent = sync.lastSyncIso ? fmtWita(sync.lastSyncIso) : "Menjalankan sinkronisasi perdana...";
      if ($("adm-next-sync-text")) $("adm-next-sync-text").textContent = sync.nextSyncIso ? fmtWita(sync.nextSyncIso) : "—";
      updateCountdownTick();

      if ($("adm-chunk-select") && Array.isArray(sync.chunks) && $("adm-chunk-select").options.length <= 1) {
        $("adm-chunk-select").innerHTML =
          '<option value="">Otomatis (Chunk Berikutnya)</option>' +
          sync.chunks.map((c) => `<option value="${esc(c.key)}">${esc(c.label)}</option>`).join("");
      }

      // Render tabel progres 38 provinsi (sync_region_status)
      const regRows = sync.regionSyncStatus || STATE.wiupSummary?.regionSyncStatus || [];
      if ($("adm-region-sync-summary") && regRows.length) {
        const byReg = {};
        for (const r of regRows) {
          if (!byReg[r.region]) byReg[r.region] = { total: 0, ok: 0, wiup: 0 };
          byReg[r.region].total++;
          if (r.status === "success") byReg[r.region].ok++;
          byReg[r.region].wiup += Number(r.wiup_count || 0);
        }
        $("adm-region-sync-summary").innerHTML = Object.entries(byReg)
          .map(([regName, stObj]) => `<span class="badge ${stObj.ok === stObj.total ? "badge-ok" : stObj.ok > 0 ? "badge-info" : "badge-neutral"}">${esc(regName)}: ${stObj.ok}/${stObj.total} Prov (${fmtNum(stObj.wiup)} WIUP)</span>`)
          .join("");
      }
      if ($("adm-region-sync-tbody")) {
        $("adm-region-sync-tbody").innerHTML = regRows.length
          ? regRows
              .map(
                (r) => `
              <tr>
                <td><strong>${esc(r.region)}</strong></td>
                <td><span class="mono">${esc(r.kode_provinsi)}</span> — ${esc(r.nama_provinsi)}</td>
                <td><span class="badge ${r.status === "success" ? "badge-ok" : r.status === "failed" ? "badge-err" : "badge-neutral"}">${esc(r.status)}</span></td>
                <td class="mono">${fmtNum(r.wiup_count || 0)}</td>
                <td class="mono">${r.last_synced_at ? esc(fmtWita(r.last_synced_at)) : "Menunggu giliran chunk"}</td>
              </tr>`
              )
              .join("")
          : '<tr><td colspan="5" class="text-center text-muted">Menunggu data status sinkronisasi 38 provinsi...</td></tr>';
      }

      const runs = sync.recentRuns || [];
      $("adm-runs-tbody").innerHTML = runs.length
        ? runs
            .map(
              (r) => `
          <tr>
            <td class="mono">${esc(fmtWita(r.started_at))}</td>
            <td><span class="badge ${r.trigger_type === "auto_hourly" ? "badge-ok" : "badge-info"}">${esc(r.trigger_type)}</span></td>
            <td><span class="badge ${r.status === "success" ? "badge-ok" : "badge-warn"}">${esc(r.status)}</span></td>
            <td class="mono">${fmtNum(r.records_fetched)} / ${fmtNum(r.records_upserted)} / ${fmtNum(r.records_rejected)}</td>
            <td class="mono">${esc((r.checksum_sha256 || "—").slice(0, 14))}</td>
            <td>${esc(r.triggered_by || "system")}</td>
          </tr>`
            )
            .join("")
        : '<tr><td colspan="6" class="text-center text-muted">Menunggu catatan sinkronisasi otomatis pertama...</td></tr>';

      if ($("adm-audit-tbody")) {
        const audits = sync.auditLogs;
        if (Array.isArray(audits) && audits.length > 0) {
          $("adm-audit-tbody").innerHTML = audits
            .map(
              (a) => `
            <tr>
              <td class="mono">${esc(fmtWita(a.created_at))}</td>
              <td><strong>${esc(a.actor_id)}</strong></td>
              <td><span class="badge badge-neutral">${esc(a.actor_role)}</span></td>
              <td class="mono">${esc(a.action)}</td>
              <td class="mono">${esc(a.entity_table || "—")} ${a.entity_id ? `(${esc(a.entity_id)})` : ""}</td>
            </tr>`
            )
            .join("");
        } else if (role === "admin" || role === "verifikator") {
          $("adm-audit-tbody").innerHTML = '<tr><td colspan="5" class="text-center text-muted">Belum ada catatan audit log.</td></tr>';
        } else {
          $("adm-audit-tbody").innerHTML = '<tr><td colspan="5" class="text-center text-muted">Login sebagai Verifikator atau Administrator untuk meninjau log audit sistem.</td></tr>';
        }
      }
    }
  }

  async function runGeoJsonImport(mode) {
    const out = $("imp-result");
    const sourceName = $("imp-source").value.trim();
    const sourceDocDate = $("imp-date").value;
    const qualityGrade = $("imp-grade").value;
    const rawJson = $("imp-json").value.trim();
    if (!sourceName || !rawJson) return showToast("Lengkapi Sumber Resmi dan payload GeoJSON.");
    let geojson;
    try {
      geojson = JSON.parse(rawJson);
    } catch {
      out.classList.remove("hidden");
      out.innerHTML = '<span class="badge badge-err">JSON Tidak Valid</span>';
      return;
    }
    out.classList.remove("hidden");
    out.textContent = "Memvalidasi geometri EPSG:4326...";
    const resp = await fetch("/api/import", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, sourceName, sourceDocDate, qualityGrade, geojson })
    });
    const data = await resp.json();
    out.innerHTML = data.ok
      ? `<div class="badge-row"><span class="badge badge-ok">Valid: ${data.acceptedCount}</span><span class="badge ${data.rejectedCount ? "badge-err" : "badge-neutral"}">Ditolak: ${data.rejectedCount}</span></div><p class="small-note">${esc(data.message)}</p>`
      : `<span class="badge badge-err">Ditolak (HTTP ${resp.status})</span> ${esc(data.error)}`;
  }

  // ===========================================================================
  // EKSPOR CSV & GEOJSON
  // ===========================================================================
  function exportDirectoryCsv() {
    const rows = getFilteredDirectoryRows();
    const now = new Date().toISOString();
    const lines = [
      `# exported_at=${now}; crs=EPSG:4326; tab=${STATE.dirTab}; attribution=BIG One Map KSP & Badan Geologi ESDM`,
      ["nama", "provinsi", "kabupaten_kota", "kelompok", "komoditas", "tahap", "koordinat", "data_grade", "sumber"].join(",")
    ];
    for (const r of rows) lines.push([r.name, r.province, r.regency, r.groupName, r.commodity, r.stage, r.coord, `Grade ${r.grade}`, r.source].map(csvCell).join(","));
    triggerDownload(`direktori-sulawesi-${STATE.dirTab}-${now.slice(0, 10)}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
  }

  function exportPermitsCsv() {
    const rows = getFilteredPermits();
    const now = new Date().toISOString();
    const lines = [
      `# exported_at=${now}; crs=EPSG:4326; tab=${STATE.permTab}; attribution=BIG One Map KSP (Wali Data: Kementerian ESDM)`,
      ["perusahaan", "provinsi", "kabupaten_kota", "komoditas", "jenis_izin", "nomor_sk", "kode_wiup", "luas_ha", "status_izin", "status_kegiatan", "status_pencabutan", "catatan_pengawasan", "status_penindakan", "observasi_satelit", "source_id", "source_updated_at", "data_grade"].join(",")
    ];
    for (const p of rows) {
      lines.push(
        [
          p.companyName, p.province, p.regency, p.commodity, p.permitType, p.permitNumber, p.wiupCode || "",
          p.officialAreaHa ?? "", p.status_izin, p.status_kegiatan, p.status_pencabutan, p.catatan_pengawasan,
          p.status_penindakan, p.observasi_satelit, p.source_id, p.source_updated_at || "", p.data_grade
        ].map(csvCell).join(",")
      );
    }
    triggerDownload(`perizinan-wiup-sulawesi-${STATE.permTab}-${now.slice(0, 10)}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
  }

  function exportPermitsGeoJson() {
    if (STATE.permTab === "official") {
      const prov = $("perm-province")?.value || "all";
      const reg = $("perm-regency")?.value || "all";
      const qs = new URLSearchParams({ format: "geojson" });
      if (prov !== "all") qs.set("province", prov);
      if (reg !== "all") qs.set("regency", reg);
      window.open(`/api/official-wiup?${qs.toString()}`, "_blank");
      return;
    }
    const rows = getFilteredPermits();
    const fc = {
      type: "FeatureCollection",
      metadata: { exportedAt: new Date().toISOString(), crs: "EPSG:4326", data_grade: "E", warning: "Arsip ilustrasi Grade E — bukan batas izin resmi." },
      features: rows
        .filter((p) => Array.isArray(p.anchorCenter))
        .map((p) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [p.anchorCenter[1], p.anchorCenter[0]] },
          properties: { companyName: p.companyName, province: p.province, regency: p.regency, status_izin: p.status_izin, status_penindakan: p.status_penindakan, data_grade: "E", source_id: p.source_id }
        }))
    };
    triggerDownload(`arsip-perizinan-grade-e-${new Date().toISOString().slice(0, 10)}.geojson`, JSON.stringify(fc, null, 2), "application/geo+json");
  }

  function exportAnalyticsCsv() {
    const regs = getFilteredAnalyticsRegencies();
    const byRegWiup = (STATE.wiupSummary || STATE.wiupData)?.byRegency || {};
    const now = new Date().toISOString();
    const lines = [
      `# Analitik Wilayah Indonesia (38 Provinsi / 514 Kab/Kota); exported_at=${now}; crs=EPSG:4326; source=BIG One Map PostGIS & Geoportal ESDM (Grade A)`,
      ["kode_bps", "pulau_region", "provinsi", "kabupaten_kota", "poligon_wiup_postgis_grade_a", "titik_esdm_grade_a", "komoditas_terverifikasi"].join(",")
    ];
    for (const r of regs) {
      const rs = STATE.esdmData?.byRegency?.[r.name];
      const wCnt = byRegWiup[r.name] || 0;
      lines.push([r.bpsCode, r.region || "Indonesia", r.province, r.name, wCnt, rs?.minerbaCount || 0, rs ? Object.keys(rs.commodities || {}).join("; ") || "Belum ditemukan" : wCnt > 0 ? "WIUP Terdata" : "Belum ditemukan"].map(csvCell).join(","));
    }
    triggerDownload(`analitik-indonesia-kabkota-${now.slice(0, 10)}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
  }

  // ===========================================================================
  // EVENT BINDINGS & INIT
  // ===========================================================================
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.view)));
    document.querySelectorAll("[data-goto-view]").forEach((el) => el.addEventListener("click", () => switchView(el.dataset.gotoView)));
    $("mobile-nav-btn")?.addEventListener("click", () => $("primary-nav").classList.toggle("open"));
    $("glossary-btn")?.addEventListener("click", () => $("glossary-modal").classList.remove("hidden"));
    $("btn-close-glossary")?.addEventListener("click", () => $("glossary-modal").classList.add("hidden"));
    $("glossary-modal")?.addEventListener("click", (e) => { if (e.target === $("glossary-modal")) $("glossary-modal").classList.add("hidden"); });

    $("btn-refresh-all")?.addEventListener("click", () => loadCoreBackendData(true));
    $("btn-recheck-connectors")?.addEventListener("click", () => loadCoreBackendData(false));
    $("btn-refresh-db")?.addEventListener("click", fetchAuthAndSync);
    $("btn-refresh-news")?.addEventListener("click", fetchLiveNews);

    $("f-region")?.addEventListener("change", () => {
      const regVal = $("f-region").value;
      updateCascadingProvinces("f-region", "f-province", "f-regency", true);
      if (regVal !== "all" && REGION_MAP[regVal]) {
        const rm = REGION_MAP[regVal];
        mapSetView(rm.lat, rm.lng, rm.zoom || 6);
        fetchRegionalEsdmAndAdmin(regVal, "all");
      } else {
        mapSetView(INDONESIA_VIEW.center[0], INDONESIA_VIEW.center[1], INDONESIA_VIEW.zoom);
      }
      renderAdminLayer();
      renderMapLayers();
    });
    $("f-province")?.addEventListener("change", () => {
      const provVal = $("f-province").value;
      updateCascadingRegencies("f-region", "f-province", "f-regency", true);
      if (provVal !== "all" && PROVINCE_MAP[provVal]) {
        const pm = PROVINCE_MAP[provVal];
        mapSetView(pm.lat, pm.lng, 8);
        fetchRegionalEsdmAndAdmin($("f-region")?.value || pm.region, provVal);
      }
      renderAdminLayer();
      renderMapLayers();
    });
    $("f-regency")?.addEventListener("change", () => {
      renderAdminLayer();
      renderMapLayers();
      const reg = REGENCY_MAP[$("f-regency").value];
      if (reg) mapSetView(reg.lat, reg.lng, 11);
    });
    $("f-group")?.addEventListener("change", () => {
      updateDynamicFilters();
      if (STATE.map) fetchViewportWiup(STATE.map.getBounds(), STATE.map.getZoom());
      renderMapLayers();
    });
    ["f-map-search", "f-commodity", "f-company", "f-permit-type", "f-permit-status", "f-activity-status", "f-grade"].forEach((id) => {
      $(id)?.addEventListener("input", renderMapLayers);
      $(id)?.addEventListener("change", renderMapLayers);
    });
    ["lyr-admin", "lyr-wiup-official", "lyr-ppkh-official", "lyr-community-land", "lyr-esdm-minerba", "lyr-facilities", "lyr-enforcement", "lyr-observations", "lyr-energy", "lyr-grade-e", "flt-audit-sesuai", "flt-audit-mendahului", "flt-audit-tanpa-izin", "flt-audit-belum-bukaan"].forEach((id) => {
      $(id)?.addEventListener("change", () => { if (id === "lyr-admin") renderAdminLayer(); renderMapLayers(); });
    });

    // Time Slider 2010–2026 & Mode Perbandingan (Swipe)
    const yearOpts = [];
    for (let y = 2010; y <= 2026; y++) yearOpts.push(`<option value="${y}">${y}</option>`);
    if ($("swipe-year-left")) {
      $("swipe-year-left").innerHTML = yearOpts.join("");
      $("swipe-year-left").value = String(STATE.timeline.leftYear);
    }
    if ($("swipe-year-right")) {
      $("swipe-year-right").innerHTML = yearOpts.join("");
      $("swipe-year-right").value = String(STATE.timeline.rightYear);
    }

    $("time-slider-year")?.addEventListener("input", (e) => {
      STATE.timeline.year = Number(e.target.value);
      applyTimelineToMap();
    });
    $("btn-time-prev")?.addEventListener("click", () => {
      STATE.timeline.year = Math.max(2010, STATE.timeline.year - 1);
      applyTimelineToMap();
    });
    $("btn-time-next")?.addEventListener("click", () => {
      STATE.timeline.year = Math.min(2026, STATE.timeline.year + 1);
      applyTimelineToMap();
    });
    $("btn-time-play")?.addEventListener("click", () => {
      const tl = STATE.timeline;
      if (tl.playing) {
        clearInterval(tl.playTimer);
        tl.playing = false;
        if ($("btn-time-play")) $("btn-time-play").textContent = "▶";
        return;
      }
      if (tl.swipe) {
        tl.swipe = false;
        applyTimelineToMap();
      }
      tl.playing = true;
      if ($("btn-time-play")) $("btn-time-play").textContent = "❚❚";
      if (tl.year >= 2026) tl.year = 2010;
      applyTimelineToMap();
      tl.playTimer = setInterval(() => {
        tl.year = tl.year >= 2026 ? 2010 : tl.year + 1;
        applyTimelineToMap();
      }, 1500);
    });
    $("time-sensor-select")?.addEventListener("change", (e) => {
      STATE.timeline.sensor = e.target.value;
      applyTimelineToMap();
    });
    $("btn-time-swipe")?.addEventListener("click", () => {
      STATE.timeline.swipe = !STATE.timeline.swipe;
      if (STATE.timeline.swipe && STATE.activeBasemap === "roadmap") {
        STATE.map?.setMapType("hybrid");
        syncBasemapButtons("hybrid");
      }
      applyTimelineToMap();
    });
    $("swipe-year-left")?.addEventListener("change", (e) => {
      STATE.timeline.leftYear = Number(e.target.value);
      applyTimelineToMap();
    });
    $("swipe-year-right")?.addEventListener("change", (e) => {
      STATE.timeline.rightYear = Number(e.target.value);
      applyTimelineToMap();
    });
    $("swipe-divider-range")?.addEventListener("input", (e) => {
      setSwipePositionRatio(Number(e.target.value) / 100);
    });

    // Pointer-dragging langsung pada garis vertikal Swipe di atas peta
    const swipeDiv = $("map-swipe-divider");
    if (swipeDiv) {
      let dragging = false;
      const moveFromClientX = (clientX) => {
        const rect = $("main-map")?.getBoundingClientRect();
        if (!rect || rect.width <= 0) return;
        setSwipePositionRatio((clientX - rect.left) / rect.width);
      };
      swipeDiv.addEventListener("pointerdown", (e) => {
        dragging = true;
        swipeDiv.setPointerCapture?.(e.pointerId);
        e.preventDefault();
        e.stopPropagation();
      });
      window.addEventListener("pointermove", (e) => { if (dragging) moveFromClientX(e.clientX); });
      window.addEventListener("pointerup", () => { dragging = false; });
    }

    // Data Layer Lahan Warga (GeoJSON Uploader Terpisah)
    $("btn-load-community-geojson")?.addEventListener("click", () => $("community-geojson-file")?.click());
    $("community-geojson-file")?.addEventListener("change", (ev) => {
      const f = ev.target.files?.[0];
      if (f) handleCommunityGeoJsonUpload(f);
      ev.target.value = "";
    });
    $("btn-clear-community-land")?.addEventListener("click", () => {
      STATE.communityLandGeoJSON = null;
      if ($("community-land-status")) {
        $("community-land-status").textContent = "0 bidang dimuat (unggah GeoJSON EPSG:4326 terverifikasi — tanpa poligon fiktif).";
      }
      $("btn-clear-community-land")?.classList.add("hidden");
      renderMapLayersNow();
      showToast("Layer Lahan Warga dikosongkan.");
    });

    $("btn-reset-map-filters")?.addEventListener("click", () => {
      ["f-map-search"].forEach((id) => { if ($(id)) $(id).value = ""; });
      ["f-region", "f-province", "f-regency", "f-group", "f-commodity", "f-company", "f-permit-type", "f-permit-status", "f-activity-status", "f-grade"].forEach((id) => { if ($(id)) $(id).value = "all"; });
      ["flt-audit-sesuai", "flt-audit-mendahului", "flt-audit-tanpa-izin", "flt-audit-belum-bukaan"].forEach((id) => { if ($(id)) $(id).checked = true; });
      updateCascadingProvinces("f-region", "f-province", "f-regency", true);
      updateDynamicFilters();
      renderAdminLayer();
      renderMapLayers();
      mapSetView(INDONESIA_VIEW.center[0], INDONESIA_VIEW.center[1], INDONESIA_VIEW.zoom);
    });

    $("btn-zoom-focus")?.addEventListener("click", () => mapSetView(DEFAULT_VIEW.center[0], DEFAULT_VIEW.center[1], DEFAULT_VIEW.zoom));
    $("btn-zoom-all")?.addEventListener("click", () => mapSetView(INDONESIA_VIEW.center[0], INDONESIA_VIEW.center[1], INDONESIA_VIEW.zoom));
    $("btn-close-detail")?.addEventListener("click", () => $("map-detail-panel").classList.add("hidden"));
    $("btn-open-obs-drawer")?.addEventListener("click", openObsDrawer);
    $("btn-close-obs-drawer")?.addEventListener("click", () => {
      STATE.obsPickMode = false;
      if ($("obs-pick-map-btn")) $("obs-pick-map-btn").setAttribute("aria-pressed", "false");
      $("map-obs-drawer")?.classList.add("hidden");
    });
    $("btn-admin-open-obs")?.addEventListener("click", () => {
      switchView("map");
      setTimeout(openObsDrawer, 140);
    });
    $("obs-pick-map-btn")?.addEventListener("click", () => {
      STATE.obsPickMode = !STATE.obsPickMode;
      if (STATE.obsPickMode) STATE.inspectMode = false;
      $("obs-pick-map-btn").setAttribute("aria-pressed", String(STATE.obsPickMode));
      if ($("btn-inspect-coord")) $("btn-inspect-coord").setAttribute("aria-pressed", "false");
      showToast(STATE.obsPickMode ? "Klik titik pada peta untuk mengisi koordinat observasi Grade D." : "Mode pilih titik observasi dimatikan.");
    });
    $("obs-region")?.addEventListener("change", () => updateCascadingProvinces("obs-region", "obs-province", "obs-regency", false));
    $("obs-province")?.addEventListener("change", () => updateCascadingRegencies("obs-region", "obs-province", "obs-regency", false));
    $("btn-open-sidebar")?.addEventListener("click", () => $("map-sidebar").classList.add("open"));
    $("btn-toggle-sidebar")?.addEventListener("click", () => $("map-sidebar").classList.remove("open"));
    $("btn-inspect-coord")?.addEventListener("click", () => {
      STATE.inspectMode = !STATE.inspectMode;
      $("btn-inspect-coord").setAttribute("aria-pressed", String(STATE.inspectMode));
      showToast(STATE.inspectMode ? "Klik lokasi mana saja pada peta untuk verifikasi WIUP resmi (Grade A)." : "Mode Cek Koordinat dimatikan.");
    });
    $("coord-manual-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const raw = ($("coord-manual-input")?.value || "").trim();
      const m = raw.match(/(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)/);
      if (!m) return showToast("Format koordinat: -2.8351, 122.1078 (Lintang, Bujur)");
      inspectCoordinate(Number(m[1]), Number(m[2]));
    });

    document.querySelectorAll(".basemap-btn, .map-type-pill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.basemap;
        if (!STATE.map) return;
        STATE.map.setMapType(key);
        syncBasemapButtons(key);
      });
    });

    document.querySelectorAll(".subtab[data-dirtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.dirTab = btn.dataset.dirtab;
        STATE.dirPage = 1;
        document.querySelectorAll(".subtab[data-dirtab]").forEach((b) => b.classList.toggle("active", b === btn));
        renderDirectory();
      });
    });
    $("dir-region")?.addEventListener("change", () => {
      updateCascadingProvinces("dir-region", "dir-province", "dir-regency", true);
      STATE.dirPage = 1;
      fetchNationalTableWiup();
      renderDirectory();
    });
    $("dir-province")?.addEventListener("change", () => {
      updateCascadingRegencies("dir-region", "dir-province", "dir-regency", true);
      STATE.dirPage = 1;
      fetchNationalTableWiup();
      renderDirectory();
    });
    ["dir-search", "dir-regency", "dir-group", "dir-sort"].forEach((id) => {
      $(id)?.addEventListener("input", () => { STATE.dirPage = 1; renderDirectory(); });
      $(id)?.addEventListener("change", () => { STATE.dirPage = 1; if (id === "dir-regency") fetchNationalTableWiup(); renderDirectory(); });
    });
    $("btn-export-dir-csv")?.addEventListener("click", exportDirectoryCsv);

    document.querySelectorAll(".subtab[data-permtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.permTab = btn.dataset.permtab;
        STATE.permPage = 1;
        document.querySelectorAll(".subtab[data-permtab]").forEach((b) => b.classList.toggle("active", b === btn));
        renderPermitsTable();
      });
    });
    $("perm-region")?.addEventListener("change", () => {
      updateCascadingProvinces("perm-region", "perm-province", "perm-regency", true);
      STATE.permPage = 1;
      fetchNationalTableWiup();
      renderPermitsTable();
    });
    $("perm-province")?.addEventListener("change", () => {
      updateCascadingRegencies("perm-region", "perm-province", "perm-regency", true);
      STATE.permPage = 1;
      fetchNationalTableWiup();
      renderPermitsTable();
    });
    ["perm-search", "perm-regency", "perm-status", "perm-activity"].forEach((id) => {
      $(id)?.addEventListener("input", () => { STATE.permPage = 1; renderPermitsTable(); });
      $(id)?.addEventListener("change", () => { STATE.permPage = 1; if (id === "perm-regency") fetchNationalTableWiup(); renderPermitsTable(); });
    });
    $("btn-export-perm-csv")?.addEventListener("click", exportPermitsCsv);
    $("btn-export-perm-geojson")?.addEventListener("click", exportPermitsGeoJson);

    // Kirim observasi ke SERVER (/api/observations -> Supabase PostgreSQL + PostGIS)
    $("obs-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const tl = STATE.timeline;
      const satSrc = tl.swipe
        ? `${tl.sensor} Swipe ${tl.leftYear} vs ${tl.rightYear}`
        : `${tl.sensor} Tahun ${tl.year}`;
      const resp = await fetch("/api/observations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: $("obs-title").value.trim(),
          regency: $("obs-regency").value,
          confidenceLevel: $("obs-confidence").value,
          lat: Number($("obs-lat").value),
          lng: Number($("obs-lng").value),
          methodNotes: $("obs-notes").value.trim(),
          satelliteSource: satSrc
        })
      });
      const j = await resp.json();
      if (!j.ok) return showToast(j.error || "Gagal mengirim observasi.");
      $("obs-form").reset();
      showToast(j.storageNotice || "Observasi tersimpan di Supabase PostGIS.");
      await fetchServerObservations();
      if (STATE.map) renderMapLayers();
    });

    $("ana-region-filter")?.addEventListener("change", () => {
      updateCascadingProvinces("ana-region-filter", "ana-prov-filter", null, true);
      STATE.anaPage = 1;
      renderAnalytics();
    });
    $("ana-prov-filter")?.addEventListener("change", () => { STATE.anaPage = 1; renderAnalytics(); });
    $("ana-search")?.addEventListener("input", () => { STATE.anaPage = 1; renderAnalytics(); });
    $("btn-ana-reset")?.addEventListener("click", () => {
      if ($("ana-search")) $("ana-search").value = "";
      if ($("ana-region-filter")) $("ana-region-filter").value = "all";
      updateCascadingProvinces("ana-region-filter", "ana-prov-filter", null, true);
      STATE.anaPage = 1;
      renderAnalytics();
    });
    $("btn-export-ana-csv")?.addEventListener("click", exportAnalyticsCsv);
    $("btn-show-energy-map")?.addEventListener("click", () => { switchView("map"); $("lyr-energy").checked = true; renderMapLayers(); });
    ["news-search", "news-province", "news-category"].forEach((id) => { $(id)?.addEventListener("input", renderNews); $(id)?.addEventListener("change", renderNews); });

    // Login Cookie HttpOnly (/api/auth-session)
    $("btn-apply-token")?.addEventListener("click", async () => {
      const token = $("adm-token-input").value.trim();
      if (!token) return;
      const resp = await fetch("/api/auth-session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token })
      });
      const j = await resp.json();
      $("adm-token-input").value = "";
      $("adm-auth-msg").textContent = j.ok ? j.message : `Login ditolak (HTTP ${resp.status}): ${j.error}`;
      await fetchAuthAndSync();
    });
    $("btn-clear-token")?.addEventListener("click", async () => {
      await fetch("/api/auth-session", { method: "DELETE", credentials: "same-origin" });
      $("adm-auth-msg").textContent = "Sesi ditutup. Kembali ke peran Publik.";
      await fetchAuthAndSync();
    });

    $("btn-trigger-sync")?.addEventListener("click", async () => {
      const fb = $("adm-sync-feedback");
      const chunkVal = $("adm-chunk-select")?.value || "";
      const qs = chunkVal ? `?chunk=${encodeURIComponent(chunkVal)}` : "";
      fb.textContent = chunkVal
        ? `Menjalankan sinkronisasi chunk "${chunkVal}" ke Supabase PostGIS...`
        : "Menjalankan sinkronisasi chunk wilayah berikutnya ke Supabase PostGIS...";
      const resp = await fetch(`/api/sync${qs}`, { method: "POST", credentials: "same-origin" });
      const data = await resp.json();
      if (!data.ok) {
        fb.innerHTML = `<span class="badge badge-warn">HTTP ${resp.status}</span> ${esc(data.error)}`;
        return;
      }
      const chLabel = data.chunk?.label || "Chunk wilayah";
      fb.innerHTML = `<span class="badge badge-ok">Sinkronisasi Berhasil (${esc(chLabel)})</span> ${fmtNum(data.run?.records_fetched || 0)} fitur diambil, ${fmtNum(data.run?.records_upserted || 0)} disimpan ke PostGIS.`;
      await loadCoreBackendData(false);
    });

    $("imp-file")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { $("imp-json").value = String(reader.result || ""); };
      reader.readAsText(file);
    });
    $("btn-imp-validate")?.addEventListener("click", () => runGeoJsonImport("validate"));
    $("btn-imp-commit")?.addEventListener("click", () => runGeoJsonImport("commit"));
  }

  function init() {
    populateReferenceSelects();
    setupGlobalSearch();
    bindEvents();
    renderDashboard();
    renderDirectory();
    renderPermitsTable();
    renderAnalytics();
    renderQualityView();
    renderAdminView();
    startHourlyAutoSyncLoop();
    loadCoreBackendData(false);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
