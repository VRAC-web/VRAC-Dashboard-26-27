// Lógica de cálculo: equivalente a las fórmulas del Excel (Resumen), pero en el navegador.
(function () {
  const S = window.VRAC_SCHEMA;
  const T = window.VRAC_CONFIG.THRESHOLDS;
  const EPOCH = Date.UTC(1899, 11, 30);

  // ---- fechas: se trabaja con "día serie" de Sheets (entero) ----
  function toDay(v) {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return Math.floor(v);
    const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; return Math.round((Date.UTC(y, +m[2] - 1, +m[1]) - EPOCH) / 864e5); }
    const t = Date.parse(v); return isNaN(t) ? null : Math.round((t - EPOCH) / 864e5);
  }
  function dayToDate(d) { return new Date(EPOCH + d * 864e5); }
  function todayDay() { const n = new Date(); return Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - EPOCH) / 864e5); }
  function weekday(d) { return (dayToDate(d).getUTCDay() + 6) % 7; } // 0 = lunes
  function monday(d) { return d - weekday(d); }
  function fmt(d, opt) {
    if (d === null || d === undefined) return "";
    const x = dayToDate(d);
    const dd = String(x.getUTCDate()).padStart(2, "0"), mm = String(x.getUTCMonth() + 1).padStart(2, "0");
    return opt === "short" ? `${dd}/${mm}` : `${dd}/${mm}/${x.getUTCFullYear()}`;
  }
  const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  function num(v) { if (v === null || v === undefined || v === "") return null; const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", ".")); return isNaN(n) ? null : n; }
  function str(v) { return v === null || v === undefined ? "" : String(v).trim(); }
  function isoWeek(d) {
    const x = dayToDate(d); const t = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()));
    const dn = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - dn + 3);
    const fy = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    return 1 + Math.round(((t - fy) / 864e5 - 3 + ((fy.getUTCDay() + 6) % 7)) / 7);
  }

  // ---- normalización de tablas (array de filas con encabezado en la primera) ----
  function rowsToObjects(values, expectedCols) {
    if (!values || !values.length) return [];
    const head = values[0].map(str);
    const missing = expectedCols ? expectedCols.filter(c => !head.includes(c)) : [];
    const out = [];
    for (let i = 1; i < values.length; i++) {
      const r = values[i]; if (!r || !r.length) continue;
      const o = { _i: i };
      head.forEach((h, j) => { if (h) o[h] = r[j] === undefined ? "" : r[j]; });
      out.push(o);
    }
    out.missing = missing;
    return out;
  }

  // Enlace de foto: solo https. Un enlace de Google Drive se convierte a su miniatura (se ve con la sesión de Google del usuario).
  function fotoUrl(v) {
    const u = str(v); if (!/^https:\/\//i.test(u)) return "";
    const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w200` : u;
  }
  function prepare(raw) {
    // raw: {plantilla, objetivos, agenda, areas:{key: values}}
    const warnings = [];
    const plant = rowsToObjects(raw.plantilla, S.plantilla);
    if (plant.missing.length) warnings.push("Plantilla: faltan columnas " + plant.missing.join(", "));
    const posOrder = Object.fromEntries(S.pos.map((p, i) => [p[0], i]));
    const lineOf = Object.fromEntries(S.pos.map(p => [p[0], p[1]]));
    const players = plant.filter(p => str(p["Jugador"])).map((p, i) => ({
      name: str(p["Jugador"]), dorsal: str(p["Dorsal"]), pos: str(p["Posición"]),
      line: str(p["Línea"]) || lineOf[str(p["Posición"])] || "", birth: toDay(p["Fecha nacimiento"]), height: num(p["Altura (cm)"]),
      foto: fotoUrl(p["Foto (URL)"]),
      obj: { imoMin: num(p["Obj. IMO mín"]), imoMax: num(p["Obj. IMO máx"]), fatMin: num(p["Obj. % grasa mín"]),
             fatMax: num(p["Obj. % grasa máx"]), s8Max: num(p["Obj. Σ8 máx"]) },
      order: (posOrder[str(p["Posición"])] ?? 99) * 1000 + i
    })).sort((a, b) => a.order - b.order);
    const names = new Set(players.map(p => p.name));
    const areas = {};
    S.areas.forEach(a => {
      const rows = rowsToObjects(raw.areas[a.key], a.cols);
      if (raw.areas[a.key] && raw.areas[a.key].length && rows.missing.length) warnings.push(`${a.title}: faltan columnas ${rows.missing.join(", ")}`);
      const ok = rows.filter(r => str(r["Jugador"]) && toDay(r["Fecha"]) !== null).map(r => (r._d = toDay(r["Fecha"]), r));
      const unknown = new Set(ok.filter(r => !names.has(str(r["Jugador"]))).map(r => str(r["Jugador"])));
      if (unknown.size) warnings.push(`${a.title}: jugadores que no están en la Plantilla: ${[...unknown].slice(0, 5).join(", ")}${unknown.size > 5 ? "…" : ""}`);
      ok.sort((x, y) => x._d - y._d || x._i - y._i);
      areas[a.key] = ok;
    });
    // ---- antropometría ISAK (pestaña Antropometria del Sheet de Nutrición, mismo formato que la plantilla de Guillermo) ----
    // Posiciones fijas de columna: A nombre, E fecha valoración, G peso, AE % grasa, AG masa muscular, AI IMO, AJ Σ8, BI jugador (Plantilla)
    const av = raw.antro || [];
    let nAntro = 0; const antroUnknown = new Set();
    for (let i = 1; i < av.length; i++) {
      const r = av[i]; if (!r) continue;
      const pl = str(r[60]) || str(r[0]), d = toDay(r[4]);
      if (!pl || d === null) continue;
      if (!names.has(pl)) { antroUnknown.add(pl); continue; }
      areas.nutricion.push({ _i: 100000 + i, _d: d, "Fecha": d, "Jugador": pl, "Tipo registro": "Antropometría ISAK",
        "Peso (kg)": num(r[6]), "% grasa": num(r[30]), "Masa muscular (kg)": num(r[32]), "IMO": num(r[34]), "Σ8 pliegues (mm)": num(r[35]) });
      nAntro++;
    }
    if (antroUnknown.size) warnings.push(`Antropometría: nombres que no están en la Plantilla (añádelos en Antropometria!BK:BL): ${[...antroUnknown].join(", ")}`);
    if (nAntro) areas.nutricion.sort((x, y) => x._d - y._d || x._i - y._i);
    const agenda = rowsToObjects(raw.agenda, S.agenda).filter(r => toDay(r["Fecha"]) !== null).map(r => ({
      day: toDay(r["Fecha"]), hour: r["Hora"], type: str(r["Tipo"]), desc: str(r["Descripción"]), area: str(r["Área"]), place: str(r["Lugar"]),
      isMatch: str(r["Tipo"]).toLowerCase().startsWith("partido")
    })).sort((a, b) => a.day - b.day);
    // ---- rivales y escudos: se localizan en la descripción del partido, en el orden en que aparecen ----
    const rivals = (raw.rivales || []).slice(1).filter(r => r && str(r[0])).map(r => ({ name: str(r[0]),
      keys: (str(r[1]) || str(r[0])).split(";").map(x => x.trim().toLowerCase()).filter(Boolean), crest: fotoUrl(r[2]) || (/^assets\//.test(str(r[2])) ? str(r[2]) : "") }));
    agenda.forEach(e => { if (!e.isMatch) return; const low = e.desc.toLowerCase();
      e.teams = rivals.map(t => ({ t, i: Math.min(...t.keys.map(k => { const j = low.indexOf(k); return j < 0 ? Infinity : j; })) }))
        .filter(x => x.i !== Infinity).sort((a, b) => a.i - b.i).map(x => x.t); });
    // ---- formulario de wellness ----
    const W = window.VRAC_CONFIG.WELLNESS;
    const alias = {};
    (raw.alias || []).slice(1).forEach(r => { const a = str(r[0]), j = str(r[1]); if (a && j) alias[a.toLowerCase()] = j; });
    const wl = [];
    const wv = raw.wellness || [];
    if (wv.length > 1) {
      const head = wv[0].map(h => str(h).toLowerCase());
      const col = kw => head.findIndex(h => h.includes(kw));
      const ci = { ts: col("marca temporal"), name: col("jugador"), avail: col("puedes entrenar"), why: col("por qué"),
        horas: col("horas"), rpe: col("rpe"), zona: col("dolor muscular"), com: col("comentarios"), peso: col("peso") };
      W.ITEMS.forEach(it => ci[it.key] = col(it.match));
      const sinAlias = new Set();
      for (let i = 1; i < wv.length; i++) {
        const r = wv[i]; if (!r || !str(r[ci.name])) continue;
        const raw_ = str(r[ci.name]), pl = alias[raw_.toLowerCase()] || (names.has(raw_) ? raw_ : null);
        const d = toDay(r[ci.ts]); if (d === null) continue;
        if (!pl) { sinAlias.add(raw_); continue; }
        const o = { _d: d, _i: i, player: pl, avail: str(r[ci.avail]), why: str(r[ci.why]), horas: num(r[ci.horas]), rpe: num(r[ci.rpe]),
          zona: str(r[ci.zona]), com: str(r[ci.com]), peso: num(r[ci.peso]) };
        const scores = [];
        W.ITEMS.forEach(it => { const v = ci[it.key] >= 0 ? num(r[ci[it.key]]) : null; o[it.key] = v;
          if (v !== null) { const x = Math.min(Math.max(v, 1), W.ESCALA_MAX); scores.push(it.mejor === "bajo" ? (W.ESCALA_MAX - x) / (W.ESCALA_MAX - 1) : (x - 1) / (W.ESCALA_MAX - 1)); } });
        o.score = scores.length ? 100 * scores.reduce((a, b) => a + b, 0) / scores.length : null;
        if (o.peso !== null && (o.peso < 40 || o.peso > 200)) o.peso = null;
        wl.push(o);
      }
      if (sinAlias.size) warnings.push(`Wellness: nombres del formulario sin asignar en Alias_wellness: ${[...sinAlias].join(", ")}`);
      wl.sort((a, b) => a._d - b._d || a._i - b._i);
    }
    // ---- GPS (Catapult) ----
    const gps = [];
    const gv = raw.gps || [];
    if (gv.length > 1) {
      const head = gv[0].map(h => str(h));
      const ix = h => head.indexOf(h);
      const G = { fecha: ix("Fecha"), sesion: ix("Sesión"), md: ix("Código (MD±n)"), jug: ix("Jugador"), dur: ix("Duración (min)"), dist: ix("Distancia (m)"),
        mmin: ix("m/min"), hsr: ix("Distancia alta velocidad (m)"), hse: ix("Esfuerzos alta velocidad"), acc: ix("Esfuerzos acel+decel"),
        gen: ix("General (% vs MD)"), pl: ix("Player Load"), vmax: ix("Velocidad máx (km/h)"), ima: ix("Impactos IMA (banda 2+)") };
      for (let i = 1; i < gv.length; i++) {
        const r = gv[i]; if (!r) continue;
        const pl = str(r[G.jug]), d = toDay(r[G.fecha]);
        if (!pl || d === null || pl.startsWith("⚠")) continue;
        const o = { _d: d, _i: i, player: pl, sesion: str(r[G.sesion]), md: str(r[G.md]) };
        ["dur", "dist", "mmin", "hsr", "hse", "acc", "gen", "pl", "vmax", "ima"].forEach(k => o[k] = G[k] >= 0 ? num(r[G[k]]) : null);
        gps.push(o);
      }
      gps.sort((a, b) => a._d - b._d || a._i - b._i);
      const sinJ = gv.slice(1).filter(r => r && str(r[G.jug]).startsWith("⚠")).length;
      if (sinJ) warnings.push(`GPS: ${sinJ} filas con nombres que faltan en Alias_GPS (Sheet de GPS)`);
    }
    // ---- sesiones GPS (contacto / color manual) ----
    const sesiones = {};
    (raw.sesiones || []).slice(1).forEach(r => { const d = r && toDay(r[0]); if (d === null || d === undefined) return;
      sesiones[d] = { nombre: str(r[1]), contacto: /^s/i.test(str(r[2])), manual: str(r[3]).toLowerCase(), notas: str(r[4]) }; });
    const byPlayer = {};
    players.forEach(p => { byPlayer[p.name] = { wellness: [], gps: [] }; S.areas.forEach(a => byPlayer[p.name][a.key] = []); });
    wl.forEach(o => { if (byPlayer[o.player]) byPlayer[o.player].wellness.push(o); });
    gps.forEach(o => { if (byPlayer[o.player]) byPlayer[o.player].gps.push(o); });
    S.areas.forEach(a => areas[a.key].forEach(r => { const n = str(r["Jugador"]); if (byPlayer[n]) byPlayer[n][a.key].push(r); }));
    return { players, areas, agenda, rivals, byPlayer, warnings, wellness: wl, hasWellness: wl.length > 0, gps, hasGps: gps.length > 0, sesiones };
  }

  // ---- semáforos ----
  function devFrom(v, mn, mx) {
    if (v === null) return null;
    if (mn !== null && v < mn) return (mn - v) / mn;
    if (mx !== null && v > mx) return (v - mx) / mx;
    return 0;
  }
  const lvlDev = d => d === null ? "n" : d > T.objective.red ? "r" : d > T.objective.amber ? "a" : "g";
  const lvlAcwr = v => v === null ? "n" : v > T.acwr.danger ? "r" : (v < T.acwr.low || v > T.acwr.high) ? "a" : "g";
  const lvlWell = v => v === null ? "n" : v < T.wellness.red ? "r" : v < T.wellness.amber ? "a" : "g";
  const lvlWf = w => {
    if (!w || w.score === null) return "n";
    const TW = T.wellnessScore, TZ = T.wellnessZ;
    if (w.z !== null) return w.z <= TZ.red ? "r" : w.z <= TZ.amber ? "a" : "g";
    return w.score < TW.red ? "r" : w.score < TW.amber ? "a" : "g";
  };
  const lvlLoss = v => v === null ? "n" : v > T.weightLoss.red ? "r" : v > T.weightLoss.amber ? "a" : "g";
  const lvlMed = s => s === "Apto" ? "g" : s === "Apto modificado" ? "a" : s === "No apto" ? "r" : "n";

  const last = (arr, pred) => { for (let i = arr.length - 1; i >= 0; i--) if (pred(arr[i])) return arr[i]; return null; };
  const inRange = (r, a, b) => r._d >= a && r._d <= b;
  const avg = xs => xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
  const uniq = xs => [...new Set(xs.filter(Boolean))];

  function weekLoad(rows, ws) { return rows.filter(r => inRange(r, ws, ws + 6)).reduce((s, r) => s + (num(r["sRPE (UA)"]) ?? ((num(r["Duración (min)"]) ?? 0) * (num(r["RPE (0-10)"]) ?? 0))), 0); }

  function status(D, p, ws) {
    const we = ws + 6, b = D.byPlayer[p.name], o = {};
    // medicina
    const m = last(b.medicina, r => r._d <= we);
    o.med = m ? { estado: str(m["Estado"]) || "Sin evaluar", adapt: str(m["Adaptación"]), motivo: str(m["Motivo"]), region: str(m["Región"]),
                  grtp: str(m["Conmoción (GRTP)"]), retorno: toDay(m["Retorno previsto"]), fecha: m._d } : { estado: "Sin evaluar" };
    // nutrición
    const nu = b.nutricion.filter(r => r._d <= we);
    const lastWith = col => last(nu, r => num(r[col]) !== null);
    const w1 = lastWith("Peso (kg)");
    const w0 = w1 ? last(nu, r => num(r["Peso (kg)"]) !== null && (r._d < w1._d || (r._d === w1._d && r._i < w1._i))) : null;
    const fat = lastWith("% grasa"), mm = lastWith("Masa muscular (kg)"), imo = lastWith("IMO"), s8 = lastWith("Σ8 pliegues (mm)");
    const loss = last(nu, r => num(r["% pérdida"]) !== null && r._d >= ws - 7);
    o.nut = {
      peso: w1 ? num(w1["Peso (kg)"]) : null, delta: w1 && w0 ? num(w1["Peso (kg)"]) - num(w0["Peso (kg)"]) : null,
      grasa: fat ? num(fat["% grasa"]) : null, mm: mm ? num(mm["Masa muscular (kg)"]) : null, imo: imo ? num(imo["IMO"]) : null,
      s8: s8 ? num(s8["Σ8 pliegues (mm)"]) : null, fecha: fat ? fat._d : (w1 ? w1._d : null), perdida: loss ? num(loss["% pérdida"]) : null
    };
    o.nut.devGrasa = devFrom(o.nut.grasa, p.obj.fatMin, p.obj.fatMax);
    o.nut.devImo = devFrom(o.nut.imo, p.obj.imoMin, p.obj.imoMax);
    o.nut.devS8 = devFrom(o.nut.s8, null, p.obj.s8Max);
    // preparación física
    const pf = b.prep_fisica;
    const load = weekLoad(pf, ws);
    // ACWR "rodante": últimos 7 días (hasta hoy si la semana está en curso) / media semanal de los 28 días anteriores
    const end = Math.min(we, todayDay());
    const acute = weekLoad(pf, end - 6);
    const chronic = [1, 2, 3, 4].reduce((s, k) => s + weekLoad(pf, end - 6 - 7 * k), 0) / 4;
    const wk = pf.filter(r => inRange(r, ws, we));
    const mol = wk.filter(r => str(r["Molestia"]) === "Sí");
    o.pf = { load: wk.length ? load : null, sessions: wk.length, acwr: chronic > 0 && acute > 0 ? acute / chronic : null,
             well: avg(wk.map(r => num(r["Wellness (5-25)"])).filter(x => x !== null)),
             molestias: mol.length, zonas: uniq(mol.map(r => str(r["Zona molestia"]))),
             cmj: (last(pf.filter(r => r._d <= we), r => num(r["CMJ (cm)"]) !== null) || {})["CMJ (cm)"] ?? null };
    // wellness (formulario)
    const wf = b.wellness;
    if (wf.length || D.hasWellness) {
      const end2 = Math.min(we, todayDay());
      const inW = wf.filter(r => inRange(r, ws, we));
      const base = wf.filter(r => r._d >= ws - 28 && r._d < ws && r.score !== null).map(r => r.score);
      const sc = inW.map(r => r.score).filter(x => x !== null);
      const mean = avg(sc), bm = avg(base);
      const sd = base.length > 1 ? Math.sqrt(base.reduce((s, x) => s + (x - bm) ** 2, 0) / (base.length - 1)) : null;
      const lastR = last(wf, r => r._d <= end2);
      const z = mean !== null && sd && base.length >= window.VRAC_CONFIG.WELLNESS.MIN_BASE ? (mean - bm) / sd : null;
      const zonas = uniq(inW.map(r => r.zona).flatMap(zz => zz.split(/,\s*/)).filter(zz => zz && !/^nada$/i.test(zz) && !/^otro$/i.test(zz)));
      o.wf = { n: inW.length, score: mean, base: bm, z, last: lastR, noDisp: inW.filter(r => /^no/i.test(r.avail)),
               horas: avg(inW.map(r => r.horas).filter(x => x !== null)), zonas,
               peso: (last(wf, r => r._d <= end2 && r.peso !== null) || {}).peso ?? null,
               comments: inW.filter(r => r.com).map(r => r.com) };
      o.pf.well = null; // el wellness sale del formulario
      o.pf.zonas = uniq([...o.pf.zonas, ...zonas]);
      o.pf.molestias = Math.max(o.pf.molestias, inW.filter(r => r.zona && !/^nada$/i.test(r.zona)).length);
    }
    // GPS
    const gw = b.gps.filter(r => inRange(r, ws, we));
    const sum = k => gw.some(r => r[k] !== null) ? gw.reduce((t, r) => t + (r[k] || 0), 0) : null;
    const mx = k => gw.some(r => r[k] !== null) ? Math.max(...gw.filter(r => r[k] !== null).map(r => r[k])) : null;
    o.gps = { n: gw.length, dist: sum("dist"), hsr: sum("hsr"), acc: sum("acc"), pl: sum("pl"), ima: sum("ima"), vmax: mx("vmax"),
              mmin: avg(gw.map(r => r.mmin).filter(x => x !== null)), last: last(b.gps, r => r._d <= we),
              vmaxSeason: b.gps.some(r => r.vmax !== null) ? Math.max(...b.gps.filter(r => r.vmax !== null).map(r => r.vmax)) : null };
    // fisio
    const fi = b.fisioterapia.filter(r => inRange(r, ws, we));
    o.fisio = { n: fi.length, trat: uniq(fi.map(r => `${str(r["Tratamiento"])}${str(r["Región"]) ? " (" + str(r["Región"]) + ")" : ""}`)) };
    // readaptación
    const re = last(b.readaptacion, r => r._d <= we);
    o.read = re && str(re["Fase"]) !== "Alta" ? { fase: str(re["Fase"]), lesion: str(re["Lesión / región"]), alta: toDay(re["Alta prevista"]) } : null;
    const pv = last(b.readaptacion, r => r._d <= we && str(r["Prevención"]));
    o.prev = pv ? { txt: str(pv["Prevención"]), fecha: pv._d } : null;
    // entrenadores
    const en = b.entrenadores.filter(r => inRange(r, ws, we));
    const com = last(en, r => str(r["Comentario"]) || str(r["Foco de mejora"]));
    o.coach = { min: en.length ? en.reduce((s, r) => s + (num(r["Minutos"]) || 0), 0) : null,
                rend: avg(en.map(r => num(r["Rendimiento (1-5)"])).filter(x => x !== null)),
                comment: com ? (str(com["Comentario"]) || str(com["Foco de mejora"])) : "" };
    return o;
  }

  // ---- tipo de día según GPS ----
  function dayType(D, d) {
    const cfg = window.VRAC_CONFIG.DAY_TYPE, ses = D.sesiones[d] || {};
    const rows = D.gps.filter(r => r._d === d && (r.dist || 0) > 500);
    const md = rows.length ? rows[0].md : "";
    const mean = (rs, k) => { const v = rs.map(r => r[k]).filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const info = { n: rows.length, md, dist: mean(rows, "dist"), hsr: mean(rows, "hsr"), acc: mean(rows, "acc"), contacto: !!ses.contacto, nombre: ses.nombre || (rows[0] || {}).sesion || "" };
    const man = { amarillo: "y", naranja: "o", rojo: "r", descanso: "n" }[ses.manual];
    if (!rows.length) return Object.assign(info, { color: man || "n", label: man ? ses.manual : "Sin GPS", idx: null });
    const mdRows = D.gps.filter(r => r.md === "MD" && (r.dist || 0) > 500 && r._d < d + 1);
    const ref = mdRows.length ? mdRows : D.gps.filter(r => r.md === "MD" && (r.dist || 0) > 500);
    let idx = null;
    if (ref.length) {
      const rd = mean(ref, "dist"), rh = mean(ref, "hsr");
      const parts = [rd ? info.dist / rd : null, rh ? info.hsr / rh : null].filter(x => x !== null);
      idx = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null;
    }
    info.idx = idx;
    let color;
    if (man) color = man;
    else if (md === "MD") color = "r";
    else if (idx === null) color = "o";
    else if (idx < cfg.UMBRAL_CARGA) color = "y";
    else color = info.contacto ? "r" : "o";
    info.color = color;
    info.label = { y: "Carga baja", o: "Carga alta", r: md === "MD" ? "Partido" : "Alta + contacto", n: "Descanso" }[color];
    return info;
  }
  // nivel de un valor de wellness de un día frente a la media del jugador en los 28 días previos
  function wellDayLevel(rows, r) {
    const W = window.VRAC_CONFIG.WELLNESS, TW = T.wellnessScore, TZ = T.wellnessZ;
    if (!r || r.score === null) return "n";
    const base = rows.filter(x => x._d >= r._d - 28 && x._d < r._d && x.score !== null).map(x => x.score);
    if (base.length >= W.MIN_BASE) {
      const m = base.reduce((a, b) => a + b, 0) / base.length, sd = Math.sqrt(base.reduce((a, x) => a + (x - m) ** 2, 0) / (base.length - 1));
      if (sd > 0) { const z = (r.score - m) / sd; return z <= TZ.red ? "r" : z <= TZ.amber ? "a" : "g"; }
    }
    return r.score < TW.red ? "r" : r.score < TW.amber ? "a" : "g";
  }

  function mdCode(agenda, d) {
    const matches = agenda.filter(e => e.isMatch).map(e => e.day);
    const next = matches.find(x => x >= d), prev = [...matches].reverse().find(x => x <= d);
    if (next === d) return "MD";
    if (prev !== undefined && d - prev === 1) return "MD+1";
    if (next !== undefined && next - d <= 6) return "MD-" + (next - d);
    if (prev !== undefined && d - prev <= 2) return "MD+" + (d - prev);
    return "";
  }

  window.VRAC_MODEL = { toDay, dayToDate, todayDay, monday, weekday, fmt, MONTHS, DAYS, num, str, isoWeek, prepare, status, weekLoad,
    devFrom, lvlDev, lvlAcwr, lvlWell, lvlWf, lvlLoss, lvlMed, mdCode, last, dayType, wellDayLevel };
})();
