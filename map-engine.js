/**
 * Dual-Engine GIS Map Adapter (window.GISMapEngine)
 * - Engine 1: Google Maps JavaScript API (mode 'hybrid' default, google.maps.Data terpisah per layer,
 *             google.maps.InfoWindow pada klik poligon, switcher hybrid/satellite/terrain/roadmap, scaleControl metrik)
 *             aktif otomatis jika GOOGLE_MAPS_API_KEY dikonfigurasi di Vercel (/api/maps-config).
 * - Engine 2: Sanctioned Public Hybrid Satellite Engine (Leaflet Canvas + Esri World Imagery +
 *             Esri World Transportation + Esri World Boundaries & Places) aktif mulus tanpa API key & tanpa watermark,
 *             serta fallback otomatis bila gm_authFailure terjadi.
 *
 * Fokus Awal: lat -2.8351187, lng 122.1078075, zoom 15 (~skala 2,7 km).
 * Gaya Poligon:
 *   - WIUP Resmi Aktif      : fillOpacity 0.14, outline 2px cyan (#22d3ee)
 *   - WIUP Resmi Dicabut    : fillOpacity 0.14, outline 2px merah (#ef4444)
 *   - Ilustrasi Grade E     : fillOpacity 0.10, outline 2px putus-putus amber/merah (#f59e0b / #ef4444)
 *   - Lahan Warga (Terpisah): Data Layer tersendiri, hijau transparan (#22c55e, fillOpacity 0.18, outline 2px #16a34a)
 */
(function () {
  "use strict";

  const DEFAULT_FOCUS = { lat: -2.8351187, lng: 122.1078075, zoom: 15 };
  const REGION_OVERVIEW = { lat: -2.65, lng: 121.85, zoom: 7 };

  function escHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function wiupStyleFor(record) {
    const st = String(record?.status_izin || "").toLowerCase();
    const isRevoked = st.includes("dicabut") || st === "berakhir";
    if (isRevoked) {
      return {
        strokeColor: "#ef4444",
        fillColor: "#dc2626",
        fillOpacity: 0.14,
        strokeWeight: 2,
        strokeOpacity: 0.96,
        isRevoked: true
      };
    }
    return {
      strokeColor: "#22d3ee",
      fillColor: "#06b6d4",
      fillOpacity: 0.14,
      strokeWeight: 2,
      strokeOpacity: 0.96,
      isRevoked: false
    };
  }

  function statusPillHtml(statusText, isRevoked, isWarning) {
    const bg = isRevoked ? "#fee2e2" : isWarning ? "#fef3c7" : "#ecfeff";
    const fg = isRevoked ? "#b91c1c" : isWarning ? "#92400e" : "#0e7490";
    const br = isRevoked ? "#fca5a5" : isWarning ? "#fcd34d" : "#67e8f9";
    return `<span style="display:inline-block;padding:2px 7px;border-radius:999px;font-size:11px;font-weight:700;background:${bg};color:${fg};border:1px solid ${br};">${escHtml(statusText)}</span>`;
  }

  function buildInfoWindowHtml(info) {
    const detailBtn = info.detailKey
      ? `<button type="button" class="iw-detail-btn" onclick="window.__openMapDetail && window.__openMapDetail('${escHtml(info.detailKey)}')">Buka Detail &amp; Metadata Lengkap →</button>`
      : "";
    return `
      <div class="gis-iw">
        <div class="gis-iw-head">
          ${statusPillHtml(info.gradeLabel || "Grade A", info.isGradeE, info.isWarning)}
          ${info.statusBadgeText ? statusPillHtml(info.statusBadgeText, info.isRevoked, info.isWarning) : ""}
        </div>
        <h4 class="gis-iw-title">${escHtml(info.companyName || info.title || "Objek Spasial")}</h4>
        <dl class="gis-iw-kv">
          <dt>Nomor SK</dt><dd class="mono">${escHtml(info.permitNumber || "Tidak tercatat")}</dd>
          <dt>Komoditas</dt><dd><strong>${escHtml(info.commodity || "—")}</strong></dd>
          <dt>Status Izin</dt><dd>${escHtml(info.permitStatusLabel || "—")}</dd>
          <dt>Grade Kualitas</dt><dd><strong>${escHtml(info.gradeFull || info.gradeLabel || "—")}</strong></dd>
          ${info.extraLabel ? `<dt>${escHtml(info.extraLabel)}</dt><dd>${escHtml(info.extraValue || "—")}</dd>` : ""}
        </dl>
        ${info.note ? `<div class="gis-iw-note">${escHtml(info.note)}</div>` : ""}
        ${detailBtn}
      </div>`;
  }

  function loadGoogleMapsScript(apiKey) {
    return new Promise((resolve, reject) => {
      if (window.google && window.google.maps && window.google.maps.Map) {
        resolve(window.google.maps);
        return;
      }
      const prev = document.getElementById("google-maps-js-sdk");
      if (prev) prev.remove();

      const cbName = "__gisGoogleMapsInit_" + Date.now();
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("Timeout memuat Google Maps JavaScript API"));
        }
      }, 10000);

      window[cbName] = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        delete window[cbName];
        if (window.google && window.google.maps) resolve(window.google.maps);
        else reject(new Error("Google Maps SDK tidak menginisialisasi objek maps"));
      };

      const s = document.createElement("script");
      s.id = "google-maps-js-sdk";
      s.async = true;
      s.defer = true;
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&language=id&region=ID&callback=${cbName}`;
      s.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        delete window[cbName];
        reject(new Error("Gagal mengunduh Google Maps JavaScript API"));
      };
      document.head.appendChild(s);
    });
  }

  // ===========================================================================
  // ENGINE 2: LEAFLET HYBRID SATELLITE (SANCTIONED PUBLIC BASEMAPS)
  // ===========================================================================
  function createLeafletAdapter(containerId, callbacks) {
    const canvasRenderer = L.canvas({ padding: 0.5 });
    const map = L.map(containerId, {
      center: [DEFAULT_FOCUS.lat, DEFAULT_FOCUS.lng],
      zoom: DEFAULT_FOCUS.zoom,
      zoomControl: true,
      preferCanvas: true,
      maxZoom: 19
    });

    // Metric Scale Bar (non-imperial, crisp high-contrast)
    L.control.scale({ metric: true, imperial: false, maxWidth: 180, position: "bottomleft" }).addTo(map);

    // Hybrid = Esri World Imagery + Esri World Transportation + Esri World Boundaries & Places
    const basemaps = {
      hybrid: L.layerGroup([
        L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
          maxNativeZoom: 18,
          maxZoom: 19,
          attribution: "Citra &copy; Esri, Maxar, Earthstar Geographics"
        }),
        L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", {
          maxNativeZoom: 18,
          maxZoom: 19,
          opacity: 0.9,
          attribution: "Jalan &copy; Esri"
        }),
        L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {
          maxNativeZoom: 18,
          maxZoom: 19,
          attribution: "Label &copy; Esri"
        })
      ]),
      satellite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxNativeZoom: 18,
        maxZoom: 19,
        attribution: "Citra &copy; Esri, Maxar, Earthstar Geographics"
      }),
      terrain: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        maxNativeZoom: 17,
        maxZoom: 19,
        attribution: "Topografi &copy; OpenTopoMap (CC-BY-SA)"
      }),
      roadmap: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxNativeZoom: 19,
        maxZoom: 19,
        attribution: "Peta Jalan &copy; OpenStreetMap"
      }),
      s2_2025: L.tileLayer("https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg", {
        maxNativeZoom: 15,
        maxZoom: 18,
        attribution: "EOX Sentinel-2 Cloudless 2025"
      }),
      gibs: L.tileLayer(
        "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg",
        { maxNativeZoom: 9, maxZoom: 15, attribution: "NASA GIBS MODIS" }
      )
    };

    let currentMapType = "hybrid";
    basemaps.hybrid.addTo(map);

    const layers = {
      admin: L.layerGroup().addTo(map),
      energy: L.layerGroup().addTo(map),
      gradeE: L.layerGroup().addTo(map),
      wiup: L.layerGroup().addTo(map),
      ppkh: L.layerGroup().addTo(map),
      communityLand: L.layerGroup().addTo(map), // Data Layer terpisah: Lahan Warga
      esdmCluster: L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 42, spiderfyOnMaxZoom: true }).addTo(map),
      facilities: L.layerGroup().addTo(map),
      enforcements: L.layerGroup().addTo(map),
      observations: L.layerGroup().addTo(map),
      inspectPin: L.layerGroup().addTo(map)
    };

    const popup = L.popup({ className: "gis-infowindow-popup", maxWidth: 330, minWidth: 250, autoPanPadding: [40, 60] });

    map.on("mousemove", (e) => {
      if (callbacks.onMouseMove) callbacks.onMouseMove(e.latlng.lat, e.latlng.lng);
    });
    map.on("click", (e) => {
      if (callbacks.onMapClick) callbacks.onMapClick(e.latlng.lat, e.latlng.lng);
    });

    function openInfoWindow(lat, lng, html) {
      popup.setLatLng([lat, lng]).setContent(html).openOn(map);
    }

    return {
      engineName: "leaflet_hybrid",
      engineLabel: "Hybrid Satelit Publik (Esri Imagery + Label Jalan/Desa)",
      getZoom: () => map.getZoom(),
      setView: (lat, lng, zoom) => map.setView([lat, lng], zoom, { animate: true }),
      fitGeoJsonBounds: (geojson) => {
        try {
          const tmp = L.geoJSON(geojson);
          const b = tmp.getBounds();
          if (b && b.isValid()) map.fitBounds(b, { padding: [36, 36], maxZoom: 16 });
        } catch {
          // ignore
        }
      },
      invalidateSize: () => map.invalidateSize(),
      closeInfoWindow: () => map.closePopup(),
      openInfoWindow,
      setMapType: (typeKey) => {
        if (!basemaps[typeKey]) return;
        Object.values(basemaps).forEach((l) => {
          if (map.hasLayer(l)) map.removeLayer(l);
        });
        basemaps[typeKey].addTo(map);
        currentMapType = typeKey;
      },
      getMapType: () => currentMapType,

      setAdminFeatures: (features, visible, highlightRegency) => {
        layers.admin.clearLayers();
        if (!visible || !features?.length) return;
        L.geoJSON(
          { type: "FeatureCollection", features },
          {
            renderer: canvasRenderer,
            interactive: false, // tidak menghalangi klik poligon WIUP/Lahan Warga di atasnya
            style: (feat) => ({
              color: feat.properties.province === "Sulawesi Tengah" ? "#38bdf8" : "#60a5fa",
              weight: highlightRegency && feat.properties.regency === highlightRegency ? 2.2 : 1.1,
              opacity: 0.75,
              fill: false,
              dashArray: "4 4"
            })
          }
        ).addTo(layers.admin);
      },

      setWiupFeatures: (records, onClickInfo) => {
        layers.wiup.clearLayers();
        if (!records?.length) return;
        for (const w of records) {
          const st = wiupStyleFor(w);
          const poly = L.geoJSON(
            { type: "Feature", properties: { id: w.id }, geometry: w.geometry },
            {
              renderer: canvasRenderer,
              style: {
                color: st.strokeColor,
                weight: st.strokeWeight,
                opacity: st.strokeOpacity,
                fillColor: st.fillColor,
                fillOpacity: st.fillOpacity
              }
            }
          );
          poly.bindTooltip(
            `<strong>${escHtml(w.companyName)}</strong><br/>WIUP Resmi (Grade A) • ${escHtml(w.commodity)}`,
            { sticky: true, direction: "top" }
          );
          poly.on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            if (callbacks.isInspectMode && callbacks.isInspectMode()) {
              callbacks.onMapClick && callbacks.onMapClick(ev.latlng.lat, ev.latlng.lng);
              return;
            }
            const info = onClickInfo(w);
            openInfoWindow(ev.latlng.lat, ev.latlng.lng, buildInfoWindowHtml(info));
          });
          poly.addTo(layers.wiup);
        }
      },

      setPpkhFeatures: (records, onClickInfo) => {
        layers.ppkh.clearLayers();
        if (!records?.length) return;
        for (const p of records) {
          const poly = L.geoJSON(
            { type: "Feature", properties: { id: p.id }, geometry: p.geometry },
            {
              renderer: canvasRenderer,
              style: {
                color: "#c084fc",
                weight: 2,
                opacity: 0.95,
                fillColor: "#a855f7",
                fillOpacity: 0.14
              }
            }
          );
          poly.bindTooltip(`<strong>PPKH Resmi (Grade A): ${escHtml(p.holderName)}</strong>`, { sticky: true });
          poly.on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            if (callbacks.isInspectMode && callbacks.isInspectMode()) {
              callbacks.onMapClick && callbacks.onMapClick(ev.latlng.lat, ev.latlng.lng);
              return;
            }
            const info = onClickInfo(p);
            openInfoWindow(ev.latlng.lat, ev.latlng.lng, buildInfoWindowHtml(info));
          });
          poly.addTo(layers.ppkh);
        }
      },

      // DATA LAYER TERPISAH: LAHAN WARGA (Hijau Transparan — Tidak Tercampur Konsesi Resmi)
      setCommunityLandFeatures: (geojsonFC, visible, onClickInfo) => {
        layers.communityLand.clearLayers();
        if (!visible || !geojsonFC?.features?.length) return;
        L.geoJSON(geojsonFC, {
          renderer: canvasRenderer,
          style: {
            color: "#16a34a",
            weight: 2,
            opacity: 0.95,
            fillColor: "#22c55e",
            fillOpacity: 0.18
          },
          onEachFeature: (feat, layer) => {
            const name = feat.properties?.nama || feat.properties?.name || feat.properties?.pemilik || "Bidang Lahan Warga";
            layer.bindTooltip(`<strong>[LAHAN WARGA]</strong> ${escHtml(name)}`, { sticky: true });
            layer.on("click", (ev) => {
              L.DomEvent.stopPropagation(ev);
              if (callbacks.isInspectMode && callbacks.isInspectMode()) {
                callbacks.onMapClick && callbacks.onMapClick(ev.latlng.lat, ev.latlng.lng);
                return;
              }
              const info = onClickInfo(feat);
              openInfoWindow(ev.latlng.lat, ev.latlng.lng, buildInfoWindowHtml(info));
            });
          }
        }).addTo(layers.communityLand);
      },

      setGradeEFeatures: (items, visible, onClickInfo) => {
        layers.gradeE.clearLayers();
        if (!visible || !items?.length) return;
        for (const item of items) {
          const poly = L.polygon(item.ringLatLng, {
            renderer: canvasRenderer,
            color: "#f59e0b",
            weight: 2,
            dashArray: "7 5",
            fillColor: "#ef4444",
            fillOpacity: 0.1
          });
          poly.bindTooltip(`<strong>[ILUSTRASI GRADE E — BUKAN BATAS RESMI]</strong><br/>${escHtml(item.permit.companyName)}`, { sticky: true });
          poly.on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            if (callbacks.isInspectMode && callbacks.isInspectMode()) {
              callbacks.onMapClick && callbacks.onMapClick(ev.latlng.lat, ev.latlng.lng);
              return;
            }
            const info = onClickInfo(item.permit, item.blok);
            openInfoWindow(ev.latlng.lat, ev.latlng.lng, buildInfoWindowHtml(info));
          });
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
            { renderer: canvasRenderer, style: { color: "#fb7185", weight: 2, fillColor: "#e11d48", fillOpacity: 0.14 } }
          );
          poly.bindTooltip(`<strong>WKP Panas Bumi (Non-Minerba): ${escHtml(w.name)}</strong>`);
          poly.on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            const info = handlers.onWkpClick(w);
            openInfoWindow(ev.latlng.lat, ev.latlng.lng, buildInfoWindowHtml(info));
          });
          poly.addTo(layers.energy);
        }
        for (const mg of wkMigas || []) {
          const poly = L.geoJSON(
            { type: "Feature", properties: { id: mg.id }, geometry: mg.geometry },
            { renderer: canvasRenderer, style: { color: "#f43f5e", weight: 2, dashArray: "6 4", fillColor: "#fb7185", fillOpacity: 0.12 } }
          );
          poly.bindTooltip(`<strong>WK Migas (Non-Minerba): ${escHtml(mg.name)}</strong>`);
          poly.on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            const info = handlers.onMigasClick(mg);
            openInfoWindow(ev.latlng.lat, ev.latlng.lng, buildInfoWindowHtml(info));
          });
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

  // ===========================================================================
  // ENGINE 1: NATIVE GOOGLE MAPS JAVASCRIPT API (HYBRID MODE + DATA LAYERS)
  // ===========================================================================
  function createGoogleMapsAdapter(containerId, gmaps, callbacks) {
    const el = document.getElementById(containerId);
    el.innerHTML = "";

    const map = new gmaps.Map(el, {
      center: { lat: DEFAULT_FOCUS.lat, lng: DEFAULT_FOCUS.lng },
      zoom: DEFAULT_FOCUS.zoom,
      mapTypeId: "hybrid",
      mapTypeControl: true,
      mapTypeControlOptions: {
        position: gmaps.ControlPosition.BOTTOM_LEFT,
        style: gmaps.MapTypeControlStyle.HORIZONTAL_BAR,
        mapTypeIds: ["hybrid", "satellite", "terrain", "roadmap"]
      },
      scaleControl: true,
      zoomControl: true,
      zoomControlOptions: { position: gmaps.ControlPosition.RIGHT_CENTER },
      streetViewControl: false,
      fullscreenControl: false,
      gestureHandling: "greedy"
    });

    const infoWindow = new gmaps.InfoWindow({ maxWidth: 340 });

    // Dedicated Google Maps Data Layers (strictly separated)
    const adminData = new gmaps.Data({ map });
    const energyData = new gmaps.Data({ map });
    const gradeEData = new gmaps.Data({ map });
    const wiupData = new gmaps.Data({ map });
    const ppkhData = new gmaps.Data({ map });
    const communityLandData = new gmaps.Data({ map }); // Data Layer terpisah: Lahan Warga

    adminData.setStyle({ clickable: false, strokeColor: "#38bdf8", strokeWeight: 1.1, strokeOpacity: 0.7, fillOpacity: 0, zIndex: 1 });
    ppkhData.setStyle({ strokeColor: "#c084fc", strokeWeight: 2, strokeOpacity: 0.95, fillColor: "#a855f7", fillOpacity: 0.14, zIndex: 12 });
    communityLandData.setStyle({ strokeColor: "#16a34a", strokeWeight: 2, strokeOpacity: 0.95, fillColor: "#22c55e", fillOpacity: 0.18, zIndex: 16 });
    gradeEData.setStyle({ strokeColor: "#f59e0b", strokeWeight: 2, strokeOpacity: 0.95, fillColor: "#ef4444", fillOpacity: 0.1, zIndex: 9 });

    let wiupHandler = null;
    let ppkhHandler = null;
    let communityHandler = null;
    let gradeEHandler = null;
    let energyHandlers = null;
    let dashedOverlays = [];
    const markerBuckets = { esdm: [], facilities: [], enforcements: [], observations: [], energy: [], inspectPin: [] };

    function clearDataLayer(dl) {
      dl.forEach((f) => dl.remove(f));
    }
    function clearMarkers(bucket) {
      for (const m of markerBuckets[bucket]) m.setMap(null);
      markerBuckets[bucket] = [];
    }
    function clearDashed() {
      for (const p of dashedOverlays) p.setMap(null);
      dashedOverlays = [];
    }

    function openInfoWindow(lat, lng, html) {
      infoWindow.setContent(html);
      infoWindow.setPosition({ lat, lng });
      infoWindow.open({ map });
    }

    wiupData.addListener("click", (ev) => {
      if (callbacks.isInspectMode && callbacks.isInspectMode()) {
        callbacks.onMapClick && callbacks.onMapClick(ev.latLng.lat(), ev.latLng.lng());
        return;
      }
      const rec = ev.feature.getProperty("__rec");
      if (rec && wiupHandler) {
        const info = wiupHandler(rec);
        openInfoWindow(ev.latLng.lat(), ev.latLng.lng(), buildInfoWindowHtml(info));
      }
    });
    ppkhData.addListener("click", (ev) => {
      if (callbacks.isInspectMode && callbacks.isInspectMode()) {
        callbacks.onMapClick && callbacks.onMapClick(ev.latLng.lat(), ev.latLng.lng());
        return;
      }
      const rec = ev.feature.getProperty("__rec");
      if (rec && ppkhHandler) {
        const info = ppkhHandler(rec);
        openInfoWindow(ev.latLng.lat(), ev.latLng.lng(), buildInfoWindowHtml(info));
      }
    });
    communityLandData.addListener("click", (ev) => {
      if (callbacks.isInspectMode && callbacks.isInspectMode()) {
        callbacks.onMapClick && callbacks.onMapClick(ev.latLng.lat(), ev.latLng.lng());
        return;
      }
      const feat = ev.feature.getProperty("__feat");
      if (feat && communityHandler) {
        const info = communityHandler(feat);
        openInfoWindow(ev.latLng.lat(), ev.latLng.lng(), buildInfoWindowHtml(info));
      }
    });
    gradeEData.addListener("click", (ev) => {
      if (callbacks.isInspectMode && callbacks.isInspectMode()) {
        callbacks.onMapClick && callbacks.onMapClick(ev.latLng.lat(), ev.latLng.lng());
        return;
      }
      const rec = ev.feature.getProperty("__rec");
      const blok = ev.feature.getProperty("__blok");
      if (rec && gradeEHandler) {
        const info = gradeEHandler(rec, blok);
        openInfoWindow(ev.latLng.lat(), ev.latLng.lng(), buildInfoWindowHtml(info));
      }
    });
    energyData.addListener("click", (ev) => {
      const kind = ev.feature.getProperty("__kind");
      const rec = ev.feature.getProperty("__rec");
      if (!rec || !energyHandlers) return;
      const info = kind === "wkp" ? energyHandlers.onWkpClick(rec) : energyHandlers.onMigasClick(rec);
      openInfoWindow(ev.latLng.lat(), ev.latLng.lng(), buildInfoWindowHtml(info));
    });

    map.addListener("mousemove", (ev) => {
      if (callbacks.onMouseMove) callbacks.onMouseMove(ev.latLng.lat(), ev.latLng.lng());
    });
    map.addListener("click", (ev) => {
      if (callbacks.onMapClick) callbacks.onMapClick(ev.latLng.lat(), ev.latLng.lng());
    });
    map.addListener("maptypeid_changed", () => {
      if (callbacks.onMapTypeChange) callbacks.onMapTypeChange(map.getMapTypeId());
    });

    return {
      engineName: "google_maps",
      engineLabel: "Google Maps JavaScript API (Mode Hybrid)",
      getZoom: () => map.getZoom(),
      setView: (lat, lng, zoom) => {
        map.panTo({ lat, lng });
        if (typeof zoom === "number") map.setZoom(zoom);
      },
      fitGeoJsonBounds: (geojson) => {
        const bounds = new gmaps.LatLngBounds();
        const walk = (coords) => {
          if (!Array.isArray(coords)) return;
          if (typeof coords[0] === "number" && typeof coords[1] === "number") {
            bounds.extend({ lat: coords[1], lng: coords[0] });
          } else {
            for (const c of coords) walk(c);
          }
        };
        for (const f of geojson?.features || []) walk(f.geometry?.coordinates);
        if (!bounds.isEmpty()) map.fitBounds(bounds, 40);
      },
      invalidateSize: () => gmaps.event.trigger(map, "resize"),
      closeInfoWindow: () => infoWindow.close(),
      openInfoWindow,
      setMapType: (typeKey) => {
        if (["hybrid", "satellite", "terrain", "roadmap"].includes(typeKey)) {
          map.setMapTypeId(typeKey);
        }
      },
      getMapType: () => map.getMapTypeId(),

      setAdminFeatures: (features, visible) => {
        clearDataLayer(adminData);
        if (!visible || !features?.length) return;
        adminData.addGeoJson({ type: "FeatureCollection", features });
      },

      setWiupFeatures: (records, onClickInfo) => {
        clearDataLayer(wiupData);
        wiupHandler = onClickInfo;
        if (!records?.length) return;
        const fc = {
          type: "FeatureCollection",
          features: records.map((w) => ({
            type: "Feature",
            geometry: w.geometry,
            properties: { __rec: w, __style: wiupStyleFor(w) }
          }))
        };
        wiupData.addGeoJson(fc);
        wiupData.setStyle((feature) => {
          const st = feature.getProperty("__style") || { strokeColor: "#22d3ee", fillColor: "#06b6d4", fillOpacity: 0.14, strokeWeight: 2, strokeOpacity: 0.96 };
          return {
            strokeColor: st.strokeColor,
            strokeWeight: st.strokeWeight,
            strokeOpacity: st.strokeOpacity,
            fillColor: st.fillColor,
            fillOpacity: st.fillOpacity,
            zIndex: 10
          };
        });
      },

      setPpkhFeatures: (records, onClickInfo) => {
        clearDataLayer(ppkhData);
        ppkhHandler = onClickInfo;
        if (!records?.length) return;
        ppkhData.addGeoJson({
          type: "FeatureCollection",
          features: records.map((p) => ({ type: "Feature", geometry: p.geometry, properties: { __rec: p } }))
        });
      },

      setCommunityLandFeatures: (geojsonFC, visible, onClickInfo) => {
        clearDataLayer(communityLandData);
        communityHandler = onClickInfo;
        if (!visible || !geojsonFC?.features?.length) return;
        communityLandData.addGeoJson({
          type: "FeatureCollection",
          features: geojsonFC.features.map((f) => ({
            type: "Feature",
            geometry: f.geometry,
            properties: { ...(f.properties || {}), __feat: f }
          }))
        });
      },

      setGradeEFeatures: (items, visible, onClickInfo) => {
        clearDataLayer(gradeEData);
        clearDashed();
        gradeEHandler = onClickInfo;
        if (!visible || !items?.length) return;
        const dashSymbol = { path: "M 0,-1 0,1", strokeOpacity: 0.95, strokeColor: "#f59e0b", scale: 3 };
        const features = [];
        for (const item of items) {
          const ringLngLat = item.ringLatLng.map(([lat, lng]) => [lng, lat]);
          if (ringLngLat.length >= 3) {
            const closed = [...ringLngLat, ringLngLat[0]];
            features.push({
              type: "Feature",
              geometry: { type: "Polygon", coordinates: [closed] },
              properties: { __rec: item.permit, __blok: item.blok }
            });
            const path = item.ringLatLng.map(([lat, lng]) => ({ lat, lng }));
            path.push(path[0]);
            const line = new gmaps.Polyline({
              path,
              strokeOpacity: 0,
              icons: [{ icon: dashSymbol, offset: "0", repeat: "14px" }],
              clickable: false,
              zIndex: 11,
              map
            });
            dashedOverlays.push(line);
          }
        }
        gradeEData.addGeoJson({ type: "FeatureCollection", features });
        gradeEData.setStyle({ strokeOpacity: 0, fillColor: "#ef4444", fillOpacity: 0.1, zIndex: 9 });
      },

      setEnergyFeatures: ({ panasBumi, wkp, wkMigas }, visible, handlers) => {
        clearDataLayer(energyData);
        clearMarkers("energy");
        energyHandlers = handlers;
        if (!visible) return;
        for (const pb of panasBumi || []) {
          const m = new gmaps.Marker({
            position: { lat: pb.lat, lng: pb.lng },
            map,
            title: `Panas Bumi: ${pb.name}`,
            icon: { path: gmaps.SymbolPath.CIRCLE, scale: 6, fillColor: "#e11d48", fillOpacity: 0.88, strokeColor: "#881337", strokeWeight: 1.5 }
          });
          m.addListener("click", () => handlers.onPanasBumiClick(pb));
          markerBuckets.energy.push(m);
        }
        const feats = [
          ...(wkp || []).map((w) => ({ type: "Feature", geometry: w.geometry, properties: { __kind: "wkp", __rec: w } })),
          ...(wkMigas || []).map((mg) => ({ type: "Feature", geometry: mg.geometry, properties: { __kind: "migas", __rec: mg } }))
        ];
        if (feats.length) {
          energyData.addGeoJson({ type: "FeatureCollection", features: feats });
          energyData.setStyle({ strokeColor: "#fb7185", strokeWeight: 2, fillColor: "#e11d48", fillOpacity: 0.14, zIndex: 8 });
        }
      },

      setEsdmPoints: (sites, colorFn, onClick) => {
        clearMarkers("esdm");
        for (const s of sites || []) {
          const m = new gmaps.Marker({
            position: { lat: s.lat, lng: s.lng },
            map,
            title: `${s.commodity} — ${s.name}`,
            icon: { path: gmaps.SymbolPath.CIRCLE, scale: 5, fillColor: colorFn(s.groupCode), fillOpacity: 0.92, strokeColor: "#ffffff", strokeWeight: 1.4 }
          });
          m.addListener("click", () => onClick(s));
          markerBuckets.esdm.push(m);
        }
      },

      setFacilities: (items, onClick) => {
        clearMarkers("facilities");
        for (const fac of items || []) {
          const m = new gmaps.Marker({
            position: { lat: fac.lat, lng: fac.lng },
            map,
            title: `${fac.name} (Fasilitas Grade C)`,
            icon: { path: "M -6,-6 6,-6 6,6 -6,6 Z", scale: 1.1, fillColor: "#4f46e5", fillOpacity: 0.95, strokeColor: "#ffffff", strokeWeight: 1.8 }
          });
          m.addListener("click", () => onClick(fac));
          markerBuckets.facilities.push(m);
        }
      },

      setEnforcements: (items, onClick) => {
        clearMarkers("enforcements");
        for (const z of items || []) {
          const m = new gmaps.Marker({
            position: { lat: z.lat, lng: z.lng },
            map,
            title: `${z.badgeText}: ${z.title}`,
            icon: { path: gmaps.SymbolPath.CIRCLE, scale: 7.5, fillColor: "#f59e0b", fillOpacity: 0.9, strokeColor: "#78350f", strokeWeight: 2 }
          });
          m.addListener("click", () => onClick(z));
          markerBuckets.enforcements.push(m);
        }
      },

      setObservations: (items, onClick) => {
        clearMarkers("observations");
        for (const o of items || []) {
          const m = new gmaps.Marker({
            position: { lat: o.lat, lng: o.lng },
            map,
            title: `Observasi Satelit (Grade D): ${o.title}`,
            icon: { path: gmaps.SymbolPath.CIRCLE, scale: 6.5, fillColor: "#8b5cf6", fillOpacity: 0.82, strokeColor: "#4c1d95", strokeWeight: 2 }
          });
          m.addListener("click", () => onClick(o));
          markerBuckets.observations.push(m);
        }
      },

      setInspectPin: (lat, lng) => {
        clearMarkers("inspectPin");
        const m = new gmaps.Marker({
          position: { lat, lng },
          map,
          icon: { path: gmaps.SymbolPath.CIRCLE, scale: 8, fillColor: "#38bdf8", fillOpacity: 0.96, strokeColor: "#0f172a", strokeWeight: 2.5 },
          zIndex: 999
        });
        markerBuckets.inspectPin.push(m);
      }
    };
  }

  async function initMapEngine(containerId, callbacks = {}) {
    let config = null;
    try {
      const resp = await fetch("/api/reference?maps=1");
      config = await resp.json();
    } catch {
      config = { googleMapsEnabled: false };
    }

    if (config?.googleMapsEnabled && config?.apiKey) {
      try {
        const gmaps = await loadGoogleMapsScript(config.apiKey);
        const adapter = createGoogleMapsAdapter(containerId, gmaps, callbacks);
        // Bila key Google Maps gagal autentikasi / billing tidak aktif, otomatis fallback ke Hybrid publik
        window.gm_authFailure = () => {
          if (callbacks.onAuthFallback) callbacks.onAuthFallback();
        };
        return { adapter, config };
      } catch {
        // Fallback mulus ke Hybrid Satelit publik tanpa memblokir peta
      }
    }

    const adapter = createLeafletAdapter(containerId, callbacks);
    return { adapter, config };
  }

  window.GISMapEngine = {
    DEFAULT_FOCUS,
    REGION_OVERVIEW,
    initMapEngine,
    createLeafletAdapter,
    buildInfoWindowHtml
  };
})();
