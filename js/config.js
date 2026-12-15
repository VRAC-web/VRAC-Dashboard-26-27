// Configuración del dashboard. Es lo único que hay que editar al desplegar (ver README).
window.VRAC_CONFIG = {
  // ID de cliente OAuth de Google Cloud (tipo "Aplicación web"). Ejemplo: "1234-abc.apps.googleusercontent.com"
  CLIENT_ID: "51743783923-p2ft2q1q66gk0n445q0pvk4v2i827oh1.apps.googleusercontent.com",
  // ID del Sheet central: la parte de la URL entre /d/ y /edit
  SPREADSHEET_ID: "1XSi1W9K3DxvjOsu7b6tt8qZbiaYwCEzDfqJTjaJpnvM",
  // Umbrales de los semáforos (los mismos que en el Excel)
  THRESHOLDS: {
    acwr: { low: 0.8, high: 1.3, danger: 1.5 },
    wellness: { red: 15, amber: 18 },          // media 5-25: <15 rojo, 15-17,9 ámbar, ≥18 verde
    objective: { amber: 0.01, red: 0.05 },      // desviación frente al objetivo: ≤1 % verde, 1-5 % ámbar, >5 % rojo
    weightLoss: { amber: 0.01, red: 0.02 },     // % pérdida de peso en partido
    wellnessScore: { red: 50, amber: 70 },      // índice 0-100 (100 = mejor): <50 rojo, 50-69 ámbar, ≥70 verde
    wellnessZ: { red: -1, amber: -0.5 }         // frente a la media del propio jugador (28 días previos), en desviaciones típicas
  },
  // Tipo de día según el GPS (cabecera de la página Wellness diario).
  // Índice de carga del día = media de (distancia media del equipo / la de partido) y (alta velocidad media / la de partido),
  // tomando como referencia la media de los partidos (código MD) registrados en el GPS.
  // Amarillo = carga baja (< UMBRAL_CARGA); Naranja = carga alta sin contacto; Rojo = carga alta con contacto o partido.
  // El contacto (y, si se quiere, el color a mano) se marcan en la pestaña Sesiones del Sheet de GPS.
  DAY_TYPE: { UMBRAL_CARGA: 0.5, DIAS: 14 },
  // Formulario de wellness de los jugadores (pestañas Imp_wellness y Alias_wellness del Sheet central).
  // ESCALA_MAX: puntuación máxima de cada pregunta (10 ahora; poner 5 cuando el formulario pase a 1-5).
  // Cada pregunta se localiza por palabras de su encabezado; "mejor" indica qué extremo es el estado bueno.
  // Semana tipo del primer equipo, según los días que faltan para el partido (0 = día de partido).
  // color: y amarillo (carga baja) · o naranja (carga alta) · r rojo (alta + contacto / partido) · g regenerativo · n descanso
  SEMANA_TIPO: {
    6: { nombre: "Regenerativo", color: "g", detalle: "Mañana: sesión regenerativa" },
    5: { nombre: "Volumen · HSR bajo", color: "y", detalle: "Mañana: volumen de entrenamiento con HSR bajo · Tarde: gym pierna" },
    4: { nombre: "Descanso", color: "n", detalle: "Descanso" },
    3: { nombre: "Contacto · HSR alto", color: "r", detalle: "11:15 gym delanteros / campo tres cuartos · 12:15 al revés · 13:00-14:00 campo: contacto, melé, touch, HSR alto, aceleraciones y deceleraciones" },
    2: { nombre: "Potencia + velocidad", color: "o", detalle: "Mañana: gym potencia + campo velocidad" },
    1: { nombre: "Descanso", color: "n", detalle: "Descanso" },
    0: { nombre: "Partido", color: "r", detalle: "Partido (mañana)" }
  },
  WELLNESS: {
    ESCALA_MAX: 10,
    MIN_BASE: 7,  // respuestas mínimas en los 28 días previos para comparar con la media del jugador
    ITEMS: [
      { key: "sueno", label: "Sueño", match: "qué tal has dormido", mejor: "bajo" },
      { key: "fatiga", label: "Fatiga", match: "fatiga", mejor: "bajo" },
      { key: "estres", label: "Estrés", match: "estrés", mejor: "bajo" },
      { key: "humor", label: "Humor", match: "humor", mejor: "alto" },
      { key: "molestia", label: "Molestia muscular", short: "Molestia", match: "molestia muscular", mejor: "bajo" }
    ]
  }
};
