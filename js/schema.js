// Generado por build_sheets.py: no editar a mano
window.VRAC_SCHEMA = {
 "pos": [
  [
   "Pilier",
   "Delantero"
  ],
  [
   "Talonador",
   "Delantero"
  ],
  [
   "Segunda línea",
   "Delantero"
  ],
  [
   "Tercera línea",
   "Delantero"
  ],
  [
   "Medio melé",
   "Tres cuartos"
  ],
  [
   "Apertura",
   "Tres cuartos"
  ],
  [
   "Centro",
   "Tres cuartos"
  ],
  [
   "Ala",
   "Tres cuartos"
  ],
  [
   "Ala-Zaguero",
   "Tres cuartos"
  ],
  [
   "Zaguero",
   "Tres cuartos"
  ]
 ],
 "lists": {
  "Posición": [
   "Pilier",
   "Talonador",
   "Segunda línea",
   "Tercera línea",
   "Medio melé",
   "Apertura",
   "Centro",
   "Ala",
   "Ala-Zaguero",
   "Zaguero"
  ],
  "Estado médico": [
   "Apto",
   "Apto modificado",
   "No apto"
  ],
  "Adaptación": [
   "Sin restricciones",
   "Solo gimnasio",
   "Solo campo",
   "Sin contacto",
   "Carga reducida",
   "Solo readaptación",
   "Reposo",
   "Otra (ver motivo)"
  ],
  "Tipo sesión": [
   "Campo",
   "Gimnasio",
   "Campo + gimnasio",
   "Partido",
   "Recuperación",
   "Readaptación",
   "Test"
  ],
  "Sí/No": [
   "Sí",
   "No"
  ],
  "Tipo registro": [
   "Antropometría ISAK",
   "Pesaje partido",
   "Pesaje control",
   "Seguimiento / consulta"
  ],
  "Fase": [
   "1. Clínica / protección",
   "2. Readaptación gimnasio",
   "3. Readaptación en campo",
   "4. Vuelta al grupo sin contacto",
   "5. Vuelta al grupo con contacto",
   "Alta"
  ],
  "Tratamiento": [
   "Masaje / descarga",
   "Terapia manual",
   "Punción seca",
   "Vendaje",
   "Electroterapia",
   "Crioterapia / compresión",
   "Ejercicio terapéutico",
   "Valoración",
   "Otro"
  ],
  "Motivo fisio": [
   "Molestia",
   "Lesión",
   "Prevención",
   "Recuperación post-partido",
   "Readaptación"
  ],
  "Tipo entrenadores": [
   "Partido",
   "Entrenamiento",
   "Valoración semanal"
  ],
  "Convocatoria": [
   "Titular",
   "Suplente",
   "No convocado",
   "No disponible"
  ],
  "Conmoción": [
   "No",
   "GRTP etapa 1",
   "GRTP etapa 2",
   "GRTP etapa 3",
   "GRTP etapa 4",
   "GRTP etapa 5",
   "GRTP etapa 6 (alta)"
  ],
  "Región": [
   "Cabeza / cuello",
   "Hombro",
   "Brazo / codo",
   "Muñeca / mano",
   "Columna dorsal",
   "Columna lumbar",
   "Cadera / ingle",
   "Isquiotibiales",
   "Cuádriceps",
   "Aductores",
   "Rodilla",
   "Gemelo / sóleo",
   "Tobillo",
   "Pie",
   "Tórax / costillas",
   "Otra"
  ],
  "Tipo evento": [
   "Partido - División de Honor",
   "Partido - Copa del Rey",
   "Partido - Copa Ibérica",
   "Partido - Playoff",
   "Partido - Amistoso",
   "Reunión de staff",
   "Medición antropométrica",
   "Test físico",
   "Revisión médica",
   "Intervención nutricional",
   "Concentración / viaje",
   "Descanso / vacaciones",
   "Otro"
  ],
  "Área": [
   "Staff completo",
   "Entrenadores",
   "Medicina",
   "Preparación física",
   "Nutrición",
   "Readaptación",
   "Fisioterapia",
   "Club"
  ],
  "Lugar": [
   "Casa (Pepe Rojo)",
   "Fuera",
   "Neutral",
   "Instalaciones club",
   "Online"
  ]
 },
 "areas": [
  {
   "key": "entrenadores",
   "title": "Entrenadores",
   "color": "#1F4E79",
   "tab": "Imp_entrenadores",
   "cols": [
    "Fecha",
    "Jugador",
    "Tipo",
    "Rival / sesión",
    "Convocatoria",
    "Minutos",
    "Rendimiento (1-5)",
    "Actitud (1-5)",
    "Foco de mejora",
    "Comentario",
    "Entrenador"
   ],
   "range": "Imp_entrenadores!A1:K2001"
  },
  {
   "key": "medicina",
   "title": "Medicina",
   "color": "#C00000",
   "tab": "Imp_medicina",
   "cols": [
    "Fecha",
    "Jugador",
    "Estado",
    "Adaptación",
    "Motivo",
    "Región",
    "Conmoción (GRTP)",
    "Retorno previsto",
    "Próxima revisión",
    "Médico",
    "Observaciones"
   ],
   "range": "Imp_medicina!A1:K1501"
  },
  {
   "key": "prep_fisica",
   "title": "Preparación física",
   "color": "#548235",
   "tab": "Imp_prep_fisica",
   "cols": [
    "Fecha",
    "Jugador",
    "Tipo sesión",
    "Duración (min)",
    "RPE (0-10)",
    "sRPE (UA)",
    "Distancia (m)",
    "HSR (m)",
    "Sprint (m)",
    "Aceleraciones",
    "CMJ (cm)",
    "Sueño (1-5)",
    "Fatiga (1-5)",
    "Dolor muscular (1-5)",
    "Estrés (1-5)",
    "Ánimo (1-5)",
    "Wellness (5-25)",
    "Molestia",
    "Zona molestia",
    "Intensidad molestia (0-10)",
    "Observaciones"
   ],
   "range": "Imp_prep_fisica!A1:U8001"
  },
  {
   "key": "nutricion",
   "title": "Nutrición",
   "color": "#C55A11",
   "tab": "Imp_nutricion",
   "cols": [
    "Fecha",
    "Jugador",
    "Tipo registro",
    "Peso (kg)",
    "Σ8 pliegues (mm)",
    "% grasa",
    "Masa muscular (kg)",
    "IMO",
    "Peso pre-partido (kg)",
    "Peso post-partido (kg)",
    "% pérdida",
    "Litros a reponer",
    "Estrategia / plan",
    "Suplementación",
    "Adherencia (1-5)",
    "Observaciones"
   ],
   "range": "Imp_nutricion!A1:P2001"
  },
  {
   "key": "readaptacion",
   "title": "Readaptación",
   "color": "#7030A0",
   "tab": "Imp_readaptacion",
   "cols": [
    "Fecha",
    "Jugador",
    "Lesión / región",
    "Fase",
    "Contenidos",
    "Criterios superados",
    "Alta prevista",
    "Readaptador",
    "Observaciones",
    "Prevención"
   ],
   "range": "Imp_readaptacion!A1:J1001"
  },
  {
   "key": "fisioterapia",
   "title": "Fisioterapia",
   "color": "#0E7C86",
   "tab": "Imp_fisioterapia",
   "cols": [
    "Fecha",
    "Jugador",
    "Región",
    "Tratamiento",
    "Motivo",
    "EVA pre (0-10)",
    "EVA post (0-10)",
    "Fisioterapeuta",
    "Observaciones"
   ],
   "range": "Imp_fisioterapia!A1:I5001"
  }
 ],
 "plantilla": [
  "Dorsal",
  "Jugador",
  "Posición",
  "Línea",
  "Fecha nacimiento",
  "Altura (cm)",
  "Obj. IMO mín",
  "Obj. IMO máx",
  "Obj. % grasa mín",
  "Obj. % grasa máx",
  "Obj. Σ8 máx",
  "Observaciones",
  "Foto (URL)"
 ],
 "objCols": [
  "Posición",
  "IMO mín",
  "IMO máx",
  "% grasa mín",
  "% grasa máx",
  "Σ8 máx (mm)"
 ],
 "agenda": [
  "Fecha",
  "Hora",
  "Tipo",
  "Descripción",
  "Área",
  "Lugar",
  "Observaciones"
 ]
};
