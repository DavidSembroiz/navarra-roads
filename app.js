/* Carreteras de Navarra. Data: window.NAVARRA from data/navarra.js (built by scripts/build_data.py). */
const boot = document.getElementById("boot");
if (!window.L || !window.NAVARRA) {
  boot.innerHTML = 'No se pudo cargar el mapa (sin conexión o recurso no disponible). <button onclick="location.reload()">Reintentar</button>';
  boot.classList.add("error");
  throw new Error("Leaflet or data/navarra.js failed to load");
}
const { roads, towns, boundary, sources } = window.NAVARRA;
const CLASS = {
  AP: { name: "Autopista", short: "Autopista", desc: "Vía de gran capacidad con calzadas separadas y accesos limitados; puede ser de peaje." },
  A: { name: "Autovía", short: "Autovía", desc: "Vía de gran capacidad con calzadas separadas, sin peaje." },
  VD: { name: "Vía desdoblada", short: "Desdoblada", desc: "Carretera convencional desdoblada en dos calzadas." },
  CAP: { name: "Carretera de altas prestaciones", short: "Altas prestaciones", desc: "Carretera convencional de altas prestaciones." },
  IG: { name: "Interés general", short: "General", desc: "Red de interés general de Navarra: los ejes principales." },
  ICF: { name: "Interés de la Comunidad Foral", short: "Foral", desc: "Red de interés de la Comunidad Foral: conecta comarcas y localidades." },
};
const TERMS = [
  ["PK", "Punto kilométrico: distancia en km desde el origen de la carretera, señalizada con hitos kilométricos."],
  ["Travesía", "Tramo de carretera que atraviesa un casco urbano, según el inventario oficial de travesías."],
  ["IMD", "Intensidad media diaria: número medio de vehículos que pasan al día a lo largo del año."],
  ["Tramo de aforo", "Tramo con una estación que cuenta el tráfico."],
  ["Tramo", "Parte de la carretera con origen y fin propios en el catálogo."],
];
const ORDER = Object.keys(CLASS);
const WEIGHT = { AP: 4.5, A: 4.5, VD: 4, CAP: 4, IG: 3.5, ICF: 3 };
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const color = (cls) => css(`--c-${cls}`);
const byRef = Object.fromEntries(roads.map((r) => [r.ref, r]));
const fmt = (n, d = 0) => n.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
const plural = (n, one, many) => (n === 1 ? one : many);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fold = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const SMALL = new Set(["de", "del", "la", "las", "los", "y", "a", "al", "el", "desde", "hasta", "por", "en", "entre", "con"]);
const title = (s) => s.replace(/"/g, "").replace(/\bp\.\s?k\.?/gi, "PK ").replace(/\s+/g, " ").trim().toLowerCase()
  .replace(/[\p{L}.]+/gu, (w, i) => (/^[ivx]+$/.test(w) ? w.toUpperCase() : i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)))
  .replace(/\bPk\b/g, "PK")
  .replace(/\b([A-Z]{1,2}-\d+(?:-[a-z])?)\b/gi, (w) => w.toUpperCase());
const shield = (r, tag = "span") => `<${tag} class="shield ${r.cls}" ${tag === "button" ? `data-ref="${r.ref}" title="${esc(title(r.name))}"` : ""}>${r.ref}</${tag}>`;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const abbr = (k) => `<abbr title="${esc(TERMS.find((t) => t[0] === k)[1])}">${k}</abbr>`;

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
  prev: '<path d="m15 18-6-6 6-6"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  quiz: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};
const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const paintIcons = (root = document) => root.querySelectorAll("[data-icon]").forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
paintIcons();

const panel = document.getElementById("panel");
const details = document.getElementById("details");
const mobile = () => innerWidth <= 760;
const narrow = () => innerWidth <= 1100; // the road card replaces the list

// ---------- Phone bottom sheets (road list and road card): drag the handle to resize ----------
function makeSheet(el, { def, min, onLow, tap }) {
  const s = { h: null, end: 0, drag: null };
  s.px = () => s.h ?? def();
  s.set = (h) => {
    s.h = Math.min(Math.max(h, min()), innerHeight - 70);
    el.style.height = `${s.h}px`;
    const big = s.h > min() + 20;
    el.querySelector(".sheet-handle")?.setAttribute("aria-expanded", el === panel ? big : s.h >= innerHeight * 0.7);
    el.querySelector(".sheet-handle")?.setAttribute("aria-label", el === panel ? (big ? "Reducir lista" : "Ampliar lista")
      : s.h >= innerHeight * 0.7 ? "Reducir ficha" : "Ampliar ficha");
  };
  s.tap = () => (Date.now() - s.end < 400 ? null : tap(s)); // the click that follows a drag is not a tap
  const finish = () => {
    if (!s.drag) return;
    el.classList.remove("dragging");
    if (s.drag.moved) {
      const h = el.offsetHeight;
      h < min() ? onLow(s) : s.set(h);
      s.end = Date.now();
    }
    s.drag = null;
  };
  el.addEventListener("pointerdown", (e) => {
    if (!mobile() || !e.target.closest(".sheet-handle")) return;
    s.drag = { y: e.clientY, h: el.offsetHeight, moved: false };
    e.target.setPointerCapture(e.pointerId);
    el.classList.add("dragging");
  });
  el.addEventListener("pointermove", (e) => {
    if (!s.drag) return;
    const dy = s.drag.y - e.clientY;
    if (Math.abs(dy) > 4) s.drag.moved = true;
    if (s.drag.moved) el.style.height = `${Math.min(Math.max(s.drag.h + dy, 60), innerHeight - 70)}px`;
  });
  el.addEventListener("pointerup", finish);
  el.addEventListener("pointercancel", finish);
  el.addEventListener("lostpointercapture", finish);
  return s;
}
const LIST_MIN = () => 132; // handle + title + search stay visible
const listSheet = makeSheet(panel, {
  def: () => innerHeight * 0.46, min: LIST_MIN,
  onLow: (s) => s.set(LIST_MIN()),
  tap: (s) => s.set(s.px() > LIST_MIN() + 20 ? LIST_MIN() : innerHeight * 0.46),
});
const cardSheet = makeSheet(details, {
  def: () => innerHeight * 0.5, min: () => 140,
  onLow: (s) => { details.style.height = s.h ? `${s.h}px` : ""; select(null); }, // dragging down closes the card
  tap: (s) => s.set(s.px() < innerHeight * 0.7 ? innerHeight * 0.82 : innerHeight * 0.5),
});

// Map padding so fitted content isn't hidden under the floating panels.
const pad = (withDetails) => mobile()
  ? { paddingTopLeft: [16, 24], paddingBottomRight: [64, (withDetails ? cardSheet.px() : listSheet.px()) + 16] }
  // left: list (or, on medium screens, the road card in its place) + controls column; right: road card on wide screens
  : { paddingTopLeft: [448, 24], paddingBottomRight: [withDetails && !narrow() ? 440 : 24, 24] };

// ---------- Map ----------
const map = L.map("map", { zoomControl: false, minZoom: 7, zoomSnap: 0.25, preferCanvas: true });
// Leaflet's own credit is optional; Esri (basemap terms) and IDENA (CC BY 4.0) must stay. Full sources are in each road card.
map.attributionControl.setPrefix(false);
const DATA_ATTR = '<a href="https://idena.navarra.es">IDENA</a> (CC BY 4.0)';
const esri = (svc, maxZoom = 16) => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`,
  { attribution: `&copy; Esri · ${DATA_ATTR}`, maxZoom });
const BASES = { light: esri("Canvas/World_Light_Gray_Base"), dark: esri("Canvas/World_Dark_Gray_Base"), sat: esri("World_Imagery", 18) };
let tileWarned = false;
Object.values(BASES).forEach((b) => b.on("tileerror", () => {
  if (!tileWarned) { tileWarned = true; showToast("No se pudieron cargar partes del mapa base. Revisa la conexión."); }
}));
let base = null, satellite = false;

map.createPane("halo").style.zIndex = 390;
map.createPane("towns").style.zIndex = 610;
map.createPane("shields").style.zIndex = 620;
// Map labels repeat what the list says; keep them out of the screen-reader flow.
["towns", "shields", "tooltipPane", "markerPane"].forEach((p) => map.getPane(p).setAttribute("aria-hidden", "true"));
const roadRenderer = L.canvas({ tolerance: 7 });
const haloRenderer = L.canvas({ pane: "halo" });
// While zooming, Leaflet stretches the last canvas frame; the thick halo then smears off the road. Hide it until redrawn.
map.on("zoomstart", () => map.getPane("halo").classList.add("moving"));
map.on("zoomend", () => requestAnimationFrame(() => map.getPane("halo").classList.remove("moving")));
// PK dots and search rings: SVG above the roads. A second full-map canvas there would swallow road hover.
map.createPane("marks").style.zIndex = 450;
const markRenderer = L.svg({ pane: "marks" });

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
boot.remove();

const halo = L.layerGroup().addTo(map);
const pkLayer = L.layerGroup().addTo(map);
const searchLayer = L.layerGroup().addTo(map);
const shieldLayer = L.layerGroup().addTo(map);
const townLayer = L.layerGroup().addTo(map);
let hoverRef = null, selectedRef = null, labelsOn = true, searchHits = null, exam = null;
const hiddenCls = new Set();

const tipHtml = (r) => `<div class="t-row">${shield(r)}<b>${esc(title(r.name))}</b></div><small>${fmt(r.km, 1)} km · clic para ver la ficha</small>`;
for (const r of roads) {
  r.layer = L.polyline(r.lines, { weight: WEIGHT[r.cls], renderer: roadRenderer, lineCap: "round", lineJoin: "round" })
    .bindTooltip(tipHtml(r), { sticky: true, className: "tip", direction: "top", offset: [0, -12] })
    .on("mouseover", () => setHover(r.ref))
    .on("mouseout", () => setHover(null))
    .on("click", () => (exam ? examPick(r.ref) : select(r.ref)));
  r.shields = r.labels.map((ll) => L.marker(ll, {
    pane: "shields", keyboard: false,
    icon: L.divIcon({ className: "road-label", html: shield(r), iconSize: [0, 0] }),
  }).bindTooltip(tipHtml(r), { className: "tip", direction: "top", offset: [0, -14] })
    .on("click", () => select(r.ref)).on("mouseover", () => setHover(r.ref)).on("mouseout", () => setHover(null)));
  r.shields.forEach((m, i) => (m.minZoom = i ? 10 : r.km < 5 ? 10.5 : 7));
}

// A road is "lit" when it is hovered/selected, or (with nothing focused) when it matches the search.
const lit = (r) => (hoverRef || selectedRef ? r.ref === hoverRef || r.ref === selectedRef : !searchHits || searchHits.has(r.ref));
function applyStyles() {
  const dim = !!(hoverRef || selectedRef || searchHits);
  halo.clearLayers();
  for (const r of roads) {
    const visible = !hiddenCls.has(r.cls) || r.ref === selectedRef;
    if (visible !== map.hasLayer(r.layer)) visible ? r.layer.addTo(map) : r.layer.remove();
    const on = r.ref === hoverRef || r.ref === selectedRef;
    r.layer.setStyle({ color: color(r.cls), opacity: lit(r) ? 1 : 0.22, weight: WEIGHT[r.cls] + (on ? 2.5 : 0) });
    if (on && visible) {
      L.polyline(r.lines, { color: css(r.ref === selectedRef ? "--halo-sel" : "--halo-hover"), weight: WEIGHT[r.cls] + 11, opacity: 0.9,
        renderer: haloRenderer, interactive: false, lineCap: "round", lineJoin: "round" }).addTo(halo);
      r.layer.bringToFront();
    }
    for (const m of r.shields) m.getElement()?.classList.toggle("on", lit(r));
  }
  map.getPane("shields").classList.toggle("dim", dim);
  document.querySelectorAll(".road-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.ref === hoverRef);
    el.classList.toggle("selected", el.dataset.ref === selectedRef);
  });
}
function setHover(ref) { if (ref !== hoverRef) { hoverRef = ref; applyStyles(); } }

// Labels: road shields and town names, decluttered by zoom, then by collision (higher class / bigger town wins).
const townMinZoom = (pop) => (pop >= 20000 ? 7 : pop >= 5000 ? 8.5 : pop >= 1500 ? 10 : pop >= 500 ? 11 : pop >= 150 ? 12 : 13);
const townMarkers = towns.map(([name, lat, lon, pop]) => Object.assign(L.marker([lat, lon], {
  pane: "towns", interactive: false, keyboard: false,
  icon: L.divIcon({ className: `town-label${pop >= 5000 ? " big" : ""}`, html: `<span>${esc(name)}</span>`, iconSize: [0, 0] }),
}), { minZoom: townMinZoom(pop), w: name.length * (pop >= 5000 ? 7.6 : 6.3) + 8, h: pop >= 5000 ? 19 : 17 }));
const byPriority = [...roads].sort((a, b) => ORDER.indexOf(a.cls) - ORDER.indexOf(b.cls) || b.km - a.km);
function refreshLabels() {
  const z = map.getZoom();
  shieldLayer.clearLayers();
  townLayer.clearLayers();
  if (labelsOn) {
    const boxes = [];
    const fits = (x0, y0, x1, y1) => {
      if (boxes.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1])) return false;
      boxes.push([x0, y0, x1, y1]);
      return true;
    };
    const sel = byRef[selectedRef];
    for (const r of sel ? [sel, ...byPriority.filter((x) => x !== sel)] : byPriority) {
      if ((hiddenCls.has(r.cls) && r !== sel) || exam) continue;
      const w = r.ref.length * 7.4 + 18;
      for (const m of r.shields) {
        if (z < m.minZoom) continue;
        const p = map.project(m.getLatLng(), z);
        if (fits(p.x - w / 2 - 2, p.y - 11, p.x + w / 2 + 2, p.y + 11)) shieldLayer.addLayer(m);
      }
    }
    for (const m of townMarkers) {
      if (z < m.minZoom) continue;
      const p = map.project(m.getLatLng(), z);
      if (fits(p.x - m.w / 2, p.y - 4, p.x + m.w / 2, p.y + m.h)) townLayer.addLayer(m);
    }
  }
  applyStyles();
}
map.on("zoomend", () => {
  refreshLabels();
  if (selectedRef && !exam) drawPks(byRef[selectedRef]);
});

// ---------- Theme, basemap, controls ----------
function applyTheme() {
  const dark = document.documentElement.dataset.theme === "dark";
  const next = BASES[satellite ? "sat" : dark ? "dark" : "light"];
  if (next !== base) { base?.remove(); base = next.addTo(map); base.bringToBack(); }
  mask.setStyle({ fillColor: satellite ? "#000" : css("--mask"), fillOpacity: satellite ? 0.45 : +css("--mask-opacity") });
  outline.setStyle({ color: satellite ? "#fff" : css("--outline") });
  const btn = document.querySelector('[data-act="theme"]');
  btn.querySelector("[data-icon]").innerHTML = icon(dark ? "sun" : "moon");
  const label = dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
  btn.setAttribute("aria-label", label);
  btn.title = label;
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

filters.innerHTML = ORDER.map((c) => `<button class="chip" data-cls="${c}" aria-pressed="true" aria-label="${CLASS[c].name}" title="${CLASS[c].name}: mostrar u ocultar">
  <i style="background:var(--c-${c})"></i>${CLASS[c].short}</button>`).join("");
const syncChips = () => filters.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", !hiddenCls.has(b.dataset.cls)));
filters.addEventListener("click", (e) => {
  const b = e.target.closest(".chip");
  if (!b) return;
  hiddenCls.has(b.dataset.cls) ? hiddenCls.delete(b.dataset.cls) : hiddenCls.add(b.dataset.cls);
  syncChips();
  renderList();
  refreshLabels();
});

const glossary = (open = false) => `<details class="gloss"${open ? " open" : ""}><summary>¿Qué significan los colores, PK, travesía e IMD?</summary>
  <dl>${ORDER.map((c) => `<dt><i style="background:var(--c-${c})"></i>${CLASS[c].name}</dt><dd>${CLASS[c].desc}</dd>`).join("")}
  ${TERMS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl></details>`;

function matches(r, q, qRef) {
  if (fold(r.ref).replace(/-/g, "").includes(qRef) || fold(title(r.name)).includes(q)) return { hit: true };
  const town = r.towns.find((t) => fold(t.name).includes(q));
  return town ? { town } : null;
}
let kbdIndex = -1; // row picked with the arrow keys from the search box
function renderList() {
  const q = fold(search.value.trim());
  const qRef = q.replace(/[\s-]/g, "");
  const groups = {};
  let hiddenHits = 0;
  searchHits = q ? new Set() : null;
  searchLayer.clearLayers();
  for (const r of sorted) {
    const m = q ? matches(r, q, qRef) : { hit: true };
    if (!m) continue;
    if (hiddenCls.has(r.cls) && r.ref !== selectedRef) { hiddenHits++; continue; }
    if (q) searchHits.add(r.ref);
    let via = "";
    if (m.town) {
      via = `por ${m.town.name}${m.town.pk != null ? ` · PK ${fmt(m.town.pk, 0)}` : ""}`;
      if (m.town.lat != null) L.circleMarker([m.town.lat, m.town.lon], { radius: 8, color: css("--ring"), weight: 2.5, fillOpacity: 0.15, interactive: false, renderer: markRenderer }).addTo(searchLayer);
    }
    (groups[r.cls] ||= []).push(`<button class="road-item${hiddenCls.has(r.cls) ? " filtered" : ""}" id="row-${r.ref}" data-ref="${r.ref}" style="--accent:var(--c-${r.cls})">${shield(r)}
      <span class="nm">${esc(title(r.name))}${via ? `<span class="via">${esc(via)}</span>` : ""}</span>
      <span class="km">${fmt(r.km, 1)} km</span></button>`);
  }
  const showAll = `<button class="text-btn" data-act="showall">Mostrar todos los tipos</button>`;
  let html = ORDER.filter((c) => groups[c]).map((c) => `<h2 class="group-h"><span>${CLASS[c].name}</span><span>${groups[c].length}</span></h2>${groups[c].join("")}`).join("");
  if (!html) {
    html = !q && hiddenCls.size === ORDER.length ? `<div class="empty"><p>Todos los tipos de carretera están ocultos.</p>${showAll}</div>`
      : hiddenHits ? `<div class="empty"><p>${hiddenHits} ${plural(hiddenHits, "carretera coincide", "carreteras coinciden")}, pero ${plural(hiddenHits, "está oculta", "están ocultas")} por los filtros.</p>${showAll}</div>`
      : `<div class="empty"><p>Ninguna carretera coincide con «${esc(search.value.trim())}».</p>
          <p class="hint">Prueba con un número (132), un nombre o una localidad. Solo se incluyen carreteras de 1 a 3 cifras.</p>
          <button class="text-btn" data-act="clear">Borrar búsqueda</button></div>`;
  } else if (hiddenHits && q) {
    html += `<p class="more">${hiddenHits} ${plural(hiddenHits, "resultado más oculto", "resultados más ocultos")} por los filtros. ${showAll}</p>`;
  }
  list.innerHTML = html + glossary();
  kbdIndex = -1;
  search.removeAttribute("aria-activedescendant");
  applyStyles();
}
const rows = () => [...list.querySelectorAll(".road-item")];
function moveKbd(step) {
  const all = rows();
  if (!all.length) return;
  all[kbdIndex]?.classList.remove("kbd");
  kbdIndex = (kbdIndex + step + all.length) % all.length;
  const row = all[kbdIndex];
  row.classList.add("kbd");
  row.scrollIntoView({ block: "nearest" });
  search.setAttribute("aria-activedescendant", row.id);
  setHover(row.dataset.ref);
}
search.addEventListener("input", renderList);
search.addEventListener("focus", () => { if (mobile() && listSheet.px() < innerHeight * 0.4) listSheet.set(innerHeight * 0.6); });
search.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); moveKbd(e.key === "ArrowDown" ? 1 : -1); }
  if (e.key === "Enter") (rows()[kbdIndex] || rows()[0])?.click();
  if (e.key === "Escape" && search.value) { e.preventDefault(); e.stopPropagation(); search.value = ""; renderList(); }
});
list.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "showall") { hiddenCls.clear(); syncChips(); renderList(); refreshLabels(); return; }
  if (act === "clear") { search.value = ""; renderList(); search.focus(); return; }
  const b = e.target.closest(".road-item");
  if (b) select(b.dataset.ref);
});
list.addEventListener("mouseover", (e) => { const b = e.target.closest(".road-item"); if (b) setHover(b.dataset.ref); });
list.addEventListener("mouseleave", () => setHover(null));
list.addEventListener("focusin", (e) => { const b = e.target.closest(".road-item"); if (b) setHover(b.dataset.ref); });
panel.addEventListener("click", (e) => { if (e.target.closest(".sheet-handle")) listSheet.tap(); });

const typing = () => ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "/" && !typing()) { e.preventDefault(); search.focus(); }
  if (e.key === "Escape") exam ? examEnd() : select(null);
  if (selectedRef && !typing() && (e.key === "j" || e.key === "k")) step(e.key === "j" ? 1 : -1);
});

// ---------- Details ----------
const toast = document.getElementById("toast");
const sr = document.getElementById("sr");
function showToast(msg) {
  toast.textContent = msg;
  sr.textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => toast.classList.remove("show"), 2400);
}

function drawPks(r) {
  pkLayer.clearLayers();
  const ink = css("--ink"), paper = css("--surface-solid");
  const every = map.getZoom() < 11 ? 10 : 5; // fewer permanent labels when zoomed out
  for (const [pk, lat, lon] of r.pks) {
    L.circleMarker([lat, lon], { radius: pk % 5 ? 2.5 : 4.5, color: ink, weight: 1.5, fillColor: paper, fillOpacity: 1, renderer: markRenderer })
      .bindTooltip(`PK ${pk}`, { permanent: pk % every === 0, direction: "right", className: "pk-tip", offset: [5, 0] })
      .addTo(pkLayer);
  }
}

// Road order for previous/next: what the list currently shows, else the full catalogue order.
const order = () => { const v = rows().map((b) => b.dataset.ref); return v.includes(selectedRef) ? v : sorted.map((r) => r.ref); };
function step(d) {
  const o = order();
  select(o[(o.indexOf(selectedRef) + d + o.length) % o.length]);
}

function select(ref, { fit = true, push = true, focus = true } = {}) {
  const prev = selectedRef;
  const hadFocus = details.contains(document.activeElement);
  selectedRef = byRef[ref] ? ref : null;
  const url = selectedRef ? `#${selectedRef}` : location.pathname + location.search;
  if (push && selectedRef !== prev) history.pushState(null, "", url);
  else history.replaceState(null, "", url);
  document.body.classList.toggle("has-details", !!selectedRef);
  panel.inert = !!selectedRef && narrow();
  if (hiddenCls.size) renderList(); // keep a filtered-out selection visible in the list
  pkLayer.clearLayers();
  if (!selectedRef) {
    details.classList.remove("in");
    details.hidden = true;
    applyStyles();
    refreshLabels();
    if (hadFocus) (document.getElementById(`row-${prev}`) || search).focus({ preventScroll: true });
    return;
  }
  const r = byRef[selectedRef];
  refreshLabels();
  drawPks(r);
  if (fit) zoomToRoad(r);
  details.style.setProperty("--accent", `var(--c-${r.cls})`);
  details.innerHTML = renderDetails(r);
  paintIcons(details);
  if (mobile() && cardSheet.h) cardSheet.set(cardSheet.h);
  details.hidden = false;
  requestAnimationFrame(() => details.classList.add("in"));
  details.scrollTop = 0;
  document.getElementById(`row-${selectedRef}`)?.scrollIntoView({ block: "nearest" });
  sr.textContent = `Ficha de ${r.ref}: ${title(r.name)}`;
  if (focus) document.getElementById("d-title").focus({ preventScroll: true });
}
addEventListener("popstate", () => select(decodeURIComponent(location.hash.slice(1)), { push: false }));
const zoomToRoad = (r) => map.flyToBounds(r.layer.getBounds(), { ...pad(true), maxZoom: r.km < 2 ? 15 : 13, duration: reduced ? 0 : 0.7 });

const pkText = (pk) => (pk == null ? "–" : fmt(pk, Number.isInteger(pk) ? 0 : 1));
// Nearest town to a kilometre point of the road (for section endpoints).
function townAtPk(r, pk) {
  const own = r.towns.filter((t) => t.pk != null && t.near == null).sort((a, b) => Math.abs(a.pk - pk) - Math.abs(b.pk - pk))[0];
  if (own && Math.abs(own.pk - pk) <= 2) return own.name; // prefer a town the road actually crosses
  if (!r.pks.length) return null;
  const [, lat, lon] = r.pks.reduce((a, b) => (Math.abs(b[0] - pk) < Math.abs(a[0] - pk) ? b : a));
  let best = null, bd = Infinity;
  for (const [name, tl, tn] of towns) {
    const d = (tl - lat) ** 2 + ((tn - lon) * 0.735) ** 2;
    if (d < bd) { bd = d; best = name; }
  }
  return best;
}
const pkLatLon = (r, pk) => r.pks.length ? r.pks.reduce((a, b) => (Math.abs(b[0] - pk) < Math.abs(a[0] - pk) ? b : a)).slice(1) : null;

function renderDetails(r) {
  const first = r.tramos[0], last = r.tramos[r.tramos.length - 1];
  const classes = [...new Set(r.tramos.map((t) => t.cls))].map((c) => CLASS[c]?.name || c).join(" + ");
  const nearN = r.towns.filter((t) => t.near != null).length, inN = r.towns.length - nearN;
  const travN = r.towns.filter((t) => t.trav).length;
  const links = r.links.map((l) => (byRef[l] ? shield(byRef[l], "button") : `<span class="shield ext">${l}</span>`)).join("");
  const same = r.startTown.name === r.endTown.name;

  // A town at the start/end PK is shown once, as the endpoint row.
  const at = (town, pk) => r.towns.findIndex((t) => t.name === town.name && t.pk != null && Math.abs(t.pk - pk) <= 2);
  const si = at(r.startTown, first.pkIni), ei = same ? -1 : at(r.endTown, last.pkFin);
  const meta = (t) => [t.mun && fold(t.mun) !== fold(t.name) ? esc(title(t.mun)) : "",
    t.pop != null ? `${fmt(t.pop)} ${plural(t.pop, "habitante", "habitantes")}` : "",
    t.near != null ? `a ${fmt(t.near, 1)} km de la carretera` : ""].filter(Boolean).join(" · ");
  const townBtn = (t, i) => (t.lat != null ? `<button class="town-btn" data-town="${i}">${esc(t.name)}</button>` : `<b>${esc(t.name)}</b>`);
  const badge = (t) => (t.trav ? `<span class="badge" title="Travesía: tramo urbano del inventario oficial">${fmt(t.trav, 2)} km</span>` : "");
  const endRow = (town, idx, pk, label, origen) => {
    const t = r.towns[idx], ll = pkLatLon(r, pk);
    const name = t ? townBtn(t, idx) : ll ? `<button class="town-btn" data-ll="${ll.join(",")}">${esc(town.name)}</button>` : `<b>${esc(town.name)}</b>`;
    const sub = [`${label}: ${esc(title(origen))}`, town.km >= 0.5 && !t ? `a ${fmt(town.km, 1)} km` : "", t ? meta(t) : ""].filter(Boolean).join(" · ");
    return `<li class="stop end-pt${t?.trav ? " trav" : ""}"><span class="pk">${pkText(pk)}</span><span class="node"></span>
      <div class="what">${name}${t ? badge(t) : ""}<small>${sub}</small></div></li>`;
  };
  const stops = r.towns.map((t, i) => (i === si || i === ei ? "" : `<li class="stop${t.trav ? " trav" : t.near != null ? " near" : ""}">
      <span class="pk">${pkText(t.pk)}</span><span class="node"></span>
      <div class="what">${townBtn(t, i)}${badge(t)}<small>${meta(t)}</small></div></li>`)).join("");
  const kinds = [r.towns.some((t, i) => !t.trav && t.near == null && i !== si && i !== ei) && `<span><i></i>atraviesa la localidad</span>`,
    travN && `<span><i class="f"></i>travesía oficial (km)</span>`,
    nearN && `<span><i class="n"></i>pasa cerca</span>`].filter(Boolean).join("");

  const tramos = r.tramos.map((t) => {
    const a = townAtPk(r, t.pkIni), b = townAtPk(r, t.pkFin);
    return `<div class="tramo"><span class="n">${t.tramo || 1}</span>
      <div><b>${esc(a || title(t.origen))}</b> ${icon("arrow")} <b>${esc(b || title(t.final))}</b>
        <small>PK ${fmt(t.pkIni, 2)} – ${fmt(t.pkFin, 2)} · ${esc(title(t.origen))} → ${esc(title(t.final))}</small></div>
      <span class="km">${fmt(t.km, 2)} km</span></div>`;
  }).join("");

  const nameHasEnds = [r.startTown, r.endTown].every((t) => fold(r.name).includes(fold(t.name.split(" / ")[0])));
  const end = (t, label, pk) => `<div class="end"><span>${label} · PK ${pkText(pk)}</span><b>${esc(t.name)}</b>${t.km >= 0.5 ? `<small>a ${fmt(t.km, 1)} km</small>` : ""}</div>`;
  const imd = r.imd;
  const pct = (v) => (100 * v) / imd.max;
  const kpis = [`<div class="kpi"><b>${fmt(r.km, 1)} <small>km</small></b><span>Longitud en Navarra</span></div>`];
  if (r.towns.length) {
    kpis.push(inN ? `<div class="kpi"><b>${inN}</b><span>${plural(inN, "Localidad atravesada", "Localidades atravesadas")}${travN ? ` · ${travN} ${plural(travN, "travesía", "travesías")}` : ""}${nearN ? ` · ${nearN} cerca` : ""}</span></div>`
      : `<div class="kpi"><b>${nearN}</b><span>${plural(nearN, "Localidad cerca", "Localidades cerca")} de la carretera</span></div>`);
  }
  if (imd) kpis.push(`<div class="kpi"><b>${fmt(imd.avg)}</b><span>Vehículos al día (${abbr("IMD")})</span></div>`);

  return `
    <header class="d-head">
      <button class="sheet-handle" data-act="sheet" aria-expanded="false" aria-label="Ampliar ficha"></button>
      <div class="d-top">${shield(r)}
        <div class="d-actions">
          <button class="icon-btn" data-act="prev" aria-label="Carretera anterior" title="Carretera anterior (K)"><span data-icon="prev"></span></button>
          <button class="icon-btn" data-act="next" aria-label="Carretera siguiente" title="Carretera siguiente (J)"><span data-icon="next"></span></button>
          <button class="icon-btn" data-act="zoom" aria-label="Encuadrar carretera" title="Encuadrar carretera"><span data-icon="focus"></span></button>
          <button class="icon-btn" data-act="copy" aria-label="Copiar enlace a esta carretera" title="Copiar enlace"><span data-icon="link"></span></button>
          <button class="icon-btn" data-act="close" aria-label="Cerrar ficha" title="Cerrar (Esc)"><span data-icon="x"></span></button>
        </div>
      </div>
      <h2 id="d-title" tabindex="-1">${esc(title(r.name))}</h2>
    </header>
    <div class="d-body">
      <span class="pill"><i></i>${classes}</span>
      <div class="d-ends${same ? " solo" : ""}">${same
        ? `<div class="end"><span>Inicio y fin · PK ${pkText(first.pkIni)} – ${pkText(last.pkFin)}</span><b>${esc(r.startTown.name)}</b></div>`
        : `${end(r.startTown, "Inicio", first.pkIni)}<span class="arrow">${icon("arrow")}</span>${end(r.endTown, "Fin", last.pkFin)}`}</div>
      ${nameHasEnds || same ? "" : `<p class="note">Inicio y fin son las localidades más cercanas a los PK oficiales en Navarra; el nombre recoge el itinerario completo.</p>`}
      <div class="kpis">${kpis.join("")}</div>
      <div class="sub-pk">${abbr("PK")} ${fmt(first.pkIni, 2)} ${icon("arrow")} ${fmt(last.pkFin, 2)}</div>
      ${r.inCatalog ? "" : `<p class="note warn">Carretera del Estado, no incluida en el catálogo foral de Navarra. Datos de IDENA.</p>`}

      <h3 class="sec-h">Recorrido <em>Selecciona una localidad para acercar el mapa</em></h3>
      <ol class="timeline">
        ${endRow(r.startTown, si, first.pkIni, "Inicio", first.origen)}
        ${stops}
        ${same ? "" : endRow(r.endTown, ei, last.pkFin, "Fin", last.final)}
      </ol>
      ${kinds ? `<div class="legend-line">${kinds}</div>` : ""}

      ${r.tramos.length > 1 ? `<h3 class="sec-h">Tramos <em>${r.tramos.length}</em></h3>${tramos}
        <p class="note">Los saltos entre tramos son trozos fuera de Navarra o compartidos con otra carretera.</p>` : ""}
      ${links ? `<h3 class="sec-h">Conecta con</h3><div class="chips">${links}</div>` : ""}

      ${imd ? `<h3 class="sec-h">Tráfico <em>${abbr("IMD")} ${imd.year} · ${imd.stations} ${plural(imd.stations, "tramo de aforo", "tramos de aforo")}</em></h3>
        <div class="traffic">
          <div class="big">${fmt(imd.avg)} <small>vehículos al día de media</small></div>
          <div class="range" aria-hidden="true"><span class="fill" style="left:${pct(imd.min)}%;right:0"></span><span class="avg" style="left:${pct(imd.avg)}%"></span></div>
          <div class="range-l"><span>mín. ${fmt(imd.min)}</span><span>máx. ${fmt(imd.max)}</span></div>
          <div class="split" aria-hidden="true"><span style="width:${imd.heavyPct}%"></span></div>
          <div class="range-l"><span>${fmt(imd.heavyPct, 1)} % vehículos pesados</span></div>
          <p class="note">Tramo con más tráfico: ${esc(imd.busiest)}</p>
        </div>` : ""}
      ${glossary()}
      <p class="sources">Fuentes: ${sources.map(esc).join(" · ")}</p>
    </div>`;
}
details.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  const r = byRef[selectedRef];
  if (act === "close") return select(null);
  if (act === "sheet") return cardSheet.tap();
  if (act === "prev" || act === "next") return step(act === "next" ? 1 : -1);
  if (act === "zoom") return zoomToRoad(r);
  if (act === "copy") return navigator.clipboard?.writeText(location.href).then(() => showToast("Enlace copiado"), () => showToast("No se pudo copiar el enlace"));
  const chip = e.target.closest("[data-ref]");
  if (chip) return select(chip.dataset.ref);
  const town = e.target.closest("[data-town]");
  const t = town && r.towns[town.dataset.town];
  const ll = t ? [t.lat, t.lon] : e.target.closest("[data-ll]")?.dataset.ll.split(",").map(Number);
  if (ll) map.flyTo(ll, 14, { duration: reduced ? 0 : 0.6 });
});

// ---------- Exam: find a road, name the lit road, which road joins two towns ----------
const examEl = document.getElementById("exam");
const examBtn = document.getElementById("exam-btn");
const ROUND = 10;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pairKey = (r) => [r.startTown.name, r.endTown.name].sort().join("|");
function makeQuestion(r, pool) {
  const kinds = ["find", "name"];
  if (r.startTown.name !== r.endTown.name) kinds.push("join");
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  if (kind === "find") return { kind, ref: r.ref };
  // distractors: same type first (harder), never another road joining the same two towns
  const others = shuffle(pool.length >= 4 ? pool : roads).filter((x) => x !== r && (kind !== "join" || pairKey(x) !== pairKey(r)))
    .sort((a, b) => (b.cls === r.cls) - (a.cls === r.cls));
  const options = shuffle([r.ref, ...others.slice(0, 3).map((x) => x.ref)]);
  console.assert(options.includes(r.ref) && new Set(options).size === options.length, "exam options", options);
  return { kind, ref: r.ref, options };
}
function examStart() {
  const pool = roads.filter((r) => !hiddenCls.has(r.cls));
  if (!pool.length) return showToast("Activa al menos un tipo de carretera para el examen");
  select(null);
  const picks = [];
  while (picks.length < ROUND) picks.push(...shuffle(pool));
  exam = { qs: picks.slice(0, ROUND).map((r) => makeQuestion(r, pool)), i: 0, score: 0, done: false, pool: pool.length };
  document.body.classList.add("exam");
  examEl.hidden = false;
  refreshLabels();
  examShow();
}
function examEnd() {
  exam = null;
  selectedRef = null;
  document.body.classList.remove("exam");
  examEl.hidden = true;
  refreshLabels();
  map.flyToBounds(navBounds, { ...pad(false), duration: reduced ? 0 : 0.6 });
  examBtn.focus();
}
const examFocus = (ref) => { selectedRef = ref; applyStyles(); map.flyToBounds(byRef[ref].layer.getBounds(), { ...pad(false), maxZoom: 11, duration: reduced ? 0 : 0.6 }); };
function examShow() {
  const q = exam.qs[exam.i], r = byRef[q.ref];
  exam.done = false;
  selectedRef = null;
  applyStyles();
  if (q.kind === "name") examFocus(q.ref);
  else map.flyToBounds(navBounds, { ...pad(false), duration: reduced ? 0 : 0.6 });
  const prompt = q.kind === "find" ? `Encuentra en el mapa la ${shield(r)}`
    : q.kind === "name" ? "¿Qué carretera está resaltada en el mapa?"
    : `¿Qué carretera une <b>${esc(r.startTown.name)}</b> y <b>${esc(r.endTown.name)}</b>?`;
  examEl.innerHTML = `
    <div class="exam-top"><span>Pregunta ${exam.i + 1} de ${ROUND}</span><span>${exam.score} ${plural(exam.score, "acierto", "aciertos")}</span>
      <button class="text-btn" data-act="quit">Salir</button></div>
    <div class="exam-bar" aria-hidden="true"><span style="width:${(100 * exam.i) / ROUND}%"></span></div>
    <h2 class="exam-q" tabindex="-1">${prompt}</h2>
    ${q.options ? `<div class="exam-opts">${q.options.map((ref) => `<button class="exam-opt" data-pick="${ref}">${shield(byRef[ref])}</button>`).join("")}</div>`
      : `<p class="exam-hint">Haz clic o toca la carretera en el mapa.</p>`}
    <p class="exam-fb" role="status"></p>
    <button class="exam-next" data-act="next" hidden>${exam.i + 1 < ROUND ? "Siguiente pregunta" : "Ver resultado"}</button>`;
  examEl.querySelector(".exam-q").focus({ preventScroll: true });
}
function examPick(ref) {
  if (!exam || exam.done) return;
  const q = exam.qs[exam.i], r = byRef[q.ref], ok = ref === q.ref;
  exam.done = true;
  if (ok) exam.score++;
  examEl.querySelectorAll("[data-pick]").forEach((b) => {
    b.disabled = true;
    b.classList.toggle("right", b.dataset.pick === q.ref);
    b.classList.toggle("wrong", b.dataset.pick === ref && !ok);
  });
  const fb = examEl.querySelector(".exam-fb");
  fb.className = `exam-fb ${ok ? "ok" : "ko"}`;
  fb.innerHTML = `<b class="verdict">${ok ? "¡Correcto!" : "No."}</b> ${!ok && q.kind === "find" && byRef[ref] ? `Esa es la ${shield(byRef[ref])}. ` : ""}La respuesta: ${shield(r)} ${esc(title(r.name))}`;
  examEl.querySelector(".exam-top span:nth-child(2)").textContent = `${exam.score} ${plural(exam.score, "acierto", "aciertos")}`;
  if (q.kind !== "name") examFocus(q.ref);
  const next = examEl.querySelector(".exam-next");
  next.hidden = false;
  next.focus({ preventScroll: true });
}
function examResult() {
  selectedRef = null;
  applyStyles();
  const pct = exam.score / ROUND;
  examEl.innerHTML = `
    <div class="exam-top"><span>Resultado</span><span></span><button class="text-btn" data-act="quit">Salir</button></div>
    <div class="exam-score"><b>${exam.score}</b><span>de ${ROUND}</span></div>
    <h2 class="exam-q" tabindex="-1">${pct === 1 ? "Ronda perfecta." : pct >= 0.7 ? "Muy bien, te las sabes." : pct >= 0.4 ? "Vas bien; repasa las que fallaste." : "Toca repasar la lista y volver a intentarlo."}</h2>
    <p class="exam-hint">Preguntas sobre ${exam.pool} ${plural(exam.pool, "carretera", "carreteras")}. Usa los filtros de tipo para estudiar una red concreta.</p>
    <button class="exam-next" data-act="again">Otra ronda</button>`;
  examEl.querySelector(".exam-q").focus({ preventScroll: true });
}
examBtn.addEventListener("click", examStart);
examEl.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "quit") return examEnd();
  if (act === "again") return examStart();
  if (act === "next") { exam.i++; return exam.i < ROUND ? examShow() : examResult(); }
  const pick = e.target.closest("[data-pick]");
  if (pick) examPick(pick.dataset.pick);
});

addEventListener("resize", () => {
  for (const [s, el] of [[listSheet, panel], [cardSheet, details]]) if (!mobile()) el.style.height = ""; else if (s.h) s.set(s.h);
  panel.inert = !!selectedRef && narrow();
});

applyTheme();
renderList();
refreshLabels();
if (location.hash) select(decodeURIComponent(location.hash.slice(1)), { push: false, focus: false });
