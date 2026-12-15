// Datos de demostración: jugadores y valores FICTICIOS, generados en el navegador.
// Sirven para ver el dashboard sin conectar Google. Nunca se usan cuando hay sesión iniciada.
window.VRAC_DEMO = function () {
  const S = window.VRAC_SCHEMA;
  let seed = 20261203;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const ri = (a, b) => Math.round(a + rnd() * (b - a));
  const rf = (a, b, d = 1) => +(a + rnd() * (b - a)).toFixed(d);
  const EPOCH = Date.UTC(1899, 11, 30);
  const n = new Date(); const today = Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - EPOCH) / 864e5);
  const mon = today - ((new Date(EPOCH + today * 864e5).getUTCDay() + 6) % 7);

  const roster = [
    ["Pilier", ["Iker Arana", "Rubén Solís", "Óscar Lozano", "Hugo Bermejo"]], ["Talonador", ["Dani Prieto", "Marcos Vela"]],
    ["Segunda línea", ["Jon Ugarte", "Álex Ferrer", "Sergio Nieto"]], ["Tercera línea", ["Pablo Rey", "Unai Goñi", "Luis Carmona", "Teo Barrios", "Gael Ruiz"]],
    ["Medio melé", ["Nico Herrán", "Raúl Pastor"]], ["Apertura", ["Mateo Ríos", "Adrián Vidal"]],
    ["Centro", ["Bruno Castro", "Diego Lafuente", "Iván Molina"]], ["Ala", ["Leo Salas", "Carlos Peña", "Joel Marín"]],
    ["Ala-Zaguero", ["Marc Ibáñez"]], ["Zaguero", ["Tomás Cuesta", "Ander Sáez"]]];
  const obj = Object.fromEntries([["Pilier", [4, 4.5, "", 16, 130]], ["Talonador", [4, 4.5, "", 16, 110]], ["Segunda línea", [3.5, 3.8, 8, 12, 90]],
    ["Tercera línea", [3.5, 3.8, 8, 12, 95]], ["Medio melé", [3.3, 3.5, 7, 11, 70]], ["Apertura", [3.5, 3.7, 9, 12, 70]], ["Centro", [3.3, 3.5, 7, 11, 80]],
    ["Ala", [3.3, 3.5, 7, 11, 70]], ["Ala-Zaguero", [3.3, 3.5, 7, 11, 70]], ["Zaguero", [3.3, 3.5, 7, 11, 60]]]);
  const fwd = p => ["Pilier", "Talonador", "Segunda línea", "Tercera línea"].includes(p);
  const plantilla = [S.plantilla]; const players = [];
  let dor = 1;
  roster.forEach(([pos, names]) => names.forEach(nm => {
    const o = obj[pos]; players.push({ nm, pos });
    plantilla.push([dor++, nm, pos, fwd(pos) ? "Delantero" : "Tres cuartos", today - ri(7000, 12000), ri(172, 200), o[0], o[1], o[2], o[3], o[4], ""]);
  }));
  const H = a => S.areas.find(x => x.key === a).cols;
  const row = (a, o) => H(a).map(h => o[h] ?? "");
  const areas = {}; S.areas.forEach(a => areas[a.key] = [H(a.key)]);
  const injured = players[6].nm, sore = players[9].nm, knock = players[15].nm, tired = [players[1].nm, players[12].nm];
  // nutrición: 3 antropometrías
  players.forEach((p, i) => {
    const base = { "Pilier": 118, "Talonador": 106, "Segunda línea": 112, "Tercera línea": 106, "Medio melé": 80, "Apertura": 84, "Centro": 95, "Ala": 88, "Ala-Zaguero": 88, "Zaguero": 86 }[p.pos] + rf(-6, 6);
    const o = obj[p.pos]; const fat0 = (o[3] || 12) + rf(-3, 4, 2); const imo0 = (o[0] + o[1]) / 2 + rf(-0.35, 0.2, 2);
    [-105, -70, -14].forEach((off, k) => {
      const fat = +(fat0 - k * rf(0.2, 0.9, 2)).toFixed(2), w = +(base - k * rf(0, 1.2)).toFixed(1);
      areas.nutricion.push(row("nutricion", { "Fecha": mon + off, "Jugador": p.nm, "Tipo registro": "Antropometría ISAK", "Peso (kg)": w,
        "Σ8 pliegues (mm)": +(fat * 7.5).toFixed(1), "% grasa": fat, "Masa muscular (kg)": +(w * 0.5).toFixed(2), "IMO": +(imo0 + k * 0.04).toFixed(2) }));
    });
    if (p.nm !== injured) {
      const pre = +(base + rf(-1, 1)).toFixed(1), post = +(pre * (1 - rf(0.003, 0.027, 3))).toFixed(1);
      areas.nutricion.push(row("nutricion", { "Fecha": mon - 1, "Jugador": p.nm, "Tipo registro": "Pesaje partido", "Peso pre-partido (kg)": pre, "Peso post-partido (kg)": post, "% pérdida": (pre - post) / pre }));
    }
  });
  // preparación física: 10 semanas
  const regs = ["Isquiotibiales", "Gemelo / sóleo", "Hombro", "Columna lumbar", "Rodilla", "Tobillo"];
  for (let w = 9; w >= 0; w--) {
    const m = mon - 7 * w;
    [[1, "Campo + gimnasio", 95, 6], [2, "Campo", 80, 7], [3, "Gimnasio", 60, 5], [4, "Campo", 70, 4], [6, "Partido", 80, 8]].forEach(([off, tipo, dur, rpe]) => {
      const d = m + off; if (d > today) return;
      players.forEach(p => {
        const inj = p.nm === injured && w <= 2;
        if (inj && tipo !== "Gimnasio") return;
        const du = tipo === "Partido" ? pick([80, 80, 60, 40, 20]) : dur;
        const r = { "Fecha": d, "Jugador": p.nm, "Tipo sesión": inj ? "Readaptación" : tipo, "Duración (min)": du,
          "RPE (0-10)": Math.max(2, Math.min(10, rpe + pick([-1, 0, 0, 1]) + (w === 0 && tired.includes(p.nm) ? 2 : 0))) };
        r["sRPE (UA)"] = r["Duración (min)"] * r["RPE (0-10)"];
        const f = fwd(p.pos) ? 0.95 : 1.15;
        r["Distancia (m)"] = Math.round(du * 65 * f * rf(0.9, 1.1)); r["HSR (m)"] = Math.round(du * 4 * f * rf(0.6, 1.4));
        r["Sprint (m)"] = Math.round(du * 0.8 * f * rf(0.3, 1.5)); r["Aceleraciones"] = ri(15, 45);
        if (off === 1) {
          const t = (w === 0 && tired.includes(p.nm)) ? 1 : 0;
          ["Sueño (1-5)", "Fatiga (1-5)", "Dolor muscular (1-5)", "Estrés (1-5)", "Ánimo (1-5)"].forEach(k => r[k] = Math.max(1, Math.min(5, pick([3, 4, 4, 4, 5]) - t - (k.startsWith("Dolor") ? t : 0))));
          r["Wellness (5-25)"] = ["Sueño (1-5)", "Fatiga (1-5)", "Dolor muscular (1-5)", "Estrés (1-5)", "Ánimo (1-5)"].reduce((s, k) => s + r[k], 0);
          r["CMJ (cm)"] = rf(36, 52);
        }
        if (rnd() < 0.05 || (p.nm === sore && w === 0 && off <= 2)) { r["Molestia"] = "Sí"; r["Zona molestia"] = p.nm === sore ? "Isquiotibiales" : pick(regs); r["Intensidad molestia (0-10)"] = ri(2, 5); }
        areas.prep_fisica.push(row("prep_fisica", r));
      });
    });
  }
  // medicina
  players.forEach(p => areas.medicina.push(row("medicina", { "Fecha": mon - 70, "Jugador": p.nm, "Estado": "Apto", "Adaptación": "Sin restricciones", "Conmoción (GRTP)": "No" })));
  areas.medicina.push(row("medicina", { "Fecha": mon - 18, "Jugador": injured, "Estado": "No apto", "Adaptación": "Solo readaptación", "Motivo": "Lesión muscular en readaptación", "Región": "Isquiotibiales", "Conmoción (GRTP)": "No", "Retorno previsto": mon + 14 }));
  areas.medicina.push(row("medicina", { "Fecha": mon + 1, "Jugador": sore, "Estado": "Apto modificado", "Adaptación": "Sin contacto", "Motivo": "Sobrecarga: sin contacto hasta el jueves", "Región": "Isquiotibiales", "Conmoción (GRTP)": "No", "Retorno previsto": mon + 4 }));
  areas.medicina.push(row("medicina", { "Fecha": mon, "Jugador": knock, "Estado": "Apto modificado", "Adaptación": "Solo campo", "Motivo": "Molestia en hombro: sin tren superior", "Región": "Hombro", "Conmoción (GRTP)": "No", "Retorno previsto": mon + 7 }));
  // readaptación
  [[-17, "2. Readaptación gimnasio", "Fuerza excéntrica e isometrías", "Sin dolor en isometría"], [-10, "3. Readaptación en campo", "Carrera lineal 70-80 % Vmax", "Nordic >80 % del lado sano"], [-3, "4. Vuelta al grupo sin contacto", "Integración parcial en sesión", "Sprint máximo sin dolor"]]
    .forEach(([off, fase, cont, crit]) => areas.readaptacion.push(row("readaptacion", { "Fecha": mon + off, "Jugador": injured, "Lesión / región": "Isquiotibiales", "Fase": fase, "Contenidos": cont, "Criterios superados": crit, "Alta prevista": mon + 14 })));
  [[sore, "Nórdicos + puente isquios 2x/sem"], [knock, "Estabilidad escapular + rotadores"], [players[2].nm, "Propiocepción tobillo"], [players[5].nm, "Copenhague + nórdicos"]]
    .forEach(([pl, txt]) => areas.readaptacion.push(row("readaptacion", { "Fecha": mon - 20, "Jugador": pl, "Fase": "Alta", "Prevención": txt })));
  // fisioterapia
  [[0, sore, "Isquiotibiales", "Masaje / descarga", "Molestia"], [1, sore, "Isquiotibiales", "Punción seca", "Molestia"], [3, sore, "Isquiotibiales", "Masaje / descarga", "Molestia"],
   [0, knock, "Hombro", "Terapia manual", "Molestia"], [2, knock, "Hombro", "Vendaje", "Prevención"], [0, players[2].nm, "Columna lumbar", "Terapia manual", "Recuperación post-partido"],
   [1, injured, "Isquiotibiales", "Ejercicio terapéutico", "Readaptación"], [-6, injured, "Isquiotibiales", "Masaje / descarga", "Readaptación"]]
    .forEach(([off, nm, reg, tr, mo]) => { if (mon + off <= today) areas.fisioterapia.push(row("fisioterapia", { "Fecha": mon + off, "Jugador": nm, "Región": reg, "Tratamiento": tr, "Motivo": mo, "EVA pre (0-10)": ri(3, 6), "EVA post (0-10)": ri(1, 3) })); });
  // entrenadores: partidos de las últimas semanas
  for (let w = 4; w >= 0; w--) players.forEach((p, i) => {
    if (p.nm === injured && w <= 2) return;
    const d = mon - 7 * w + 6; if (d > today) return;
    areas.entrenadores.push(row("entrenadores", { "Fecha": d, "Jugador": p.nm, "Tipo": "Partido", "Rival / sesión": "Partido de liga (demo)",
      "Convocatoria": i % 4 === 3 ? "Suplente" : "Titular", "Minutos": i % 4 === 3 ? 20 : pick([80, 80, 65]), "Rendimiento (1-5)": ri(2, 5), "Actitud (1-5)": ri(3, 5),
      "Comentario": i === 17 && w === 0 ? "Muy buena gestión del juego al pie" : "" }));
  });
  // agenda (calendario público + ejemplos de staff)
  const ag = [S.agenda];
  const D = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 864e5);
  [[D(2026, 12, 6), "Partido - Copa Ibérica", "Copa Ibérica · FINAL · VRAC – SL Benfica", "Casa (Pepe Rojo)"], [D(2026, 12, 13), "Partido - División de Honor", "DH J7 · VRAC – CRC Pozuelo", "Casa (Pepe Rojo)"],
   [D(2026, 12, 20), "Partido - División de Honor", "DH J8 · Silicius Alcobendas – VRAC", "Fuera"], [D(2027, 1, 10), "Partido - Copa del Rey", "Copa del Rey · Cuartos", ""],
   [D(2027, 1, 17), "Partido - División de Honor", "DH J9 · VRAC – UE Santboiana", "Casa (Pepe Rojo)"], [D(2027, 1, 24), "Partido - División de Honor", "DH J10 · Huesitos La Vila – VRAC", "Fuera"],
   [D(2027, 2, 7), "Partido - Copa del Rey", "Copa del Rey · Semifinal (si clasifica)", ""], [D(2027, 2, 14), "Partido - División de Honor", "DH J11 · VRAC – Complutense Cisneros", "Casa (Pepe Rojo)"],
   [D(2027, 2, 21), "Partido - División de Honor", "DH J12 · Recoletas Burgos – VRAC", "Fuera"], [D(2027, 3, 7), "Partido - División de Honor", "DH J13 · VRAC – AMPO Ordizia", "Casa (Pepe Rojo)"],
   [D(2027, 3, 14), "Partido - División de Honor", "DH J14 · El Salvador – VRAC", "Fuera"], [D(2027, 3, 21), "Partido - División de Honor", "DH J15 · VRAC – Liceo Francés", "Casa (Pepe Rojo)"],
   [D(2027, 4, 4), "Partido - División de Honor", "DH J16 · CRC Pozuelo – VRAC", "Fuera"], [D(2027, 4, 11), "Partido - División de Honor", "DH J17 · VRAC – Alcobendas", "Casa (Pepe Rojo)"],
   [D(2027, 4, 18), "Partido - División de Honor", "DH J18 · UE Santboiana – VRAC", "Fuera"], [D(2027, 5, 2), "Partido - Copa del Rey", "Copa del Rey · FINAL (si clasifica)", "Neutral"],
   [D(2026, 12, 9), "Reunión de staff", "Reunión de staff (ejemplo)", "Instalaciones club"], [D(2026, 12, 16), "Medición antropométrica", "Antropometría ISAK (ejemplo)", "Instalaciones club"],
   [D(2027, 1, 12), "Test físico", "Test CMJ y sprint (ejemplo)", "Instalaciones club"]]
    .forEach(([d, t, desc, l]) => ag.push([d, "", t, desc, "Staff completo", l, ""]));
  // formulario de wellness (escala 1-10 como el real; los jugadores firman con apodo)
  const wh = ["Marca temporal", "JUGADOR/PLAYER", "¿Puedes entrenar? ¿Are you available to train?", "Si tu respuesta fue no, ¿por qué? /If your answer was no, explain why ",
    "¿Qué tal has dormido?/How did you sleep?", "¿Cuantas horas has dormido? / How many hours have you slept?", "RPE", "Fatiga/Fatigue", "Estrés/Stress", "Humor/Mood",
    "Molestia muscular /Muscle soreness", "Dolor muscular / Muscle soreness", "Comentarios/Comments", "PESO/WEIGHT"];
  const wellness = [wh], alias = [["Nombre en el formulario", "Jugador (Plantilla)", "Revisión"]];
  players.forEach(p => alias.push([p.nm.split(" ")[0], p.nm, "OK"]));
  const zonasW = ["Isquiotibial", "Lumbar y glúteo", "Rodilla", "Hombro", "Tobillo", "Adcutor"];
  for (let d = mon - 55; d <= today; d++) {
    if ((new Date(EPOCH + d * 864e5).getUTCDay() + 6) % 7 === 6) continue; // domingo sin formulario
    players.forEach(p => {
      if (rnd() < 0.25) return;
      const bad = (d >= mon && (tired.includes(p.nm) || p.nm === sore)) ? 3 : 0;
      const c = v => Math.max(1, Math.min(10, v));
      const injured_ = p.nm === injured && d >= mon - 18;
      wellness.push([d + 0.35, p.nm.split(" ")[0], injured_ ? "No" : "Si", injured_ ? "Lesión isquio" : "", c(ri(1, 4) + bad), ri(6, 9), ri(2, 8),
        c(ri(1, 5) + bad), c(ri(1, 4) + (bad ? 2 : 0)), c(ri(6, 10) - bad), c(ri(1, 4) + bad), bad || rnd() < 0.15 ? pick(zonasW) : "Nada", "", rnd() < 0.3 ? rf(75, 120) : ""]);
    });
  }
  // GPS (formato del Sheet VRAC_GPS)
  const gh = ["Fecha", "Sesión", "Código (MD±n)", "Nombre GPS (como sale en Catapult)", "Jugador", "Posición GPS", "Duración (min)", "Distancia (m)", "m/min",
    "Distancia alta velocidad (m)", "Alta velocidad (m/min)", "Distancia banda vel. 1 (m)", "Esfuerzos alta velocidad", "Esfuerzos acel+decel", "Acel+decel/min",
    "General (% vs MD)", "Player Load", "Player Load/min", "Velocidad máx (km/h)", "Impactos IMA (banda 2+)", "Observaciones"];
  const gps = [gh];
  for (let w = 7; w >= 0; w--) [[1, "MD+2", 85], [3, "MD-3", 95], [4, "MD-2", 80], [6, "MD", 80]].forEach(([off, md, dur]) => {
    const d = mon - 7 * w + off; if (d > today) return;
    players.forEach(p => {
      if (p.nm === injured && w <= 2) return;
      const f = fwd(p.pos) ? 0.9 : 1.15, du = md === "MD" ? pick([80, 80, 60, 30]) : dur, mm = Math.round(rf(40, 75) * f * (md === "MD" ? 1.3 : 1));
      const dist = du * mm, hsr = Math.round(dist * rf(0.01, 0.08, 3) * f);
      gps.push([d, md === "MD" ? "Partido (demo)" : "Entrenamiento", md, p.nm, p.nm, fwd(p.pos) ? "FW" : "FB", du, dist, mm, hsr, Math.round(hsr / du), Math.round(dist * 0.05),
        ri(1, 15), ri(15, 60), "", ri(20, 120), Math.round(dist / 10), "", rf(24, 33), ri(0, 40), ""]);
    });
  });
  const sesiones = [["Fecha", "Sesión", "Contacto (Sí/No)", "Color manual (opcional)", "Notas"]];
  for (let w = 7; w >= 0; w--) sesiones.push([mon - 7 * w + 3, "Entrenamiento", "Sí", "", ""]);
  const rivales = [["Equipo", "Texto", "Escudo"], ["VRAC", "VRAC", "assets/escudo.png"], ["CRC Pozuelo", "Pozuelo", ""], ["Silicius Alcobendas", "Alcobendas", ""], ["SL Benfica", "Benfica", ""], ["UE Santboiana", "Santboiana", ""]];
  return { plantilla, objetivos: [S.objCols], agenda: ag, areas, wellness, alias, gps, sesiones, rivales };
};
