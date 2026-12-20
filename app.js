/* Carreteras de Navarra. Data: window.NAVARRA from data/navarra.js (built by scripts/build_data.py). */
const boot = document.getElementById("boot");
if (!window.L || !window.NAVARRA) {
  boot.innerHTML = 'No se pudo cargar el mapa (sin conexión o recurso no disponible). <button onclick="location.reload()">Reintentar</button>';
  boot.classList.add("error");
  throw new Error("Leaflet or data/navarra.js failed to load");
}
const { roads, towns, boundary, sources } = window.NAVARRA;
for (const r of roads) for (const t of r.towns) if (t.near != null && t.near < 0.05) delete t.near;
const CLASS = {
  AP: { name: "Autopista", short: "Autopista", desc: "Vía de gran capacidad con calzadas separadas y accesos limitados; puede ser de peaje." },
  A: { name: "Autovía", short: "Autovía", desc: "Vía de gran capacidad con calzadas separadas, sin peaje." },
  VD: { name: "Vía desdoblada", short: "Desdoblada", desc: "Dos calzadas separadas sin llegar a autovía; en Navarra, sobre todo las rondas y accesos de Pamplona (PA)." },
  CAP: { name: "Carretera de altas prestaciones", short: "Altas prest.", desc: "Carretera convencional mejorada para el tráfico de largo recorrido, como la N-121-A hacia Gipuzkoa." },
  IG: { name: "Interés general", short: "Int. general", desc: "Grandes ejes de la red convencional, casi todos antiguas carreteras nacionales (N-121, N-135…)." },
  ICF: { name: "Interés de la Comunidad Foral", short: "Int. foral", desc: "Carreteras NA que unen comarcas y localidades entre sí." },
};
const TERMS = [
  ["PK", "Punto kilométrico: distancia en km desde el origen de la carretera, señalizada con hitos kilométricos."],
  ["Travesía", "Tramo de carretera que atraviesa un casco urbano, según el inventario oficial de travesías."],
  ["IMD", "Intensidad media diaria: número medio de vehículos que pasan al día a lo largo del año."],
  ["Tramo de aforo", "Tramo con una estación que cuenta el tráfico."],
  ["Tramo", "Parte de la carretera con origen y fin propios en el catálogo."],
  ["Enlace", "Punto donde la carretera empieza o termina en otra; el catálogo lo da como «PK x de» esa carretera."],
  ["Carretera del Estado", "La gestiona el Ministerio, no Navarra, y no está en el catálogo foral: aquí solo la AP-68."],
];
const PREFIXES = [["AP", "Autopista"], ["A", "Autovía"], ["N", "Antigua carretera nacional, hoy gestionada por Navarra"],
  ["NA", "Carretera foral de Navarra"], ["PA", "Ronda o acceso de Pamplona / Iruña"]];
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
const title = (s) => s.replace(/"/g, "").replace(/\bp\.\s?k\.?/gi, "PK ").replace(/\b(?:lte|l\.\s?p)\.\s*/gi, "límite con ")
  .replace(/\bfrontera\s+(?!con\b)/gi, "frontera con ").replace(/\s+/g, " ").trim().toLowerCase()
  .replace(/[\p{L}.]+/gu, (w, i, str) => (/^[ivx]+$/.test(w) ? w.toUpperCase()
    : i && SMALL.has(w) && !/(?:[-/(]\s?|con )$/.test(str.slice(Math.max(0, i - 4), i)) ? w : w[0].toUpperCase() + w.slice(1)))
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
  crosshair: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  focus: '<circle cx="12" cy="12" r="3"/><path d="M3 7V5a2 2 0 0 1 2-2h2m10 0h2a2 2 0 0 1 2 2v2m0 10v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  prev: '<path d="m15 18-6-6 6-6"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  quiz: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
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
// Moves use Leaflet's CSS zoom animation (fitBounds/setView), not flyTo: flyTo redraws labels and loads tiles on every
// frame, which stutters on slow phones; the CSS one scales the drawn map once. Threshold 7: overview -> a short road animates.
const map = L.map("map", { zoomControl: false, minZoom: 7, zoomSnap: 0.25, preferCanvas: true, zoomAnimationThreshold: 7 });
// Leaflet's own credit is optional; Esri (basemap terms) and IDENA (CC BY 4.0) must stay. Full sources are in each road card.
map.attributionControl.setPrefix(false);
const DATA_ATTR = '<a href="https://idena.navarra.es">IDENA</a> (CC BY 4.0)';
const esri = (svc, maxZoom = 16) => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`,
  { attribution: `&copy; Esri · ${DATA_ATTR}`, maxZoom, updateWhenZooming: false }); // tiles load once the zoom settles
const BASES = { light: esri("Canvas/World_Light_Gray_Base"), dark: esri("Canvas/World_Dark_Gray_Base"), sat: esri("World_Imagery", 18) };
let tileWarned = false;
Object.values(BASES).forEach((b) => b.on("tileerror", () => {
  if (!tileWarned) { tileWarned = true; showToast("No se pudieron cargar partes del mapa base. Revisa la conexión."); }
}));
let base = null, satellite = localStorage.getItem("sat") === "1";

map.createPane("halo").style.zIndex = 390;
map.createPane("towns").style.zIndex = 610;
map.createPane("shields").style.zIndex = 620;
map.createPane("pklabels").style.zIndex = 615;
// Map labels repeat what the list says; keep them out of the screen-reader flow.
["towns", "shields", "pklabels", "tooltipPane", "markerPane"].forEach((p) => map.getPane(p).setAttribute("aria-hidden", "true"));
const roadRenderer = L.canvas({ tolerance: matchMedia("(pointer: coarse)").matches ? 14 : 7 });
const haloRenderer = L.canvas({ pane: "halo" });
// Animated moves, one at a time (checked by scripts/check_move_queue.js: keep this block self-contained). Leaflet drops a move started while a CSS zoom animation runs (or is about to start),
// so a quick "Siguiente" or a second click left the map on the old view: the latest move waits for the current one.
let moving = 0, pendingMove = null;
function moveMap(fn) {
  if (moving) { pendingMove = fn; return; }
  moving = setTimeout(moveDone, 1500); // a move whose moveend never comes must not block the next ones
  fn(); // a move to the current view ends at once (moveend inside fn)
}
function moveDone() {
  clearTimeout(moving);
  moving = 0;
  const f = pendingMove;
  pendingMove = null;
  if (f) moveMap(f);
}
const fitTo = (b, o = {}) => moveMap(() => map.fitBounds(b, { ...o, animate: !reduced }));
const viewTo = (c, z) => moveMap(() => map.setView(c, z, { animate: !reduced }));
map.on("moveend", () => moving && moveDone());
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
const pkLabelLayer = L.layerGroup().addTo(map);
let hoverRef = null, selectedRef = null, labelsOn = true, searchHits = null, exam = null, viewBefore = null;
const hiddenCls = new Set();

const tipHtml = (r) => `<div class="t-row">${shield(r)}<b>${esc(title(r.name))}</b></div><small>${fmt(r.km, 1)} km · clic para ver la ficha</small>`;
for (const r of roads) {
  // AP and CAP share their hue family with A and IG: a thin centre line makes them a double line, like map motorways
  if (r.cls === "AP" || r.cls === "CAP") r.inner = L.polyline(r.lines, { weight: 1.4, interactive: false, renderer: roadRenderer, lineCap: "round", lineJoin: "round" });
  r.layer = L.polyline(r.lines, { weight: WEIGHT[r.cls], renderer: roadRenderer, lineCap: "round", lineJoin: "round" })
    .bindTooltip(tipHtml(r), { sticky: true, className: "tip", direction: "top", offset: [0, -12] })
    .on("mouseover", () => setHover(r.ref))
    .on("mouseout", () => setHover(null))
    // the hover hint goes once clicked: a tap opens it too (Leaflet treats it as hover) and no finger ever leaves to close it
    .on("click", () => { r.layer.closeTooltip(); exam && !exam.finished ? examMapClick(r.ref) : select(r.ref); });
  r.shields = r.labels.map((ll) => L.marker(ll, {
    pane: "shields", keyboard: false,
    icon: L.divIcon({ className: "road-label", html: shield(r), iconSize: [0, 0] }),
  }).bindTooltip(tipHtml(r), { className: "tip", direction: "top", offset: [0, -14] })
    .on("click", (e) => { e.target.closeTooltip(); select(r.ref); }).on("mouseover", () => setHover(r.ref)).on("mouseout", () => setHover(null)));
  r.shields.forEach((m, i) => (m.minZoom = i ? 10 : r.km < 5 ? 10.5 : 7));
}

// Only the hovered and the open road are ever lit; everything else dims while one is. Search filters the list, never the map.
const strength = (r) => (r.ref === hoverRef || r.ref === selectedRef ? 1 : hoverRef || selectedRef ? 0.22 : 1);
const lit = (r) => strength(r) > 0.5;
function applyStyles() {
  const dim = !!(hoverRef || selectedRef);
  halo.clearLayers();
  for (const r of roads) {
    const visible = !hiddenCls.has(r.cls) || r.ref === selectedRef;
    if (visible !== map.hasLayer(r.layer)) visible ? r.layer.addTo(map) : r.layer.remove();
    if (r.inner && visible !== map.hasLayer(r.inner)) visible ? r.inner.addTo(map) : r.inner.remove();
    const on = r.ref === hoverRef || r.ref === selectedRef;
    // an unanswered "which road is this?" shows its line without the type colour
    const hideType = exam && !exam.done && r.ref === selectedRef;
    r.layer.setStyle({ color: hideType ? css("--ink-2") : color(r.cls), opacity: strength(r), weight: WEIGHT[r.cls] + (on ? 2.5 : 0) });
    r.inner?.setStyle({ color: css("--inner-line"), opacity: hideType ? 0 : strength(r) });
    if (on && visible) {
      L.polyline(r.lines, { color: css(r.ref === selectedRef ? "--halo-sel" : "--halo-hover"), weight: WEIGHT[r.cls] + 11, opacity: 0.9,
        renderer: haloRenderer, interactive: false, lineCap: "round", lineJoin: "round" }).addTo(halo);
      // dark edge between road and glow, so an orange road stays distinct inside a yellow halo
      L.polyline(r.lines, { color: css("--halo-edge"), weight: WEIGHT[r.cls] + 5, opacity: 0.85,
        renderer: haloRenderer, interactive: false, lineCap: "round", lineJoin: "round" }).addTo(halo);
      r.layer.bringToFront();
    }
    if (on) r.inner?.bringToFront();
    for (const m of r.shields) m.getElement()?.classList.toggle("on", lit(r));
  }
  map.getPane("shields").classList.toggle("dim", dim);
  document.querySelectorAll(".road-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.ref === hoverRef);
    el.classList.toggle("selected", el.dataset.ref === selectedRef);
    el.dataset.ref === selectedRef ? el.setAttribute("aria-current", "true") : el.removeAttribute("aria-current");
  });
}
function setHover(ref) { if (ref !== hoverRef) { hoverRef = ref; applyStyles(); } }

// Labels: road shields and town names, decluttered by zoom, then by collision (higher class / bigger town wins).
const townMinZoom = (pop) => (pop >= 20000 ? 7 : pop >= 5000 ? 8.5 : pop >= 1500 ? 10 : pop >= 500 ? 11 : pop >= 150 ? 12 : 13);
const townMarkers = towns.map(([name, lat, lon, pop]) => Object.assign(L.marker([lat, lon], {
  pane: "towns", interactive: false, keyboard: false,
  icon: L.divIcon({ className: `town-label${pop >= 5000 ? " big" : ""}`, html: `<span>${esc(name)}</span>`, iconSize: [0, 0] }),
}), { name, pop, minZoom: townMinZoom(pop), w: name.length * (pop >= 5000 ? 7.6 : 6.3) + 8, h: pop >= 5000 ? 19 : 17 }));
const townIndex = new Map();
for (const m of townMarkers) townIndex.set(m.name, [...(townIndex.get(m.name) || []), m]);
// The map labels of a road's own towns (same name, a few km at most from the listed point).
const roadTownMarkers = (r) => (r.townMarkers ||= r.towns.map((t) => (townIndex.get(t.name) || [])
  .find((m) => t.lat == null || (Math.abs(m.getLatLng().lat - t.lat) < 0.05 && Math.abs(m.getLatLng().lng - t.lon) < 0.05))).filter(Boolean));
const byPriority = [...roads].sort((a, b) => ORDER.indexOf(a.cls) - ORDER.indexOf(b.cls) || b.km - a.km);
// Placement order (first wins a spot): open road and its towns and PK labels, big towns, road numbers by class, other towns.
function refreshLabels() {
  const z = map.getZoom();
  shieldLayer.clearLayers();
  townLayer.clearLayers();
  pkLabelLayer.clearLayers();
  if (labelsOn) {
    const boxes = [];
    const fits = (x0, y0, x1, y1) => {
      if (boxes.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1])) return false;
      boxes.push([x0, y0, x1, y1]);
      return true;
    };
    const placeShields = (r) => {
      const w = r.ref.length * 7.4 + 18;
      for (const m of r.shields) {
        if (z < m.minZoom) continue;
        const p = map.project(m.getLatLng(), z);
        if (fits(p.x - w / 2 - 2, p.y - 11, p.x + w / 2 + 2, p.y + 11)) shieldLayer.addLayer(m);
      }
    };
    const placeTown = (m, force = false) => {
      if ((!force && z < m.minZoom) || townLayer.hasLayer(m)) return;
      const p = map.project(m.getLatLng(), z);
      if (fits(p.x - m.w / 2, p.y - 4, p.x + m.w / 2, p.y + m.h)) townLayer.addLayer(m);
    };
    const sel = exam && !exam.finished ? null : byRef[selectedRef]; // during a question the open road is the answer: no hints
    if (sel) {
      placeShields(sel);
      for (const m of roadTownMarkers(sel)) placeTown(m, z >= 9);
      const every = z < 11 ? 10 : 5;
      for (const [pk, lat, lon] of sel.pks) {
        if (pk % every) continue;
        const p = map.project([lat, lon], z), w = String(pk).length * 7 + 28;
        if (fits(p.x + 5, p.y - 9, p.x + 5 + w, p.y + 9)) pkLabelLayer.addLayer(L.marker([lat, lon], { pane: "pklabels", interactive: false, keyboard: false,
          icon: L.divIcon({ className: "pk-label", html: `<span>PK ${pk}</span>`, iconSize: [0, 0] }) }));
      }
    }
    for (const m of townMarkers) if (m.pop >= 20000) placeTown(m); // the capital and big towns before road numbers
    let regional = false;
    if (!exam || exam.finished) for (const r of byPriority) { // a round in progress shows no road numbers
      if (r.cls === "ICF" && !regional) { regional = true; for (const m of townMarkers) if (m.pop >= 5000) placeTown(m); } // county towns before foral numbers
      if (r === sel || hiddenCls.has(r.cls)) continue;
      if (mobile() && z < 9 && r.cls === "ICF") continue; // phones: main network first, foral numbers from zoom 9
      placeShields(r);
    }
    for (const m of townMarkers) placeTown(m);
  }
  syncRingLabels();
  applyStyles();
}
map.on("zoomend", refreshLabels);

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
  help: () => openHelp(),
  zoomin: () => { userMoved = true; map.zoomIn(); },
  zoomout: () => { userMoved = true; map.zoomOut(); },
  fit: () => fitTo(navBounds, { ...pad(!!selectedRef) }),
  labels: (b) => { labelsOn = !labelsOn; b.setAttribute("aria-pressed", labelsOn); refreshLabels(); },
  sat: (b) => { satellite = !satellite; b.setAttribute("aria-pressed", satellite); localStorage.setItem("sat", satellite ? "1" : "0"); applyTheme(); },
  theme: () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    localStorage.setItem("theme", t);
    applyTheme();
  },
};
document.querySelector('[data-act="sat"]').setAttribute("aria-pressed", satellite);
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

filters.innerHTML = ORDER.map((c) => `<button class="chip" data-cls="${c}" aria-pressed="true" title="${CLASS[c].name}: mostrar u ocultar">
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

// Glossary and shortcuts in one dialog: the "?" chip, the "?" key, or the links in the list and the card.
const help = document.getElementById("help");
const KEYS = [["/", "Buscar"], ["↓ ↑", "Recorrer los resultados"], ["Intro", "Abrir la carretera"], ["J / K", "Carretera siguiente / anterior"],
  ["Esc", "Borrar la búsqueda o cerrar la ficha"], ["1–4", "Responder en el examen"], ["?", "Esta ayuda"]];
help.innerHTML = `<div class="help-head"><h2 id="help-title">Glosario y atajos</h2>
  <button class="icon-btn" data-act="close-help" aria-label="Cerrar">${icon("x")}</button></div>
  <p class="note">Incluye las ${roads.length} carreteras de 1 a 3 cifras del Catálogo de Carreteras de Navarra 2023; las de 4 cifras (NA-1110…) son locales y no aparecen.</p>
  <h3 class="sec-h">Tipos de carretera</h3>
  <dl class="gloss">${ORDER.map((c) => `<dt><i style="background:var(--c-${c})"></i>${CLASS[c].name}</dt><dd>${CLASS[c].desc}</dd>`).join("")}</dl>
  <h3 class="sec-h">Prefijos</h3>
  <dl class="gloss pfx">${PREFIXES.map(([k, v]) => `<dt>${k}-</dt><dd>${v}</dd>`).join("")}</dl>
  <p class="note">El color de la línea indica la red del catálogo, no el prefijo: la N-121-A es de altas prestaciones y la PA-32, de interés general.</p>
  <h3 class="sec-h">Términos</h3>
  <dl class="gloss">${TERMS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
  <h3 class="sec-h">Teclado</h3>
  <dl class="keys">${KEYS.map(([k, v]) => `<dt><kbd>${k}</kbd></dt><dd>${v}</dd>`).join("")}</dl>`;
function openHelp() { help.showModal(); }
help.addEventListener("click", (e) => { if (e.target === help || e.target.closest('[data-act="close-help"]')) help.close(); });

function matches(r, q, qRef) {
  const ref = fold(r.ref).replace(/-/g, "");
  // "a1" means A-1, A-10, A-12…, not every NA-1xx; digits alone ("13") still match anywhere
  if ((/^[a-z]+\d/.test(qRef) ? ref.startsWith(qRef) : ref.includes(qRef)) || fold(title(r.name)).includes(q)) return { hit: true };
  const town = r.towns.find((t) => fold(t.name).includes(q));
  return town ? { town } : null;
}
function ring(name, lat, lon) {
  const m = L.circleMarker([lat, lon], { radius: 8, color: css("--ring"), weight: 2.5, fillOpacity: 0.15, interactive: false, renderer: markRenderer })
    .bindTooltip(esc(name), { permanent: true, direction: "right", className: "pk-tip hit-tip", offset: [8, 0] }).addTo(searchLayer);
  m.townName = name;
}
// A ring's name label is dropped when the map already shows that town's label ("Tafalla Tafalla").
function syncRingLabels() {
  const placed = new Set(townLayer.getLayers().map((m) => m.name));
  searchLayer.eachLayer((m) => m.townName && (placed.has(m.townName) ? m.closeTooltip() : m.openTooltip()));
}
let srTimer;
function renderList() {
  const q = fold(search.value.trim());
  const qRef = q.replace(/[\s-]/g, "");
  const groups = {};
  let hiddenHits = 0;
  searchHits = q ? new Set() : null;
  searchLayer.clearLayers();
  const ringed = new Set();
  for (const r of sorted) {
    const m = q ? matches(r, q, qRef) : { hit: true };
    if (!m) continue;
    if (hiddenCls.has(r.cls) && r.ref !== selectedRef) { hiddenHits++; continue; }
    if (q) searchHits.add(r.ref);
    let via = "";
    if (m.hit && q.length >= 3 && fold(title(r.name)).includes(q)) { // "lumbier" matches NA-150 by name: ring Lumbier too
      const t = towns.filter((t) => fold(t[0]).includes(q)).sort((a, b) => b[3] - a[3])[0];
      if (t && !ringed.has(`${t[0]}|${t[1]}`)) { ringed.add(`${t[0]}|${t[1]}`); ring(t[0], t[1], t[2]); }
    }
    if (m.town) {
      via = `por ${m.town.name}${m.town.pk != null ? ` · PK ${fmt(m.town.pk, 0)}` : ""}`;
      const key = `${m.town.name}|${m.town.lat}`;
      if (m.town.lat != null && !ringed.has(key)) { ringed.add(key); ring(m.town.name, m.town.lat, m.town.lon); }
    }
    (groups[r.cls] ||= []).push(`<button class="road-item${hiddenCls.has(r.cls) ? " filtered" : ""}" id="row-${r.ref}" data-ref="${r.ref}" tabindex="-1" style="--accent:var(--c-${r.cls})">${shield(r)}
      <span class="nm">${nw(esc(title(r.name)))}${via ? `<span class="via">${esc(via)}</span>` : ""}</span>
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
  }
  if (q && searchHits.size && hiddenHits) {
    html += `<p class="more">${hiddenHits} ${plural(hiddenHits, "resultado más oculto", "resultados más ocultos")} por los filtros. ${showAll}</p>`;
  }
  list.innerHTML = html;
  // one Tab stop for the whole list (the open road, else the first); arrows move inside it
  (document.getElementById(`row-${selectedRef}`) || list.querySelector(".road-item"))?.setAttribute("tabindex", "0");
  clearTimeout(srTimer);
  if (q) srTimer = setTimeout(() => (sr.textContent = searchHits.size ? `${searchHits.size} ${plural(searchHits.size, "carretera", "carreteras")}` : "Ninguna carretera"), 600);
  applyStyles();
  syncRingLabels();
}
const rows = () => [...list.querySelectorAll(".road-item")];
// Arrow keys move real focus: search -> rows -> back to search (screen readers announce each row).
list.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const all = rows(), i = all.indexOf(e.target);
  if (i < 0) return;
  e.preventDefault();
  (all[i + (e.key === "ArrowDown" ? 1 : -1)] || (e.key === "ArrowUp" ? search : null))?.focus();
});
search.addEventListener("input", renderList);
search.addEventListener("focus", () => { if (mobile() && listSheet.px() < innerHeight * 0.4) listSheet.set(innerHeight * 0.6); });
search.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { e.preventDefault(); rows()[0]?.focus(); }
  if (e.key === "Enter") rows()[0]?.click();
  if (e.key === "Escape" && search.value) { e.preventDefault(); e.stopPropagation(); search.value = ""; renderList(); }
});
list.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "showall") { hiddenCls.clear(); syncChips(); renderList(); refreshLabels(); return; }
  if (act === "clear") { search.value = ""; renderList(); search.focus(); return; }
  const b = e.target.closest(".road-item");
  if (b) select(b.dataset.ref);
});
// Hover from a mouse or visible keyboard focus only: touch taps and focus restored after closing a card must not leave a road lit.
list.addEventListener("pointerover", (e) => { const b = e.target.closest(".road-item"); if (b && e.pointerType === "mouse") setHover(b.dataset.ref); });
list.addEventListener("pointerleave", () => setHover(null));
list.addEventListener("focusin", (e) => { const b = e.target.closest(".road-item"); if (b?.matches(":focus-visible")) setHover(b.dataset.ref); });
list.addEventListener("focusout", (e) => { if (!list.contains(e.relatedTarget)) setHover(null); });
panel.addEventListener("click", (e) => { if (e.target.closest(".sheet-handle")) listSheet.tap(); });

const typing = () => ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || help.open) return;
  if (exam) {
    if (e.key === "Escape") {
      if (exam.finished && selectedRef) return select(null); // a card over the result closes first
      // one Esc must not throw away a round
      if (exam.finished || Date.now() - exam.armed < 3000) examEnd();
      else { exam.armed = Date.now(); showToast("Pulsa Esc otra vez para salir del examen"); }
    }
    const q = exam.qs[exam.i];
    if (/^[1-4]$/.test(e.key) && !exam.done && !exam.finished) {
      if (q.kind === "find") { showCands(q); examMark(q.options[e.key - 1]); }
      else examEl.querySelectorAll(".exam-opts [data-pick]")[e.key - 1]?.click();
    }
    if (e.key === "Enter" && exam.cand && !exam.done && document.activeElement?.tagName !== "BUTTON") examPick(exam.cand);
    return;
  }
  if (e.key === "Escape") return select(null);
  if (typing()) return;
  if (e.key === "/") { e.preventDefault(); if (panel.inert) details.querySelector('[data-act="list"]')?.click(); search.focus(); }
  if (e.key === "?") { e.preventDefault(); openHelp(); }
  if (selectedRef && (e.key === "j" || e.key === "k")) step(e.key === "j" ? 1 : -1);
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
  for (const [pk, lat, lon] of r.pks) {
    L.circleMarker([lat, lon], { radius: pk % 5 ? 2.5 : 4.5, color: ink, weight: 1.5, fillColor: paper, fillOpacity: 1, renderer: markRenderer })
      .bindTooltip(`PK ${pk}`, { direction: "right", className: "pk-tip", offset: [5, 0] })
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
  if (exam && !exam.finished && ref) return; // cards would give exam answers away
  const prev = selectedRef;
  hoverRef = null;
  const hadFocus = details.contains(document.activeElement);
  selectedRef = byRef[ref] ? ref : null;
  const url = selectedRef ? `#${selectedRef}` : location.pathname + location.search;
  if (push && selectedRef !== prev) history.pushState(null, "", url);
  else history.replaceState(null, "", url);
  document.body.classList.toggle("has-details", !!selectedRef);
  panel.inert = !!selectedRef && narrow();
  if (!exam && (hiddenCls.size || searchHits)) renderList(); // keep a filtered-out selection visible in the list
  if (selectedRef && !prev) viewBefore = [map.getCenter(), map.getZoom()];
  pkLayer.clearLayers();
  if (!selectedRef) {
    details.classList.remove("in");
    details.hidden = true;
    applyStyles();
    refreshLabels();
    if (hadFocus) (exam ? examEl.querySelector(`.exam-review [data-ref="${prev}"]`) : document.getElementById(`row-${prev}`) || search)?.focus({ preventScroll: true });
    // back to where the user was before opening the card (closing a 260 m road must not leave the map at zoom 15)
    if (prev && viewBefore) viewTo(...viewBefore);
    viewBefore = null;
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
addEventListener("popstate", () => (exam && !exam.finished) || select(decodeURIComponent(location.hash.slice(1)), { push: false }));
const zoomToRoad = (r) => fitTo(r.layer.getBounds(), { ...pad(true), maxZoom: r.km < 2 ? 15 : 13 });

// Catalogue start/end text as a place: "PK 209,11 de AP-68" -> "Enlace con AP-68"; limits, borders, roundabouts as written.
// Road references inside text keep together: the hyphen is a line-break opportunity ("Enlace con NA-" / "1110"). Escaped HTML in, HTML out.
const nw = (html) => html.replace(/\b[A-Z]{1,2}-\d+(?:-[A-Z])?\b/g, (m) => `<span class="nw">${m}</span>`);
const endPlace = (s) => { const t = title(s), m = t.match(/^PK [\d,]+ (?:de )?([A-Z]{1,2}-\d+(?:-[A-Z])?)/); return m ? `Enlace con ${m[1]}` : t; };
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
  const meta = (t, near = true) => [t.mun && fold(t.mun) !== fold(t.name) ? esc(title(t.mun)) : "",
    t.pop != null ? `${fmt(t.pop)} ${plural(t.pop, "habitante", "habitantes")}` : "",
    near && t.near != null ? `a ${fmt(t.near, 1)} km de la carretera` : ""].filter(Boolean).join(" · ");
  const townBtn = (t, i) => (t.lat != null ? `<button class="town-btn" data-town="${i}">${esc(t.name)}</button>` : `<b>${esc(t.name)}</b>`);
  const badge = (t) => (t.trav ? `<span class="badge" title="Travesía: tramo urbano del inventario oficial">${fmt(t.trav, 2)} km</span>` : "");
  const endRow = (town, idx, pk, label, origen) => {
    const t = r.towns[idx], ll = pkLatLon(r, pk), far = town.km > 2 || isLimit(origen);
    const text = far ? endPlace(origen) : town.name;
    const name = t && !far ? townBtn(t, idx) : ll ? `<button class="town-btn" data-ll="${ll.join(",")}">${nw(esc(text))}</button>` : `<b>${nw(esc(text))}</b>`;
    const sub = (far ? [`${label}`, `cerca de ${esc(town.name)}, centro a ${fmt(town.km, 1)} km`]
      : [`${label}: ${nw(esc(title(origen)))}`, town.km >= 0.5 ? `centro a ${fmt(town.km, 1)} km` : "", t ? meta(t, false) : ""]).filter(Boolean).join(" · ");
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
        <small>PK ${fmt(t.pkIni, 2)} – ${fmt(t.pkFin, 2)} · ${nw(esc(title(t.origen)))} → ${nw(esc(title(t.final)))}</small></div>
      <span class="km">${fmt(t.km, 2)} km</span></div>`;
  }).join("");

  const nameHasEnds = [r.startTown, r.endTown].every((t) => fold(r.name).includes(fold(t.name.split(" / ")[0])));
  const end = (t, label, pk, origen) => t.km > 2 || isLimit(origen)
    ? `<div class="end"><span>${label} · PK ${pkText(pk)}</span><b>${nw(esc(endPlace(origen)))}</b><small>cerca de ${esc(t.name)}</small></div>`
    : `<div class="end"><span>${label} · PK ${pkText(pk)}</span><b>${esc(t.name)}</b>${t.km >= 0.5 ? `<small>centro a ${fmt(t.km, 1)} km</small>` : ""}</div>`;
  const imd = r.imd;
  const pct = (v) => (100 * v) / imd.max;
  const kpis = [`<div class="kpi"><b>${fmt(r.km, 1)} <small>km</small></b><span>Longitud en Navarra</span></div>`];
  if (r.towns.length) {
    kpis.push(inN ? `<div class="kpi"><b>${inN}</b><span>${plural(inN, "Localidad atravesada", "Localidades atravesadas")}</span></div>`
      : `<div class="kpi"><b>${nearN}</b><span>${plural(nearN, "Localidad cerca", "Localidades cerca")} de la carretera</span></div>`);
  }
  if (imd) kpis.push(`<div class="kpi"><b>${fmt(imd.avg)}</b><span>Vehículos al día (${abbr("IMD")})</span></div>`);

  return `
    <header class="d-head">
      <button class="sheet-handle" data-act="sheet" aria-expanded="false" aria-label="Ampliar ficha"></button>
      <div class="d-top"><button class="list-btn" data-act="list" aria-label="Volver a la lista sin cerrar la carretera"><span data-icon="list"></span>Lista</button>${shield(r)}
        <div class="d-actions">
          <button class="icon-btn" data-act="prev" aria-label="Carretera anterior" title="Carretera anterior (K)"><span data-icon="prev"></span></button>
          <button class="icon-btn" data-act="next" aria-label="Carretera siguiente" title="Carretera siguiente (J)"><span data-icon="next"></span></button>
          <button class="icon-btn" data-act="zoom" aria-label="Encuadrar la carretera en el mapa" title="Encuadrar en el mapa"><span data-icon="crosshair"></span></button>
          <button class="icon-btn" data-act="copy" aria-label="Copiar enlace a esta carretera" title="Copiar enlace"><span data-icon="link"></span></button>
          <button class="icon-btn" data-act="close" aria-label="Cerrar ficha" title="Cerrar (Esc)"><span data-icon="x"></span></button>
        </div>
      </div>
      <h2 id="d-title" tabindex="-1">${nw(esc(title(r.name)))}</h2>
    </header>
    <div class="d-body">
      <span class="pill"><i></i>${classes}</span>
      <div class="d-ends${same ? " solo" : ""}">${same
        ? `<div class="end"><span>Inicio y fin · PK ${pkText(first.pkIni)} – ${pkText(last.pkFin)}</span><b>${esc(r.startTown.name)}</b></div>`
        : `${end(r.startTown, "Inicio", first.pkIni, first.origen)}<span class="arrow">${icon("arrow")}</span>${end(r.endTown, "Fin", last.pkFin, last.final)}`}</div>
      ${nameHasEnds || same || !routeEnds(r) ? "" : `<p class="note">Inicio y fin son las localidades más cercanas a los PK oficiales en Navarra; el nombre recoge el itinerario completo.</p>`}
      <div class="kpis">${kpis.join("")}</div>
      <div class="sub-pk">${abbr("PK")} ${pkText(first.pkIni)} ${icon("arrow")} ${pkText(last.pkFin)}</div>
      ${r.inCatalog ? "" : `<p class="note warn">Carretera del Estado, no incluida en el catálogo foral de Navarra. Datos de IDENA.</p>`}

      <h3 class="sec-h">Recorrido <em>${[travN && `${travN} ${plural(travN, "travesía", "travesías")}`, nearN && `${nearN} cerca`].filter(Boolean).join(" · ")}</em></h3>
      <div class="legend-line">${kinds}<span class="hint">Toca una localidad para verla en el mapa</span></div>
      <ol class="timeline">
        ${endRow(r.startTown, si, first.pkIni, "Inicio", first.origen)}
        ${stops}
        ${same ? "" : endRow(r.endTown, ei, last.pkFin, "Fin", last.final)}
      </ol>

      ${r.tramos.length > 1 ? `<h3 class="sec-h">Tramos <em>${r.tramos.length}</em></h3>${tramos}
        <p class="note">Los saltos entre tramos son trozos fuera de Navarra o compartidos con otra carretera.</p>` : ""}
      ${links ? `<h3 class="sec-h">Conecta con</h3><div class="chips">${links}</div>` : ""}

      ${imd ? `<h3 class="sec-h">Tráfico <em>${abbr("IMD")} ${imd.year} · ${imd.stations} ${plural(imd.stations, "tramo de aforo", "tramos de aforo")}</em></h3>
        <div class="traffic">
          <div class="range" aria-hidden="true"><span class="fill" style="left:${pct(imd.min)}%;right:0"></span><span class="avg" style="left:${pct(imd.avg)}%"></span></div>
          <div class="range-l"><span>mín. ${fmt(imd.min)}</span><span>media ${fmt(imd.avg)} vehículos al día</span><span>máx. ${fmt(imd.max)}</span></div>
          <div class="split" aria-hidden="true"><span style="width:${imd.heavyPct}%"></span></div>
          <div class="range-l"><span>${fmt(imd.heavyPct, 1)} % vehículos pesados</span></div>
          <p class="note">Tramo con más tráfico: ${nw(esc(imd.busiest))}</p>
        </div>` : ""}
      <p class="sources">Fuentes: ${sources.map(esc).join(" · ")}</p>
    </div>`;
}
details.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  const r = byRef[selectedRef];
  if (act === "close") return select(null);
  if (act === "list") {
    // back to the list; the road stays lit and opens again from its row
    details.classList.remove("in");
    details.hidden = true;
    document.body.classList.remove("has-details");
    panel.inert = false;
    return (document.getElementById(`row-${selectedRef}`) || search).focus();
  }
  if (act === "sheet") return cardSheet.tap();
  if (act === "prev" || act === "next") return step(act === "next" ? 1 : -1);
  if (act === "zoom") return zoomToRoad(r);
  if (act === "copy") return navigator.clipboard?.writeText(location.href).then(() => showToast("Enlace copiado"), () => showToast("No se pudo copiar el enlace"));
  const chip = e.target.closest("[data-ref]");
  if (chip) return select(chip.dataset.ref);
  const town = e.target.closest("[data-town]");
  const t = town && r.towns[town.dataset.town];
  const ll = t ? [t.lat, t.lon] : e.target.closest("[data-ll]")?.dataset.ll.split(",").map(Number);
  if (!ll) return;
  if (mobile() && cardSheet.px() > innerHeight * 0.6) cardSheet.set(innerHeight * 0.5);
  viewTo(ll, 14);
});

// ---------- Exam: find a road, name the lit road, which road joins two towns ----------
const examEl = document.getElementById("exam");
const examBtn = document.getElementById("exam-btn");
const ROUND = 10;
// Roads missed in earlier rounds come first in the next ones, until answered right.
const missed = new Set((() => { try { return JSON.parse(localStorage.getItem("missed")) || []; } catch { return []; } })().filter((ref) => byRef[ref]));
const saveMissed = () => localStorage.setItem("missed", JSON.stringify([...missed]));
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// The two ends of the official route name ("Estella-Lizarra - Tafalla - Sangüesa / Zangoza") as [{text, out}], Navarra end
// first; null when a question about it would mislead: accesses and ring roads, or a Navarra town the road never reaches
// (N-113 "Pamplona - Madrid" is a stub near Tudela). out = outside Navarra ("Logroño", "el límite con Zaragoza").
const placeKey = (s) => fold(s.split(" / ")[0]).replace(/[-\s]+/g, " ");
const townsByKey = new Map();
for (const t of towns) townsByKey.set(placeKey(t[0]), [...(townsByKey.get(placeKey(t[0])) || []), t]);
const kmApart = (lat1, lon1, lat2, lon2) => Math.hypot((lat1 - lat2) * 110.6, (lon1 - lon2) * 81.8);
const isLimit = (s) => /^(Límite|Frontera)/.test(title(s));
function routeEnds(r) {
  if (/^(acceso|ronda|variante|ramal)\b/i.test(r.name.trim())) return null;
  const parts = title(r.name).split(/\s+-\s+/).map((x) => x.replace(/\s*\(.*?\)/g, "").trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const onRoad = new Set([...r.towns.map((t) => t.name), r.startTown.name, r.endTown.name].map(placeKey));
  const tips = [r.pks[0], r.pks[r.pks.length - 1]].filter(Boolean);
  // a place counts if the road reaches it (or ends within 12 km of it: N-121 starts at Noáin, not in Pamplona); an unknown place only when the catalogue ends at a limit
  const end = (x, catEnd) => {
    const lim = x.match(/^Límite con (.+)/);
    if (lim) return { text: `el límite con ${lim[1]}`, out: true };
    const k = placeKey(x);
    if (onRoad.has(k) || (townsByKey.get(k) || []).some(([, la, lo]) => tips.some(([, a, b]) => kmApart(la, lo, a, b) <= 12))) return { text: x, out: false };
    return isLimit(catEnd) && !townsByKey.has(k) ? { text: x, out: true } : null;
  };
  const a = end(parts[0], r.tramos[0].origen), b = end(parts[parts.length - 1], r.tramos[r.tramos.length - 1].final);
  if (!a || !b || a.text === b.text || (a.out && b.out) || [a, b].some((e) => /^[A-Z]{1,2}-\d/.test(e.text))) return null;
  return a.out ? [b, a] : [a, b];
}
// "une A y B" / "va de A hacia Logroño" / "va de A hasta el límite con Zaragoza"
function joinText(r, html = true) {
  const [a, b] = routeEnds(r), w = (e) => (html ? `<b>${esc(e.text)}</b>` : e.text);
  return b.out ? `va de ${w(a)} ${b.text.startsWith("el límite") ? "hasta" : "hacia"} ${w(b)}` : `une ${w(a)} y ${w(b)}`;
}
const pairKey = (r) => routeEnds(r)?.map((e) => e.text).sort().join("|");
console.assert(routeEnds(byRef["NA-132"])?.[0].text === "Estella-Lizarra" && !routeEnds(byRef["AP-15"]) && !routeEnds(byRef["PA-34"])
  && !routeEnds(byRef["N-113"]) && routeEnds(byRef["NA-128"])?.[1].text === "el límite con Zaragoza"
  && title("LODOSA - EL VILLAR") === "Lodosa - El Villar", "routeEnds", routeEnds(byRef["NA-132"]));
const neutral = (r) => `<span class="shield neutral">${r.ref}</span>`; // no type colour until answered
function makeQuestion(r, distract) {
  // "find" needs a road you can hit at whole-Navarra zoom: none under 3 km (PA-35 is 260 m)
  const kinds = r.km >= 3 ? ["find", "name"] : ["name"];
  if (routeEnds(r)) kinds.push("join");
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  // distractors: same type first (harder), never another road joining the same two towns
  const others = shuffle(distract).filter((x) => x !== r && (kind !== "join" || pairKey(x) !== pairKey(r)))
    .sort((a, b) => (b.cls === r.cls) - (a.cls === r.cls));
  const options = shuffle([r.ref, ...others.slice(0, 3).map((x) => x.ref)]);
  console.assert(options.includes(r.ref) && new Set(options).size === options.length, "exam options", options);
  return { kind, ref: r.ref, options };
}
function examStart(only) {
  const visible = roads.filter((r) => !hiddenCls.has(r.cls));
  const pool = only ? only.map((ref) => byRef[ref]) : visible;
  if (!pool.length) return showToast("Activa al menos un tipo de carretera para el examen");
  select(null, { focus: false });
  // a clean map: no open road, hover, search rings or numbered candidates left from before (the search would light towns)
  hoverRef = null;
  search.value = "";
  searchHits = null;
  clearTimeout(srTimer); // nor announce the old search's count over the first question
  searchLayer.clearLayers();
  candLayer.clearLayers();
  const n = only ? Math.min(pool.length, ROUND) : ROUND;
  const prior = shuffle(pool.filter((r) => missed.has(r.ref)));
  let picks = [...prior, ...shuffle(pool.filter((r) => !missed.has(r.ref)))];
  while (picks.length < n) picks.push(...shuffle(pool));
  const distract = visible.length >= 4 ? visible : roads;
  exam = { qs: picks.slice(0, n).map((r) => makeQuestion(r, distract)), n, i: 0, score: 0, done: false, log: [], armed: 0, pool: pool.length };
  document.body.classList.add("exam");
  document.body.classList.remove("exam-done");
  examEl.hidden = false;
  refreshLabels();
  examShow();
}
function examEnd() {
  if (exam?.finished && selectedRef) select(null, { focus: false });
  exam = null;
  saveExam();
  candLayer.clearLayers();
  selectedRef = null;
  hoverRef = null;
  document.body.classList.remove("exam", "exam-done");
  examEl.hidden = true;
  if (mobile()) listSheet.set(innerHeight * 0.46);
  renderList();
  refreshLabels();
  fitTo(navBounds, { ...pad(false) });
  examBtn.focus();
}
// Fit the asked road; short roads zoom in further. With context, also the nearest town of 1,500+ people, so a lone
// line is not floating in an empty map.
function examFit(refs, context = false) {
  const b = L.latLngBounds([]);
  refs.forEach((ref) => b.extend(byRef[ref].layer.getBounds()));
  if (context) {
    const c = b.getCenter();
    const near = towns.filter((t) => t[3] >= 1500).reduce((a, t) => (kmApart(t[1], t[2], c.lat, c.lng) < kmApart(a[1], a[2], c.lat, c.lng) ? t : a));
    b.extend([near[1], near[2]]);
  }
  const km = Math.min(...refs.map((ref) => byRef[ref].km));
  fitTo(b, { ...pad(false), maxZoom: km < 2 ? 14 : km < 10 ? 12 : 11 });
}
// Keyboard fallback for "find": the 4 options get numbers on the map; 1–4 marks one, Intro confirms.
const candLayer = L.layerGroup().addTo(map);
function showCands(q) {
  if (candLayer.getLayers().length) return;
  q.options.forEach((ref, i) => {
    const r = byRef[ref], ll = r.labels[0];
    L.marker(ll, { pane: "shields", interactive: false, keyboard: false,
      icon: L.divIcon({ className: "cand-num", html: `<span>${i + 1}</span>`, iconSize: [0, 0] }) }).addTo(candLayer);
  });
}
let lastInput = "pointer";
addEventListener("keydown", () => (lastInput = "key"), true);
addEventListener("pointerdown", () => (lastInput = "pointer"), true);
// A round survives a reload or a phone switching apps (sessionStorage: this tab only).
const saveExam = () => { try { exam ? sessionStorage.setItem("exam", JSON.stringify(exam)) : sessionStorage.removeItem("exam"); } catch {} };
function examShow() {
  const q = exam.qs[exam.i], r = byRef[q.ref];
  exam.done = false;
  exam.cand = null;
  candLayer.clearLayers();
  selectedRef = q.kind === "name" ? q.ref : null;
  hoverRef = null;
  applyStyles();
  const prompt = q.kind === "find" ? `Encuentra en el mapa la ${neutral(r)}`
    : q.kind === "name" ? "¿Qué carretera está resaltada en el mapa?"
    : `¿Qué carretera ${joinText(r)}?`;
  const opts = q.options.map((ref, i) => `<button class="exam-opt" data-pick="${ref}"><span class="key" aria-hidden="true">${i + 1}</span>${neutral(byRef[ref])}</button>`).join("");
  examEl.innerHTML = `
    <div class="exam-top"><span>Pregunta ${exam.i + 1} de ${exam.n}</span><span class="exam-score-now">${exam.score} ${plural(exam.score, "acierto", "aciertos")}</span>
      <button class="text-btn" data-act="quit">Salir</button></div>
    <div class="exam-bar" aria-hidden="true"><span style="width:${(100 * exam.i) / exam.n}%"></span></div>
    <h2 class="exam-q" tabindex="-1">${prompt}</h2>
    ${q.kind === "find" ? `<p class="exam-hint">Haz clic o toca la carretera en el mapa.<span class="sr-only"> Con teclado: pulsa del 1 al 4 para marcar una de las carreteras numeradas en el mapa e Intro para confirmar.</span></p>` : `<div class="exam-opts">${opts}</div>`}
    <div class="exam-fb" role="status"></div>
    <button class="exam-next" data-act="confirm" hidden>Confirmar</button>
    <button class="exam-next" data-act="next" hidden>${exam.i + 1 < exam.n ? "Siguiente pregunta" : "Ver resultado"}</button>`;
  if (q.kind === "find" && lastInput === "key") showCands(q);
  fitExamSheet(true); // size the sheet first: the map fit pads by its height
  if (q.kind === "name") examFit([q.ref], true);
  else fitTo(navBounds, { ...pad(false) });
  examEl.querySelector(".exam-q").focus({ preventScroll: true });
  saveExam();
}
// Phone: the exam sheet opens at 55% (room for the question, the options and Confirmar) and grows only when the
// answer feedback needs more, so "Siguiente pregunta" is always in view; it never shrinks mid-question.
function fitExamSheet(fresh = false) {
  if (!mobile()) return;
  // .exam stretches to fill the panel, so measure its last visible child, not its own height
  const last = [...examEl.children].filter((c) => !c.hidden).pop();
  const need = last.getBoundingClientRect().bottom + examEl.scrollTop - panel.getBoundingClientRect().top + 22;
  listSheet.set(Math.max(fresh ? innerHeight * 0.55 : listSheet.px(), need));
}
// "find": a click (or 1–4) only marks a road; Confirmar (or Intro) answers, so a slip on a crowded junction is not final.
function examMark(ref) {
  if (!exam || exam.done || exam.finished) return;
  exam.cand = ref;
  selectedRef = ref;
  applyStyles();
  const b = examEl.querySelector('[data-act="confirm"]');
  b.hidden = false;
  examEl.querySelector(".exam-fb").textContent = "Carretera marcada. Toca otra para cambiarla.";
  fitExamSheet();
}
// Map clicks only answer "find" questions; elsewhere they would score the highlighted road for free.
function examMapClick(ref) {
  const q = exam.qs[exam.i];
  if (exam.finished || exam.done) return;
  if (q.kind === "find") examMark(ref);
  else showToast("Elige una de las opciones");
}
function examPick(ref) {
  if (!exam || exam.done || exam.finished) return;
  const q = exam.qs[exam.i], r = byRef[q.ref], ok = ref === q.ref;
  exam.done = true;
  exam.cand = null;
  candLayer.clearLayers();
  examEl.querySelector('[data-act="confirm"]').hidden = true;
  exam.log.push({ ...q, pick: ref, ok });
  if (ok) { exam.score++; missed.delete(q.ref); } else missed.add(q.ref);
  saveMissed();
  // the feedback rows below take the options' place: same ✕/✓ and badges, plus the names
  const opts = examEl.querySelector(".exam-opts");
  if (opts) opts.hidden = true;
  examEl.querySelector(".exam-q .shield.neutral")?.classList.replace("neutral", r.cls);
  const fb = examEl.querySelector(".exam-fb");
  fb.className = `exam-fb ${ok ? "ok" : "ko"}`;
  // no verdict text: the pick (✕) above the right road (✓), each with its badge and full name, says it.
  // After a miss both rows are toggle buttons: the one pressed is the road drawn on the map (the right one first).
  const miss = !ok && byRef[ref];
  const row = (x, good, label) => {
    const inner = `<span class="mark">${icon(good ? "check" : "x")}</span>${shield(x)}`
      + `<span class="nm"><span class="sr-only">${label}: </span>${nw(esc(title(x.name)))}</span>`;
    return miss
      ? `<button class="fb-road ${good ? "ok" : "ko"}" data-act="show" data-ref="${x.ref}" aria-pressed="${good}" title="Ver en el mapa">${inner}${icon("crosshair")}</button>`
      : `<div class="fb-road ok">${inner}</div>`;
  };
  fb.innerHTML = `<span class="sr-only">${ok ? "Correcto." : "Incorrecto."}</span>`
    + `<div class="fb-roads"${miss ? ` role="group" aria-label="Ver en el mapa"` : ""}>`
    + (miss ? row(byRef[ref], false, "Tu respuesta") : "") + row(r, true, "Respuesta correcta") + "</div>";
  examEl.querySelector(".exam-score-now").textContent = `${exam.score} ${plural(exam.score, "acierto", "aciertos")}`;
  // one road on the map at a time: the answer first; after a miss the two rows switch between it and the pick
  selectedRef = q.ref;
  hoverRef = null;
  applyStyles();
  const next = examEl.querySelector('[data-act="next"]');
  next.hidden = false;
  next.focus({ preventScroll: true });
  fitExamSheet();
  examFit([q.ref]);
  saveExam();
}
const examWhat = (l) => (l.kind === "find" ? "Encontrarla en el mapa" : l.kind === "name" ? "Reconocerla en el mapa"
  : (([w, ...rest]) => w.toUpperCase() + rest.join(""))(joinText(byRef[l.ref], false)));
// One answer of the log: the whole row opens the road's card; a miss also shows what was picked.
const reviewRow = (l) => {
  const r = byRef[l.ref], pick = byRef[l.pick];
  return `<li><button class="rv-row ${l.ok ? "ok" : "ko"}" data-ref="${r.ref}"><span class="mark">${icon(l.ok ? "check" : "x")}</span>${shield(r)}`
    + `<span class="rv-txt"><span class="sr-only">${l.ok ? "Acierto" : "Fallo"}: </span><span class="rv-name">${nw(esc(title(r.name)))}</span>`
    + `<span class="rv-meta">${esc(examWhat(l))}${!l.ok && pick ? ` · <span class="nw">elegiste ${shield(pick)}</span>` : ""}</span></span>${icon("next")}</button></li>`;
};
function examResult() {
  exam.finished = true;
  document.body.classList.add("exam-done");
  candLayer.clearLayers();
  selectedRef = null;
  hoverRef = null;
  const miss = exam.log.filter((l) => !l.ok), hits = exam.log.filter((l) => l.ok);
  applyStyles(); // a plain map: the log below names the misses, the map does not light them
  if (mobile()) listSheet.set(innerHeight * 0.6);
  fitTo(navBounds, { ...pad(false) });
  const pct = exam.score / exam.n;
  examEl.innerHTML = `
    <div class="exam-top"><span>Resultado</span><span></span><button class="text-btn" data-act="quit">Salir</button></div>
    <div class="exam-score"><b>${exam.score}</b><span>de ${exam.n}</span></div>
    <h2 class="exam-q" tabindex="-1">${pct === 1 ? "Ronda perfecta." : pct >= 0.7 ? "Muy bien, te las sabes." : pct >= 0.4 ? "Vas bien; repasa las que fallaste." : "Toca repasar las que fallaste."}</h2>
    ${[["Falladas", miss], ["Acertadas", hits]].filter(([, ls]) => ls.length).map(([h, ls]) => `<h3 class="sec-h">${h} <em>${ls.length}</em></h3>
      <ul class="exam-review">${ls.map(reviewRow).join("")}</ul>`).join("")}
    <p class="exam-hint">${miss.length ? "Las falladas saldrán antes en las próximas rondas. " : ""}Toca una para ver su ficha.</p>
    ${miss.length ? `<button class="exam-next" data-act="retry">Repetir ${miss.length === 1 ? "la fallada" : `las ${miss.length} falladas`}</button>` : ""}
    <button class="exam-next${miss.length ? " secondary" : ""}" data-act="again">Otra ronda</button>`;
  paintIcons(examEl);
  refreshLabels();
  examEl.querySelector(".exam-q").focus({ preventScroll: true });
  saveExam();
}
examBtn.addEventListener("click", () => examStart());
examEl.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (act === "quit") return examEnd();
  if (act === "again") return examStart();
  if (act === "retry") return examStart([...new Set(exam.log.filter((l) => !l.ok).map((l) => l.ref))]);
  if (act === "next") { exam.i++; return exam.i < exam.n ? examShow() : examResult(); }
  if (act === "confirm") return exam.cand && examPick(exam.cand);
  if (act === "show") { // one road on the map at a time: the row pressed
    const ref = e.target.closest("[data-act]").dataset.ref;
    examEl.querySelectorAll('[data-act="show"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.ref === ref));
    selectedRef = ref;
    applyStyles();
    return examFit([ref]);
  }
  const pick = e.target.closest("[data-pick]");
  if (pick) return examPick(pick.dataset.pick);
  const review = e.target.closest(".exam-review [data-ref]");
  if (review) select(review.dataset.ref); // the card opens over the result; closing it comes back here
});

let userMoved = false, refit;
map.on("dragstart", () => (userMoved = true));
map.getContainer().addEventListener("wheel", () => (userMoved = true), { passive: true });
addEventListener("resize", () => {
  for (const [s, el] of [[listSheet, panel], [cardSheet, details]]) if (!mobile()) el.style.height = ""; else if (s.h) s.set(s.h);
  panel.inert = document.body.classList.contains("has-details") && narrow();
  clearTimeout(refit);
  refit = setTimeout(() => !userMoved && !selectedRef && !exam && map.fitBounds(navBounds, pad(false)), 200);
});

applyTheme();
renderList();
refreshLabels();
try {
  const saved = JSON.parse(sessionStorage.getItem("exam"));
  if (saved?.qs?.length) {
    exam = saved;
    document.body.classList.add("exam");
    examEl.hidden = false;
    if (exam.finished) examResult();
    else { if (exam.done) exam.i++; exam.i < exam.n ? examShow() : examResult(); }
  }
} catch { sessionStorage.removeItem("exam"); }
if (location.hash && (!exam || exam.finished)) select(decodeURIComponent(location.hash.slice(1)), { push: false, focus: false });
