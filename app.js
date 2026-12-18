/* Carreteras de Navarra. Data: window.NAVARRA from data/navarra.js (built by scripts/build_data.py). */
const { roads, towns, boundary, sources } = window.NAVARRA;
const CLASS = {
  AP: ["Autopista", "Autopista"], A: ["Autovía", "Autovía"], VD: ["Vía desdoblada", "Desdoblada"],
  CAP: ["Carretera de altas prestaciones", "Altas prestaciones"], IG: ["Interés general", "Interés general"],
  ICF: ["Interés de la Comunidad Foral", "Interés foral"],
};
const ORDER = Object.keys(CLASS);
const WEIGHT = { AP: 4.5, A: 4.5, VD: 4, CAP: 4, IG: 3.5, ICF: 3 };
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const color = (cls) => css(`--c-${cls}`);
const byRef = Object.fromEntries(roads.map((r) => [r.ref, r]));
const fmt = (n, d = 0) => n.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const SMALL = new Set(["de", "del", "la", "las", "los", "y", "a", "al", "el"]);
const title = (s) => s.toLowerCase().replace(/[\p{L}.]+/gu, (w, i) => (/^[ivx]+$/.test(w) ? w.toUpperCase() : i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
  .replace(/\b(Pk|P\.k\.)/g, (w) => w.toUpperCase())
  .replace(/\b([A-Z]{1,2}-\d+(?:-[a-z])?)\b/gi, (w) => w.toUpperCase());
const shield = (r, tag = "span") => `<${tag} class="shield ${r.cls}" ${tag === "button" ? `data-ref="${r.ref}" title="${esc(title(r.name))}"` : ""}>${r.ref}</${tag}>`;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Lucide-style icons (stroke, 24px grid)
const ICONS = {
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  focus: '<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2m10 0h2a2 2 0 0 1 2 2v2m0 10v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
};
const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const paintIcons = (root = document) => root.querySelectorAll("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
paintIcons();

// Map padding so fitted content isn't hidden under the floating panels.
const mobile = () => innerWidth <= 760;
// Phone road card height in px, set by dragging its handle (null = default half screen).
let sheetH = null;
const sheetPx = () => sheetH ?? innerHeight * 0.5;
const pad = (withDetails) => mobile()
  ? { paddingTopLeft: [16, 24], paddingBottomRight: [64, withDetails ? sheetPx() + 16 : innerHeight * 0.48] }
  // left: list (or, on medium screens, the road card in its place) + controls column; right: road card on wide screens
  : { paddingTopLeft: [448, 24], paddingBottomRight: [withDetails && innerWidth > 1100 ? 440 : 24, 24] };

// ---------- Map ----------
const map = L.map("map", { zoomControl: false, minZoom: 7, zoomSnap: 0.25, preferCanvas: true });
const DATA_ATTR = 'Datos: <a href="https://idena.navarra.es">IDENA</a> / Gobierno de Navarra (CC BY 4.0) · Catálogo de Carreteras 2023';
const esri = (svc, maxZoom = 16) => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`,
  { attribution: `Mapa base &copy; Esri · ${DATA_ATTR}`, maxZoom });
const BASES = { light: esri("Canvas/World_Light_Gray_Base"), dark: esri("Canvas/World_Dark_Gray_Base"), sat: esri("World_Imagery", 18) };
let base = null, satellite = false;

map.createPane("halo").style.zIndex = 390;
map.createPane("towns").style.zIndex = 610;
map.createPane("shields").style.zIndex = 620;
const roadRenderer = L.canvas({ tolerance: 7 });
const haloRenderer = L.canvas({ pane: "halo" });

// Fade everything outside Navarra so the region reads as "the map".
const world = [[-90, -180], [-90, 180], [90, 180], [90, -180]];
// SVG drawn a full screen beyond the view, so edges revealed while dragging are already shaded
// (the default canvas only redraws on release, flashing the bare basemap).
const maskRenderer = L.svg({ padding: 1 });
const mask = L.polygon([world, ...boundary], { stroke: false, interactive: false, renderer: maskRenderer }).addTo(map);
const outline = L.polyline(boundary.map((r) => [...r, r[0]]), { weight: 1.5, dashArray: "6 5", interactive: false, renderer: maskRenderer }).addTo(map);
const navBounds = outline.getBounds();
map.fitBounds(navBounds, pad(false));
// Loose leash: bigger than any screen at minZoom 7, so dragging never springs back (a tight one blocked panning on phones).
map.setMaxBounds(navBounds.pad(5));

const halo = L.layerGroup().addTo(map);
const pkLayer = L.layerGroup().addTo(map);
const shieldLayer = L.layerGroup().addTo(map);
const townLayer = L.layerGroup().addTo(map);
let hoverRef = null, selectedRef = null, labelsOn = true;
const hiddenCls = new Set();

const tipHtml = (r) => `<div class="t-row">${shield(r)}<b>${esc(title(r.name))}</b></div><small>${fmt(r.km, 1)} km · ${r.towns.length} localidades · clic para ver la ficha</small>`;
for (const r of roads) {
  r.layer = L.polyline(r.lines, { weight: WEIGHT[r.cls], renderer: roadRenderer, lineCap: "round", lineJoin: "round" })
    .bindTooltip(tipHtml(r), { sticky: true, className: "tip", direction: "top", offset: [0, -12] })
    .on("mouseover", () => setHover(r.ref))
    .on("mouseout", () => setHover(null))
    .on("click", () => select(r.ref));
  r.shields = r.labels.map((ll) => L.marker(ll, {
    pane: "shields", keyboard: false,
    icon: L.divIcon({ className: "road-label", html: shield(r), iconSize: [0, 0] }),
  }).on("click", () => select(r.ref)).on("mouseover", () => setHover(r.ref)).on("mouseout", () => setHover(null)));
  r.shields.forEach((m, i) => (m.minZoom = i ? 10 : r.km < 5 ? 10.5 : 7));
}

function applyStyles() {
  const focus = hoverRef || selectedRef;
  halo.clearLayers();
  for (const r of roads) {
    const visible = !hiddenCls.has(r.cls) || r.ref === selectedRef;
    if (visible !== map.hasLayer(r.layer)) visible ? r.layer.addTo(map) : r.layer.remove();
    const on = r.ref === hoverRef || r.ref === selectedRef;
    r.layer.setStyle({ color: color(r.cls), opacity: focus && !on ? 0.22 : 1, weight: WEIGHT[r.cls] + (on ? 2.5 : 0) });
    if (on && visible) {
      L.polyline(r.lines, { color: css(r.ref === selectedRef ? "--halo-sel" : "--halo-hover"), weight: WEIGHT[r.cls] + 11, opacity: 0.9,
        renderer: haloRenderer, interactive: false, lineCap: "round", lineJoin: "round" }).addTo(halo);
      r.layer.bringToFront();
    }
  }
  document.querySelectorAll(".road-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.ref === hoverRef);
    el.classList.toggle("selected", el.dataset.ref === selectedRef);
  });
}
function setHover(ref) { if (ref !== hoverRef) { hoverRef = ref; applyStyles(); } }

// Labels: road shields and town names, decluttered by zoom.
const townMinZoom = (pop) => (pop >= 20000 ? 7 : pop >= 5000 ? 8.5 : pop >= 1500 ? 10 : pop >= 500 ? 11 : pop >= 150 ? 12 : 13);
const townMarkers = towns.map(([name, lat, lon, pop]) => Object.assign(L.marker([lat, lon], {
  pane: "towns", interactive: false, keyboard: false,
  icon: L.divIcon({ className: `town-label${pop >= 5000 ? " big" : ""}`, html: `<span>${esc(name)}</span>`, iconSize: [0, 0] }),
}), { minZoom: townMinZoom(pop) }));
function refreshLabels() {
  const z = map.getZoom();
  shieldLayer.clearLayers();
  townLayer.clearLayers();
  if (!labelsOn) return;
  for (const r of roads) if (!hiddenCls.has(r.cls)) for (const m of r.shields) if (z >= m.minZoom) shieldLayer.addLayer(m);
  for (const m of townMarkers) if (z >= m.minZoom) townLayer.addLayer(m);
}
map.on("zoomend", refreshLabels);

// ---------- Theme, basemap, controls ----------
function applyTheme() {
  const dark = document.documentElement.dataset.theme === "dark";
  const next = BASES[satellite ? "sat" : dark ? "dark" : "light"];
  if (next !== base) { base?.remove(); base = next.addTo(map); base.bringToBack(); }
  mask.setStyle({ fillColor: satellite ? "#000" : css("--mask"), fillOpacity: satellite ? 0.45 : +css("--mask-opacity") });
  outline.setStyle({ color: satellite ? "#fff" : css("--outline") });
  document.querySelector('[data-act="theme"] [data-icon]').innerHTML = icon(dark ? "sun" : "moon");
  applyStyles();
  if (selectedRef) drawPks(byRef[selectedRef]);
}
const controls = {
  zoomin: () => map.zoomIn(),
  zoomout: () => map.zoomOut(),
  fit: () => map.flyToBounds(navBounds, { ...pad(!!selectedRef), duration: reduced ? 0 : 0.6 }),
  labels: (b) => { labelsOn = !labelsOn; b.setAttribute("aria-pressed", labelsOn); refreshLabels(); },
  sat: (b) => { satellite = !satellite; b.setAttribute("aria-pressed", satellite); applyTheme(); },
  theme: () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    localStorage.setItem("theme", t);
    applyTheme();
  },
};
document.getElementById("controls").addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b) controls[b.dataset.act](b);
});

// ---------- Sidebar: filters, list, search ----------
const list = document.getElementById("list");
const search = document.getElementById("search");
const filters = document.getElementById("filters");
const refKey = (ref) => { const [p, n, s = ""] = ref.split("-"); return [["AP", "A", "PA", "N", "NA"].indexOf(p), +n, s]; };
const sorted = [...roads].sort((a, b) => { const x = refKey(a.ref), y = refKey(b.ref); return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]); });
document.getElementById("count").textContent = roads.length;
document.getElementById("totalkm").textContent = fmt(roads.reduce((s, r) => s + r.km, 0));

filters.innerHTML = ORDER.map((c) => `<button class="chip" data-cls="${c}" aria-pressed="true" title="${CLASS[c][0]}">
  <i style="background:var(--c-${c})"></i>${CLASS[c][1]}<b>${roads.filter((r) => r.cls === c).length}</b></button>`).join("");
filters.addEventListener("click", (e) => {
  const b = e.target.closest(".chip");
  if (!b) return;
  hiddenCls.has(b.dataset.cls) ? hiddenCls.delete(b.dataset.cls) : hiddenCls.add(b.dataset.cls);
  b.setAttribute("aria-pressed", !hiddenCls.has(b.dataset.cls));
  renderList();
  refreshLabels();
});

function renderList() {
  const q = fold(search.value.trim());
  const qRef = q.replace(/[\s-]/g, "");
  const groups = {};
  for (const r of sorted) {
    if (hiddenCls.has(r.cls)) continue;
    let via = "";
    if (q) {
      const hit = fold(r.ref).replace(/-/g, "").includes(qRef) || fold(r.name).includes(q);
      const town = !hit && r.towns.find((t) => fold(t.name).includes(q));
      if (!hit && !town) continue;
      if (town) via = `por ${town.name}${town.pk != null ? ` · PK ${fmt(town.pk, 0)}` : ""}`;
    }
    (groups[r.cls] ||= []).push(`<button class="road-item" data-ref="${r.ref}" style="--accent:var(--c-${r.cls})">${shield(r)}
      <span class="nm" title="${esc(title(r.name))}">${esc(title(r.name))}${via ? `<span class="via">${esc(via)}</span>` : ""}</span>
      <span class="km">${fmt(r.km, 1)} km</span></button>`);
  }
  list.innerHTML = ORDER.filter((c) => groups[c]).map((c) => `<div class="group-h"><span>${CLASS[c][0]}</span><span>${groups[c].length}</span></div>${groups[c].join("")}`).join("")
    || `<p class="empty">Ninguna carretera coincide con «${esc(search.value)}».</p>`;
  applyStyles();
}
search.addEventListener("input", renderList);
search.addEventListener("keydown", (e) => { if (e.key === "Enter") list.querySelector(".road-item")?.click(); });
list.addEventListener("click", (e) => { const b = e.target.closest(".road-item"); if (b) select(b.dataset.ref); });
list.addEventListener("mouseover", (e) => { const b = e.target.closest(".road-item"); if (b) setHover(b.dataset.ref); });
list.addEventListener("mouseleave", () => setHover(null));
list.addEventListener("focusin", (e) => { const b = e.target.closest(".road-item"); if (b) setHover(b.dataset.ref); });
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement !== search) { e.preventDefault(); search.focus(); }
  if (e.key === "Escape") select(null);
});

// ---------- Details ----------
const details = document.getElementById("details");
const toast = document.getElementById("toast");
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => toast.classList.remove("show"), 1800);
}

function drawPks(r) {
  pkLayer.clearLayers();
  const ink = css("--ink"), paper = css("--surface-solid");
  for (const [pk, lat, lon] of r.pks) {
    L.circleMarker([lat, lon], { radius: pk % 5 ? 2.5 : 4.5, color: ink, weight: 1.5, fillColor: paper, fillOpacity: 1 })
      .bindTooltip(`PK ${pk}`, { permanent: pk % 5 === 0, direction: "right", className: "pk-tip", offset: [5, 0] })
      .addTo(pkLayer);
  }
}

function select(ref, fit = true) {
  selectedRef = byRef[ref] ? ref : null;
  applyStyles();
  pkLayer.clearLayers();
  history.replaceState(null, "", selectedRef ? `#${selectedRef}` : location.pathname + location.search);
  document.body.classList.toggle("has-details", !!selectedRef);
  if (!selectedRef) { details.classList.remove("in"); details.hidden = true; return; }
  const r = byRef[selectedRef];
  drawPks(r);
  if (fit) zoomToRoad(r);
  details.style.setProperty("--accent", `var(--c-${r.cls})`);
  details.innerHTML = renderDetails(r);
  paintIcons(details);
  details.hidden = false;
  requestAnimationFrame(() => details.classList.add("in"));
  details.scrollTop = 0;
  document.querySelector(`.road-item[data-ref="${selectedRef}"]`)?.scrollIntoView({ block: "nearest" });
}
const zoomToRoad = (r) => map.flyToBounds(r.layer.getBounds(), { ...pad(true), maxZoom: 13, duration: reduced ? 0 : 0.7 });

const near = (t) => (t.km < 0.5 ? `en ${esc(t.name)}` : `cerca de ${esc(t.name)} · ${fmt(t.km, 1)} km`);
const endTown = (t, label, pk) => `<div class="end"><span>${label} · PK ${pkText(pk)}</span><b>${esc(t.name)}</b>${t.km >= 0.5 ? `<small>a ${fmt(t.km, 1)} km</small>` : ""}</div>`;
const pkText = (pk) => (pk == null ? "–" : fmt(pk, Number.isInteger(pk) ? 0 : 1));

function renderDetails(r) {
  const first = r.tramos[0], last = r.tramos[r.tramos.length - 1];
  const classes = [...new Set(r.tramos.map((t) => t.cls))].map((c) => CLASS[c]?.[0] || c).join(" + ");
  const crossed = r.towns.filter((t) => t.trav).length;
  const links = r.links.map((l) => (byRef[l] ? shield(byRef[l], "button") : `<span class="shield ext">${l}</span>`)).join("");
  const stops = r.towns.map((t, i) => `<li class="stop${t.trav ? " trav" : ""}">
      <span class="pk">${pkText(t.pk)}</span><span class="node"></span>
      <div class="what"><button class="town-btn" data-town="${i}">${esc(t.name)}</button>${t.trav ? `<span class="badge" title="Travesía (tramo urbano) del inventario oficial">${fmt(t.trav, 2)} km</span>` : ""}
        <small>${[t.mun && fold(t.mun) !== fold(t.name) ? esc(title(t.mun)) : "", t.pop != null ? `${fmt(t.pop)} habitantes` : ""].filter(Boolean).join(" · ")}</small></div></li>`).join("");
  const tramos = r.tramos.map((t) => `<div class="tramo"><span class="n">${t.tramo || 1}</span>
      <div>${esc(title(t.origen))} → ${esc(title(t.final))}<small>PK ${fmt(t.pkIni, 2)} – ${fmt(t.pkFin, 2)}</small></div><span class="km">${fmt(t.km, 2)} km</span></div>`).join("");
  const imd = r.imd;
  const pct = (v) => (100 * v) / imd.max;
  return `
    <header class="d-head">
      <button class="sheet-handle" data-act="sheet" aria-expanded="false" aria-label="Ampliar ficha"></button>
      <div class="d-top">${shield(r)}
        <div class="d-actions">
          <button class="icon-btn" data-act="zoom" aria-label="Encuadrar carretera" title="Encuadrar carretera"><span data-icon="focus"></span></button>
          <button class="icon-btn" data-act="copy" aria-label="Copiar enlace a esta carretera" title="Copiar enlace"><span data-icon="link"></span></button>
          <button class="icon-btn" data-act="close" aria-label="Cerrar ficha" title="Cerrar (Esc)"><span data-icon="x"></span></button>
        </div>
      </div>
      <h2>${esc(title(r.name))}</h2>
      <span class="pill"><i></i>${classes}</span>
      <div class="d-ends">${endTown(r.startTown, "Inicio", first.pkIni)}<span class="arrow" aria-hidden="true">→</span>${endTown(r.endTown, "Fin", last.pkFin)}</div>
    </header>
    <div class="d-body">
      <div class="kpis">
        <div class="kpi"><b>${fmt(r.km, 1)} <small>km</small></b><span>Longitud en Navarra</span></div>
        <div class="kpi"><b>${r.towns.length}</b><span>Localidades · ${crossed} travesías</span></div>
        <div class="kpi"><b>${imd ? fmt(imd.avg) : "–"}</b><span>Vehículos / día</span></div>
      </div>
      <div class="sub-pk">Puntos kilométricos PK ${fmt(first.pkIni, 2)} → ${fmt(last.pkFin, 2)}</div>
      ${r.inCatalog ? "" : `<p class="note warn">Carretera del Estado, no incluida en el catálogo foral de Navarra. Datos de IDENA.</p>`}

      <div class="sec-h">Recorrido <em>clic en una localidad para acercar</em></div>
      <ol class="timeline">
        <li class="stop end-pt"><span class="pk">${pkText(first.pkIni)}</span><span class="node"></span>
          <div class="what"><b>${esc(title(first.origen))}</b><small>Inicio · ${near(r.startTown)}</small></div></li>
        ${stops}
        <li class="stop end-pt"><span class="pk">${pkText(last.pkFin)}</span><span class="node"></span>
          <div class="what"><b>${esc(title(last.final))}</b><small>Fin · ${near(r.endTown)}</small></div></li>
      </ol>
      <div class="legend-line"><span><i></i>localidad atravesada</span><span><i class="f"></i>travesía oficial (tramo urbano, km)</span></div>

      ${r.tramos.length > 1 ? `<div class="sec-h">Tramos <em>${r.tramos.length}</em></div>${tramos}
        <p class="note">Los saltos entre tramos son trozos fuera de Navarra o compartidos con otra carretera.</p>` : ""}
      ${links ? `<div class="sec-h">Conecta con</div><div class="chips">${links}</div>` : ""}

      ${imd ? `<div class="sec-h">Tráfico <em>IMD ${imd.year} · ${imd.stations} tramos de aforo</em></div>
        <div class="traffic">
          <div class="big">${fmt(imd.avg)} <small>vehículos/día de media</small></div>
          <div class="range" aria-hidden="true"><span class="fill" style="left:${pct(imd.min)}%;right:0"></span><span class="avg" style="left:${pct(imd.avg)}%"></span></div>
          <div class="range-l"><span>mín. ${fmt(imd.min)}</span><span>máx. ${fmt(imd.max)}</span></div>
          <div class="split" aria-hidden="true"><span style="width:${imd.heavyPct}%"></span></div>
          <div class="range-l"><span>${fmt(imd.heavyPct, 1)}% vehículos pesados</span></div>
          <p class="note">Tramo con más tráfico: ${esc(imd.busiest)}</p>
        </div>` : ""}
      <p class="sources">Fuentes: ${sources.map(esc).join(" · ")}</p>
    </div>`;
}
details.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  const r = byRef[selectedRef];
  if (act === "close") return select(null);
  if (act === "sheet") return Date.now() - dragEnd < 400 || setSheet(sheetPx() < innerHeight * 0.7 ? innerHeight * 0.82 : innerHeight * 0.5); // tap or keyboard
  if (act === "zoom") return zoomToRoad(r);
  if (act === "copy") return navigator.clipboard?.writeText(location.href).then(() => showToast("Enlace copiado"), () => showToast("No se pudo copiar"));
  const chip = e.target.closest("[data-ref]");
  if (chip) return select(chip.dataset.ref);
  const town = e.target.closest("[data-town]");
  if (town) {
    const t = r.towns[town.dataset.town];
    if (t.lat != null) map.flyTo([t.lat, t.lon], 14, { duration: reduced ? 0 : 0.6 });
  }
});

// ---------- Phone: drag the card's handle to resize it ----------
const SHEET_MIN = 140; // dragging below this closes the card
function setSheet(h) {
  sheetH = Math.min(Math.max(h, SHEET_MIN), innerHeight - 70);
  details.style.height = `${sheetH}px`;
  const big = sheetH >= innerHeight * 0.7;
  details.querySelector(".sheet-handle")?.setAttribute("aria-expanded", big);
  details.querySelector(".sheet-handle")?.setAttribute("aria-label", big ? "Reducir ficha" : "Ampliar ficha");
}
let drag = null, dragEnd = 0;
details.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".sheet-handle")) return;
  drag = { y: e.clientY, h: details.offsetHeight, moved: false };
  e.target.setPointerCapture(e.pointerId);
  details.classList.add("dragging");
});
details.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dy = drag.y - e.clientY;
  if (Math.abs(dy) > 4) drag.moved = true;
  if (drag.moved) details.style.height = `${Math.min(Math.max(drag.h + dy, 60), innerHeight - 70)}px`;
});
details.addEventListener("pointerup", () => {
  if (!drag) return;
  details.classList.remove("dragging");
  if (drag.moved) {
    const h = details.offsetHeight;
    if (h < SHEET_MIN) { details.style.height = sheetH ? `${sheetH}px` : ""; select(null); } else setSheet(h);
    dragEnd = Date.now(); // the click that follows a drag is not a tap
  }
  drag = null;
});
addEventListener("resize", () => { if (!mobile()) details.style.height = ""; else if (sheetH) setSheet(sheetH); });

applyTheme();
renderList();
refreshLabels();
if (location.hash) select(decodeURIComponent(location.hash.slice(1)));
