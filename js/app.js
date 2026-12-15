(function () {
  const C = window.VRAC_CONFIG, S = window.VRAC_SCHEMA, M = window.VRAC_MODEL;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const DEMO = params.get("demo") === "1";
  const state = { D: null, ws: M.monday(M.todayDay()), page: "equipo", player: null, wPlayer: "", wVar: null, wellDay: null, line: "Todos", q: "", token: null, loadedAt: null };
  const charts = [];
  const AREA_COL = { medicina: "var(--me)", nutricion: "var(--nu)", prep_fisica: "var(--pf)", fisioterapia: "var(--fi)", readaptacion: "var(--re)", entrenadores: "var(--en)" };

  // ---------- DOM helper (todo el texto entra como textContent: nunca HTML de los datos) ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style") el.setAttribute("style", v);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    kids.flat(Infinity).forEach(c => { if (c === null || c === undefined || c === false) return; el.append(c instanceof Node ? c : document.createTextNode(String(c))); });
    return el;
  }
  const n1 = (v, d = 1) => v === null || v === undefined || isNaN(v) ? "—" : Number(v).toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (v, d = 1) => v === null || v === undefined ? "—" : n1(v * 100, d) + " %";
  const pill = (lvl, text) => h("span", { class: "pill " + lvl }, text);
  const objTxt = (mn, mx, d = 1) => mn !== null && mx !== null ? `${n1(mn, d)}–${n1(mx, d)}` : mx !== null ? `≤ ${n1(mx, d)}` : mn !== null ? `≥ ${n1(mn, d)}` : "";
  const age = b => b === null ? null : Math.floor((M.todayDay() - b) / 365.25);

  function banner(msg, err) { const b = $("banner"); if (!msg) { b.hidden = true; return; } b.hidden = false; b.className = "banner" + (err ? " err" : ""); b.textContent = msg; }
  function clearCharts() { while (charts.length) charts.pop().destroy(); }
  function chart(canvas, cfg) { const c = new Chart(canvas, cfg); charts.push(c); return c; }
  Chart.defaults.locale = "es-ES"; Chart.defaults.font.family = "Barlow, 'Segoe UI', Roboto, Arial, sans-serif"; Chart.defaults.font.size = 11; Chart.defaults.color = "#5f6673";

  // ---------- carga de datos ----------
  const WRANGES = ["Imp_wellness!A1:O4000", "Alias_wellness!A1:C120", "Imp_gps!A1:U6001", "Imp_antropometria!A1:BI450", "Imp_gps_sesiones!A1:E400", "Rivales!A1:C40"];
  function ranges(withW) { return ["Plantilla!A1:M61", "Agenda!A1:G500", ...S.areas.map(a => a.range), ...(withW ? WRANGES : [])]; }

  async function loadGoogle() {
    const get = withW => fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(C.SPREADSHEET_ID)}/values:batchGet?` +
      ranges(withW).map(r => "ranges=" + encodeURIComponent(r)).join("&") + "&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER",
      { headers: { Authorization: "Bearer " + state.token } });
    let res = await get(true), withW = true;
    if (res.status === 400) { res = await get(false); withW = false; } // el Sheet aún no tiene las pestañas de wellness/GPS
    if (res.status === 401) { state.token = null; throw new Error("La sesión ha caducado. Vuelve a iniciar sesión."); }
    if (res.status === 403) throw new Error("Tu cuenta de Google no tiene acceso al Sheet central. Pide al administrador que te lo comparta.");
    if (res.status === 404) throw new Error("No se encuentra el Sheet central: revisa SPREADSHEET_ID en config.js.");
    if (!res.ok) throw new Error("Error al leer Google Sheets (" + res.status + ").");
    const js = await res.json(); const vr = js.valueRanges.map(v => v.values || []);
    const raw = { plantilla: vr[0], agenda: vr[1], areas: {} };
    S.areas.forEach((a, i) => raw.areas[a.key] = vr[2 + i]);
    if (withW) { raw.wellness = vr[2 + S.areas.length]; raw.alias = vr[3 + S.areas.length]; raw.gps = vr[4 + S.areas.length]; raw.antro = vr[5 + S.areas.length]; raw.sesiones = vr[6 + S.areas.length]; raw.rivales = vr[7 + S.areas.length]; }
    return raw;
  }

  async function refresh() {
    try {
      banner(DEMO ? "Modo demostración · jugadores y datos ficticios" : "");
      const raw = DEMO ? window.VRAC_DEMO() : await loadGoogle();
      state.D = M.prepare(raw); state.loadedAt = new Date();
      if (!state.player || !state.D.players.some(p => p.name === state.player)) state.player = state.D.players[0] ? state.D.players[0].name : null;
      if (state.D.warnings.length && !DEMO) banner("Avisos de datos: " + state.D.warnings.join(" · "));
      $("dataInfo").textContent = `${state.D.players.length} jugadores · datos leídos a las ${state.loadedAt.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`;
      $("updInfo").textContent = `Datos actualizados: ${state.loadedAt.toLocaleDateString("es-ES")} ${state.loadedAt.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`;
      render();
    } catch (e) { banner(e.message, true); if (!state.token && !DEMO) setAuthUI(false); }
  }

  // ---------- autenticación Google (solo lectura) ----------
  let tokenClient = null;
  function setAuthUI(on) {
    $("authBtn").querySelector("span").textContent = on ? "Cerrar sesión" : "Iniciar sesión";
    $("refreshBtn").disabled = !on && !DEMO;
  }
  function loadGis() {
    return new Promise((ok, ko) => {
      if (window.google && google.accounts) return ok();
      const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = ok; s.onerror = () => ko(new Error("No se pudo cargar el inicio de sesión de Google.")); document.head.append(s);
    });
  }
  async function login() {
    if (!C.CLIENT_ID || !C.SPREADSHEET_ID) { banner("Falta configurar CLIENT_ID y SPREADSHEET_ID en js/config.js (ver README).", true); return; }
    try {
      await loadGis();
      tokenClient = tokenClient || google.accounts.oauth2.initTokenClient({
        client_id: C.CLIENT_ID, scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
        callback: r => { if (r.error) { banner("No se pudo iniciar sesión: " + r.error, true); return; } state.token = r.access_token; setAuthUI(true); refresh(); }
      });
      tokenClient.requestAccessToken({ prompt: "" });
    } catch (e) { banner(e.message, true); }
  }
  function logout() {
    if (state.token && window.google) google.accounts.oauth2.revoke(state.token, () => {});
    state.token = null; state.D = null; setAuthUI(false); clearCharts();
    $("app").replaceChildren(); location.reload();
  }

  // ---------- selector de semana ----------
  function buildWeeks() {
    const sel = $("weekSel"); sel.replaceChildren();
    const start = M.monday(M.toDay("27/07/2026")), end = M.monday(M.toDay("28/06/2027"));
    const cur = M.monday(M.todayDay());
    for (let d = start; d <= Math.max(end, cur); d += 7) {
      sel.append(h("option", { value: d, selected: d === state.ws }, `${M.fmt(d, "short")} – ${M.fmt(d + 6, "short")}${d === cur ? " (actual)" : ""}`));
    }
    sel.onchange = () => { state.ws = +sel.value; render(); };
  }

  // ---------- render ----------
  function render() {
    clearCharts();
    const app = $("app"); app.replaceChildren();
    document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("active", b.dataset.page === state.page));
    if (!state.D) return;
    ({ equipo: pageEquipo, jugador: pageJugador, wellness: pageWellness, carga: pageCarga, composicion: pageComposicion, calendario: pageCalendario })[state.page](app);
  }
  const statuses = () => state.D.players.map(p => ({ p, s: Object.assign(M.status(state.D, p, state.ws), { _p: p }) }));
  const filtered = list => list.filter(x => (state.line === "Todos" || x.p.line === state.line) && (!state.q || x.p.name.toLowerCase().includes(state.q.toLowerCase())));
  function toolbar() {
    const chips = ["Todos", "Delantero", "Tres cuartos"].map(l => h("button", { class: "chip" + (state.line === l ? " on" : ""), type: "button",
      onclick: () => { state.line = l; render(); } }, l === "Todos" ? "Todos" : l === "Delantero" ? "Delanteros" : "Tres cuartos"));
    const q = h("input", { type: "search", placeholder: "Buscar jugador", value: state.q, "aria-label": "Buscar jugador" });
    q.addEventListener("input", () => { state.q = q.value; const pos = q.selectionStart; render(); const nq = document.querySelector(".toolbar input"); if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); } });
    return h("div", { class: "toolbar" }, chips, q);
  }
  function goPlayer(name) { state.player = name; state.page = "jugador"; render(); window.scrollTo(0, 0); }
  function nextMatch(from) { return state.D.agenda.find(e => e.isMatch && e.day >= from); }
  function weekTitle() { return `Semana del ${M.fmt(state.ws)} al ${M.fmt(state.ws + 6)}`; }

  // ===== 1. EQUIPO =====
  function pageEquipo(app) {
    const all = statuses(), list = filtered(all);
    const cnt = st => all.filter(x => x.s.med.estado === st).length;
    const nm = nextMatch(Math.max(state.ws, M.todayDay()));
    app.append(h("h2", { class: "page-title" }, "Estado del equipo"), h("p", { class: "page-sub" }, weekTitle()));
    app.append(h("div", { class: "grid kpis" },
      kpi("g", "Aptos", cnt("Apto")), kpi("a", "Apto modificado", cnt("Apto modificado")), kpi("r", "No aptos", cnt("No apto")),
      kpi("n", "Sin evaluar", cnt("Sin evaluar")), kpi("p", "En readaptación", all.filter(x => x.s.read).length),
      state.D.hasWellness ? kpi("r", "Wellness en rojo", all.filter(x => M.lvlWf(x.s.wf) === "r").length,
        `${all.filter(x => x.s.wf && x.s.wf.noDisp.length).length} se declaran no disponibles`) : null,
      h("div", { class: "card kpi match" }, h("div", { class: "lab" }, "Próximo partido"),
        nm ? matchCrests(nm, 40) : null,
        h("div", { class: "val" }, nm ? nm.desc : "—"), h("div", { class: "sub" }, nm ? `${M.fmt(nm.day)}${nm.hour ? " · " + nm.hour : ""} · faltan ${nm.day - M.todayDay()} días` : ""))));
    app.append(toolbar());
    const maxLoad = Math.max(1, ...all.map(x => x.s.pf.load || 0));
    const grp = (t, n, col) => h("th", { class: "grp", colspan: n, style: `background:${col}` }, t);
    // columnas en orden: wellness · carga · fisioterapia · medicina · readaptación · nutrición · entrenadores
    const COLS = [
      ["ESTADO DEL JUGADOR", AREA_COL.medicina, [
        ["Estado", s => h("td", { title: s.med.fecha ? "Actualizado el " + M.fmt(s.med.fecha) : null },
          pill(M.lvlMed(s.med.estado), s.med.estado === "Apto modificado" ? "Modificado" : s.med.estado))],
        ["Adaptación", s => h("td", null, s.med.estado !== "Apto" && s.med.adapt && s.med.adapt !== "Sin restricciones" ? h("div", { class: "mini" }, s.med.adapt,
          s.med.retorno ? ` · vuelve ${M.fmt(s.med.retorno, "short")}` : "") : "")]]],
      ["WELLNESS", "#2e75b6", [
        ["Wellness", s => h("td", { class: "c" }, wfCell(s))]]],
      ["CARGA DE ENTRENAMIENTO", AREA_COL.prep_fisica, [
        ["m sesión anterior", s => { const l = s.gps.last; return h("td", { class: "num", title: l ? `${l.sesion || "Sesión"} · ${M.fmt(l._d)}` : null },
          l && l.dist !== null ? h("span", null, n1(l.dist, 0), h("div", { class: "mini" }, M.fmt(l._d, "short"))) : ""); }],
        ["m semana", s => h("td", { class: "num", title: s.gps.n ? `${s.gps.n} sesiones esta semana` : null }, s.gps.n ? n1(s.gps.dist, 0) : "")],
        ["HSR sesión anterior (m)", s => { const l = s.gps.last; return h("td", { class: "num" }, l && l.hsr !== null ? n1(l.hsr, 0) : ""); }],
        ["Contactos", s => h("td", { class: "num", title: "Impactos IMA del GPS en la semana" }, s.gps.n && s.gps.ima !== null ? n1(s.gps.ima, 0) : "")],
        ["Vmáx (km/h)", s => h("td", { class: "num" }, s.gps.vmax !== null ? n1(s.gps.vmax) : "")],
        ["ACWR", s => h("td", { class: "c" }, s.pf.acwr === null ? "—" : pill(M.lvlAcwr(s.pf.acwr), n1(s.pf.acwr, 2)))]]],
      ["READAPTACIÓN", AREA_COL.readaptacion, [
        ["Fase", s => h("td", { title: s.read ? [s.read.lesion, s.read.alta ? "alta prevista " + M.fmt(s.read.alta) : ""].filter(Boolean).join(" · ") : null },
          s.read ? h("span", null, pill("p", s.read.fase || "En readaptación"), s.read.lesion ? h("div", { class: "mini" }, s.read.lesion) : null) : "")],
        ["Prevención", s => h("td", null, s.prev ? h("div", { class: "mini", title: "Desde " + M.fmt(s.prev.fecha) }, s.prev.txt) : "")]]],
      ["COMPOSICIÓN CORPORAL", AREA_COL.nutricion, [
        ["Fecha medición", s => h("td", { class: "num" }, s.nut.fecha === null || s.nut.fecha === undefined ? "—" : M.fmt(s.nut.fecha, "short"))],
        ["Peso", s => h("td", { class: "num" }, s.nut.peso === null ? "—" : n1(s.nut.peso))],
        ["Δ peso", s => h("td", { class: "num " + (s.nut.delta > 0 ? "delta-up" : s.nut.delta < 0 ? "delta-down" : "") }, s.nut.delta === null ? "" : (s.nut.delta > 0 ? "+" : "") + n1(s.nut.delta))],
        ["% grasa", s => h("td", { class: "c" }, s.nut.grasa === null ? "—" : pill(M.lvlDev(s.nut.devGrasa), n1(s.nut.grasa)))],
        ["IMO", s => h("td", { class: "c" }, s.nut.imo === null ? "—" : pill(M.lvlDev(s.nut.devImo), n1(s.nut.imo, 2)))],
        ["Pérdida partido", s => h("td", { class: "c" }, s.nut.perdida === null ? "" : pill(M.lvlLoss(s.nut.perdida), pct(s.nut.perdida)))]]],
      ["ENTRENADORES", AREA_COL.entrenadores, [
        ["Min", s => h("td", { class: "num" }, s.coach.min === null ? "" : n1(s.coach.min, 0))],
        ["Rend.", s => h("td", { class: "num" }, s.coach.rend === null ? "" : n1(s.coach.rend))],
        ["Comentario", s => h("td", null, h("div", { class: "mini" }, s.coach.comment))]]]];
    const ncols = COLS.reduce((t, g) => t + g[2].length, 0);
    const thead = h("thead", null,
      h("tr", null, h("th", { class: "sticky" }), COLS.map(([t, col, cs]) => grp(t, cs.length, col))),
      h("tr", null, h("th", { class: "sticky" }, "Jugador"), COLS.flatMap(g => g[2].map(c => h("th", null, c[0])))));
    const tb = h("tbody");
    let lastPos = null;
    list.forEach(({ p, s }) => {
      if (p.pos !== lastPos) { tb.append(h("tr", { class: "sec" }, h("td", { class: "sticky" }, p.pos || "Sin posición"), h("td", { colspan: ncols }))); lastPos = p.pos; }
      tb.append(h("tr", { class: "p" }, h("td", { class: "sticky" }, pname(p)),
        COLS.flatMap(g => g[2].map(c => c[1](s)))));
    });
    if (!list.length) tb.append(h("tr", null, h("td", { colspan: ncols + 1, class: "empty" }, "No hay jugadores con este filtro.")));
    app.append(h("div", { class: "tablewrap" }, h("table", { class: "t" }, thead, tb)));
    app.append(h("p", { class: "muted small" }, "Semáforos: % grasa e IMO frente al objetivo de cada jugador (verde ≤1 % de desviación, ámbar 1-5 %, rojo >5 %). ACWR: carga de los últimos 7 días / media semanal de los 28 anteriores (verde 0,8-1,3, rojo >1,5); es solo una referencia de cómo varía la carga, no predice lesiones. Wellness: índice 0-100 del formulario (100 = mejor estado); se compara con la media del propio jugador en los 28 días previos (rojo ≤ -1 DE, ámbar ≤ -0,5 DE) y, si aún no hay suficientes respuestas, con valores absolutos (verde ≥70, rojo <50). Pérdida de peso en partido: verde ≤1 %, rojo >2 %."));
  }
  const initials = name => name.split(" ").filter(Boolean).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  function avatar(p, size = 26) {
    const el = h("span", { class: "av", style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px` }, initials(p.name));
    if (p.foto) { const img = h("img", { src: p.foto, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }); img.onerror = () => img.remove(); el.append(img); }
    return el;
  }
  // escudo de un equipo (o sus iniciales si aún no hay imagen)
  function crest(t, size = 22) {
    const el = h("span", { class: "crest-i", title: t.name, style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.36)}px` },
      t.name.split(" ").filter(w => /^[A-ZÁÉÍÓÚ]/.test(w)).map(w => w[0]).slice(0, 2).join("") || t.name.slice(0, 2));
    if (t.crest) { const img = h("img", { src: t.crest, alt: t.name, loading: "lazy", referrerpolicy: "no-referrer" }); img.onerror = () => img.remove(); el.append(img); }
    return el;
  }
  const matchCrests = (e, size) => e.teams && e.teams.length ? h("span", { class: "mcrests" }, ...e.teams.slice(0, 2).flatMap((t, i) => i ? [h("span", { class: "vs" }, "vs"), crest(t, size)] : [crest(t, size)])) : null;
  const pname = (p, extra) => h("a", { class: "plink", href: "#", onclick: e => { e.preventDefault(); goPlayer(p.name); } }, avatar(p), h("span", null, p.name), extra || null);
  // ventana flotante con el pentágono del último wellness del jugador (al pasar el ratón)
  let popEl = null, popChart = null;
  function radarPop(anchor, s, toggle) {
    if (popChart) { popChart.destroy(); popChart = null; } if (popEl) { popEl.remove(); popEl = null; }
    if (!anchor || !s || !s._p) return;
    const D = state.D, W = C.WELLNESS, b = D.byPlayer[s._p.name], we = Math.min(state.ws + 6, M.todayDay());
    const r = M.last(b.wellness, x => x._d <= we && x._d >= state.ws - 7); if (!r) return;
    const prev = b.wellness.filter(x => x._d < r._d && x._d >= r._d - 28);
    const mean = W.ITEMS.map(it => { const v = prev.map(x => x[it.key]).filter(x => x !== null && x !== "" && !isNaN(x)).map(Number); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; });
    const cv = h("canvas");
    popEl = h("div", { class: "radarpop" }, h("div", { class: "rp-h" }, h("strong", null, s._p.name), h("span", { class: "muted small" }, ` · ${M.DAYS[M.weekday(r._d)]} ${M.fmt(r._d)} · índice ${n1(r.score, 0)}`)),
      h("div", { style: "height:250px;width:320px" }, cv),
      h("div", { class: "muted small" }, `Escala 1-${W.ESCALA_MAX}, borde = ${W.ESCALA_MAX}. Discontinua: su media de 28 días.`));
    document.body.append(popEl);
    const R = anchor.getBoundingClientRect(), pw = 344, ph = popEl.offsetHeight;
    let x = R.right + 10, y = R.top + R.height / 2 - ph / 2;
    if (x + pw > innerWidth - 8) x = Math.max(8, R.left - pw - 10);
    y = Math.max(8, Math.min(y, innerHeight - ph - 8));
    popEl.style.left = x + scrollX + "px"; popEl.style.top = y + scrollY + "px";
    popChart = new Chart(cv, { type: "radar", data: { labels: W.ITEMS.map(it => `${it.short || it.label.split(" ")[0]} (${it.mejor === "alto" ? W.ESCALA_MAX : 1}=mejor)`), datasets: [
      { label: M.fmt(r._d, "short"), data: W.ITEMS.map(it => r[it.key] === null || r[it.key] === "" ? null : Number(r[it.key])), borderColor: "#0b3c8c", backgroundColor: "rgba(11,60,140,.22)", borderWidth: 2.2, pointRadius: 3 },
      { label: "Media 28 d", data: mean, borderColor: "#9a6b3f", backgroundColor: "rgba(0,0,0,0)", borderDash: [5, 4], borderWidth: 1.4, pointRadius: 0 }] },
      options: { animation: false, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { r: { min: 0, max: W.ESCALA_MAX, ticks: { display: false, stepSize: W.ESCALA_MAX > 5 ? 2 : 1 }, pointLabels: { font: { size: 10.5, weight: "600" }, color: "#1b1f27" }, grid: { color: "#e3e6e1" }, angleLines: { color: "#e3e6e1" } } } } });
  }
  document.addEventListener("click", () => radarPop(null));
  addEventListener("scroll", () => radarPop(null), true);
  function wfCell(s) {
    if (!s.wf) return s.pf.well === null ? "—" : pill(M.lvlWell(s.pf.well), n1(s.pf.well));
    const w = s.wf;
    if (!w.n) return h("span", { class: "muted small" }, "sin respuestas");
    const tip = `${w.n} respuesta${w.n > 1 ? "s" : ""}` + (w.base !== null ? ` · su media 28 d: ${n1(w.base, 0)}` : "") + (w.z !== null ? ` · z ${n1(w.z, 1)}` : "");
    return h("span", { title: state.page === "equipo" ? null : tip, class: state.page === "equipo" ? "wfhover" : null,
        onmouseenter: state.page === "equipo" ? e => radarPop(e.currentTarget, s) : null, onmouseleave: state.page === "equipo" ? () => radarPop(null) : null,
        onclick: state.page === "equipo" ? e => { e.stopPropagation(); radarPop(e.currentTarget, s, true); } : null }, pill(M.lvlWf(w), n1(w.score, 0)), w.z !== null && w.z <= C.THRESHOLDS.wellnessZ.amber ? h("span", { class: "mini" }, " ↓ vs su media") : null,
      w.noDisp.length ? h("div", null, pill("r", "No disponible" + (w.noDisp.length > 1 ? " ×" + w.noDisp.length : ""))) : null);
  }
  function kpi(lvl, lab, val, sub) { return h("div", { class: "card kpi " + lvl }, h("div", { class: "lab" }, lab), h("div", { class: "val" }, val), sub ? h("div", { class: "sub" }, sub) : null); }

  // ===== 2. JUGADOR =====
  function pageJugador(app) {
    const D = state.D, p = D.players.find(x => x.name === state.player);
    const sel = h("select", { "aria-label": "Jugador", onchange: e => { state.player = e.target.value; render(); } });
    let og = null, lp = null;
    D.players.forEach(x => { if (x.pos !== lp) { og = h("optgroup", { label: x.pos || "Sin posición" }); sel.append(og); lp = x.pos; } og.append(h("option", { value: x.name, selected: x.name === state.player }, x.name)); });
    app.append(h("div", { class: "toolbar" }, h("strong", null, "Jugador"), sel));
    if (!p) { app.append(h("p", { class: "empty" }, "No hay jugadores en la Plantilla.")); return; }
    const s = M.status(D, p, state.ws), b = D.byPlayer[p.name];
    const root = app;
    // bloques: cuadro de color suave con subcuadros dentro
    const block = (cls, title, sub) => { const body = h("div", { class: "blk-body" });
      root.append(h("section", { class: "blk " + cls }, h("div", { class: "blk-h" }, h("h2", null, title), sub ? h("span", { class: "muted small" }, sub) : null), body)); return body; };
    app.append(h("div", { class: "card", }, h("div", { class: "phead" },
      avatar(p, 64),
      h("div", { style: "flex:1;min-width:200px" }, h("div", { class: "pname" }, p.name),
        h("div", { class: "pmeta" }, [p.pos, p.line, age(p.birth) !== null ? age(p.birth) + " años" : "", p.height ? n1(p.height, 0) + " cm" : ""].filter(Boolean).join(" · "))),
      h("div", null, pill(M.lvlMed(s.med.estado), s.med.estado === "Apto modificado" ? "Modificado" : s.med.estado), s.med.estado !== "Apto" && s.med.adapt && s.med.adapt !== "Sin restricciones" ? h("div", { class: "mini", style: "margin-top:4px" }, s.med.adapt) : null,
        s.read ? h("div", { style: "margin-top:4px" }, pill("p", "Readaptación: " + s.read.fase)) : null))));
    const st = (lab, val, lvl, obj) => h("div", { class: "stat " + (lvl && lvl !== "n" ? lvl : "") }, h("div", { class: "lab" }, lab), h("div", { class: "val" }, val), obj ? h("div", { class: "obj" }, obj) : null);
    const n = s.nut, f = s.pf;
    const mol4 = b.prep_fisica.filter(r => r._d >= state.ws - 21 && r._d <= state.ws + 6 && M.str(r["Molestia"]) === "Sí").length;
    app = block("b-info", "Información semanal", weekTitle());
    app.append(h("div", { class: "card" }, h("div", { class: "stat-grid" },
      st("Peso (kg)", n1(n.peso), null, n.delta === null ? "" : `Δ ${(n.delta > 0 ? "+" : "") + n1(n.delta)} kg vs previa`),
      st("% grasa", n1(n.grasa), M.lvlDev(n.devGrasa), "Objetivo " + (objTxt(p.obj.fatMin, p.obj.fatMax, 0) || "—")),
      st("IMO", n1(n.imo, 2), M.lvlDev(n.devImo), "Objetivo " + (objTxt(p.obj.imoMin, p.obj.imoMax) || "—")),
      st("Σ8 pliegues (mm)", n1(n.s8), M.lvlDev(n.devS8), "Objetivo " + (objTxt(null, p.obj.s8Max, 0) || "—")),
      st("Masa muscular (kg)", n1(n.mm), null, n.fecha ? "Medición " + M.fmt(n.fecha) : ""),
      st("Carga semanal (UA)", f.load === null ? "—" : n1(f.load, 0), null, f.sessions + " sesiones"),
      st("ACWR", n1(f.acwr, 2), M.lvlAcwr(f.acwr), "Objetivo 0,8–1,3"),
      s.wf ? st("Wellness (0-100)", s.wf.n ? n1(s.wf.score, 0) : "—", M.lvlWf(s.wf), s.wf.base !== null ? `Su media 28 d: ${n1(s.wf.base, 0)} · ${s.wf.n} resp.` : `${s.wf.n} respuestas`)
           : st("Wellness medio", n1(f.well), M.lvlWell(f.well), "Escala 5–25"),
      s.wf ? st("Sueño (h/noche)", n1(s.wf.horas), s.wf.horas !== null && s.wf.horas < 7 ? "a" : null, "Media de la semana") : null,
      s.wf ? st("Peso matinal (kg)", n1(s.wf.peso), null, "Último dato del formulario") : null,
      s.wf && s.wf.noDisp.length ? st("No disponible", String(s.wf.noDisp.length), "r", s.wf.noDisp.map(r => r.why).filter(Boolean).join(", ") || "Sin motivo") : null,
      st("Molestias (4 sem.)", String(mol4), mol4 ? "a" : null, s.pf.zonas.join(", ")),
      st("Último CMJ (cm)", n1(M.num(f.cmj))),
      st("Minutos (semana)", s.coach.min === null ? "—" : n1(s.coach.min, 0), null, s.coach.rend === null ? "" : "Rendimiento " + n1(s.coach.rend)))));
    // gráficos
    const anth = b.nutricion.filter(r => M.num(r["% grasa"]) !== null || M.num(r["Masa muscular (kg)"]) !== null);
    const c1 = h("canvas"), c2 = h("canvas"), c3 = h("canvas");
    const compCards = h("div", { class: "grid two" },
      h("div", { class: "card" }, h("h3", null, "Peso y masa muscular"), anth.length ? h("div", { class: "chartbox" }, c1) : h("p", { class: "empty" }, "Sin mediciones.")),
      h("div", { class: "card" }, h("h3", null, "% grasa e IMO frente al objetivo"), anth.length ? h("div", { class: "chartbox" }, c2) : h("p", { class: "empty" }, "Sin mediciones.")));
    app = block("b-carga", "Carga de entrenamiento y wellness", "GPS, carga interna, respuestas del formulario y entrenadores");
    const cargaTop = h("div", { class: "grid two" }, h("div", { class: "card" }, h("h3", null, "Carga semanal (sRPE) y wellness · 8 semanas"), h("div", { class: "chartbox" }, c3)));
    app.append(cargaTop);
    if (anth.length) {
      const lab = anth.map(r => M.fmt(r._d, "short"));
      chart(c1, { type: "line", data: { labels: lab, datasets: [
        { label: "Peso (kg)", data: anth.map(r => M.num(r["Peso (kg)"])), borderColor: "#c55a11", backgroundColor: "#c55a11", tension: 0, spanGaps: true },
        { label: "Masa muscular (kg)", data: anth.map(r => M.num(r["Masa muscular (kg)"])), borderColor: "#548235", backgroundColor: "#548235", tension: 0, spanGaps: true }] },
        options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } } });
      const ds = [
        { label: "% grasa", data: anth.map(r => M.num(r["% grasa"])), borderColor: "#7f6000", backgroundColor: "#7f6000", yAxisID: "y", spanGaps: true },
        { label: "IMO", data: anth.map(r => M.num(r["IMO"])), borderColor: "#0b3c8c", backgroundColor: "#0b3c8c", yAxisID: "y1", spanGaps: true }];
      const flat = (v, lab, col, ax) => v === null ? null : { label: lab, data: anth.map(() => v), borderColor: col, borderDash: [5, 4], borderWidth: 1.2, pointRadius: 0, yAxisID: ax };
      [flat(p.obj.fatMax, "Máx. % grasa", "#b5a26a", "y"), flat(p.obj.imoMin, "IMO mín.", "#8fa6cf", "y1"), flat(p.obj.imoMax, "IMO máx.", "#8fa6cf", "y1")].forEach(x => x && ds.push(x));
      chart(c2, { type: "line", data: { labels: lab, datasets: ds }, options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom", labels: { boxWidth: 12 } } },
        scales: { y: { position: "left", title: { display: true, text: "% grasa" } }, y1: { position: "right", grid: { drawOnChartArea: false }, title: { display: true, text: "IMO" } } } } });
    }
    const weeks = [...Array(8)].map((_, i) => state.ws - 7 * (7 - i));
    const pf = b.prep_fisica;
    chart(c3, { data: { labels: weeks.map(w => M.fmt(w, "short")), datasets: [
      { type: "bar", label: "sRPE (UA)", data: weeks.map(w => M.weekLoad(pf, w)), backgroundColor: weeks.map(w => w === state.ws ? "#548235" : "#a9c79a"), yAxisID: "y" },
      D.hasWellness
        ? { type: "line", label: "Wellness (0-100)", data: weeks.map(w => { const x = b.wellness.filter(r => r._d >= w && r._d <= w + 6 && r.score !== null).map(r => r.score); return x.length ? x.reduce((a, c) => a + c, 0) / x.length : null; }),
            borderColor: "#2e75b6", backgroundColor: "#2e75b6", yAxisID: "y1", spanGaps: true }
        : { type: "line", label: "Wellness medio", data: weeks.map(w => { const x = pf.filter(r => r._d >= w && r._d <= w + 6).map(r => M.num(r["Wellness (5-25)"])).filter(v => v !== null); return x.length ? x.reduce((a, c) => a + c, 0) / x.length : null; }),
            borderColor: "#2e75b6", backgroundColor: "#2e75b6", yAxisID: "y1", spanGaps: true }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true, title: { display: true, text: "UA" } },
        y1: D.hasWellness ? { position: "right", min: 0, max: 100, grid: { drawOnChartArea: false } } : { position: "right", min: 5, max: 25, grid: { drawOnChartArea: false } } } } });
    // wellness diario del formulario
    if (D.hasWellness) {
      const W = C.WELLNESS, days = [...Array(56)].map((_, i) => Math.min(state.ws + 6, M.todayDay()) - 55 + i);
      const byDay = Object.fromEntries(b.wellness.map(r => [r._d, r]));
      const cw = h("canvas");
      const lastR = b.wellness.filter(r => r._d <= state.ws + 6).slice(-7).reverse();
      app.append(h("div", { class: "grid two", },
        h("div", { class: "card" }, h("h3", null, "Wellness diario · 8 semanas (formulario)"),
          b.wellness.length ? h("div", { class: "chartbox" }, cw) : h("p", { class: "empty" }, "Sin respuestas en el formulario.")),
        h("div", { class: "card" }, h("h3", null, "Últimas respuestas"),
          lastR.length ? h("div", { style: "overflow-x:auto" }, h("table", { class: "h" },
            h("thead", null, h("tr", null, ["Fecha", "Disp.", "Índice", ...W.ITEMS.map(it => it.label), "Horas", "Zona", "Comentario"].map(t => h("th", null, t)))),
            h("tbody", null, lastR.map(r => h("tr", null, h("td", null, M.fmt(r._d, "short")),
              h("td", null, /^no/i.test(r.avail) ? pill("r", "No") : r.avail),
              h("td", null, r.score === null ? "" : pill(r.score < C.THRESHOLDS.wellnessScore.red ? "r" : r.score < C.THRESHOLDS.wellnessScore.amber ? "a" : "g", n1(r.score, 0))),
              W.ITEMS.map(it => h("td", { class: "c" }, r[it.key] === null ? "" : String(r[it.key]))),
              h("td", { class: "c" }, r.horas === null ? "" : String(r.horas)), h("td", null, /^nada$/i.test(r.zona) ? "" : r.zona),
              h("td", null, h("div", { class: "mini" }, [r.why, r.com].filter(Boolean).join(" · ")))))))) : h("p", { class: "empty" }, "Sin respuestas."))));
      if (b.wellness.length) chart(cw, { type: "line", data: { labels: days.map(d => M.fmt(d, "short")), datasets: [
        { label: "Índice wellness", data: days.map(d => byDay[d] ? byDay[d].score : null), borderColor: "#2e75b6", backgroundColor: "#2e75b6", spanGaps: true, pointRadius: 2 },
        { label: "Su media (28 d previos)", data: days.map(() => s.wf && s.wf.base !== null ? s.wf.base : null), borderColor: "#9fb7d9", borderDash: [5, 4], pointRadius: 0, borderWidth: 1.2 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { min: 0, max: 100 }, x: { ticks: { maxTicksLimit: 10 } } } } });
      // ---- radares (pentágono): una variable por vértice, el máximo de la escala en el borde ----
      if (b.wellness.length) {
        const we = Math.min(state.ws + 6, M.todayDay());
        const resp = b.wellness.filter(r => r._d <= we);
        if (!resp.some(r => r._d === state.wellDay)) state.wellDay = resp.length ? resp[resp.length - 1]._d : null;
        const lab = W.ITEMS.map(it => `${it.short || it.label.split(" ")[0]} (${it.mejor === "alto" ? W.ESCALA_MAX : 1} = mejor)`);
        const meanOf = rs => W.ITEMS.map(it => { const v = rs.map(r => r[it.key]).filter(x => x !== null && x !== undefined && x !== "" && !isNaN(x)).map(Number); return v.length ? +(v.reduce((t, x) => t + x, 0) / v.length).toFixed(2) : null; });
        const dayR = resp.find(r => r._d === state.wellDay);
        const base = meanOf(b.wellness.filter(r => state.wellDay !== null && r._d < state.wellDay && r._d >= state.wellDay - 28));
        const thisW = meanOf(b.wellness.filter(r => r._d >= state.ws && r._d <= state.ws + 6)), prevW = meanOf(b.wellness.filter(r => r._d >= state.ws - 7 && r._d < state.ws));
        const nThis = b.wellness.filter(r => r._d >= state.ws && r._d <= state.ws + 6).length, nPrev = b.wellness.filter(r => r._d >= state.ws - 7 && r._d < state.ws).length;
        const dsel = h("select", { "aria-label": "Día", style: "font-family:Barlow,sans-serif;font-size:13px;font-weight:500;padding:5px 8px", onchange: e => { state.wellDay = Number(e.target.value); render(); } },
          resp.slice(-28).reverse().map(r => h("option", { value: r._d, selected: r._d === state.wellDay }, `${M.DAYS[M.weekday(r._d)]} ${M.fmt(r._d)}`)));
        const r1 = h("canvas"), r2 = h("canvas");
        app.append(h("div", { class: "grid two", },
          h("div", { class: "card" }, h("h3", null, "Wellness del día", h("span", { style: "margin-left:auto;font-family:inherit" }, dsel)),
            h("p", { class: "muted small", style: "margin:2px 0 6px" }, `Lo que marcó en cada variable (escala 1-${W.ESCALA_MAX}; el borde es el ${W.ESCALA_MAX}). Discontinua: su media de los 28 días anteriores.`),
            dayR ? h("div", { class: "chartbox", style: "height:340px" }, r1) : h("p", { class: "empty" }, "Sin respuesta ese día.")),
          h("div", { class: "card" }, h("h3", null, "Wellness semanal (acumulado)"),
            h("p", { class: "muted small", style: "margin:2px 0 6px" }, `Media de cada variable en la semana ${M.fmt(state.ws, "short")}–${M.fmt(state.ws + 6, "short")} (${nThis} respuestas) frente a la semana anterior (${nPrev}).`),
            nThis || nPrev ? h("div", { class: "chartbox", style: "height:340px" }, r2) : h("p", { class: "empty" }, "Sin respuestas en estas dos semanas."))));
        const rOpts = { maintainAspectRatio: false, plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: c => c.raw === null ? null : `${c.dataset.label}: ${n1(c.raw, 1)}` } } },
          scales: { r: { min: 0, max: W.ESCALA_MAX, ticks: { stepSize: W.ESCALA_MAX > 5 ? 2 : 1, backdropColor: "transparent", font: { size: 10 } },
            pointLabels: { font: { size: 12, weight: "600" }, color: "#1b1f27" }, grid: { color: "#e3e6e1" }, angleLines: { color: "#e3e6e1" } } } };
        if (dayR) chart(r1, { type: "radar", data: { labels: lab, datasets: [
          { label: M.fmt(dayR._d), data: W.ITEMS.map(it => dayR[it.key] === null || dayR[it.key] === "" ? null : Number(dayR[it.key])), borderColor: "#0b3c8c", backgroundColor: "rgba(11,60,140,.22)", borderWidth: 2.5, pointRadius: 4 },
          { label: "Media 28 días previos", data: base, borderColor: "#9a6b3f", backgroundColor: "rgba(0,0,0,0)", borderDash: [5, 4], borderWidth: 1.5, pointRadius: 2 }] }, options: rOpts });
        if (nThis || nPrev) chart(r2, { type: "radar", data: { labels: lab, datasets: [
          { label: "Esta semana", data: thisW, borderColor: "#0b3c8c", backgroundColor: "rgba(11,60,140,.22)", borderWidth: 2.5, pointRadius: 4 },
          { label: "Semana anterior", data: prevW, borderColor: "#e08a2c", backgroundColor: "rgba(224,138,44,.12)", borderWidth: 1.8, pointRadius: 3 }] }, options: rOpts });
      }
    }
    // GPS
    if (D.hasGps) {
      const gp = b.gps, cg = h("canvas");
      const wks = [...Array(8)].map((_, i) => state.ws - 7 * (7 - i));
      const wsum = (w, k) => gp.filter(r => r._d >= w && r._d <= w + 6).reduce((t, r) => t + (r[k] || 0), 0);
      const lastS = gp.filter(r => r._d <= state.ws + 6).slice(-8).reverse();
      app.append(h("div", { class: "grid two", },
        h("div", { class: "card" }, h("h3", null, "GPS · distancia y alta velocidad por semana"),
          gp.length ? h("div", { class: "chartbox" }, cg) : h("p", { class: "empty" }, "Sin sesiones de GPS.")),
        h("div", { class: "card" }, h("h3", null, "Últimas sesiones GPS",
          s.gps.vmaxSeason !== null ? h("span", { class: "mini", style: "margin-left:auto" }, `Vmáx temporada ${n1(s.gps.vmaxSeason)} km/h`) : null),
          lastS.length ? h("div", { style: "overflow-x:auto" }, h("table", { class: "h" },
            h("thead", null, h("tr", null, ["Fecha", "Sesión", "MD", "Min", "Dist. (m)", "m/min", "HSR (m)", "Acel+dec", "Vmáx", "PL"].map(t => h("th", null, t)))),
            h("tbody", null, lastS.map(r => h("tr", null, h("td", null, M.fmt(r._d, "short")), h("td", null, r.sesion), h("td", null, r.md),
              ...["dur", "dist", "mmin", "hsr", "acc"].map(k => h("td", { class: "c" }, r[k] === null ? "" : n1(r[k], 0))),
              h("td", { class: "c" }, r.vmax === null ? "" : n1(r.vmax)), h("td", { class: "c" }, r.pl === null ? "" : n1(r.pl, 0))))))) : h("p", { class: "empty" }, "Sin sesiones."))));
      if (gp.length) chart(cg, { data: { labels: wks.map(w => M.fmt(w, "short")), datasets: [
        { type: "bar", label: "Distancia (m)", data: wks.map(w => wsum(w, "dist")), backgroundColor: wks.map(w => w === state.ws ? "#548235" : "#a9c79a"), yAxisID: "y" },
        { type: "line", label: "Alta velocidad (m)", data: wks.map(w => wsum(w, "hsr")), borderColor: "#c55a11", backgroundColor: "#c55a11", yAxisID: "y1" }] },
        options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true, title: { display: true, text: "Distancia (m)" } },
          y1: { position: "right", beginAtZero: true, grid: { drawOnChartArea: false }, title: { display: true, text: "HSR (m)" } } } } });
    }
    // historial de entrenadores dentro del bloque de carga
    const hist = (title, rows, cols) => h("div", { class: "card" }, h("h3", null, title),
      rows.length ? h("div", { style: "overflow-x:auto" }, h("table", { class: "h" }, h("thead", null, h("tr", null, cols.map(c => h("th", null, c[0])))),
        h("tbody", null, rows.map(r => h("tr", null, cols.map(c => h("td", null, c[1](r)))))))) : h("p", { class: "empty" }, "Sin registros."));
    const lastN = (arr, k) => arr.slice(-k).reverse();
    const dt = r => M.fmt(r._d, "short");
    cargaTop.append(hist("Entrenadores · últimas sesiones", lastN(b.entrenadores, 6), [["Fecha", dt], ["Tipo", r => M.str(r["Tipo"])], ["Min", r => M.str(r["Minutos"])], ["Rend.", r => M.str(r["Rendimiento (1-5)"])], ["Comentario", r => M.str(r["Comentario"]) || M.str(r["Foco de mejora"])]]));

    // ---- bloque medicina y fisioterapia: solo estado y modificación ----
    app = block("b-med", "Medicina y fisioterapia", s.med.fecha ? "Último registro médico: " + M.fmt(s.med.fecha) : "Sin registros médicos");
    const est = s.med.estado === "Apto modificado" ? "Modificado" : s.med.estado;
    const mod = s.med.estado !== "Apto" && s.med.adapt && s.med.adapt !== "Sin restricciones";
    app.append(h("div", { class: "grid two" },
      h("div", { class: "card sub" }, h("div", { class: "lab" }, "Estado del jugador"), h("div", { class: "big" }, pill(M.lvlMed(s.med.estado), est))),
      h("div", { class: "card sub" }, h("div", { class: "lab" }, "Modificación que necesita"),
        h("div", { class: "big2" }, mod ? s.med.adapt : "Ninguna"),
        mod && s.med.retorno ? h("div", { class: "muted small" }, "Retorno previsto: " + M.fmt(s.med.retorno)) : null)));

    // ---- bloque prevención y readaptación ----
    app = block("b-read", "Prevención y readaptación");
    const re = b.readaptacion.filter(r => r._d <= state.ws + 6 && (M.str(r["Fase"]) || M.str(r["Lesión / región"])));
    const reLast = re.length ? re[re.length - 1] : null;
    app.append(h("div", { class: "grid two" },
      h("div", { class: "card sub" }, h("div", { class: "lab" }, "Readaptación"),
        s.read ? h("div", null, h("div", { class: "big2" }, pill("p", s.read.fase || "En readaptación")),
          s.read.lesion ? h("div", { class: "small", style: "margin-top:6px" }, "Lesión: " + s.read.lesion) : null,
          reLast && M.str(reLast["Criterios superados"]) ? h("div", { class: "small" }, "Criterios superados: " + M.str(reLast["Criterios superados"])) : null,
          s.read.alta ? h("div", { class: "muted small" }, "Alta prevista: " + M.fmt(s.read.alta)) : null)
          : h("div", { class: "big2" }, "No está en readaptación")),
      h("div", { class: "card sub" }, h("div", { class: "lab" }, "Prevención"),
        s.prev ? h("div", null, h("div", { class: "big2" }, s.prev.txt), h("div", { class: "muted small" }, "Anotado el " + M.fmt(s.prev.fecha))) : h("div", { class: "big2 muted" }, "Sin trabajo preventivo anotado"))));
    if (re.length) app.append(hist("Historial de readaptación", lastN(re, 6), [["Fecha", dt], ["Lesión", r => M.str(r["Lesión / región"])], ["Fase", r => M.str(r["Fase"])], ["Contenidos", r => M.str(r["Contenidos"])], ["Criterios superados", r => M.str(r["Criterios superados"])], ["Alta prevista", r => M.fmt(M.toDay(r["Alta prevista"]), "short")]]));

    // ---- bloque composición corporal ----
    app = block("b-comp", "Composición corporal", n.fecha ? "Última medición: " + M.fmt(n.fecha) : "");
    app.append(compCards);
  }

  // ===== WELLNESS DIARIO =====
  function pageWellness(app) {
    const D = state.D, W = C.WELLNESS, today = M.todayDay();
    const end = Math.min(today, state.ws + 6), nd = (C.DAY_TYPE && C.DAY_TYPE.DIAS) || 14;
    const days = [...Array(nd)].map((_, i) => end - i);
    app.append(h("h2", { class: "page-title" }, "Wellness diario"),
      h("p", { class: "page-sub" }, `Del ${M.fmt(end)} hacia atrás. Cada columna es un día; la cabecera resume la sesión según el GPS.`));
    app.append(h("div", { class: "legend" },
      h("span", null, h("span", { class: "ty y" }, "Amarillo"), " carga baja"), h("span", null, h("span", { class: "ty o" }, "Naranja"), " carga alta"),
      h("span", null, h("span", { class: "ty r" }, "Rojo"), " carga alta + contacto / partido"), h("span", null, h("span", { class: "ty n" }, "Sin GPS"), " sin sesión registrada"),
      h("span", null, "· Variables: lo que marcó el jugador ", h("span", { class: "wv ig", style: "padding:1px 6px;border-radius:4px" }, "bien"), " ", h("span", { class: "wv ia", style: "padding:1px 6px;border-radius:4px" }, "regular"), " ", h("span", { class: "wv ir", style: "padding:1px 6px;border-radius:4px" }, "mal"),
      " · Score 0-100 frente a su media de 28 días ", pill("g", "bien"), " ", pill("a", "↓"), " ", pill("r", "↓↓"))));
    if (!D.hasWellness) { app.append(h("p", { class: "empty" }, "No hay datos del formulario de wellness (pestaña Imp_wellness del Sheet central).")); return; }
    // selector individual de jugador
    const psel = h("select", { "aria-label": "Jugador", onchange: e => { state.wPlayer = e.target.value; render(); } }, h("option", { value: "" }, "Todos los jugadores"));
    { let og = null, lp = null; D.players.forEach(x => { if (x.pos !== lp) { og = h("optgroup", { label: x.pos || "Sin posición" }); psel.append(og); lp = x.pos; }
      og.append(h("option", { value: x.name, selected: x.name === state.wPlayer }, x.name)); }); }
    const tbar = toolbar(); tbar.append(h("label", { class: "week", style: "margin-left:auto" }, "Jugador", psel)); app.append(tbar);
    let list = filtered(statuses());
    if (state.wPlayer) list = statuses().filter(x => x.p.name === state.wPlayer);
    const types = days.map(d => M.dayType(D, d));
    // cada día = una columna con subcolumnas: una por variable del formulario + score total
    const SUBS = [...W.ITEMS.map(it => ({ key: it.key, short: it.short || it.label.split(" ")[0], label: it.label, mejor: it.mejor })),
      { key: "score", short: "Score", label: "Score total (0-100)" }];
    const NS = SUBS.length, sep = "border-left:2px solid #c9d3df";
    // color de cada respuesta según la escala (1 = mejor salvo "alto")
    const itemLvl = (it, v) => { if (v === null || v === undefined || v === "" || isNaN(v)) return "";
      const mx = W.ESCALA_MAX, g = it.mejor === "alto" ? (v - 1) / (mx - 1) : (mx - v) / (mx - 1);
      return g >= 0.7 ? "ig" : g >= 0.5 ? "ia" : "ir"; };
    const headTop = h("tr", null, h("th", { class: "sticky", rowspan: 2 }, "Jugador"), days.map((d, i) => { const t = types[i], dt = M.dayToDate(d);
      const tip = t.n ? `${t.nombre}${t.md ? " (" + t.md + ")" : ""} · distancia media ${n1(t.dist, 0)} m · alta velocidad ${n1(t.hsr, 0)} m` +
        (t.idx !== null ? ` · ${n1(t.idx * 100, 0)} % del partido` : "") + (t.contacto ? " · contacto" : "") : "Sin sesión de GPS registrada";
      return h("th", { class: "day" + (d === today ? " today" : ""), colspan: NS, style: sep, title: tip },
        h("div", { class: "dt" }, `${M.DAYS[M.weekday(d)]} ${dt.getUTCDate()}/${dt.getUTCMonth() + 1}${d === today ? " · hoy" : ""}`),
        h("div", { class: "ty " + t.color }, t.md && t.n ? `${t.md} · ${t.label}` : t.label,
          t.n ? h("div", { class: "sm" }, `${n1(t.dist / 1000, 1)} km · HSR ${n1(t.hsr, 0)} m`) : null)); }));
    const headSub = h("tr", { class: "subh" }, days.flatMap(() => SUBS.map((sb, i) =>
      h("th", { class: "sub clk" + (sb.key === "score" ? " sc" : "") + (state.wVar === sb.key ? " on" : ""), style: i === 0 ? sep : null,
        title: sb.label + (sb.mejor ? ` (mejor ${sb.mejor === "alto" ? W.ESCALA_MAX : 1})` : "") + " · clic para ver la gráfica",
        onclick: () => { state.wVar = state.wVar === sb.key ? null : sb.key; render(); } }, sb.short))));
    // gráfica de la variable elegida: día a día + acumulado (media móvil 7 días)
    if (state.wVar) {
      const sb = SUBS.find(x => x.key === state.wVar) || SUBS[SUBS.length - 1];
      const ND = 42, cdays = [...Array(ND)].map((_, i) => end - (ND - 1) + i);
      const names = state.wPlayer ? [state.wPlayer] : list.map(x => x.p.name);
      const val = (rs, k) => { const v = rs.map(r => r[k]).filter(x => x !== null && x !== undefined && x !== "" && !isNaN(x)).map(Number); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
      const daily = cdays.map(d => { const rs = state.wPlayer ? D.byPlayer[state.wPlayer].wellness.filter(r => r._d === d) : D.wellness.filter(r => r._d === d && names.some(n => D.byPlayer[n].wellness.includes(r))); return val(rs, sb.key); });
      const roll = cdays.map((d, i) => { const w = []; for (let j = 0; j < 7; j++) { const dd = d - j;
          const rs = state.wPlayer ? D.byPlayer[state.wPlayer].wellness.filter(r => r._d === dd) : D.wellness.filter(r => r._d === dd && names.some(n => D.byPlayer[n].wellness.includes(r)));
          const v = val(rs, sb.key); if (v !== null) w.push(v); }
        return w.length ? w.reduce((t, x) => t + x, 0) / w.length : null; });
      const isScore = sb.key === "score", cv = h("canvas");
      const who = state.wPlayer || (state.line === "Todos" ? "media del equipo" : "media " + (state.line === "Delantero" ? "delanteros" : "tres cuartos"));
      app.append(h("div", { class: "card", style: "margin-bottom:14px" },
        h("h3", null, `${sb.label} · ${who}`, h("button", { class: "chip", type: "button", style: "margin-left:auto;padding:4px 10px", onclick: () => { state.wVar = null; render(); } }, "Cerrar ✕")),
        h("p", { class: "muted small", style: "margin:2px 0 8px" }, `Últimos ${ND} días. Puntos: valor de cada día. Línea gruesa: acumulado (media de los últimos 7 días).` +
          (isScore ? " Score 0-100 (100 = mejor)." : ` Escala 1-${W.ESCALA_MAX}; ${sb.mejor === "alto" ? W.ESCALA_MAX : 1} = mejor.`)),
        h("div", { class: "chartbox", style: "height:300px" }, cv)));
      chart(cv, { type: "line", data: { labels: cdays.map(d => `${M.DAYS[M.weekday(d)]} ${M.fmt(d, "short")}`), datasets: [
        { label: "Día a día", data: daily, borderColor: "#7fa7d9", backgroundColor: "#7fa7d9", borderWidth: 1.2, pointRadius: 3.5, spanGaps: true, tension: 0 },
        { label: "Acumulado (media 7 días)", data: roll, borderColor: "#0b3c8c", backgroundColor: "#0b3c8c", borderWidth: 3, pointRadius: 0, spanGaps: true, tension: 0.3 }] },
        options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false }, plugins: { legend: { position: "bottom" },
          tooltip: { callbacks: { label: c => c.raw === null ? null : `${c.dataset.label}: ${n1(c.raw, isScore ? 0 : 1)}` } } },
          scales: { y: isScore ? { min: 0, max: 100 } : { min: 1, max: W.ESCALA_MAX, ticks: { stepSize: 1 }, reverse: false }, x: { ticks: { maxTicksLimit: 14 } } } } });
    }
    const byDay = name => Object.fromEntries(D.byPlayer[name].wellness.map(r => [r._d, r]));
    // fila resumen del equipo: media de cada variable y del score
    const mean = (rs, k) => { const v = rs.map(r => r[k]).filter(x => x !== null && x !== undefined && x !== "" && !isNaN(x));
      return v.length ? v.reduce((a, x) => a + Number(x), 0) / v.length : null; };
    const teamRow = h("tr", { class: "team" }, h("td", { class: "sticky" }, "Media del equipo"), days.flatMap(d => {
      const rs = D.wellness.filter(r => r._d === d);
      return SUBS.map((sb, i) => { const m = mean(rs, sb.key);
        return h("td", { class: "wv" + (sb.key === "score" ? " sc" : ""), style: i === 0 ? sep : null, title: sb.key === "score" && rs.length ? `${rs.length} respuestas` : null },
          m === null ? h("span", { class: "muted small" }, "—") : n1(m, sb.key === "score" ? 0 : 1)); }); }));
    const tb = h("tbody", null, teamRow); let lp = null;
    list.forEach(({ p }) => {
      if (p.pos !== lp) { tb.append(h("tr", { class: "sec" }, h("td", { class: "sticky" }, p.pos), h("td", { colspan: days.length * NS }))); lp = p.pos; }
      const map = byDay(p.name), rows = D.byPlayer[p.name].wellness;
      tb.append(h("tr", { class: "p" }, h("td", { class: "sticky" }, pname(p)),
        days.flatMap(d => { const r = map[d];
          if (!r) return SUBS.map((sb, i) => h("td", { class: "wv" + (sb.key === "score" ? " sc" : ""), style: i === 0 ? sep : null }, i === 0 ? h("span", { class: "muted small" }, "·") : ""));
          const nd_ = /^no/i.test(r.avail), zona = /^nada$/i.test(r.zona) ? "" : r.zona;
          const tip = [`Índice ${n1(r.score, 0)}`, r.horas !== null ? `Horas de sueño: ${r.horas}` : "",
            zona ? `Zona de molestia: ${zona}` : "", nd_ ? `NO DISPONIBLE${r.why ? ": " + r.why : ""}` : "", r.com].filter(Boolean).join("\n");
          return SUBS.map((sb, i) => {
            if (sb.key === "score") return h("td", { class: "wv sc", title: tip },
              r.score === null ? "—" : pill(M.wellDayLevel(rows, r), n1(r.score, 0)),
              nd_ ? h("span", { class: "z", style: "color:var(--r);font-weight:700" }, "No disp.") : null);
            const v = r[sb.key];
            return h("td", { class: "wv " + itemLvl(sb, v), style: i === 0 ? sep : null,
              title: sb.key === "molestia" && zona ? `${sb.label}: ${v} · ${zona}` : sb.key === "sueno" && r.horas !== null ? `${sb.label}: ${v} · ${r.horas} h` : `${sb.label}: ${v ?? "—"}` },
              v === null || v === undefined || v === "" ? "—" : String(v)); }); })));
    });
    app.append(h("div", { class: "tablewrap" }, h("table", { class: "t wd wd2" }, h("thead", null, headTop, headSub), tb)));
    app.append(h("p", { class: "muted small" }, `Tipo de día: distancia y alta velocidad medias del equipo frente a la media de los partidos registrados en el GPS. ` +
      `Por debajo del ${n1(C.DAY_TYPE.UMBRAL_CARGA * 100, 0)} % = amarillo; por encima, naranja, o rojo si en la pestaña Sesiones del Sheet de GPS se marca contacto. ` +
      `El partido (MD) siempre es rojo. Se puede fijar el color a mano en esa misma pestaña. Escala de las variables: 1 = mejor (salvo Humor, ${W.ESCALA_MAX} = mejor). Pasa el ratón por el score para ver horas de sueño, zona de molestia y comentarios.`));
  }

  // ===== 3. GPS =====
  function pageCarga(app) {
    const D = state.D, ws = state.ws, we = ws + 6;
    app.append(h("h2", { class: "page-title" }, "GPS"), h("p", { class: "page-sub" }, weekTitle() + " · datos de Catapult por sesión"));
    if (!D.hasGps) { app.append(h("p", { class: "empty" }, "No hay datos de GPS (pestaña Imp_gps del Sheet central).")); return; }
    app.append(toolbar());
    const all = filtered(statuses());
    const wk = D.gps.filter(r => r._d >= ws && r._d <= we);
    const dates = [...new Set(wk.map(r => r._d))].sort((a, b) => a - b);
    const sesHead = d => { const t = M.dayType(D, d), dt = M.dayToDate(d);
      return h("th", { class: "day", title: t.nombre || "" }, h("div", { class: "dt" }, `${M.DAYS[M.weekday(d)]} ${dt.getUTCDate()}/${dt.getUTCMonth() + 1}`),
        h("div", { class: "ty " + t.color }, t.md ? `${t.md} · ${t.label}` : t.label)); };
    const val = (v, d = 0) => v === null || v === undefined ? "" : n1(v, d);
    // ---- tabla por jugador: cada sesión con subcolumnas (m totales · HSR · aceleraciones) + acumulado ----
    const SUB = [["m", "dist"], ["HSR", "hsr"], ["Acel", "acc"]];
    const tb = h("tbody"); let lp = null; const byP = {};
    all.forEach(({ p }) => { byP[p.name] = Object.fromEntries(D.byPlayer[p.name].gps.filter(r => r._d >= ws && r._d <= we).map(r => [r._d, r])); });
    const ncol = (dates.length + 1) * SUB.length;
    const sep = "border-left:2px solid var(--line)";
    all.forEach(({ p, s }) => {
      if (p.pos !== lp) { tb.append(h("tr", { class: "sec" }, h("td", { class: "sticky" }, p.pos), h("td", { colspan: ncol }))); lp = p.pos; }
      const rs = byP[p.name], g = s.gps;
      tb.append(h("tr", { class: "p" }, h("td", { class: "sticky" }, pname(p)),
        dates.flatMap(d => { const r = rs[d];
          return SUB.map(([, k], i) => h("td", { class: "num", style: i === 0 ? sep : null, title: r ? `${r.sesion} · ${val(r.dur)} min · ${val(r.mmin)} m/min${r.vmax !== null ? " · Vmáx " + val(r.vmax, 1) : ""}` : null },
            r ? (k === "dist" ? h("strong", null, val(r[k])) : val(r[k])) : h("span", { class: "muted small" }, "—"))); }),
        SUB.map(([, k], i) => h("td", { class: "num", style: (i === 0 ? sep + ";" : "") + "background:#f3f7f0", title: g.n ? `${g.n} sesiones · ${val(g.mmin)} m/min${g.vmax !== null ? " · Vmáx " + val(g.vmax, 1) : ""}` : null },
          g.n ? (k === "dist" ? h("strong", null, val(g[k])) : val(g[k])) : h("span", { class: "muted small" }, "—")))));
    });
    const headTop = h("tr", null, h("th", { class: "sticky" }),
      dates.map(d => { const t = M.dayType(D, d), dt = M.dayToDate(d);
        return h("th", { class: "day", colspan: SUB.length, style: sep, title: t.nombre || "" }, h("div", { class: "dt" }, `${M.DAYS[M.weekday(d)]} ${dt.getUTCDate()}/${dt.getUTCMonth() + 1}`),
          h("div", { class: "ty " + t.color }, t.md ? `${t.md} · ${t.label}` : t.label)); }),
      h("th", { class: "day", colspan: SUB.length, style: sep + ";background:#eef4ea" }, h("div", { class: "dt", style: "font-weight:800;color:var(--ink)" }, "Acumulado semana")));
    const headSub = h("tr", null, h("th", { class: "sticky" }, "Jugador"),
      [...dates, "acc"].flatMap(() => SUB.map(([lab], i) => h("th", { class: "c", style: (i === 0 ? sep : "") + ";text-align:right" }, lab === "m" ? "m totales" : lab === "HSR" ? "HSR (m)" : "Acel+dec"))));
    app.append(h("div", { class: "card", style: "margin-bottom:14px;padding:0" },
      h("div", { style: "padding:12px 16px 0" }, h("h3", null, h("span", { class: "dot", style: "background:var(--pf)" }), "GPS de la semana por jugador")),
      dates.length ? h("div", { class: "tablewrap", style: "border:0" }, h("table", { class: "t wd" }, h("thead", null, headTop, headSub), tb))
        : h("p", { class: "empty", style: "padding:0 16px 16px" }, "Sin sesiones de GPS registradas esta semana.")));
    // ---- delanteros vs tres cuartos ----
    const lines = ["Delantero", "Tres cuartos"];
    const lineOf = Object.fromEntries(D.players.map(p => [p.name, p.line]));
    const mean = (rs, k) => { const v = rs.map(r => r[k]).filter(x => x !== null && x !== undefined); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const valid = r => (r.dist || 0) > 500;
    const metrics = [["Distancia (m)", "dist", 0], ["m/min", "mmin", 0], ["HSR (m)", "hsr", 0], ["Acel+decel", "acc", 0], ["Vmáx (km/h)", "vmax", 1]];
    const lineRow = (label, rowsOf, extra) => h("tr", null, h("td", { class: "sticky", style: "font-weight:700;white-space:nowrap" }, label, extra || null),
      lines.flatMap(l => { const rs = rowsOf(l); return [h("td", { class: "c" }, String(rs.n)), ...metrics.map(([, k, d]) => h("td", { class: "c" }, val(rs.mean(k), d)))]; }));
    const sesRows = dates.map(d => lineRow(`${M.DAYS[M.weekday(d)]} ${M.fmt(d, "short")}`, l => { const rs = wk.filter(r => r._d === d && valid(r) && lineOf[r.player] === l); return { n: rs.length, mean: k => mean(rs, k) }; },
      h("span", { class: "ty " + M.dayType(D, d).color, style: "margin-left:6px;padding:1px 6px;border-radius:5px;font-size:10px" }, M.dayType(D, d).md || "")));
    // acumulado semanal medio por jugador de cada línea
    const weekRow = lineRow("Acumulado semana (media por jugador)", l => {
      const ps = D.players.filter(p => p.line === l).map(p => wk.filter(r => r.player === p.name && valid(r))).filter(rs => rs.length);
      const tot = k => ps.map(rs => k === "vmax" ? (rs.some(r => r.vmax !== null) ? Math.max(...rs.filter(r => r.vmax !== null).map(r => r.vmax)) : null)
        : k === "mmin" ? mean(rs, "mmin") : rs.reduce((t, r) => t + (r[k] || 0), 0)).filter(x => x !== null);
      return { n: ps.length, mean: k => { const v = tot(k); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; } };
    });
    weekRow.style.background = "#f3f7f0";
    const hdr1 = h("tr", null, h("th", { class: "sticky" }), lines.map(l => h("th", { class: "grp", colspan: metrics.length + 1, style: `background:${l === "Delantero" ? "#0b3c8c" : "#6c9bd2"}` }, l === "Delantero" ? "Delanteros" : "Tres cuartos")));
    const hdr2 = h("tr", null, h("th", { class: "sticky" }, "Sesión"), lines.flatMap(() => [h("th", null, "Jug."), ...metrics.map(m => h("th", null, m[0]))]));
    app.append(h("div", { class: "card", style: "margin-bottom:14px" }, h("h3", null, "Delanteros y tres cuartos · media por jugador"),
      dates.length ? h("div", { style: "overflow-x:auto" }, h("table", { class: "t" }, h("thead", null, hdr1, hdr2), h("tbody", null, sesRows, weekRow)))
        : h("p", { class: "empty" }, "Sin sesiones esta semana.")));
    // ---- carga media por jugador y línea (8 semanas) ----
    const weeks = [...Array(8)].map((_, i) => ws - 7 * (7 - i));
    const perLine = (l, k) => weeks.map(w => { const vals = D.players.filter(p => p.line === l).map(p => D.byPlayer[p.name].gps.filter(r => r._d >= w && r._d <= w + 6 && valid(r)))
      .filter(rs => rs.length).map(rs => rs.reduce((t, r) => t + (r[k] || 0), 0)); return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null; });
    const c1 = h("canvas"), c2 = h("canvas");
    app.append(h("div", { class: "grid two" },
      h("div", { class: "card" }, h("h3", null, "Distancia semanal media por jugador y línea"), h("div", { class: "chartbox" }, c1)),
      h("div", { class: "card" }, h("h3", null, "Alta velocidad semanal media por jugador y línea"), h("div", { class: "chartbox" }, c2))));
    const mk = (c, k, title) => chart(c, { type: "bar", data: { labels: weeks.map(w => M.fmt(w, "short")), datasets: [
      { label: "Delanteros", data: perLine("Delantero", k), backgroundColor: "#0b3c8c" }, { label: "Tres cuartos", data: perLine("Tres cuartos", k), backgroundColor: "#6c9bd2" }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, scales: { y: { beginAtZero: true, title: { display: true, text: title } } } } });
    mk(c1, "dist", "metros"); mk(c2, "hsr", "metros a alta velocidad");
  }

  // ===== 4. COMPOSICIÓN =====
  function pageComposicion(app) {
    const D = state.D, we = state.ws + 6;
    const all = filtered(statuses()).filter(x => x.s.nut.grasa !== null || x.s.nut.imo !== null);
    app.append(h("h2", { class: "page-title" }, "Composición corporal"), h("p", { class: "page-sub" }, "Última medición de cada jugador frente a su objetivo, y su evolución desde la primera medición"));
    app.append(toolbar());
    const lv = x => [x.s.nut.devGrasa, x.s.nut.devImo, x.s.nut.devS8];
    const worst = x => Math.max(...lv(x).map(d => d ?? 0));
    const inObj = all.filter(x => worst(x) <= C.THRESHOLDS.objective.amber).length;
    app.append(h("div", { class: "grid kpis" }, kpi("g", "Dentro de objetivo", inObj), kpi("a", "Cerca (≤5 %)", all.filter(x => worst(x) > C.THRESHOLDS.objective.amber && worst(x) <= C.THRESHOLDS.objective.red).length),
      kpi("r", "Fuera (>5 %)", all.filter(x => worst(x) > C.THRESHOLDS.objective.red).length), kpi("n", "Medidos", all.length)));
    const LINES = [["Delantero", "Delanteros", "#0b3c8c", "rgba(11,60,140,.10)"], ["Tres cuartos", "Tres cuartos", "#e08a2c", "rgba(224,138,44,.14)"]];
    // zona recomendada por línea = envolvente de los objetivos de las posiciones de esa línea
    const zone = line => { const ps = D.players.filter(p => p.line === line).map(p => p.obj);
      const mn = k => { const v = ps.map(o => o[k]).filter(x => x !== null); return v.length ? Math.min(...v) : null; };
      const mx = k => { const v = ps.map(o => o[k]).filter(x => x !== null); return v.length ? Math.max(...v) : null; };
      return { fMin: mn("fatMin"), fMax: mx("fatMax"), iMin: mn("imoMin"), iMax: mx("imoMax"), s8Max: mx("s8Max") }; };
    const Z = Object.fromEntries(LINES.map(([l]) => [l, zone(l)]));

    // ---- 1. % grasa frente a IMO con zonas sombreadas ----
    const c = h("canvas");
    app.append(h("div", { class: "card", style: "margin-bottom:14px" }, h("h3", null, "% grasa frente a IMO"),
      h("p", { class: "muted small", style: "margin:2px 0 8px" }, LINES.map(([l, lab]) => { const z = Z[l];
        return `${lab}: zona objetivo ${n1(z.fMin ?? 0, 0)}–${n1(z.fMax, 0)} % grasa · IMO ${n1(z.iMin, 2)}–${n1(z.iMax, 2)}`; }).join("   ·   ")),
      h("div", { class: "chartbox", style: "height:380px" }, c)));
    const pts = l => all.filter(x => x.p.line === l && x.s.nut.grasa !== null && x.s.nut.imo !== null).map(x => ({ x: x.s.nut.grasa, y: x.s.nut.imo, name: x.p.name }));
    const zonePlugin = { id: "zonas", beforeDatasetsDraw(ch) { const { ctx, chartArea: A, scales: { x, y } } = ch; ctx.save();
      ctx.beginPath(); ctx.rect(A.left, A.top, A.right - A.left, A.bottom - A.top); ctx.clip();
      LINES.forEach(([l, lab, col, fill], i) => { if (!ch.isDatasetVisible(i)) return; const z = Z[l]; if (z.iMin === null || z.fMax === null) return;
        const x0 = x.getPixelForValue(z.fMin ?? x.min), x1 = x.getPixelForValue(z.fMax), y0 = y.getPixelForValue(z.iMax), y1 = y.getPixelForValue(z.iMin);
        ctx.fillStyle = fill; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        ctx.setLineDash([5, 4]); ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]);
        ctx.fillStyle = col; ctx.font = "600 11px " + Chart.defaults.font.family; ctx.fillText("Zona " + lab.toLowerCase(), x0 + 6, y0 + 14); });
      ctx.restore(); } };
    chart(c, { type: "scatter", plugins: [zonePlugin],
      data: { datasets: LINES.map(([l, lab, col]) => ({ label: lab, data: pts(l), backgroundColor: col, pointRadius: 5, pointHoverRadius: 7 })) },
      options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: ctx => `${ctx.raw.name}: ${n1(ctx.raw.x)} % grasa · IMO ${n1(ctx.raw.y, 2)}` } } },
        scales: { x: { title: { display: true, text: "% grasa (Yuhasz)" }, suggestedMin: 4, suggestedMax: 22 }, y: { title: { display: true, text: "IMO" }, suggestedMin: 3, suggestedMax: 4.8 } } } });

    // ---- 2. IMO frente a Σ8 pliegues (barras + línea) ----
    const ord = [...all].filter(x => x.s.nut.s8 !== null || x.s.nut.imo !== null).sort((a, b) => a.p.order - b.p.order);
    const c2 = h("canvas");
    const LV = { g: "#7fb685", a: "#e3b23c", r: "#d4793f", n: "#c9cdc6" };
    app.append(h("div", { class: "card", style: "margin-bottom:14px" }, h("h3", null, "IMO por jugador · Sumatorio de pliegues"),
      h("p", { class: "muted small", style: "margin:2px 0 4px" }, "Usa la medición más reciente de cada jugador. Barras: IMO (eje izquierdo), coloreadas frente a su objetivo. Línea: Σ8 pliegues (mm, eje derecho)."),
      h("p", { class: "small", style: "margin:0 0 8px;display:flex;gap:14px;flex-wrap:wrap" },
        ...[["g", "IMO en objetivo"], ["a", "cerca (≤5 %)"], ["r", "fuera (>5 %)"]].map(([k, t]) => h("span", null, h("span", { style: `display:inline-block;width:10px;height:10px;border-radius:2px;background:${LV[k]};margin-right:5px` }), t)),
        h("span", null, h("span", { style: "display:inline-block;width:14px;height:2px;background:#9a6b3f;vertical-align:middle;margin-right:5px" }), "Σ8 pliegues")),
      h("div", { class: "chartbox", style: "height:420px" }, c2)));
    const short = n => { const w = n.split(" "); return w.length > 1 ? `${w[0]} ${w[1][0]}.` : n; };
    // etiquetas de valor sobre barras y puntos
    const labelPlugin = { id: "valLabels", afterDatasetsDraw(ch) { const { ctx } = ch; ctx.save(); ctx.font = "600 10px " + Chart.defaults.font.family; ctx.textAlign = "center";
      ch.data.datasets.forEach((ds, i) => { if (!ch.isDatasetVisible(i)) return; const meta = ch.getDatasetMeta(i);
        meta.data.forEach((el, j) => { const v = ds.data[j]; if (v === null || v === undefined) return;
          if (ds.type === "bar") { ctx.fillStyle = "#24301f"; ctx.fillText(n1(v, 2), el.x, el.y + 13); }
          else { ctx.fillStyle = "#7a4f2a"; ctx.fillText(n1(v, 0), el.x, el.y - 8); } }); });
      ctx.restore(); } };
    chart(c2, { plugins: [labelPlugin], data: { labels: ord.map(x => short(x.p.name)), datasets: [
      { type: "line", label: "Σ8 pliegues (mm)", data: ord.map(x => x.s.nut.s8), yAxisID: "y1", order: 0, borderColor: "#9a6b3f", backgroundColor: "#9a6b3f",
        borderWidth: 2, pointRadius: 3.5, pointHoverRadius: 5, tension: 0.25, spanGaps: true },
      { type: "bar", label: "IMO", data: ord.map(x => x.s.nut.imo), yAxisID: "y", order: 1,
        backgroundColor: ord.map(x => LV[M.lvlDev(x.s.nut.devImo)] || LV.n), borderRadius: 6, borderSkipped: false, categoryPercentage: 0.86, barPercentage: 0.9 } ] },
      options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false }, layout: { padding: { top: 14 } },
        plugins: { legend: { display: false },
          tooltip: { callbacks: { title: it => ord[it[0].dataIndex].p.name + " · " + ord[it[0].dataIndex].p.pos,
            label: ctx => { const x = ord[ctx.dataIndex]; if (ctx.raw === null || ctx.raw === undefined) return null;
              return ctx.dataset.type === "bar" ? `IMO ${n1(ctx.raw, 2)} (obj. ${objTxt(x.p.obj.imoMin, x.p.obj.imoMax) || "—"})` : `Σ8 ${n1(ctx.raw, 0)} mm (máx. ${x.p.obj.s8Max === null ? "—" : n1(x.p.obj.s8Max, 0)})`; } } } },
        scales: { x: { ticks: { autoSkip: false, maxRotation: 70, minRotation: 50, font: { size: 10.5 } }, grid: { display: false } },
          y: { position: "left", beginAtZero: true, suggestedMax: 5.5, title: { display: true, text: "IMO" }, grid: { color: "#eceee9" } },
          y1: { position: "right", beginAtZero: true, suggestedMax: 160, grid: { drawOnChartArea: false }, title: { display: true, text: "Σ8 pliegues (mm)" } } } } });

    // ---- 3. tablas acumuladas por línea ----
    const hist = name => D.byPlayer[name].nutricion.filter(r => r._d <= we);
    const first = (rs, k) => { const r = rs.find(r => num(r[k]) !== null); return r ? num(r[k]) : null; };
    const num = v => v === null || v === undefined || v === "" || isNaN(v) ? null : Number(v);
    const K = { peso: "Peso (kg)", grasa: "% grasa", imo: "IMO", s8: "Σ8 pliegues (mm)" };
    // dirección "buena" del cambio: grasa y Σ8 bajan, IMO sube, peso neutro
    const GOOD = { peso: 0, grasa: -1, imo: 1, s8: -1 };
    const delta = (k, d, dec) => { if (d === null || Math.abs(d) < (dec >= 2 ? 0.005 : 0.05)) return h("span", { class: "dl n" }, d === null ? "" : "=");
      const cls = GOOD[k] === 0 ? "n" : Math.sign(d) === GOOD[k] ? "g" : "r";
      return h("span", { class: "dl " + cls }, (d > 0 ? "▲ +" : "▼ ") + n1(d, dec)); };
    const cell = (v, d, dev, obj) => h("td", { class: "c" }, v === null ? "—" : h("span", null, dev === undefined ? h("strong", null, n1(v, d)) : pill(M.lvlDev(dev), n1(v, d)), obj ? h("div", { class: "mini" }, "obj. " + obj) : null));
    const mean = arr => { const v = arr.filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const table = (line, lab) => {
      const xs = all.filter(x => x.p.line === line).sort((a, b) => a.p.order - b.p.order); if (!xs.length) return null;
      const rowData = xs.map(x => { const rs = hist(x.p.name), n = x.s.nut;
        const f = Object.fromEntries(Object.entries(K).map(([k, col]) => [k, first(rs, col)]));
        const nMed = new Set(rs.filter(r => num(r["% grasa"]) !== null || num(r["IMO"]) !== null).map(r => r._d)).size;
        const firstD = (rs.find(r => num(r["% grasa"]) !== null || num(r["IMO"]) !== null) || {})._d ?? null;
        return { x, n, f, nMed, firstD }; });
      const dOf = (r, k) => r.n[k] !== null && r.f[k] !== null ? r.n[k] - r.f[k] : null;
      const grp = (t, i) => h("th", { colspan: 2, class: "grp", style: "border-left:2px solid var(--line)" }, t);
      const thead = h("thead", null,
        h("tr", null, h("th", { class: "sticky", rowspan: 2 }, "Jugador"), h("th", { rowspan: 2 }, "Posición"), h("th", { rowspan: 2, class: "num" }, "Talla (cm)"),
          grp("Peso (kg)"), grp("% grasa"), grp("IMO"), grp("Σ8 pliegues (mm)"), h("th", { rowspan: 2, style: "border-left:2px solid var(--line)" }, "Mediciones")),
        h("tr", { class: "subh" }, ["peso", "grasa", "imo", "s8"].flatMap(() => [h("th", { class: "sub", style: "border-left:2px solid var(--line)" }, "Actual"), h("th", { class: "sub" }, "Δ inicio")])));
      const sepS = "border-left:2px solid var(--line)";
      const body = h("tbody", null, rowData.map(r => { const o = r.x.p.obj, n = r.n; return h("tr", { class: "p" },
        h("td", { class: "sticky" }, pname(r.x.p)), h("td", null, r.x.p.pos), h("td", { class: "num" }, r.x.p.height === null ? "—" : n1(r.x.p.height, r.x.p.height % 1 ? 1 : 0)),
        h("td", { class: "num", style: sepS }, n.peso === null ? "—" : h("strong", null, n1(n.peso))), h("td", { class: "num" }, delta("peso", dOf(r, "peso"), 1)),
        h("td", { style: sepS }, cell(n.grasa, 1, n.devGrasa, objTxt(o.fatMin, o.fatMax, 0)).firstChild), h("td", { class: "num" }, delta("grasa", dOf(r, "grasa"), 1)),
        h("td", { style: sepS }, cell(n.imo, 2, n.devImo, objTxt(o.imoMin, o.imoMax)).firstChild), h("td", { class: "num" }, delta("imo", dOf(r, "imo"), 2)),
        h("td", { style: sepS }, cell(n.s8, 0, n.devS8, objTxt(null, o.s8Max, 0)).firstChild), h("td", { class: "num" }, delta("s8", dOf(r, "s8"), 0)),
        h("td", { class: "small", style: sepS }, r.nMed ? `${r.nMed} · desde ${M.fmt(r.firstD)}` : "—")); }));
      const avg = k => mean(rowData.map(r => r.n[k])), avgD = k => mean(rowData.map(r => dOf(r, k)));
      body.append(h("tr", { class: "team" }, h("td", { class: "sticky" }, "Media " + lab.toLowerCase()), h("td"), h("td", { class: "num" }, n1(mean(xs.map(x => x.p.height)), 1)),
        ...[["peso", 1], ["grasa", 1], ["imo", 2], ["s8", 0]].flatMap(([k, d]) => [h("td", { class: "num", style: sepS }, avg(k) === null ? "—" : n1(avg(k), d)), h("td", { class: "num" }, delta(k, avgD(k), d))]),
        h("td", { style: sepS })));
      return h("div", { class: "card", style: "margin-bottom:14px" }, h("h3", null, lab, h("span", { class: "muted small", style: "font-weight:500;margin-left:8px" }, `${xs.length} jugadores`)),
        h("div", { class: "tablewrap" }, h("table", { class: "t comp" }, thead, body))); };
    app.append(h("p", { class: "muted small", style: "margin:4px 0 8px" }, "Δ inicio: cambio desde la primera medición registrada. ",
      h("span", { class: "dl g" }, "verde"), " = en la buena dirección (baja grasa o Σ8, sube IMO), ", h("span", { class: "dl r" }, "rojo"), " = en contra. El peso se muestra sin color."));
    LINES.forEach(([l, lab]) => { const t = table(l, lab); if (t) app.append(t); });

    // ---- 4. resumen de objetivos a trabajar ----
    const tasks = x => { const n = x.s.nut, o = x.p.obj, out = [];
      if (n.grasa !== null && o.fatMax !== null && n.grasa > o.fatMax) out.push(["Bajar % grasa", `${n1(n.grasa)} → ≤ ${n1(o.fatMax, 0)} (−${n1(n.grasa - o.fatMax, n.grasa - o.fatMax < 0.1 ? 2 : 1)} puntos)`, n.devGrasa]);
      if (n.grasa !== null && o.fatMin !== null && n.grasa < o.fatMin) out.push(["Subir % grasa", `${n1(n.grasa)} → ≥ ${n1(o.fatMin, 0)}`, n.devGrasa]);
      if (n.imo !== null && o.imoMin !== null && n.imo < o.imoMin) out.push(["Subir IMO (masa muscular)", `${n1(n.imo, 2)} → ≥ ${n1(o.imoMin, 2)} (+${n1(o.imoMin - n.imo, 2)})`, n.devImo]);
      if (n.s8 !== null && o.s8Max !== null && n.s8 > o.s8Max) out.push(["Bajar Σ8 pliegues", `${n1(n.s8, 0)} → ≤ ${n1(o.s8Max, 0)} mm (−${n1(n.s8 - o.s8Max, 0)} mm)`, n.devS8]);
      return out; };
    const obCard = (line, lab) => { const xs = all.filter(x => x.p.line === line).sort((a, b) => worst(b) - worst(a)); if (!xs.length) return null;
      const work = xs.filter(x => tasks(x).length).sort((a, b) => tasks(b).length - tasks(a).length || worst(b) - worst(a)), ok = xs.filter(x => !tasks(x).length);
      const cnt = k => work.filter(x => tasks(x).some(t => t[0].startsWith(k))).length;
      return h("div", { class: "card obj" }, h("h3", null, lab),
        h("div", { class: "muted small", style: "margin-bottom:8px" }, `${work.length} de ${xs.length} con algo que trabajar · bajar grasa: ${cnt("Bajar % grasa")} · subir IMO: ${cnt("Subir IMO")} · bajar Σ8: ${cnt("Bajar Σ8")}`),
        h("ul", { class: "objl" }, work.map(x => h("li", null, h("div", { class: "who" }, pname(x.p), h("span", { class: "muted small" }, x.p.pos)),
          h("div", { class: "what" }, tasks(x).map(([t, d, dev]) => h("div", null, pill(M.lvlDev(dev), t), " ", h("span", { class: "small" }, d))))))),
        ok.length ? h("div", { class: "small", style: "margin-top:8px" }, pill("g", "Mantener"), " ", ok.map(x => x.p.name).join(", ")) : null); };
    app.append(h("h3", { class: "page-title", style: "font-size:18px;margin-top:18px" }, "Objetivos a trabajar"),
      h("div", { class: "grid two" }, LINES.map(([l, lab]) => obCard(l, lab))));
  }

  // ===== 5. CALENDARIO =====
  function pageCalendario(app) {
    const D = state.D, ag = D.agenda, today = M.todayDay();
    app.append(h("h2", { class: "page-title" }, "Calendario competitivo y de staff"),
      h("p", { class: "page-sub" }, "Lunes a domingo. MD = día de partido; MD-n, días que faltan; MD+n, días desde el último. Los eventos se añaden en la pestaña Agenda del Sheet central."));
    app.append(h("div", { class: "legend" }, h("span", null, pill("n", "MD-n / MD+n"), " microciclo"), h("span", null, h("span", { class: "pill", style: "background:var(--vrac);color:#fff" }, "Partido")),
      h("span", null, h("span", { class: "pill", style: "background:#fff6dc;color:#6b4e00" }, "Staff / intervención")), h("span", null, pill("g", "Sin partido"), " semana libre de competición")),
      h("div", { class: "legend", style: "margin-top:-4px" }, h("strong", { class: "small" }, "Semana tipo:"),
        h("span", null, h("span", { class: "ty g" }, "Regenerativo"), " lunes"), h("span", null, h("span", { class: "ty y" }, "Amarillo"), " volumen, HSR bajo"),
        h("span", null, h("span", { class: "ty r" }, "Rojo"), " contacto + HSR alto / partido"), h("span", null, h("span", { class: "ty o" }, "Naranja"), " potencia + velocidad"),
        h("span", null, h("span", { class: "ty n" }, "Descanso")), h("span", { class: "muted small" }, "Pasa el ratón por un día para ver el detalle de la sesión.")));
    const start = M.dayToDate(state.ws + 6); let y = start.getUTCFullYear(), m = start.getUTCMonth();
    const lastEv = ag.length ? M.dayToDate(ag[ag.length - 1].day) : start; const endKey = lastEv.getUTCFullYear() * 12 + lastEv.getUTCMonth();
    const dayOf = (yy, mm, dd) => M.toDay(`${dd}/${mm + 1}/${yy}`);
    // semana tipo: según los días que faltan para el próximo partido del calendario
    const mdays = ag.filter(e => e.isMatch).map(e => e.day);
    const plan = d => { const nx = mdays.find(x => x >= d); if (nx === undefined) return null; const k = nx - d; return (C.SEMANA_TIPO || {})[k] || null; };
    let guard = 0;
    while (y * 12 + m <= endKey && guard++ < 14) {
      const first = dayOf(y, m, 1), lastD = dayOf(m === 11 ? y + 1 : y, (m + 1) % 12, 1) - 1;
      const gStart = M.monday(first), gEnd = M.monday(lastD) + 6;
      const mondaysIn = []; for (let d = M.monday(first) + (M.weekday(first) === 0 ? 0 : 7); d <= lastD; d += 7) mondaysIn.push(d);
      const matchesIn = ag.filter(e => e.isMatch && e.day >= first && e.day <= lastD).length;
      const freeWeeks = mondaysIn.filter(w => !ag.some(e => e.isMatch && e.day >= w && e.day <= w + 6)).length;
      const grid = h("div", { class: "cal" }, h("div", { class: "dh" }, "Sem"), M.DAYS.map(d => h("div", { class: "dh" }, d)), h("div", { class: "dh" }, "Semana"));
      for (let w = gStart; w <= gEnd; w += 7) {
        grid.append(h("div", { class: "wk" }, String(M.isoWeek(w))));
        for (let d = w; d < w + 7; d++) {
          const md = M.mdCode(ag, d), evs = ag.filter(e => e.day === d), out = d < first || d > lastD;
          grid.append(h("div", { class: "day" + (out ? " out" : "") + (md === "MD" ? " match" : "") + (d === today ? " today" : "") },
            h("div", { class: "dn" }, h("span", null, String(M.dayToDate(d).getUTCDate())), h("span", { class: "md" }, md)),
            plan(d) ? h("div", { class: "plan ty " + plan(d).color, title: plan(d).detalle }, plan(d).nombre) : null,
            evs.map(e => h("div", { class: "ev" + (e.isMatch ? " m" : ""), title: [e.desc, e.place].filter(Boolean).join(" · ") }, e.isMatch ? matchCrests(e, 24) : null, e.desc))));
        }
        const nMatch = ag.filter(e => e.isMatch && e.day >= w && e.day <= w + 6).length;
        grid.append(h("div", { class: "ws " + (nMatch ? "busy" : "free") }, nMatch ? `${nMatch} partido${nMatch > 1 ? "s" : ""}` : "Sin partido"));
      }
      app.append(h("div", { class: "month" }, h("div", { class: "month-head" }, h("span", { class: "mname" }, `${M.MONTHS[m]} ${y}`),
        h("span", { class: "msum" }, `${mondaysIn.length} semanas · ${freeWeeks} sin partido · ${matchesIn} partido${matchesIn === 1 ? "" : "s"}`)), grid));
      m++; if (m === 12) { m = 0; y++; }
    }
  }

  // ---------- arranque ----------
  document.querySelectorAll("#tabs button").forEach(b => b.addEventListener("click", () => { state.page = b.dataset.page; render(); }));
  $("authBtn").addEventListener("click", () => state.token ? logout() : login());
  $("refreshBtn").addEventListener("click", refresh);
  buildWeeks(); setAuthUI(false);
  if (DEMO) { $("authBtn").hidden = true; const p = params.get("page"); if (p) state.page = p; refresh(); }
  else { $("welcomeLogin").addEventListener("click", login); if (!C.CLIENT_ID || !C.SPREADSHEET_ID) banner("Dashboard sin configurar: rellena CLIENT_ID y SPREADSHEET_ID en js/config.js (ver README). Mientras tanto puedes abrir la demostración.", true); }
})();
