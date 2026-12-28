/**
 * Portal GIS Pertambangan Multi-Komoditas — Sulawesi Tengah & Sulawesi Tenggara
 * Aplikasi Front-End 9 Modul dengan integrasi resmi Geoportal ESDM (Grade A),
 * Copernicus Data Space STAC, NASA GIBS, EOX Sentinel-2, dan kontrol mutu spasial A–E.
 */

(function () {
  "use strict";

  const REF = window.PORTAL_REF || { PROVINCES: [], REGENCIES: [], COMMODITY_GROUPS: [], QUALITY_GRADES: {}, GLOSSARY: [] };
  const CURATED = window.PORTAL_CURATED || { permits: [], facilities: [], enforcements: [], observations: [] };

  const GROUP_MAP = Object.fromEntries(REF.COMMODITY_GROUPS.map((g) => [g.code, g]));
  const REGENCY_MAP = Object.fromEntries(REF.REGENCIES.map((r) => [r.name, r]));

  const DEFAULT_VIEW = { center: [-2.55, 121.85], zoom: 7 };
  const OBS_STORAGE_KEY = "portal_gis_sulawesi_user_observations_v2";
  const TOKEN_SESSION_KEY = "portal_gis_sulawesi_admin_token";

  const STATE = {
    activeView: "dashboard",
    adminGeoJSON: null,
    esdmData: null,
    statusData: null,
    syncData: null,
    newsData: null,
    stacData: null,
    userObservations: loadSessionObservations(),
    // Direktori & Perizinan pagination
    dirTab: "esdm",
    dirPage: 1,
    permPage: 1,
    pageSize: 20,
    // Map objects
    map: null,
    basemaps: {},
    activeBasemap: "osm",
    inspectMode: false,
    layers: {
      admin: null,
      esdmCluster: null,
      facilities: null,
      enforcements: null,
      observations: null,
      energy: null,
      gradeE: null,
      inspectPin: null
    },
    // Satellite swipe map
    satMap: null,
    satLeftLayer: null,
    satRightLayer: null
  };

  // ===========================================================================
  // UTILITAS UMUM
  // ===========================================================================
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
    showToast._t = setTimeout(() => el.classList.add("hidden"), 3800);
  }

  function loadSessionObservations() {
    try {
      const raw = localStorage.getItem(OBS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveSessionObservations() {
    try {
      localStorage.setItem(OBS_STORAGE_KEY, JSON.stringify(STATE.userObservations));
    } catch {
      // ignore storage quota
    }
  }

  function getAllObservations() {
    return [...STATE.userObservations, ...CURATED.observations];
  }

  function getAuthHeaders() {
    const tok = sessionStorage.getItem(TOKEN_SESSION_KEY) || "";
    return tok ? { "X-Admin-Token": tok, Authorization: `Bearer ${tok}` } : {};
  }

  function statusIzinBadge(s) {
    const map = {
      berlaku: ["Berlaku (Terkurasi)", "badge-ok"],
      dicabut: ["Dicabut (BKPM/ESDM)", "badge-err"],
      dalam_proses: ["Catatan / Proses", "badge-warn"],
      berakhir: ["Berakhir", "badge-neutral"],
      tidak_diketahui: ["Tidak Tercatat", "badge-neutral"]
    };
    const [label, cls] = map[s] || ["Tidak Tercatat", "badge-neutral"];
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
    return map[s] || "Tidak Diketahui";
  }

  function gradeBadge(grade) {
    const g = REF.QUALITY_GRADES[grade] || REF.QUALITY_GRADES.E;
    return `<span class="grade-pill grade-${esc(g.grade)}" title="${esc(g.desc)}">Grade ${esc(g.grade)} — ${esc(g.label)}</span>`;
  }

  function healthBadge(st) {
    if (st === "aktif") return '<span class="badge badge-ok">Aktif</span>';
    if (st === "memerlukan_autentikasi") return '<span class="badge badge-warn">Butuh Autentikasi / Manual</span>';
    if (st === "gagal") return '<span class="badge badge-err">Gagal / Tidak Tersedia</span>';
    return '<span class="badge badge-neutral">Tertunda</span>';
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

  // ===========================================================================
  // NAVIGASI 9 MODUL & PENCARIAN GLOBAL
  // ===========================================================================
  function switchView(viewId) {
    STATE.activeView = viewId;
    document.querySelectorAll(".view-section").forEach((s) => s.classList.remove("active"));
    const target = $(`view-${viewId}`);
    if (target) target.classList.add("active");

    document.querySelectorAll(".nav-tab").forEach((t) => {
      t.classList.toggle("active", t.dataset.view === viewId);
    });

    if (viewId === "map") {
      ensureMainMap();
      setTimeout(() => STATE.map && STATE.map.invalidateSize(), 80);
    } else if (viewId === "satellite") {
      ensureSatelliteMap();
      setTimeout(() => STATE.satMap && STATE.satMap.invalidateSize(), 80);
      if (!STATE.stacData) fetchStacCatalog();
    } else if (viewId === "news" && !STATE.newsData) {
      fetchLiveNews();
    } else if (viewId === "admin") {
      fetchSyncInfo();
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

      // 1. 30 Kabupaten/Kota
      for (const r of REF.REGENCIES) {
        if (r.name.toLowerCase().includes(q) || r.province.toLowerCase().includes(q)) {
          hits.push({
            type: "regency",
            title: r.name,
            sub: `${r.province} • Kode BPS ${r.bpsCode}`,
            badge: "Wilayah",
            data: r
          });
        }
      }

      // 2. Perusahaan & Perizinan
      for (const p of CURATED.permits) {
        if (
          p.companyName.toLowerCase().includes(q) ||
          p.commodity.toLowerCase().includes(q) ||
          p.permitNumber.toLowerCase().includes(q) ||
          p.regency.toLowerCase().includes(q)
        ) {
          hits.push({
            type: "permit",
            title: p.companyName,
            sub: `${p.commodity} • ${p.regency} • ${p.permitType}`,
            badge: "Grade E",
            data: p
          });
        }
      }

      // 3. Titik Resmi ESDM (Grade A)
      const sites = STATE.esdmData?.minerbaSites || [];
      for (const s of sites) {
        if (
          s.name.toLowerCase().includes(q) ||
          s.commodity.toLowerCase().includes(q) ||
          s.regency.toLowerCase().includes(q)
        ) {
          hits.push({
            type: "esdm",
            title: s.name,
            sub: `${s.commodity} • ${s.regency} • ESDM Badan Geologi`,
            badge: "Grade A",
            data: s
          });
          if (hits.length >= 16) break;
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
            <div>
              <strong>${esc(h.title)}</strong>
              <small>${esc(h.sub)}</small>
            </div>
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
            } else if (h.type === "esdm") {
              switchView("map");
              setTimeout(() => {
                STATE.map.setView([h.data.lat, h.data.lng], 12);
                openDetailPanel(buildEsdmDetail(h.data));
              }, 150);
            } else if (h.type === "permit") {
              switchView("map");
              $("lyr-grade-e").checked = true;
              renderMapLayers();
              setTimeout(() => {
                if (h.data.anchorCenter) STATE.map.setView(h.data.anchorCenter, 11);
                openDetailPanel(buildPermitDetail(h.data));
              }, 150);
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

  function populateReferenceSelects() {
    // 30 Kabupaten/Kota di seluruh filter
    const regSelectIds = ["f-regency", "dir-regency", "perm-regency", "sat-loc-select", "stac-regency", "obs-regency"];
    for (const id of regSelectIds) {
      const sel = $(id);
      if (!sel) continue;
      const includeAll = ["f-regency", "dir-regency", "perm-regency", "stac-regency"].includes(id);
      const opts = includeAll ? ['<option value="all">Semua 30 Kabupaten / Kota</option>'] : [];
      for (const prov of REF.PROVINCES) {
        opts.push(`<optgroup label="${esc(prov.name)} (${prov.regencyCount} Kab/Kota)">`);
        for (const r of REF.REGENCIES.filter((x) => x.province === prov.name)) {
          const selected = id === "sat-loc-select" && r.name === "Kab. Morowali" ? " selected" : "";
          opts.push(`<option value="${esc(r.name)}"${selected}>${esc(r.name)} (${esc(r.bpsCode)})</option>`);
        }
        opts.push("</optgroup>");
      }
      sel.innerHTML = opts.join("");
    }

    // Kelompok Komoditas Minerba (Energi Non-Minerba terpisah!)
    const grpSelectIds = ["f-group", "dir-group"];
    for (const id of grpSelectIds) {
      const sel = $(id);
      if (!sel) continue;
      const opts = ['<option value="all">Semua Kelompok Minerba (6 Kategori)</option>'];
      for (const g of REF.COMMODITY_GROUPS.filter((x) => x.isMinerba)) {
        opts.push(`<option value="${esc(g.code)}">${esc(g.name)}</option>`);
      }
      sel.innerHTML = opts.join("");
    }

    // Perusahaan
    const compSel = $("f-company");
    if (compSel) {
      const opts = ['<option value="all">Semua Perusahaan Terkurasi</option>'];
      const sorted = [...CURATED.permits].sort((a, b) => a.companyName.localeCompare(b.companyName));
      for (const p of sorted) {
        opts.push(`<option value="${esc(p.id)}">${esc(p.companyName)} (${esc(p.regency)})</option>`);
      }
      compSel.innerHTML = opts.join("");
    }

    // Glosarium
    const gBody = $("glossary-body");
    if (gBody) {
      gBody.innerHTML = REF.GLOSSARY.map(
        (g) => `<div class="glossary-item"><strong>${esc(g.term)}</strong><span>${esc(g.desc)}</span></div>`
      ).join("");
    }

    // Tanggal default STAC (60 hari terakhir)
    const today = new Date().toISOString().slice(0, 10);
    const start = new Date(Date.now() - 60 * 86400 * 1000).toISOString().slice(0, 10);
    if ($("stac-start")) $("stac-start").value = start;
    if ($("stac-end")) $("stac-end").value = today;
  }

  function updateCascadingRegencies(provSelId, regSelId) {
    const prov = $(provSelId)?.value || "all";
    const regSel = $(regSelId);
    if (!regSel) return;
    const prev = regSel.value;
    const list = prov === "all" ? REF.REGENCIES : REF.REGENCIES.filter((r) => r.province === prov);
    const opts = [`<option value="all">Semua (${list.length} Kab/Kota)</option>`];
    for (const r of list) {
      opts.push(`<option value="${esc(r.name)}">${esc(r.name)} (${esc(r.bpsCode)})</option>`);
    }
    regSel.innerHTML = opts.join("");
    if (list.some((r) => r.name === prev)) regSel.value = prev;
  }

  function updateDynamicCommodityFilter() {
    const grp = $("f-group")?.value || "all";
    const sel = $("f-commodity");
    if (!sel) return;
    const prev = sel.value;
    const commSet = new Set();
    for (const s of STATE.esdmData?.minerbaSites || []) {
      if (grp === "all" || s.groupCode === grp) commSet.add(s.commodity);
    }
    for (const p of CURATED.permits) {
      if (grp === "all" || p.groupCode === grp) commSet.add(p.commodity);
    }
    const sorted = [...commSet].sort((a, b) => a.localeCompare(b));
    sel.innerHTML =
      '<option value="all">Semua Komoditas</option>' +
      sorted.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    if (sorted.includes(prev)) sel.value = prev;
  }

  // ===========================================================================
  // PENGAMBILAN DATA RESMI BACKEND
  // ===========================================================================
  async function loadCoreBackendData(force = false) {
    const dot = $("header-sync-dot");
    const txt = $("header-sync-text");
    if (dot) dot.className = "sync-dot loading";
    if (txt) txt.textContent = "Menyinkronkan Geoportal ESDM...";

    const q = force ? "?refresh=1" : "";
    const [esdmRes, statusRes, adminRes, syncRes] = await Promise.allSettled([
      fetch(`/api/official-esdm${q}`).then((r) => r.json()),
      fetch("/api/live-status").then((r) => r.json()),
      fetch(`/api/admin-boundaries${q}`).then((r) => r.json()),
      fetch("/api/sync?info=1", { headers: getAuthHeaders() }).then((r) => r.json())
    ]);

    if (esdmRes.status === "fulfilled" && esdmRes.value?.ok) {
      STATE.esdmData = esdmRes.value;
    }
    if (statusRes.status === "fulfilled" && statusRes.value?.ok) {
      STATE.statusData = statusRes.value;
    }
    if (adminRes.status === "fulfilled" && Array.isArray(adminRes.value?.features)) {
      STATE.adminGeoJSON = adminRes.value;
    }
    if (syncRes.status === "fulfilled" && syncRes.value?.ok) {
      STATE.syncData = syncRes.value;
    }

    updateHeaderStatus();
    updateDynamicCommodityFilter();
    renderDashboard();
    renderDirectory();
    renderPermitsTable();
    renderAnalytics();
    renderQualityView();
    renderAdminView();
    if (STATE.map) {
      renderAdminLayer();
      renderMapLayers();
    }
  }

  function updateHeaderStatus() {
    const dot = $("header-sync-dot");
    const txt = $("header-sync-text");
    if (!dot || !txt) return;

    if (STATE.esdmData?.ok) {
      const n = STATE.esdmData.summary?.totalMinerbaPointsGradeA || 0;
      const isFallback = Boolean(STATE.esdmData.isFallbackSnapshot);
      dot.className = `sync-dot ${isFallback ? "warn" : "ok"}`;
      txt.textContent = isFallback
        ? `Snapshot Terakhir: ${fmtNum(n)} titik ESDM`
        : `ESDM Grade A: ${fmtNum(n)} titik • ${fmtWita(STATE.esdmData.fetchedAt)}`;
    } else {
      dot.className = "sync-dot err";
      txt.textContent = "Geoportal ESDM tidak merespons";
    }
  }

  // ===========================================================================
  // VIEW 1: DASHBOARD
  // ===========================================================================
  function computeGradeCounts() {
    const gradeA =
      (STATE.esdmData?.summary?.totalMinerbaPointsGradeA || 0) +
      (STATE.esdmData?.summary?.totalEnergyGeothermalPointsGradeA || 0) +
      (STATE.esdmData?.summary?.totalEnergyMigasPolygonsGradeA || 0);
    const gradeB = 0; // Belum ada unggahan dokumen resmi terdigitasi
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
    const st = STATE.statusData;
    const grades = computeGradeCounts();

    // Banner Transparansi
    const bannerSummary = $("dash-sync-summary");
    const staleBadge = $("dash-staleness-badge");
    if (bannerSummary && staleBadge) {
      if (esdm?.ok) {
        const dbLabel = st?.database?.connected
          ? `Neon PostgreSQL (${st.database.postgisAvailable ? "PostGIS Aktif" : "PostGIS Belum Aktif"})`
          : "Neon DB belum dikonfigurasi (mode sinkronisasi langsung Geoportal ESDM)";
        bannerSummary.textContent =
          `Terakhir diambil sistem: ${fmtWita(esdm.fetchedAt)} • Mode: ${esdm.updateMode} • Jadwal berikut: ${fmtWita(st?.nextScheduledSyncIso)} • Database: ${dbLabel}.`;
        staleBadge.className = `badge ${esdm.isFallbackSnapshot ? "badge-warn" : "badge-ok"}`;
        staleBadge.textContent = esdm.isFallbackSnapshot ? "Data Terakhir Tersimpan" : "Sinkronisasi Terbaru";
      } else {
        bannerSummary.textContent =
          "Koneksi ke Geoportal ESDM sedang terkendala. Portal tetap menjaga kejujuran status tanpa menampilkan angka buatan.";
        staleBadge.className = "badge badge-err";
        staleBadge.textContent = "Sumber Tidak Merespons";
      }
    }

    // KPI 1: ESDM Minerba Grade A
    const minerbaN = esdm?.summary?.totalMinerbaPointsGradeA;
    $("kpi-esdm-minerba").textContent = esdm?.ok ? fmtNum(minerbaN) : "Belum tersedia";
    $("kpi-esdm-minerba-sub").textContent = esdm?.ok
      ? `${esdm.summary.distinctMinerbaCommodities} komoditas resmi • ${esdm.summary.excludedOutsideStudyArea} titik luar wilayah disaring`
      : "Menunggu respons Geoportal ESDM";

    // KPI 2: 30 Kab/Kota
    const withData = esdm?.summary?.regenciesWithMinerbaData ?? "—";
    const withoutData = esdm?.summary?.regenciesWithoutMinerbaData ?? "—";
    $("kpi-regencies").textContent = `${REF.REGENCIES.length} Kab/Kota`;
    $("kpi-regencies-sub").textContent = esdm?.ok
      ? `${withData} kab/kota ada titik ESDM • ${withoutData} belum ditemukan data resmi`
      : "13 Sulawesi Tengah • 17 Sulawesi Tenggara";

    // KPI 3: Perizinan & Perusahaan Terkurasi
    const uniqComp = new Set(CURATED.permits.map((p) => p.companyName)).size;
    $("kpi-permits").textContent = fmtNum(CURATED.permits.length);
    $("kpi-permits-sub").textContent = `${uniqComp} perusahaan unik • Poligon WIUP resmi: 0 (MOMI butuh autentikasi)`;

    // KPI 4: Kelengkapan Koordinat A-C
    $("kpi-completeness").textContent = `${grades.completenessPct}%`;
    $("kpi-completeness-sub").textContent = `${fmtNum(grades.verifiedAC)} fitur Grade A–C dari ${fmtNum(grades.total)} total objek`;

    // KPI 5: Energi Non-Minerba (Terpisah)
    const pbN = esdm?.summary?.totalEnergyGeothermalPointsGradeA || 0;
    const mgN = esdm?.summary?.totalEnergyMigasPolygonsGradeA || 0;
    $("kpi-energy").textContent = esdm?.ok ? fmtNum(pbN + mgN) : "—";
    $("kpi-energy-sub").textContent = esdm?.ok
      ? `${pbN} titik Panas Bumi + ${mgN} poligon WK Migas (Grade A)`
      : "Layer terpisah (bukan statistik Minerba)";

    // KPI 6: Konektor
    if (st?.ok) {
      $("kpi-connectors").textContent = `${st.activeCount} / ${st.totalCount}`;
      $("kpi-connectors-sub").textContent = `${st.activeCount} aktif • ${st.authRequiredCount} butuh autentikasi • ${st.failedCount} gangguan`;
      $("kpi-conn-badge").className = `badge ${st.failedCount > 0 ? "badge-warn" : "badge-ok"}`;
      $("kpi-conn-badge").textContent = `${st.activeCount} Aktif`;
    }

    // Bar Chart 1: 6 Kelompok Komoditas Minerba
    const commHost = $("dash-commodity-bars");
    if (commHost) {
      const minerbaGroups = REF.COMMODITY_GROUPS.filter((g) => g.isMinerba);
      const maxVal = Math.max(1, ...minerbaGroups.map((g) => esdm?.byGroup?.[g.code]?.count || 0));
      commHost.innerHTML = minerbaGroups
        .map((g) => {
          const cnt = esdm?.byGroup?.[g.code]?.count || 0;
          const pct = Math.round((cnt / maxVal) * 100);
          const countLabel = !esdm?.ok
            ? "Memuat..."
            : cnt > 0
              ? `${fmtNum(cnt)} titik (Grade A)`
              : "Belum ditemukan data resmi";
          return `
            <div class="bar-item" data-filter-group="${esc(g.code)}">
              <div class="bar-row">
                <span><strong>${esc(g.name)}</strong></span>
                <span class="${cnt === 0 ? "text-muted" : ""}">${esc(countLabel)}</span>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${cnt > 0 ? Math.max(4, pct) : 0}%;background:${g.color};"></div></div>
            </div>`;
        })
        .join("");

      commHost.querySelectorAll(".bar-item").forEach((el) => {
        el.addEventListener("click", () => {
          const grp = el.dataset.filterGroup;
          switchView("map");
          $("f-group").value = grp;
          updateDynamicCommodityFilter();
          renderMapLayers();
        });
      });
    }

    // Bar Chart 2: Grade A-E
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
              <div class="bar-row">
                <span><span class="grade-pill grade-${k}">Grade ${k}</span> ${esc(info.label)}</span>
                <strong>${fmtNum(val)}</strong>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${val > 0 ? Math.max(3, pct) : 0}%;background:${info.color};"></div></div>
            </div>`;
        })
        .join("");

      gradeHost.querySelectorAll(".bar-item").forEach((el) => {
        el.addEventListener("click", () => switchView("quality"));
      });
    }

    // Top Regencies
    const regHost = $("dash-top-regencies");
    if (regHost && esdm?.byRegency) {
      const list = Object.values(esdm.byRegency)
        .sort((a, b) => b.minerbaCount - a.minerbaCount)
        .slice(0, 8);
      const maxR = Math.max(1, list[0]?.minerbaCount || 1);
      regHost.innerHTML = list
        .map((r) => {
          const pct = Math.round((r.minerbaCount / maxR) * 100);
          return `
            <div class="bar-item" data-reg-prov="${esc(r.province)}" data-reg-name="${esc(r.regency)}">
              <div class="bar-row">
                <span><strong>${esc(r.regency)}</strong> <small class="text-muted">(${esc(r.province)})</small></span>
                <strong>${fmtNum(r.minerbaCount)} titik</strong>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.max(4, pct)}%;background:var(--primary);"></div></div>
            </div>`;
        })
        .join("");

      regHost.querySelectorAll(".bar-item").forEach((el) => {
        el.addEventListener("click", () => focusRegencyOnMap(el.dataset.regProv, el.dataset.regName));
      });
    }

    // Connector summary
    const connHost = $("dash-connector-summary");
    if (connHost && st?.services) {
      connHost.innerHTML = st.services
        .slice(0, 7)
        .map(
          (s) => `
          <div class="mini-row">
            <div>
              <strong>${esc(s.nama)}</strong>
              <small>${esc(s.modePembaruan)}</small>
            </div>
            ${healthBadge(s.healthStatus)}
          </div>`
        )
        .join("");
    }
  }

  // ===========================================================================
  // VIEW 2: PETA TAMBANG INTERAKTIF (LEAFLET + MARKERCLUSTER)
  // ===========================================================================
  function createBasemaps() {
    return {
      osm: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
      }),
      topo: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        maxZoom: 17,
        attribution: "&copy; OpenTopoMap (CC-BY-SA)"
      }),
      esri: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 18,
        attribution: "Tiles &copy; Esri World Imagery"
      }),
      s2_2025: L.tileLayer("https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg", {
        maxZoom: 15,
        attribution: "Sentinel-2 cloudless 2025 by EOX"
      }),
      gibs: L.tileLayer(
        "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",
        {
          maxZoom: 9,
          attribution: "NASA GIBS MODIS Terra TrueColor"
        }
      )
    };
  }

  function ensureMainMap() {
    if (STATE.map) return;
    STATE.map = L.map("main-map", {
      center: DEFAULT_VIEW.center,
      zoom: DEFAULT_VIEW.zoom,
      zoomControl: true
    });
    L.control.scale({ imperial: false, position: "bottomright" }).addTo(STATE.map);

    STATE.basemaps = createBasemaps();
    STATE.basemaps.osm.addTo(STATE.map);

    STATE.layers.admin = L.layerGroup().addTo(STATE.map);
    STATE.layers.esdmCluster = L.markerClusterGroup({
      chunkedLoading: true,
      maxClusterRadius: 42,
      spiderfyOnMaxZoom: true
    }).addTo(STATE.map);
    STATE.layers.facilities = L.layerGroup().addTo(STATE.map);
    STATE.layers.enforcements = L.layerGroup().addTo(STATE.map);
    STATE.layers.observations = L.layerGroup().addTo(STATE.map);
    STATE.layers.energy = L.layerGroup(); // OFF by default
    STATE.layers.gradeE = L.layerGroup(); // OFF by default (quarantined!)
    STATE.layers.inspectPin = L.layerGroup().addTo(STATE.map);

    STATE.map.on("mousemove", (e) => {
      const el = $("map-cursor-coords");
      if (el) el.textContent = `Lat: ${e.latlng.lat.toFixed(5)}, Lng: ${e.latlng.lng.toFixed(5)} • EPSG:4326 (WGS84)`;
    });

    STATE.map.on("click", (e) => {
      if (!STATE.inspectMode) return;
      inspectCoordinate(e.latlng.lat, e.latlng.lng);
    });

    renderAdminLayer();
    renderMapLayers();
  }

  function renderAdminLayer() {
    if (!STATE.map || !STATE.layers.admin) return;
    STATE.layers.admin.clearLayers();
    if (!$("lyr-admin")?.checked || !STATE.adminGeoJSON?.features?.length) return;

    const selProv = $("f-province")?.value || "all";
    const selReg = $("f-regency")?.value || "all";

    L.geoJSON(STATE.adminGeoJSON, {
      filter: (feat) => {
        if (selProv !== "all" && feat.properties.province !== selProv) return false;
        if (selReg !== "all" && feat.properties.regency !== selReg) return false;
        return true;
      },
      style: (feat) => {
        const isHighlighted = selReg !== "all" && feat.properties.regency === selReg;
        return {
          color: feat.properties.province === "Sulawesi Tengah" ? "#0f4c5c" : "#1d4ed8",
          weight: isHighlighted ? 2.5 : 1.2,
          fillColor: feat.properties.province === "Sulawesi Tengah" ? "#0d9488" : "#3b82f6",
          fillOpacity: isHighlighted ? 0.12 : 0.04
        };
      },
      onEachFeature: (feat, layer) => {
        const p = feat.properties;
        const regStats = STATE.esdmData?.byRegency?.[p.regency];
        const cnt = regStats ? regStats.minerbaCount : 0;
        layer.bindTooltip(
          `<strong>${esc(p.regency)}</strong> (${esc(p.province)})<br/>Kode BPS: ${esc(p.bpsCode)} • Titik ESDM Grade A: ${cnt > 0 ? fmtNum(cnt) : "Belum ditemukan data"}`,
          { sticky: true }
        );
      }
    }).addTo(STATE.layers.admin);
  }

  function getMapFilters() {
    return {
      search: ($("f-map-search")?.value || "").trim().toLowerCase(),
      province: $("f-province")?.value || "all",
      regency: $("f-regency")?.value || "all",
      group: $("f-group")?.value || "all",
      commodity: $("f-commodity")?.value || "all",
      company: $("f-company")?.value || "all",
      permitType: $("f-permit-type")?.value || "all",
      permitStatus: $("f-permit-status")?.value || "all",
      activityStatus: $("f-activity-status")?.value || "all",
      grade: $("f-grade")?.value || "all"
    };
  }

  function renderMapLayers() {
    if (!STATE.map) return;
    const f = getMapFilters();

    const showEsdm = $("lyr-esdm-minerba").checked;
    const showFac = $("lyr-facilities").checked;
    const showEnf = $("lyr-enforcement").checked;
    const showObs = $("lyr-observations").checked;
    const showEnergy = $("lyr-energy").checked;
    const showGradeE = $("lyr-grade-e").checked;

    $("map-grade-e-banner").classList.toggle("hidden", !showGradeE);
    $("map-energy-banner").classList.toggle("hidden", !showEnergy);

    STATE.layers.esdmCluster.clearLayers();
    STATE.layers.facilities.clearLayers();
    STATE.layers.enforcements.clearLayers();
    STATE.layers.observations.clearLayers();
    STATE.layers.energy.clearLayers();
    STATE.layers.gradeE.clearLayers();

    if (showEnergy) STATE.layers.energy.addTo(STATE.map);
    else STATE.map.removeLayer(STATE.layers.energy);

    if (showGradeE) STATE.layers.gradeE.addTo(STATE.map);
    else STATE.map.removeLayer(STATE.layers.gradeE);

    let visibleCount = 0;

    // 1. Titik Potensi Mineral Resmi ESDM (Grade A — Clustered)
    if (showEsdm && (f.grade === "all" || f.grade === "A") && f.company === "all" && (f.permitType === "all" || f.permitType === "POTENSI_ESDM")) {
      const sites = STATE.esdmData?.minerbaSites || [];
      const markers = [];
      for (const s of sites) {
        if (f.province !== "all" && s.province !== f.province) continue;
        if (f.regency !== "all" && s.regency !== f.regency) continue;
        if (f.group !== "all" && s.groupCode !== f.group) continue;
        if (f.commodity !== "all" && s.commodity !== f.commodity) continue;
        if (f.permitStatus !== "all" && f.permitStatus !== "tidak_diketahui") continue;
        if (f.activityStatus !== "all" && s.activityStatus !== f.activityStatus) continue;
        if (f.search && !`${s.name} ${s.commodity} ${s.regency} ${s.locationNote}`.toLowerCase().includes(f.search)) continue;

        const color = GROUP_MAP[s.groupCode]?.color || "#059669";
        const m = L.circleMarker([s.lat, s.lng], {
          radius: 6,
          color: "#ffffff",
          weight: 1.5,
          fillColor: color,
          fillOpacity: 0.92
        });
        m.bindTooltip(`<strong>${esc(s.commodity)}</strong> — ${esc(s.name)}<br/>${esc(s.regency)} • Grade A (ESDM)`);
        m.on("click", () => openDetailPanel(buildEsdmDetail(s)));
        markers.push(m);
      }
      STATE.layers.esdmCluster.addLayers(markers);
      visibleCount += markers.length;
    }

    // 2. Fasilitas Industri & Smelter (Grade C)
    if (showFac && (f.grade === "all" || f.grade === "C") && f.company === "all") {
      for (const fac of CURATED.facilities) {
        if (f.province !== "all" && fac.province !== f.province) continue;
        if (f.regency !== "all" && fac.regency !== f.regency) continue;
        if (f.search && !`${fac.name} ${fac.regency} ${fac.facilityType}`.toLowerCase().includes(f.search)) continue;

        const icon = L.divIcon({
          className: "",
          html: '<div style="width:16px;height:16px;background:#4f46e5;border:2px solid #fff;border-radius:4px;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        });
        const m = L.marker([fac.lat, fac.lng], { icon });
        m.bindTooltip(`<strong>${esc(fac.name)}</strong><br/>Grade C — Titik Fasilitas (Bukan Batas Izin)`);
        m.on("click", () => openDetailPanel(buildFacilityDetail(fac)));
        m.addTo(STATE.layers.facilities);
        visibleCount++;
      }
    }

    // 3. Catatan Penegakan Hukum (Grade D)
    if (showEnf && (f.grade === "all" || f.grade === "D") && f.company === "all") {
      for (const z of CURATED.enforcements) {
        if (f.province !== "all" && z.province !== f.province) continue;
        if (f.regency !== "all" && z.regency !== f.regency) continue;
        if (f.group !== "all" && z.groupCode !== f.group) continue;
        if (f.search && !`${z.title} ${z.agency} ${z.parties} ${z.regency}`.toLowerCase().includes(f.search)) continue;

        const m = L.circleMarker([z.lat, z.lng], {
          radius: 8,
          color: "#78350f",
          weight: 2,
          fillColor: "#f59e0b",
          fillOpacity: 0.88
        });
        m.bindTooltip(`<strong>${esc(z.badgeText)}</strong>: ${esc(z.title)}<br/>Grade D — Rilis Penegakan Hukum`);
        m.on("click", () => openDetailPanel(buildEnforcementDetail(z)));
        m.addTo(STATE.layers.enforcements);
        visibleCount++;
      }
    }

    // 4. Observasi Citra Satelit (Grade D)
    if (showObs && (f.grade === "all" || f.grade === "D") && f.company === "all") {
      for (const o of getAllObservations()) {
        if (f.province !== "all" && o.province !== f.province) continue;
        if (f.regency !== "all" && o.regency !== f.regency) continue;
        if (f.search && !`${o.title} ${o.regency} ${o.methodNotes}`.toLowerCase().includes(f.search)) continue;

        const m = L.circleMarker([o.lat, o.lng], {
          radius: 7,
          color: "#4c1d95",
          weight: 2,
          dashArray: "3 3",
          fillColor: "#8b5cf6",
          fillOpacity: 0.72
        });
        m.bindTooltip(`<strong>Observasi Satelit (Grade D)</strong>: ${esc(o.title)}<br/>Belum Diverifikasi — Bukan Bukti Hukum`);
        m.on("click", () => openDetailPanel(buildObservationDetail(o)));
        m.addTo(STATE.layers.observations);
        visibleCount++;
      }
    }

    // 5. Layer Energi Non-Minerba Terpisah (Grade A — Panas Bumi & WK Migas)
    if (showEnergy && STATE.esdmData?.energyLayers) {
      for (const pb of STATE.esdmData.energyLayers.panasBumi || []) {
        if (f.province !== "all" && pb.province !== f.province) continue;
        if (f.regency !== "all" && pb.regency !== f.regency) continue;
        const m = L.circleMarker([pb.lat, pb.lng], {
          radius: 6,
          color: "#881337",
          weight: 1.5,
          fillColor: "#e11d48",
          fillOpacity: 0.85
        });
        m.bindTooltip(`<strong>Panas Bumi (Energi Non-Minerba)</strong>: ${esc(pb.name)}<br/>${esc(pb.regency)} • Grade A ESDM`);
        m.on("click", () => openDetailPanel(buildEsdmDetail(pb)));
        m.addTo(STATE.layers.energy);
        visibleCount++;
      }
      for (const mg of STATE.esdmData.energyLayers.wkMigas || []) {
        if (f.province !== "all" && !(mg.provinces || []).includes(f.province)) continue;
        const poly = L.geoJSON(
          { type: "Feature", properties: mg, geometry: mg.geometry },
          {
            style: { color: "#be123c", weight: 2, fillColor: "#fb7185", fillOpacity: 0.16, dashArray: "6 4" }
          }
        );
        poly.bindTooltip(`<strong>WK Migas (Energi Non-Minerba): ${esc(mg.name)}</strong><br/>Operator: ${esc(mg.operator)} • Grade A ESDM`);
        poly.on("click", () => openDetailPanel(buildMigasDetail(mg)));
        poly.addTo(STATE.layers.energy);
        visibleCount++;
      }
    }

    // 6. Sketsa Ilustrasi IUP (Grade E — TERKARANTINA, OFF BY DEFAULT, GARIS PUTUS-PUTUS MERAH)
    if (showGradeE && (f.grade === "all" || f.grade === "E")) {
      for (const p of CURATED.permits) {
        if (f.province !== "all" && p.province !== f.province) continue;
        if (f.regency !== "all" && p.regency !== f.regency) continue;
        if (f.group !== "all" && p.groupCode !== f.group) continue;
        if (f.commodity !== "all" && p.commodity !== f.commodity) continue;
        if (f.company !== "all" && p.id !== f.company) continue;
        if (f.permitType !== "all" && !p.permitType.toUpperCase().includes(f.permitType)) continue;
        if (f.permitStatus !== "all" && p.statusIzin !== f.permitStatus) continue;
        if (f.activityStatus !== "all" && p.statusKegiatan !== f.activityStatus) continue;
        if (f.search && !`${p.companyName} ${p.commodity} ${p.regency} ${p.permitNumber}`.toLowerCase().includes(f.search)) continue;

        for (const blk of p.illustrativePolygons) {
          const poly = L.polygon(blk.ringLatLng, {
            color: "#dc2626",
            weight: 1.6,
            dashArray: "6 5",
            fillColor: "#ef4444",
            fillOpacity: 0.08
          });
          poly.bindTooltip(
            `<strong>[ILUSTRASI GRADE E — BUKAN BATAS RESMI]</strong><br/>${esc(p.companyName)} (${esc(blk.blok)})<br/>${esc(p.regency)} • Klik untuk detail`
          );
          poly.on("click", () => openDetailPanel(buildPermitDetail(p)));
          poly.addTo(STATE.layers.gradeE);
          visibleCount++;
        }
      }
    }

    $("map-visible-count").textContent = `${fmtNum(visibleCount)} objek ditampilkan`;
  }

  function inspectCoordinate(lat, lng) {
    STATE.layers.inspectPin.clearLayers();
    L.circleMarker([lat, lng], {
      radius: 8, color: "#0f172a", weight: 2.5, fillColor: "#38bdf8", fillOpacity: 0.9
    }).addTo(STATE.layers.inspectPin);

    // Cari titik ESDM terdekat dalam radius ~15 km
    const sites = STATE.esdmData?.minerbaSites || [];
    const nearby = sites
      .map((s) => ({ s, distKm: haversineKm(lat, lng, s.lat, s.lng) }))
      .filter((x) => x.distKm <= 15)
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 5);

    const nearestReg = [...REF.REGENCIES]
      .map((r) => ({ r, d: haversineKm(lat, lng, r.lat, r.lng) }))
      .sort((a, b) => a.d - b.d)[0]?.r;

    openDetailPanel({
      title: `Pemeriksaan Koordinat (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      badges: ['<span class="badge badge-info">EPSG:4326</span>', '<span class="badge badge-neutral">Inspeksi Titik</span>'],
      html: `
        <div class="detail-box detail-box-amber">
          <strong>Catatan Verifikasi Batas IUP:</strong> Poligon resmi WIUP MOMI ESDM memerlukan autentikasi internal, sehingga pemeriksaan ini hanya membandingkan terhadap titik resmi Badan Geologi ESDM (Grade A) dan referensi wilayah. Verifikasi kadastral resmi wajib dilakukan di <a href="https://momi.minerba.esdm.go.id/" target="_blank" rel="noopener">MOMI ESDM</a>.
        </div>
        <dl class="detail-kv">
          <dt>Koordinat WGS84</dt><dd class="mono">${lat.toFixed(6)}, ${lng.toFixed(6)}</dd>
          <dt>Kab/Kota Terdekat</dt><dd>${esc(nearestReg?.name || "—")} (${esc(nearestReg?.province || "—")})</dd>
          <dt>Titik ESDM ≤ 15 km</dt><dd>${nearby.length} titik ditemukan</dd>
        </dl>
        ${
          nearby.length
            ? `<div class="mini-list">${nearby
                .map(
                  (n) => `<div class="mini-row"><div><strong>${esc(n.s.commodity)} — ${esc(n.s.name)}</strong><small>${esc(n.s.regency)} • Grade A ESDM</small></div><span class="badge badge-ok">${n.distKm.toFixed(1)} km</span></div>`
                )
                .join("")}</div>`
            : '<div class="empty-state-sm">Tidak ada titik potensi ESDM tercatat dalam radius 15 km.</div>'
        }
        <div class="input-action-row">
          <button type="button" class="btn btn-outline btn-xs" onclick="window.__copyCoord('${lat.toFixed(6)}, ${lng.toFixed(6)}')">Salin Koordinat</button>
          <a class="btn btn-outline btn-xs" href="https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}" target="_blank" rel="noopener">Google Maps ↗</a>
          <a class="btn btn-primary btn-xs" href="https://momi.minerba.esdm.go.id/" target="_blank" rel="noopener">Cek di MOMI ESDM ↗</a>
        </div>`
    });
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // ---------- BUILDER PANEL DETAIL OBJEK ----------
  function buildEsdmDetail(s) {
    const grp = GROUP_MAP[s.groupCode]?.name || s.groupCode;
    return {
      title: s.name,
      badges: [
        gradeBadge("A"),
        s.isMinerba
          ? `<span class="badge badge-info">${esc(grp)}</span>`
          : '<span class="badge badge-energy">Energi Non-Minerba (Terpisah)</span>'
      ],
      html: `
        <dl class="detail-kv">
          <dt>Jenis Entitas</dt><dd>${esc(s.entityKind)}</dd>
          <dt>Komoditas</dt><dd><strong>${esc(s.commodity)}</strong> ${s.rawSubgroup ? `(${esc(s.rawSubgroup)})` : ""}</dd>
          <dt>Wilayah</dt><dd>${esc(s.regency)}, ${esc(s.province)} (BPS ${esc(s.bpsCode)})</dd>
          <dt>Lokasi Sumber</dt><dd>${esc(s.locationNote)}</dd>
          <dt>Status Izin</dt><dd><span class="badge badge-neutral">Bukan data SK IUP (Data Sumber Daya Badan Geologi)</span></dd>
          <dt>Status Kegiatan</dt><dd>${esc(statusKegiatanLabel(s.activityStatus))} (${esc(s.resourceStage)})</dd>
          <dt>Koordinat WGS84</dt><dd class="mono">${s.lat.toFixed(6)}, ${s.lng.toFixed(6)} (${esc(s.crs)})</dd>
          <dt>Metode Perolehan</dt><dd>${esc(s.acquisitionMethod)}</dd>
          <dt>Sumber Resmi</dt><dd><a href="${esc(s.sourceUrl)}" target="_blank" rel="noopener">${esc(s.sourceName)} ↗</a></dd>
          <dt>Tanggal Sumber</dt><dd>${esc(s.sourceUpdatedAt || "Berkala Badan Geologi ESDM")}</dd>
          <dt>Diambil Sistem</dt><dd>${esc(fmtWita(s.fetchedAt))}</dd>
        </dl>
        <div class="input-action-row">
          <button type="button" class="btn btn-outline btn-xs" onclick="window.__copyCoord('${s.lat.toFixed(6)}, ${s.lng.toFixed(6)}')">Salin Koordinat</button>
          <a class="btn btn-outline btn-xs" href="https://www.google.com/maps?q=${s.lat.toFixed(6)},${s.lng.toFixed(6)}" target="_blank" rel="noopener">Google Maps ↗</a>
          <a class="btn btn-primary btn-xs" href="https://momi.minerba.esdm.go.id/" target="_blank" rel="noopener">Cek WIUP di MOMI ↗</a>
        </div>`
    };
  }

  function buildMigasDetail(mg) {
    return {
      title: `WK Migas: ${mg.name}`,
      badges: [gradeBadge("A"), '<span class="badge badge-energy">Layer Energi Non-Minerba</span>'],
      html: `
        <div class="detail-box detail-box-amber">
          Wilayah Kerja Migas berada di bawah UU Migas (Ditjen Migas ESDM) dan dipisahkan sepenuhnya dari statistik IUP pertambangan Minerba.
        </div>
        <dl class="detail-kv">
          <dt>Operator Blok</dt><dd><strong>${esc(mg.operator)}</strong></dd>
          <dt>Status Blok</dt><dd>${esc(mg.status)}</dd>
          <dt>Masa Efektif</dt><dd>${esc(mg.effectiveDate || "—")} s.d. ${esc(mg.expiryDate || "—")}</dd>
          <dt>Luas Poligon</dt><dd>${fmtNum(mg.areaHa)} ha (hitung sferis EPSG:4326)</dd>
          <dt>Cakupan Irisan</dt><dd>${esc((mg.regencies || []).join(", "))}</dd>
          <dt>Sumber Resmi</dt><dd><a href="${esc(mg.sourceUrl)}" target="_blank" rel="noopener">${esc(mg.sourceName)} ↗</a></dd>
          <dt>Diambil Sistem</dt><dd>${esc(fmtWita(mg.fetchedAt))}</dd>
        </dl>`
    };
  }

  function buildFacilityDetail(fac) {
    return {
      title: fac.name,
      badges: [gradeBadge("C"), '<span class="badge badge-info">Fasilitas — Bukan Batas Konsesi</span>'],
      html: `
        <div class="detail-box">
          Titik lokasi fasilitas/kawasan industri terverifikasi (Grade C). Tidak boleh disamakan dengan poligon batas konsesi izin tambang (WIUP).
        </div>
        <dl class="detail-kv">
          <dt>Jenis Fasilitas</dt><dd>${esc(fac.facilityType)}</dd>
          <dt>Wilayah</dt><dd>${esc(fac.regency)}, ${esc(fac.province)}</dd>
          <dt>Lokasi</dt><dd>${esc(fac.location)}</dd>
          <dt>Koordinat WGS84</dt><dd class="mono">${fac.lat.toFixed(6)}, ${fac.lng.toFixed(6)} (${esc(fac.crs)})</dd>
          <dt>Sumber</dt><dd>${esc(fac.sourceName)}</dd>
          <dt>Deskripsi</dt><dd>${esc(fac.description)}</dd>
        </dl>
        <div class="input-action-row">
          <button type="button" class="btn btn-outline btn-xs" onclick="window.__copyCoord('${fac.lat.toFixed(6)}, ${fac.lng.toFixed(6)}')">Salin Koordinat</button>
          <a class="btn btn-outline btn-xs" href="https://www.google.com/maps?q=${fac.lat.toFixed(6)},${fac.lng.toFixed(6)}" target="_blank" rel="noopener">Google Maps ↗</a>
        </div>`
    };
  }

  function buildEnforcementDetail(z) {
    return {
      title: z.title,
      badges: [gradeBadge("D"), `<span class="badge badge-warn">${esc(z.badgeText)}</span>`],
      html: `
        <div class="detail-box detail-box-amber">
          <strong>Disclaimer Hukum:</strong> ${esc(z.legalDisclaimer)}
        </div>
        <dl class="detail-kv">
          <dt>Kategori</dt><dd>${esc(z.categoryLabel)}</dd>
          <dt>Instansi</dt><dd><strong>${esc(z.agency)}</strong></dd>
          <dt>Pihak Terkait</dt><dd>${esc(z.parties)}</dd>
          <dt>Status Penegakan</dt><dd>${esc(z.enforcementStatus)}</dd>
          <dt>Wilayah</dt><dd>${esc(z.regency)}, ${esc(z.province)}</dd>
          <dt>Tanggal</dt><dd>${esc(z.actionDate)}</dd>
          <dt>Luas Dilaporkan</dt><dd>${z.reportedAreaHa ? `${fmtNum(z.reportedAreaHa)} ha` : "Non-spasial / tidak dirinci"} — ${esc(z.areaDetail)}</dd>
          <dt>Ringkasan</dt><dd>${esc(z.summary)}</dd>
          <dt>Koordinat Rujukan</dt><dd class="mono">${z.lat.toFixed(5)}, ${z.lng.toFixed(5)} (Grade D, bukan batas kadastral)</dd>
          <dt>Sumber</dt><dd>${z.sourceUrl ? `<a href="${esc(z.sourceUrl)}" target="_blank" rel="noopener">${esc(z.sourceName)} ↗</a>` : esc(z.sourceName)}</dd>
        </dl>`
    };
  }

  function buildObservationDetail(o) {
    return {
      title: o.title,
      badges: [gradeBadge("D"), '<span class="badge badge-warn">Observasi Satelit — Belum Diverifikasi</span>'],
      html: `
        <div class="detail-box detail-box-amber">
          <strong>Disclaimer Observasi:</strong> ${esc(o.disclaimer)}
        </div>
        <dl class="detail-kv">
          <dt>Status Observasi</dt><dd>${esc(o.observationStatus)}</dd>
          <dt>Wilayah</dt><dd>${esc(o.regency)}, ${esc(o.province)}</dd>
          <dt>Sumber Citra</dt><dd>${esc(o.satelliteSource)}</dd>
          <dt>Keyakinan Visual</dt><dd>${esc(o.confidenceLevel)}</dd>
          <dt>Koordinat WGS84</dt><dd class="mono">${o.lat.toFixed(6)}, ${o.lng.toFixed(6)}</dd>
          <dt>Catatan Metode</dt><dd>${esc(o.methodNotes)}</dd>
        </dl>`
    };
  }

  function buildPermitDetail(p) {
    return {
      title: p.companyName,
      badges: [gradeBadge("E"), statusIzinBadge(p.statusIzin)],
      html: `
        <div class="detail-box detail-box-warn">
          <strong>Peringatan Grade E (Ilustrasi):</strong> ${esc(p.coordinateStatus)}. Poligon garis putus-putus pada peta hanya sketsa referensi lokasi desa/kecamatan dan <strong>BUKAN batas resmi WIUP</strong>.
        </div>
        <dl class="detail-kv">
          <dt>Kelompok &amp; Komoditas</dt><dd><strong>${esc(p.commodity)}</strong> (${esc(GROUP_MAP[p.groupCode]?.name || p.groupCode)})</dd>
          <dt>Wilayah</dt><dd>${esc(p.regency)}, ${esc(p.province)} — ${esc(p.fullLocation)}</dd>
          <dt>Jenis &amp; Nomor SK</dt><dd>${esc(p.permitType)} • ${esc(p.permitNumber)}</dd>
          <dt>Luas Tercatat</dt><dd>${p.officialAreaHa ? `${fmtNum(p.officialAreaHa)} ha (data publik)` : "Tidak tersedia"}</dd>
          <dt>1. Status Izin</dt><dd>${statusIzinBadge(p.statusIzin)}</dd>
          <dt>2. Status Kegiatan</dt><dd>${esc(statusKegiatanLabel(p.statusKegiatan))}</dd>
          <dt>3. Hasil Observasi</dt><dd>${esc(p.statusObservasi)}</dd>
          <dt>4. Penegakan Hukum</dt><dd>${esc(p.statusPenegakanHukum)}</dd>
          <dt>Kepemilikan</dt><dd>${esc(p.ownershipLabel)}</dd>
          <dt>Sumber Rujukan</dt><dd>${esc(p.sources.join("; "))}</dd>
        </dl>
        <div class="input-action-row">
          <a class="btn btn-primary btn-xs" href="https://modi.esdm.go.id/" target="_blank" rel="noopener">Verifikasi di MODI ESDM ↗</a>
          <a class="btn btn-outline btn-xs" href="https://momi.minerba.esdm.go.id/" target="_blank" rel="noopener">Cek Batas di MOMI ↗</a>
        </div>`
    };
  }

  function openDetailPanel(spec) {
    $("detail-badges").innerHTML = (spec.badges || []).join(" ");
    $("detail-title").textContent = spec.title || "Detail Objek";
    $("detail-body").innerHTML = spec.html || "";
    $("map-detail-panel").classList.remove("hidden");
  }

  function focusRegencyOnMap(province, regencyName) {
    switchView("map");
    $("f-province").value = province || "all";
    updateCascadingRegencies("f-province", "f-regency");
    $("f-regency").value = regencyName || "all";
    renderAdminLayer();
    renderMapLayers();
    const reg = REGENCY_MAP[regencyName];
    if (reg && STATE.map) {
      setTimeout(() => STATE.map.setView([reg.lat, reg.lng], 10), 120);
    }
  }

  window.__copyCoord = (text) => {
    navigator.clipboard?.writeText(text).then(() => showToast(`Koordinat disalin: ${text}`));
  };

  // ===========================================================================
  // VIEW 3: DIREKTORI PERUSAHAAN, POTENSI ESDM & FASILITAS
  // ===========================================================================
  function getFilteredDirectoryRows() {
    const q = ($("dir-search")?.value || "").trim().toLowerCase();
    const prov = $("dir-province")?.value || "all";
    const reg = $("dir-regency")?.value || "all";
    const grp = $("dir-group")?.value || "all";
    const sort = $("dir-sort")?.value || "name_asc";

    let rows = [];
    if (STATE.dirTab === "esdm") {
      rows = (STATE.esdmData?.minerbaSites || []).map((s) => ({
        name: s.name,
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
      rows = CURATED.permits.map((p) => ({
        name: p.companyName,
        province: p.province,
        regency: p.regency,
        groupCode: p.groupCode,
        groupName: GROUP_MAP[p.groupCode]?.name || p.groupCode,
        commodity: p.commodity,
        stage: `${p.permitType} • ${statusKegiatanLabel(p.statusKegiatan)}`,
        coord: "Poligon WIUP belum tersedia / Grade E",
        grade: "E",
        source: p.sources[0] || "Arsip Publik",
        raw: p
      }));
    } else {
      rows = CURATED.facilities.map((fac) => ({
        name: fac.name,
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
      if (prov !== "all" && r.province !== prov) return false;
      if (reg !== "all" && r.regency !== reg) return false;
      if (grp !== "all" && STATE.dirTab !== "facilities" && r.groupCode !== grp) return false;
      if (q && !`${r.name} ${r.regency} ${r.commodity} ${r.stage} ${r.source}`.toLowerCase().includes(q)) return false;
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
    $("dir-thead").innerHTML = `
      <tr>
        <th>Nama Objek / Perusahaan</th>
        <th>Kabupaten / Kota &amp; Provinsi</th>
        <th>Kelompok &amp; Komoditas</th>
        <th>Tahap / Keterangan</th>
        <th>Koordinat (EPSG:4326) &amp; Kualitas</th>
        <th>Aksi</th>
      </tr>`;

    if (slice.length === 0) {
      $("dir-tbody").innerHTML =
        '<tr><td colspan="6" class="text-center text-muted">Belum ditemukan data yang sesuai filter pada wilayah ini (tidak berarti ketiadaan aktivitas tambang).</td></tr>';
    } else {
      $("dir-tbody").innerHTML = slice
        .map(
          (r, i) => `
        <tr>
          <td><strong>${esc(r.name)}</strong><br/><small class="text-muted">${esc(r.source)}</small></td>
          <td>${esc(r.regency)}<br/><small class="text-muted">${esc(r.province)}</small></td>
          <td><strong>${esc(r.commodity)}</strong><br/><small class="text-muted">${esc(r.groupName)}</small></td>
          <td>${esc(r.stage)}</td>
          <td><span class="mono">${esc(r.coord)}</span><br/>${gradeBadge(r.grade)}</td>
          <td><button class="btn btn-outline btn-xs" type="button" data-dir-open="${start + i}">Lihat di Peta</button></td>
        </tr>`
        )
        .join("");

      $("dir-tbody").querySelectorAll("[data-dir-open]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = rows[Number(btn.dataset.dirOpen)];
          if (!item) return;
          switchView("map");
          if (item.grade === "A") {
            setTimeout(() => {
              STATE.map.setView([item.raw.lat, item.raw.lng], 12);
              openDetailPanel(buildEsdmDetail(item.raw));
            }, 150);
          } else if (item.grade === "C") {
            setTimeout(() => {
              STATE.map.setView([item.raw.lat, item.raw.lng], 12);
              openDetailPanel(buildFacilityDetail(item.raw));
            }, 150);
          } else {
            $("lyr-grade-e").checked = true;
            renderMapLayers();
            setTimeout(() => {
              if (item.raw.anchorCenter) STATE.map.setView(item.raw.anchorCenter, 11);
              openDetailPanel(buildPermitDetail(item.raw));
            }, 150);
          }
        });
      });
    }

    renderPagination("dir-pagination", STATE.dirPage, totalPages, (p) => {
      STATE.dirPage = p;
      renderDirectory();
    });
  }

  function renderPagination(containerId, page, totalPages, onChange) {
    const host = $(containerId);
    if (!host) return;
    host.innerHTML = `
      <span>Halaman ${page} dari ${totalPages}</span>
      <div class="page-btns">
        <button class="btn btn-outline btn-xs" type="button" ${page <= 1 ? "disabled" : ""} data-pg="${page - 1}">← Sebelumnya</button>
        <button class="btn btn-outline btn-xs" type="button" ${page >= totalPages ? "disabled" : ""} data-pg="${page + 1}">Berikutnya →</button>
      </div>`;
    host.querySelectorAll("[data-pg]").forEach((b) => {
      b.addEventListener("click", () => onChange(Number(b.dataset.pg)));
    });
  }

  // ===========================================================================
  // VIEW 4: DATA PERIZINAN (4 STATUS TERPISAH + EKSPOR CSV & GEOJSON)
  // ===========================================================================
  function getFilteredPermits() {
    const q = ($("perm-search")?.value || "").trim().toLowerCase();
    const prov = $("perm-province")?.value || "all";
    const reg = $("perm-regency")?.value || "all";
    const st = $("perm-status")?.value || "all";
    const act = $("perm-activity")?.value || "all";

    return CURATED.permits.filter((p) => {
      if (prov !== "all" && p.province !== prov) return false;
      if (reg !== "all" && p.regency !== reg) return false;
      if (st !== "all" && p.statusIzin !== st) return false;
      if (act !== "all" && p.statusKegiatan !== act) return false;
      if (q && !`${p.companyName} ${p.permitNumber} ${p.commodity} ${p.regency}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderPermitsTable() {
    const rows = getFilteredPermits();
    const totalPages = Math.max(1, Math.ceil(rows.length / STATE.pageSize));
    if (STATE.permPage > totalPages) STATE.permPage = 1;
    const start = (STATE.permPage - 1) * STATE.pageSize;
    const slice = rows.slice(start, start + STATE.pageSize);

    $("perm-count-label").textContent = `Menampilkan ${slice.length} dari ${fmtNum(rows.length)} catatan perizinan terkurasi`;

    if (slice.length === 0) {
      $("perm-tbody").innerHTML =
        '<tr><td colspan="7" class="text-center text-muted">Belum ditemukan data perizinan terkurasi untuk filter wilayah ini. Cek langsung di MODI ESDM untuk data mutakhir.</td></tr>';
    } else {
      $("perm-tbody").innerHTML = slice
        .map(
          (p, i) => `
        <tr>
          <td>
            <strong>${esc(p.companyName)}</strong><br/>
            <small class="text-muted">${esc(p.regency)}, ${esc(p.province)}</small><br/>
            <small class="mono text-muted">SK: ${esc(p.permitNumber)}</small>
          </td>
          <td>
            <strong>${esc(p.commodity)}</strong><br/>
            <small class="text-muted">${esc(p.permitType)} • ${p.officialAreaHa ? `${fmtNum(p.officialAreaHa)} ha` : "Luas belum tersedia"}</small>
          </td>
          <td>${statusIzinBadge(p.statusIzin)}</td>
          <td>${esc(statusKegiatanLabel(p.statusKegiatan))}</td>
          <td>
            <small><strong>Observasi:</strong> ${esc(p.statusObservasi)}</small><br/>
            <small><strong>Penegakan:</strong> ${esc(p.statusPenegakanHukum)}</small>
          </td>
          <td>
            ${gradeBadge("E")}<br/>
            <small class="text-muted">Poligon WIUP resmi belum tersedia / belum terverifikasi</small>
          </td>
          <td>
            <div style="display:flex;flex-direction:column;gap:4px;">
              <button class="btn btn-outline btn-xs" type="button" data-perm-detail="${start + i}">Detail</button>
              <a class="btn btn-ghost btn-xs" href="https://modi.esdm.go.id/" target="_blank" rel="noopener">Cek MODI ↗</a>
            </div>
          </td>
        </tr>`
        )
        .join("");

      $("perm-tbody").querySelectorAll("[data-perm-detail]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = rows[Number(btn.dataset.permDetail)];
          if (!p) return;
          switchView("map");
          $("lyr-grade-e").checked = true;
          renderMapLayers();
          setTimeout(() => {
            if (p.anchorCenter) STATE.map.setView(p.anchorCenter, 11);
            openDetailPanel(buildPermitDetail(p));
          }, 150);
        });
      });
    }

    renderPagination("perm-pagination", STATE.permPage, totalPages, (pg) => {
      STATE.permPage = pg;
      renderPermitsTable();
    });
  }

  // ===========================================================================
  // VIEW 5: CITRA SATELIT & OBSERVASI PERUBAHAN LAHAN
  // ===========================================================================
  const SAT_TILE_URLS = {
    s2_2016: { label: "Sentinel-2 2016", url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2016_3857/default/g/{z}/{y}/{x}.jpg", maxZoom: 15 },
    s2_2018: { label: "Sentinel-2 2018", url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2018_3857/default/g/{z}/{y}/{x}.jpg", maxZoom: 15 },
    s2_2020: { label: "Sentinel-2 2020", url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg", maxZoom: 15 },
    s2_2022: { label: "Sentinel-2 2022", url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2022_3857/default/g/{z}/{y}/{x}.jpg", maxZoom: 15 },
    s2_2025: { label: "Sentinel-2 2025", url: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg", maxZoom: 15 },
    esri: { label: "Esri World Imagery", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", maxZoom: 18 },
    gibs: { label: "NASA GIBS MODIS", url: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg", maxZoom: 9 }
  };

  function ensureSatelliteMap() {
    if (STATE.satMap) return;
    STATE.satMap = L.map("sat-map", { center: [-2.8255, 122.1595], zoom: 11 });
    L.control.scale({ imperial: false }).addTo(STATE.satMap);
    STATE.satMap.on("move zoom resize", applySwipeClip);
    STATE.satMap.on("click", (e) => {
      if ($("obs-lat")) $("obs-lat").value = e.latlng.lat.toFixed(6);
      if ($("obs-lng")) $("obs-lng").value = e.latlng.lng.toFixed(6);
      showToast(`Koordinat observasi dipilih: ${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`);
    });
    updateSatelliteLayers();
    renderObservationList();
  }

  function updateSatelliteLayers() {
    if (!STATE.satMap) return;
    const leftKey = $("sat-before-select")?.value || "s2_2020";
    const rightKey = $("sat-after-select")?.value || "s2_2025";
    const lSpec = SAT_TILE_URLS[leftKey];
    const rSpec = SAT_TILE_URLS[rightKey];

    if (STATE.satLeftLayer) STATE.satMap.removeLayer(STATE.satLeftLayer);
    if (STATE.satRightLayer) STATE.satMap.removeLayer(STATE.satRightLayer);

    STATE.satLeftLayer = L.tileLayer(lSpec.url, { maxZoom: lSpec.maxZoom }).addTo(STATE.satMap);
    STATE.satRightLayer = L.tileLayer(rSpec.url, { maxZoom: rSpec.maxZoom }).addTo(STATE.satMap);

    $("sat-label-left").textContent = `Sebelum: ${lSpec.label}`;
    $("sat-label-right").textContent = `Sesudah: ${rSpec.label}`;
    setTimeout(applySwipeClip, 60);
  }

  function applySwipeClip() {
    if (!STATE.satMap || !STATE.satRightLayer) return;
    const pct = Number($("sat-swipe-range")?.value || 50);
    $("sat-swipe-pct").textContent = `${pct}%`;
    const container = STATE.satRightLayer.getContainer();
    if (!container) return;
    const size = STATE.satMap.getSize();
    const nw = STATE.satMap.containerPointToLayerPoint([0, 0]);
    const se = STATE.satMap.containerPointToLayerPoint(size);
    const clipX = nw.x + (se.x - nw.x) * (pct / 100);
    container.style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${clipX}px)`;
  }

  async function fetchStacCatalog() {
    const tbody = $("stac-tbody");
    const note = $("stac-status-note");
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Menghubungi Copernicus Data Space STAC API...</td></tr>';

    const params = new URLSearchParams({
      regency: $("stac-regency")?.value || "all",
      start: $("stac-start")?.value || "",
      end: $("stac-end")?.value || "",
      maxCloud: $("stac-cloud")?.value || "75",
      limit: "12"
    });

    try {
      const resp = await fetch(`/api/satellite-catalog?${params.toString()}`);
      const data = await resp.json();
      STATE.stacData = data;

      if (!data.ok) {
        note.textContent = data.error || "Katalog Copernicus tidak merespons.";
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Katalog sementara tidak dapat dijangkau.</td></tr>';
        return;
      }

      note.textContent = `Citra terbaru tersedia: ${data.latestAvailableDate || "—"} • Diperiksa: ${fmtWita(data.fetchedAt)} • ${data.sentinelHubProcessApi?.note || ""}`;
      if (!data.scenes?.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Tidak ditemukan akuisisi Sentinel-2 pada rentang tanggal &amp; batas awan ini.</td></tr>';
        return;
      }

      tbody.innerHTML = data.scenes
        .map(
          (sc) => `
        <tr>
          <td class="mono">${esc(sc.acquiredDate)}<br/><small class="text-muted">${esc((sc.acquiredAt || "").slice(11, 19))} UTC</small></td>
          <td>${esc(sc.sensor)}<br/><small class="text-muted">Resolusi ${sc.resolutionM} m/piksel</small></td>
          <td><span class="badge ${sc.cloudCoverPct <= 25 ? "badge-ok" : sc.cloudCoverPct <= 50 ? "badge-warn" : "badge-err"}">${sc.cloudCoverPct !== null ? `${sc.cloudCoverPct}%` : "—"}</span></td>
          <td><a class="btn btn-outline btn-xs" href="${esc(sc.copernicusBrowserUrl)}" target="_blank" rel="noopener">Copernicus ↗</a></td>
        </tr>`
        )
        .join("");
    } catch {
      note.textContent = "Gagal mengambil katalog Copernicus STAC.";
      tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Terjadi gangguan jaringan.</td></tr>';
    }
  }

  function renderObservationList() {
    const host = $("obs-list");
    if (!host) return;
    const all = getAllObservations();
    host.innerHTML = all
      .map(
        (o) => `
      <div class="mini-row">
        <div>
          <strong>${esc(o.title)}</strong>
          <small>${esc(o.regency)} • <span class="mono">${o.lat.toFixed(4)}, ${o.lng.toFixed(4)}</span> • Keyakinan: ${esc(o.confidenceLevel)}</small>
        </div>
        <span class="grade-pill grade-D">${esc(o.observationStatus)}</span>
      </div>`
      )
      .join("");
  }

  // ===========================================================================
  // VIEW 6: ANALITIK WILAYAH (30 KAB/KOTA + MULTI-KOMODITAS + ENERGI TERPISAH)
  // ===========================================================================
  function renderAnalytics() {
    const provFilter = $("ana-prov-filter")?.value || "all";
    const esdm = STATE.esdmData;
    const regs = REF.REGENCIES.filter((r) => provFilter === "all" || r.province === provFilter);

    const permitCountByReg = {};
    for (const p of CURATED.permits) permitCountByReg[p.regency] = (permitCountByReg[p.regency] || 0) + 1;
    const enfCountByReg = {};
    for (const e of CURATED.enforcements) enfCountByReg[e.regency] = (enfCountByReg[e.regency] || 0) + 1;

    $("ana-regency-tbody").innerHTML = regs
      .map((r) => {
        const rs = esdm?.byRegency?.[r.name];
        const mCnt = rs?.minerbaCount || 0;
        const pCnt = permitCountByReg[r.name] || 0;
        const eCnt = enfCountByReg[r.name] || 0;
        const comms = rs ? Object.entries(rs.commodities || {}).sort((a, b) => b[1] - a[1]).slice(0, 5) : [];
        const commHtml = !esdm?.ok
          ? '<span class="text-muted">Memuat...</span>'
          : comms.length
            ? comms.map(([c, n]) => `<span class="comm-tag">${esc(c)} (${n})</span>`).join(" ")
            : '<span class="badge badge-neutral">Belum ditemukan data resmi ESDM</span>';

        return `
          <tr>
            <td class="mono">${esc(r.bpsCode)}</td>
            <td><strong>${esc(r.name)}</strong></td>
            <td>${esc(r.province)}</td>
            <td>${mCnt > 0 ? `<strong>${fmtNum(mCnt)}</strong>` : '<span class="text-muted">Belum ditemukan</span>'}</td>
            <td>${pCnt > 0 ? fmtNum(pCnt) : '<span class="text-muted">Belum tersedia</span>'}</td>
            <td>${eCnt > 0 ? `<span class="badge badge-warn">${eCnt} catatan</span>` : '<span class="text-muted">—</span>'}</td>
            <td>${commHtml}</td>
            <td><button class="btn btn-outline btn-xs" type="button" data-ana-zoom="${esc(r.name)}" data-ana-prov="${esc(r.province)}">Peta</button></td>
          </tr>`;
      })
      .join("");

    $("ana-regency-tbody").querySelectorAll("[data-ana-zoom]").forEach((btn) => {
      btn.addEventListener("click", () => focusRegencyOnMap(btn.dataset.anaProv, btn.dataset.anaZoom));
    });

    // 6 Kelompok Minerba
    const commCards = $("ana-commodity-cards");
    if (commCards) {
      commCards.innerHTML = REF.COMMODITY_GROUPS.filter((g) => g.isMinerba)
        .map((g) => {
          const gd = esdm?.byGroup?.[g.code];
          const cnt = gd?.count || 0;
          const entries = Object.entries(gd?.commodities || {}).sort((a, b) => b[1] - a[1]);
          return `
            <div class="comm-box">
              <div class="comm-box-head">
                <strong style="color:${g.color};">${esc(g.name)}</strong>
                <span class="badge ${cnt > 0 ? "badge-ok" : "badge-neutral"}">${cnt > 0 ? `${fmtNum(cnt)} titik Grade A` : "Belum ditemukan data resmi"}</span>
              </div>
              <small class="text-muted">${esc(g.legalBasis)}</small>
              <div class="comm-tags">
                ${
                  entries.length
                    ? entries.map(([name, n]) => `<span class="comm-tag">${esc(name)}: <strong>${n}</strong></span>`).join("")
                    : '<span class="text-muted small-note">Tidak ada titik terverifikasi di Geoportal ESDM pada wilayah Sulteng &amp; Sultra.</span>'
                }
              </div>
            </div>`;
        })
        .join("");
    }

    // Layer Energi Non-Minerba (Terpisah)
    const energyGrid = $("ana-energy-grid");
    if (energyGrid) {
      const pb = esdm?.energyLayers?.panasBumi || [];
      const mg = esdm?.energyLayers?.wkMigas || [];
      energyGrid.innerHTML = `
        <div class="comm-box">
          <div class="comm-box-head">
            <strong>Potensi Panas Bumi (Geothermal)</strong>
            <span class="grade-pill grade-A">${fmtNum(pb.length)} titik Grade A</span>
          </div>
          <p class="small-note text-muted">Sumber: Badan Geologi ESDM (Potensi_Sumber_Daya_dan_Cadangan_Panas_Bumi). Tidak dicampur ke statistik Minerba.</p>
          <div class="comm-tags">
            ${pb.slice(0, 8).map((x) => `<span class="comm-tag">${esc(x.name)} (${esc(x.regency)})</span>`).join("") || '<span class="text-muted">Memuat...</span>'}
          </div>
        </div>
        <div class="comm-box">
          <div class="comm-box-head">
            <strong>Wilayah Kerja Migas Konvensional</strong>
            <span class="grade-pill grade-A">${fmtNum(mg.length)} poligon Grade A</span>
          </div>
          <p class="small-note text-muted">Sumber: Ditjen Migas ESDM (Wilayah_Kerja_Migas_Konvensional). Layer energi terpisah.</p>
          <div class="mini-list">
            ${
              mg.length
                ? mg
                    .map(
                      (m) => `<div class="mini-row"><div><strong>${esc(m.name)}</strong><small>${esc(m.operator)} • ${fmtNum(m.areaHa)} ha</small></div><span class="badge badge-energy">${esc(m.status)}</span></div>`
                    )
                    .join("")
                : '<span class="text-muted small-note">Memuat WK Migas resmi...</span>'
            }
          </div>
        </div>`;
    }
  }

  // ===========================================================================
  // VIEW 7: KUALITAS & SUMBER DATA GIS
  // ===========================================================================
  function renderQualityView() {
    const grades = computeGradeCounts();
    const esdm = STATE.esdmData;
    const st = STATE.statusData;

    $("qual-kpi-grid").innerHTML = `
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Grade A (Resmi ESDM/KSP)</span><span class="grade-pill grade-A">A</span></div><div class="kpi-value">${fmtNum(grades.A)}</div><div class="kpi-meta">Tervalidasi CRS EPSG:4326 &amp; batas 30 kab/kota</div></article>
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Grade B (Dokumen Didigitasi)</span><span class="grade-pill grade-B">B</span></div><div class="kpi-value">${fmtNum(grades.B)}</div><div class="kpi-meta">Menunggu unggahan lampiran SK/WIUP resmi</div></article>
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Grade C (Fasilitas Terverifikasi)</span><span class="grade-pill grade-C">C</span></div><div class="kpi-value">${fmtNum(grades.C)}</div><div class="kpi-meta">Titik smelter/kawasan industri (bukan batas izin)</div></article>
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Grade D (Observasi / Penegakan)</span><span class="grade-pill grade-D">D</span></div><div class="kpi-value">${fmtNum(grades.D)}</div><div class="kpi-meta">Bukan bukti hukum otomatis / bukan batas kadastral</div></article>
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Grade E (Poligon WIUP Belum Resmi)</span><span class="grade-pill grade-E">E</span></div><div class="kpi-value">${fmtNum(grades.E)}</div><div class="kpi-meta">Terkarantina (OFF by default di peta)</div></article>
      <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Disaring di Luar Sulteng–Sultra</span><span class="badge badge-info">Validasi Spasial</span></div><div class="kpi-value">${fmtNum(esdm?.summary?.excludedOutsideStudyArea || 0)}</div><div class="kpi-meta">Titik provinsi tetangga otomatis dibuang</div></article>
    `;

    // Tabel Konektor
    if (st?.services) {
      $("qual-last-check").textContent = `Diperiksa: ${st.witaTime} • Jadwal sinkronisasi berikut: ${fmtWita(st.nextScheduledSyncIso)}`;
      $("qual-connectors-tbody").innerHTML = st.services
        .map(
          (s) => `
        <tr>
          <td><strong><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.nama)} ↗</a></strong><br/><small class="text-muted">${esc(s.agency)}</small></td>
          <td>${healthBadge(s.healthStatus)}</td>
          <td>${esc(s.modePembaruan)}</td>
          <td class="mono">${s.latencyMs} ms</td>
          <td><small>${esc(s.catatan)}</small></td>
        </tr>`
        )
        .join("");
    }

    // Temuan Isu Kualitas & Antrean Verifikasi
    const issues = [
      {
        code: "source_auth_required",
        sev: "kritis",
        entity: "MOMI ESDM (WIUP_Publish) & MODI ESDM",
        desc: "Poligon kadastral resmi WIUP & dump SK IUP memerlukan autentikasi resmi Kementerian ESDM (respons CONT_0001). Tidak dibypass.",
        status: "menunggu_dokumen"
      },
      {
        code: "source_unreachable",
        sev: "tinggi",
        entity: "BIG One Map (PERIZINAN_DAN_PERTANAHAN/MapServer/4)",
        desc: "Endpoint publik BIG One Map Layer 4 mengembalikan HTTP error 500 JSON; tidak tersedia secara publik.",
        status: "menunggu_dokumen"
      },
      {
        code: "unverified_grade_de",
        sev: "tinggi",
        entity: `${CURATED.permits.length} entri Perizinan Terkurasi (Grade E)`,
        desc: "Seluruh sketsa poligon IUP terkurasi belum berasal dari batas kadastral WIUP resmi, sehingga dikarantina sebagai Grade E (OFF by default).",
        status: "perlu_koreksi"
      },
      {
        code: "missing_db_config",
        sev: "sedang",
        entity: "Neon PostgreSQL + PostGIS",
        desc: st?.database?.message || "DATABASE_URL belum diatur pada Vercel Environment Variables.",
        status: st?.database?.tablesReady ? "terverifikasi" : "belum_diperiksa"
      },
      {
        code: "out_of_bounds_filtered",
        sev: "rendah",
        entity: `${esdm?.summary?.excludedOutsideStudyArea || 0} titik provinsi tetangga`,
        desc: "Titik luar wilayah Sulteng & Sultra (Sulsel/Sulbar/Malut, mis. Batubara Mamuju & WK Sengkang) otomatis disaring dengan batas resmi 30 kab/kota KSP.",
        status: "terverifikasi"
      },
      ...getAllObservations().map((o) => ({
        code: "unverified_observation",
        sev: "sedang",
        entity: `${o.title} (${o.regency})`,
        desc: "Observasi citra satelit kelas D memerlukan pemeriksaan verifikator GIS & verifikasi lapangan.",
        status: o.observationStatus
      }))
    ];

    const sevCls = { kritis: "badge-err", tinggi: "badge-warn", sedang: "badge-info", rendah: "badge-ok" };
    $("qual-issues-tbody").innerHTML = issues
      .map(
        (it) => `
      <tr>
        <td class="mono">${esc(it.code)}</td>
        <td><span class="badge ${sevCls[it.sev] || "badge-neutral"}">${esc(it.sev)}</span></td>
        <td><strong>${esc(it.entity)}</strong></td>
        <td>${esc(it.desc)}</td>
        <td><span class="badge badge-neutral">${esc(it.status)}</span></td>
      </tr>`
      )
      .join("");
  }

  // ===========================================================================
  // VIEW 8: BERITA & INFORMASI
  // ===========================================================================
  async function fetchLiveNews() {
    const grid = $("news-grid");
    if (grid) grid.innerHTML = '<div class="empty-state-sm">Mengambil umpan berita publik RSS...</div>';
    try {
      const resp = await fetch("/api/live-news");
      const data = await resp.json();
      STATE.newsData = data;
      renderNews();
    } catch {
      if (grid) grid.innerHTML = '<div class="empty-state-sm">Umpan berita RSS sedang tidak dapat dijangkau.</div>';
    }
  }

  function renderNews() {
    const grid = $("news-grid");
    if (!grid) return;
    const data = STATE.newsData;
    if (!data?.ok) {
      grid.innerHTML = '<div class="empty-state-sm">Belum ada berita yang dimuat.</div>';
      return;
    }
    $("news-fetched-stamp").textContent = `${data.updateMode} • Diambil: ${data.witaTime}`;

    const q = ($("news-search")?.value || "").trim().toLowerCase();
    const prov = $("news-province")?.value || "all";
    const cat = $("news-category")?.value || "all";

    const items = (data.items || []).filter((it) => {
      if (prov !== "all" && it.provinsi !== prov && it.provinsi !== "Sulteng & Sultra") return false;
      if (cat !== "all" && it.kategori !== cat) return false;
      if (q && !`${it.title} ${it.source} ${it.komoditas}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (items.length === 0) {
      grid.innerHTML = '<div class="empty-state-sm">Tidak ada berita yang cocok dengan filter.</div>';
      return;
    }

    grid.innerHTML = items
      .map(
        (it) => `
      <article class="news-card">
        <div>
          <div class="badge-row">
            <span class="badge ${it.kategori === "Penegakan Hukum" ? "badge-warn" : it.kategori === "Perizinan & Regulasi" ? "badge-info" : "badge-neutral"}">${esc(it.kategori)}</span>
            <span class="badge badge-neutral">${esc(it.provinsi)}</span>
            <span class="badge badge-neutral">${esc(it.komoditas)}</span>
          </div>
          <h4><a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.title)} ↗</a></h4>
        </div>
        <div class="news-meta">
          <span>${esc(it.source)}</span>
          <span>${it.timestamp ? esc(fmtWita(new Date(it.timestamp).toISOString())) : ""}</span>
        </div>
      </article>`
      )
      .join("");
  }

  // ===========================================================================
  // VIEW 9: ADMINISTRASI, NEON DB, SYNC & IMPOR TERVERIFIKASI
  // ===========================================================================
  async function fetchSyncInfo() {
    try {
      const resp = await fetch("/api/sync?info=1", { headers: getAuthHeaders() });
      const data = await resp.json();
      if (data?.ok) {
        STATE.syncData = data;
        renderAdminView();
      }
    } catch {
      // keep previous state
    }
  }

  function renderAdminView() {
    const sync = STATE.syncData;
    const db = sync?.database || STATE.statusData?.database;

    const roleMap = {
      publik: "Publik (Hanya Baca)",
      operator: "Operator Data (Impor & Sinkronisasi)",
      verifikator: "Verifikator GIS",
      admin: "Administrator (Akses Penuh)"
    };
    $("adm-role-label").textContent = roleMap[sync?.actorRole || "publik"] || "Publik";

    if ($("adm-db-status") && db) {
      const badge = db.connected
        ? db.postgisAvailable && db.tablesReady
          ? '<span class="badge badge-ok">Neon + PostGIS Aktif</span>'
          : '<span class="badge badge-warn">Terhubung — Perlu Migrasi/PostGIS</span>'
        : '<span class="badge badge-neutral">DATABASE_URL Belum Diatur</span>';
      $("adm-db-status").innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
          <strong>Status Koneksi Neon PostgreSQL</strong>
          ${badge}
        </div>
        <div>${esc(db.message)}</div>
        ${db.postgisVersion ? `<div class="small-note mono">PostGIS: ${esc(db.postgisVersion)}</div>` : ""}`;
    }

    if (sync) {
      $("adm-cron-info").textContent = `Jadwal Cron: ${sync.cronSchedule} • Sinkronisasi berikut: ${fmtWita(sync.nextSyncIso)}`;
      const runs = sync.recentRuns || [];
      $("adm-runs-tbody").innerHTML = runs.length
        ? runs
            .map(
              (r) => `
          <tr>
            <td class="mono">${esc(fmtWita(r.started_at))}</td>
            <td>${esc(r.trigger_type)}</td>
            <td><span class="badge ${r.status === "success" ? "badge-ok" : "badge-warn"}">${esc(r.status)}</span></td>
            <td>${fmtNum(r.records_fetched)} / ${fmtNum(r.records_rejected)}</td>
            <td class="mono">${esc((r.checksum_sha256 || "—").slice(0, 14))}</td>
            <td>${esc(r.triggered_by || "system")}</td>
          </tr>`
            )
            .join("")
        : '<tr><td colspan="6" class="text-center text-muted">Belum ada catatan sinkronisasi manual/cron tersimpan (hubungkan DATABASE_URL Neon untuk persistensi log).</td></tr>';
    }
  }

  async function runGeoJsonImport(mode) {
    const out = $("imp-result");
    const sourceName = $("imp-source").value.trim();
    const sourceDocDate = $("imp-date").value;
    const qualityGrade = $("imp-grade").value;
    const rawJson = $("imp-json").value.trim();

    if (!sourceName || !rawJson) {
      showToast("Lengkapi Sumber Resmi dan payload GeoJSON terlebih dahulu.");
      return;
    }

    let geojson;
    try {
      geojson = JSON.parse(rawJson);
    } catch {
      out.classList.remove("hidden");
      out.innerHTML = '<span class="badge badge-err">JSON Tidak Valid</span> Pastikan format GeoJSON valid.';
      return;
    }

    out.classList.remove("hidden");
    out.textContent = "Memvalidasi geometri, CRS EPSG:4326, dan cakupan wilayah...";

    try {
      const resp = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ mode, sourceName, sourceDocDate, qualityGrade, geojson })
      });
      const data = await resp.json();
      if (!data.ok) {
        out.innerHTML = `<span class="badge badge-err">Ditolak (HTTP ${resp.status})</span> ${esc(data.error)}`;
        return;
      }
      out.innerHTML = `
        <div class="badge-row">
          <span class="badge badge-ok">Valid: ${data.acceptedCount}</span>
          <span class="badge ${data.rejectedCount ? "badge-err" : "badge-neutral"}">Ditolak: ${data.rejectedCount}</span>
          <span class="badge badge-info">Checksum: ${esc(data.checksum.slice(0, 14))}</span>
        </div>
        <p class="small-note">${esc(data.message)}</p>
        ${
          data.rejected?.length
            ? `<ul>${data.rejected.map((r) => `<li><strong>${esc(r.name)}:</strong> ${esc(r.errors.join("; "))}</li>`).join("")}</ul>`
            : ""
        }`;
    } catch (err) {
      out.innerHTML = `<span class="badge badge-err">Error</span> ${esc(err.message)}`;
    }
  }

  // ===========================================================================
  // EKSPOR CSV & GEOJSON BERATRIBUSI
  // ===========================================================================
  function exportDirectoryCsv() {
    const rows = getFilteredDirectoryRows();
    const now = new Date().toISOString();
    const meta = [
      `# Portal GIS Pertambangan Multi-Komoditas Sulawesi Tengah & Sulawesi Tenggara`,
      `# exported_at=${now}; crs=EPSG:4326; tab=${STATE.dirTab}; count=${rows.length}`,
      `# attribution=Badan Geologi Kementerian ESDM (geoportal.esdm.go.id) & Arsip Publik Terkurasi`,
      ["nama", "provinsi", "kabupaten_kota", "kelompok_komoditas", "komoditas", "tahap_status", "koordinat_wgs84", "grade_kualitas", "sumber"].join(",")
    ];
    for (const r of rows) {
      meta.push([r.name, r.province, r.regency, r.groupName, r.commodity, r.stage, r.coord, `Grade ${r.grade}`, r.source].map(csvCell).join(","));
    }
    triggerDownload(`direktori-tambang-sulawesi-${STATE.dirTab}-${now.slice(0, 10)}.csv`, "\uFEFF" + meta.join("\n"), "text/csv;charset=utf-8");
    showToast(`Ekspor CSV berhasil (${rows.length} baris, lengkap dengan metadata).`);
  }

  function exportPermitsCsv() {
    const rows = getFilteredPermits();
    const now = new Date().toISOString();
    const lines = [
      `# exported_at=${now}; crs=EPSG:4326; quality_grade=E (ilustrasi — poligon WIUP resmi belum tersedia publik); attribution=Arsip Publik / MODI ESDM`,
      ["perusahaan", "provinsi", "kabupaten_kota", "komoditas", "jenis_izin", "nomor_sk", "luas_ha_publik", "status_izin", "status_kegiatan", "status_observasi", "status_penegakan_hukum", "status_koordinat", "sumber"].join(",")
    ];
    for (const p of rows) {
      lines.push(
        [
          p.companyName, p.province, p.regency, p.commodity, p.permitType, p.permitNumber,
          p.officialAreaHa ?? "", p.statusIzin, p.statusKegiatan, p.statusObservasi,
          p.statusPenegakanHukum, p.coordinateStatus, p.sources.join("; ")
        ].map(csvCell).join(",")
      );
    }
    triggerDownload(`data-perizinan-sulawesi-${now.slice(0, 10)}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    showToast(`Ekspor CSV Perizinan berhasil (${rows.length} baris).`);
  }

  function exportPermitsGeoJson() {
    const rows = getFilteredPermits();
    const now = new Date().toISOString();
    const fc = {
      type: "FeatureCollection",
      metadata: {
        exportedAt: now,
        crs: "EPSG:4326",
        qualityGrade: "E — Perkiraan / Ilustrasi (BUKAN batas izin resmi WIUP)",
        warning: "Poligon resmi WIUP MOMI ESDM memerlukan autentikasi internal. Fitur ini hanya titik referensi desa/kecamatan.",
        attribution: "Arsip Publik / MODI ESDM / Satgas PKH / BKPM"
      },
      features: rows
        .filter((p) => Array.isArray(p.anchorCenter))
        .map((p) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [p.anchorCenter[1], p.anchorCenter[0]] },
          properties: {
            id: p.id,
            companyName: p.companyName,
            province: p.province,
            regency: p.regency,
            commodity: p.commodity,
            permitType: p.permitType,
            permitNumber: p.permitNumber,
            statusIzin: p.statusIzin,
            statusKegiatan: p.statusKegiatan,
            statusObservasi: p.statusObservasi,
            statusPenegakanHukum: p.statusPenegakanHukum,
            qualityGrade: "E",
            coordinateNotice: p.coordinateStatus,
            crs: "EPSG:4326",
            sources: p.sources
          }
        }))
    };
    triggerDownload(`perizinan-referensi-grade-e-${now.slice(0, 10)}.geojson`, JSON.stringify(fc, null, 2), "application/geo+json");
    showToast(`Ekspor GeoJSON berhasil (${fc.features.length} fitur, diberi label Grade E).`);
  }

  function exportAnalyticsCsv() {
    const provFilter = $("ana-prov-filter")?.value || "all";
    const esdm = STATE.esdmData;
    const regs = REF.REGENCIES.filter((r) => provFilter === "all" || r.province === provFilter);
    const now = new Date().toISOString();
    const lines = [
      `# Analitik 30 Kabupaten/Kota Sulawesi Tengah & Sulawesi Tenggara; exported_at=${now}; crs=EPSG:4326; source=Geoportal ESDM (Grade A)`,
      ["kode_bps", "kabupaten_kota", "provinsi", "titik_minerba_esdm_grade_a", "panas_bumi_terpisah", "komoditas_terverifikasi"].join(",")
    ];
    for (const r of regs) {
      const rs = esdm?.byRegency?.[r.name];
      const comms = rs ? Object.keys(rs.commodities || {}).join("; ") : "Belum ditemukan data resmi";
      lines.push([r.bpsCode, r.name, r.province, rs?.minerbaCount || 0, rs?.energyGeothermalCount || 0, comms || "Belum ditemukan data resmi"].map(csvCell).join(","));
    }
    triggerDownload(`analitik-30-kabkota-sulawesi-${now.slice(0, 10)}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    showToast("Tabel 30 Kabupaten/Kota diekspor ke CSV.");
  }

  // ===========================================================================
  // EVENT BINDINGS & INISIALISASI
  // ===========================================================================
  function bindEvents() {
    // 9-tab navigation
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });
    document.querySelectorAll("[data-goto-view]").forEach((el) => {
      el.addEventListener("click", () => switchView(el.dataset.gotoView));
    });

    // Mobile nav toggle
    $("mobile-nav-btn")?.addEventListener("click", () => {
      const nav = $("primary-nav");
      nav.classList.toggle("open");
    });

    // Glosarium Modal
    $("glossary-btn")?.addEventListener("click", () => $("glossary-modal").classList.remove("hidden"));
    $("btn-close-glossary")?.addEventListener("click", () => $("glossary-modal").classList.add("hidden"));
    $("glossary-modal")?.addEventListener("click", (e) => {
      if (e.target === $("glossary-modal")) $("glossary-modal").classList.add("hidden");
    });

    // Refresh
    $("btn-refresh-all")?.addEventListener("click", () => loadCoreBackendData(true));
    $("btn-recheck-connectors")?.addEventListener("click", () => loadCoreBackendData(false));
    $("btn-refresh-news")?.addEventListener("click", () => fetchLiveNews());

    // Map Filters & Layers
    $("f-province")?.addEventListener("change", () => {
      updateCascadingRegencies("f-province", "f-regency");
      renderAdminLayer();
      renderMapLayers();
    });
    $("f-regency")?.addEventListener("change", () => {
      renderAdminLayer();
      renderMapLayers();
      const reg = REGENCY_MAP[$("f-regency").value];
      if (reg && STATE.map) STATE.map.setView([reg.lat, reg.lng], 10);
    });
    $("f-group")?.addEventListener("change", () => {
      updateDynamicCommodityFilter();
      renderMapLayers();
    });
    ["f-map-search", "f-commodity", "f-company", "f-permit-type", "f-permit-status", "f-activity-status", "f-grade"].forEach((id) => {
      $(id)?.addEventListener("input", renderMapLayers);
      $(id)?.addEventListener("change", renderMapLayers);
    });
    ["lyr-admin", "lyr-esdm-minerba", "lyr-facilities", "lyr-enforcement", "lyr-observations", "lyr-energy", "lyr-grade-e"].forEach((id) => {
      $(id)?.addEventListener("change", () => {
        if (id === "lyr-admin") renderAdminLayer();
        renderMapLayers();
      });
    });

    $("btn-reset-map-filters")?.addEventListener("click", () => {
      $("f-map-search").value = "";
      $("f-province").value = "all";
      updateCascadingRegencies("f-province", "f-regency");
      $("f-regency").value = "all";
      $("f-group").value = "all";
      updateDynamicCommodityFilter();
      $("f-commodity").value = "all";
      $("f-company").value = "all";
      $("f-permit-type").value = "all";
      $("f-permit-status").value = "all";
      $("f-activity-status").value = "all";
      $("f-grade").value = "all";
      renderAdminLayer();
      renderMapLayers();
      STATE.map?.setView(DEFAULT_VIEW.center, DEFAULT_VIEW.zoom);
    });

    $("btn-zoom-all")?.addEventListener("click", () => STATE.map?.setView(DEFAULT_VIEW.center, DEFAULT_VIEW.zoom));
    $("btn-close-detail")?.addEventListener("click", () => $("map-detail-panel").classList.add("hidden"));
    $("btn-open-sidebar")?.addEventListener("click", () => $("map-sidebar").classList.add("open"));
    $("btn-toggle-sidebar")?.addEventListener("click", () => $("map-sidebar").classList.remove("open"));

    $("btn-inspect-coord")?.addEventListener("click", () => {
      STATE.inspectMode = !STATE.inspectMode;
      $("btn-inspect-coord").setAttribute("aria-pressed", String(STATE.inspectMode));
      showToast(STATE.inspectMode ? "Mode Cek Koordinat aktif — klik lokasi mana saja pada peta." : "Mode Cek Koordinat dimatikan.");
    });

    document.querySelectorAll(".basemap-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.basemap;
        if (!STATE.map || !STATE.basemaps[key]) return;
        Object.values(STATE.basemaps).forEach((l) => STATE.map.removeLayer(l));
        STATE.basemaps[key].addTo(STATE.map);
        STATE.activeBasemap = key;
        document.querySelectorAll(".basemap-btn").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    // Directory
    document.querySelectorAll(".subtab[data-dirtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        STATE.dirTab = btn.dataset.dirtab;
        STATE.dirPage = 1;
        document.querySelectorAll(".subtab[data-dirtab]").forEach((b) => b.classList.toggle("active", b === btn));
        renderDirectory();
      });
    });
    $("dir-province")?.addEventListener("change", () => {
      updateCascadingRegencies("dir-province", "dir-regency");
      STATE.dirPage = 1;
      renderDirectory();
    });
    ["dir-search", "dir-regency", "dir-group", "dir-sort"].forEach((id) => {
      $(id)?.addEventListener("input", () => { STATE.dirPage = 1; renderDirectory(); });
      $(id)?.addEventListener("change", () => { STATE.dirPage = 1; renderDirectory(); });
    });
    $("btn-export-dir-csv")?.addEventListener("click", exportDirectoryCsv);

    // Permits
    $("perm-province")?.addEventListener("change", () => {
      updateCascadingRegencies("perm-province", "perm-regency");
      STATE.permPage = 1;
      renderPermitsTable();
    });
    ["perm-search", "perm-regency", "perm-status", "perm-activity"].forEach((id) => {
      $(id)?.addEventListener("input", () => { STATE.permPage = 1; renderPermitsTable(); });
      $(id)?.addEventListener("change", () => { STATE.permPage = 1; renderPermitsTable(); });
    });
    $("btn-export-perm-csv")?.addEventListener("click", exportPermitsCsv);
    $("btn-export-perm-geojson")?.addEventListener("click", exportPermitsGeoJson);

    // Satellite
    $("sat-loc-select")?.addEventListener("change", () => {
      const reg = REGENCY_MAP[$("sat-loc-select").value];
      if (reg && STATE.satMap) STATE.satMap.setView([reg.lat, reg.lng], 11);
    });
    $("sat-before-select")?.addEventListener("change", updateSatelliteLayers);
    $("sat-after-select")?.addEventListener("change", updateSatelliteLayers);
    $("sat-swipe-range")?.addEventListener("input", applySwipeClip);
    $("btn-fetch-stac")?.addEventListener("click", fetchStacCatalog);

    $("obs-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const regName = $("obs-regency").value;
      const reg = REGENCY_MAP[regName] || REF.REGENCIES[0];
      const lat = Number($("obs-lat").value);
      const lng = Number($("obs-lng").value);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -7 || lat > 2 || lng < 118 || lng > 126) {
        showToast("Koordinat di luar wilayah Sulawesi Tengah & Sulawesi Tenggara.");
        return;
      }
      STATE.userObservations.unshift({
        id: `user-obs-${Date.now()}`,
        title: $("obs-title").value.trim(),
        province: reg.province,
        regency: reg.name,
        bpsCode: reg.bpsCode,
        observationStatus: "belum_diverifikasi",
        satelliteSource: `${$("sat-before-select").value} vs ${$("sat-after-select").value}`,
        methodNotes: $("obs-notes").value.trim(),
        confidenceLevel: $("obs-confidence").value,
        lat,
        lng,
        crs: "EPSG:4326",
        qualityGrade: "D",
        disclaimer: "Observasi citra satelit bukan bukti hukum otomatis."
      });
      saveSessionObservations();
      renderObservationList();
      renderQualityView();
      if (STATE.map) renderMapLayers();
      $("obs-form").reset();
      showToast("Observasi tersimpan pada sesi browser (Grade D, belum_diverifikasi).");
    });

    // Analytics
    $("ana-prov-filter")?.addEventListener("change", renderAnalytics);
    $("btn-export-ana-csv")?.addEventListener("click", exportAnalyticsCsv);
    $("btn-show-energy-map")?.addEventListener("click", () => {
      switchView("map");
      $("lyr-energy").checked = true;
      renderMapLayers();
    });

    // News
    ["news-search", "news-province", "news-category"].forEach((id) => {
      $(id)?.addEventListener("input", renderNews);
      $(id)?.addEventListener("change", renderNews);
    });

    // Admin
    $("btn-apply-token")?.addEventListener("click", async () => {
      const tok = $("adm-token-input").value.trim();
      if (!tok) return;
      sessionStorage.setItem(TOKEN_SESSION_KEY, tok);
      $("adm-token-input").value = "";
      await fetchSyncInfo();
      $("adm-auth-msg").textContent = `Token diverifikasi ke server. Peran aktif: ${STATE.syncData?.actorRole || "publik"}.`;
    });
    $("btn-clear-token")?.addEventListener("click", async () => {
      sessionStorage.removeItem(TOKEN_SESSION_KEY);
      await fetchSyncInfo();
      $("adm-auth-msg").textContent = "Sesi token dihapus. Kembali ke peran Publik.";
    });

    $("btn-trigger-sync")?.addEventListener("click", async () => {
      const fb = $("adm-sync-feedback");
      fb.textContent = "Menjalankan sinkronisasi manual ke Geoportal ESDM...";
      try {
        const resp = await fetch("/api/sync", { method: "POST", headers: getAuthHeaders() });
        const data = await resp.json();
        if (!data.ok) {
          fb.innerHTML = `<span class="badge badge-warn">HTTP ${resp.status}</span> ${esc(data.error)}`;
          return;
        }
        fb.innerHTML = `<span class="badge badge-ok">Sinkronisasi Berhasil</span> ${fmtNum(data.run.records_fetched)} fitur diperbarui (checksum ${esc((data.run.checksum_sha256 || "").slice(0, 12))}).`;
        await loadCoreBackendData(false);
      } catch (err) {
        fb.textContent = `Gagal memicu sinkronisasi: ${err.message}`;
      }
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
    loadCoreBackendData(false);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
