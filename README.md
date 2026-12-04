# VRAC · Dashboard del plan de rendimiento

Dashboard web del primer equipo del VRAC Quesos Entrepinares. Lee los datos de un Google Sheet central, que a su vez une 6 Google Sheets de entrada, uno por área. Se publica gratis en GitHub Pages.

```
Entrenadores ┐
Medicina     ┤
Prep. física ┼─ IMPORTRANGE ─► Sheet central ─► Sheets API (solo lectura, con la cuenta de quien entra) ─► Dashboard (GitHub Pages)
Nutrición    ┤                 (Plantilla, Objetivos, Agenda)
Readaptación ┤
Fisioterapia ┘
```

**En este repositorio solo hay código, nunca datos.** El dashboard pide iniciar sesión con Google y lee el Sheet central con la cuenta de quien entra. Quien no tenga acceso al Sheet no ve nada. Los datos se leen en el navegador y no se guardan en ningún sitio.

Demostración con jugadores ficticios: añade `?demo=1` a la dirección.

---

## 1. Subir los 7 Sheets a Google Drive

1. Crea una carpeta privada en Drive, por ejemplo "VRAC · Plan de rendimiento 2026-27".
2. Sube los 7 archivos: `VRAC_Central` y los 6 de área.
3. Abre cada uno y conviértelo con Archivo → Guardar como Hojas de cálculo de Google. Trabaja siempre con la versión convertida.
4. En cada Sheet: Archivo → Configuración → Configuración regional **España**, zona horaria **Madrid**.

## 2. Vincular los Sheets

1. **Sheet central → pestaña Config**: pega en la columna B la URL de cada Sheet de área.
2. **Sheet central → cada pestaña `Imp_…`**: pasa el ratón por la celda A1 y pulsa **Permitir acceso**. Solo hace falta la primera vez.
3. **Cada Sheet de área → pestaña Jugadores**: pega en B1 la URL del Sheet central y pulsa **Permitir acceso** en A3. Desde ese momento, el desplegable de jugadores sale de la Plantilla central.

Si alguna fórmula `IMPORTRANGE` aparece como texto tras la conversión, cópiala de la columna D de Config y pégala en A1 de su pestaña `Imp_`.

## 3. Permisos de Drive

| Sheet | Quién lo edita | Quién lo ve |
|---|---|---|
| Cada Sheet de área | Su área + el administrador | Su área |
| Sheet central | Administrador | Todo el que vaya a usar el dashboard |

Para ver el dashboard hay que tener acceso de lectura al Sheet central. Ese Sheet contiene los datos de Medicina y Fisioterapia a través de las pestañas `Imp_`, así que solo debe compartirse con el staff autorizado. Son datos de salud: confirmad con el club quién es el responsable del tratamiento (RGPD).

## 4. Crear el acceso de Google (una sola vez, unos 15 minutos)

1. Entra en [console.cloud.google.com](https://console.cloud.google.com) y crea un proyecto, por ejemplo "VRAC Dashboard".
2. **APIs y servicios → Biblioteca**: activa **Google Sheets API**.
3. **Pantalla de consentimiento de OAuth**:
   - Si el club tiene Google Workspace y todo el staff usa cuentas del club: tipo **Interno**.
   - Si no: tipo **Externo**, en modo **Prueba**, y añade como usuarios de prueba los correos de Google del staff (hasta 100).
   - Permiso que se pide: `.../auth/spreadsheets.readonly` (solo lectura).
4. **Credenciales → Crear credenciales → ID de cliente de OAuth → Aplicación web**.
   - Orígenes de JavaScript autorizados: `https://TU-USUARIO.github.io` (y, si quieres probar en tu ordenador, `http://localhost:8000`).
   - Copia el **ID de cliente**, que termina en `.apps.googleusercontent.com`.

## 5. Publicar en GitHub Pages

1. Crea un repositorio en GitHub, por ejemplo `vrac-dashboard`. Puede ser público: no contiene datos.
2. Sube todo el contenido de esta carpeta a la raíz del repositorio.
3. Edita `js/config.js`:
   - `CLIENT_ID`: el ID de cliente del paso 4.
   - `SPREADSHEET_ID`: el código de la URL del Sheet central, entre `/d/` y `/edit`.
4. **Settings → Pages → Build and deployment → Deploy from a branch → main / (root)**.
5. En un minuto el dashboard estará en `https://TU-USUARIO.github.io/vrac-dashboard/`.

Escudo: si subes el escudo del club como `assets/escudo.png`, aparece en la cabecera.

## 6. Uso

- **Equipo**: estado de todos los jugadores en la semana elegida, con semáforos. Pulsa un nombre para abrir su perfil.
- **Jugador**: perfil individual con composición corporal frente a objetivos, carga de 8 semanas e historiales de cada área.
- **Carga y wellness**: mapa de calor de sRPE, ACWR, wellness y molestias de la semana.
- **Composición corporal**: % grasa frente a IMO y desviación respecto al objetivo de cada jugador.
- **Calendario**: meses de lunes a domingo, con partidos, MD-n/MD+n, eventos de staff y semanas sin partido.

Los datos se actualizan al abrir la página o pulsar **Actualizar**. La sesión de Google caduca cada hora aproximadamente; si aparece un aviso, vuelve a iniciar sesión.

## Wellness (formulario de los jugadores)

El dashboard lee el formulario de Google "Wellness 26/27" a través de dos pestañas del Sheet central:

- **Imp_wellness**: importa las respuestas (Config, fila 8).
- **Alias_wellness**: traduce el nombre o apodo con el que firma cada jugador ("Poncho", "E.T."…) a su nombre en la Plantilla. Si en la columna F aparece un nombre nuevo, añádelo en la columna A con su jugador.

Índice de wellness 0-100 (100 = mejor estado): media de sueño, fatiga, estrés, humor y molestia muscular, reescaladas según la dirección de cada pregunta. Semáforo frente a la media del propio jugador en los 28 días previos (rojo ≤ -1 DE, ámbar ≤ -0,5 DE). Con menos de 7 respuestas previas se usan valores absolutos (verde ≥ 70, rojo < 50). Si el formulario pasa a escala 1-5, cambia `ESCALA_MAX` a 5 en `js/config.js`.

## GPS (Catapult)

Sheet **VRAC_GPS** (pestaña Registro: una fila por jugador y sesión). El preparador pega las filas exportadas de Catapult OpenField; la columna Jugador se rellena sola con la pestaña Alias_GPS. El Sheet central lo importa en **Imp_gps** (Config, fila 9). El dashboard muestra distancia, alta velocidad, aceleraciones y velocidad máxima por semana en Equipo, Jugador y Carga.

## 7. Reglas para que nada se rompa

- No cambiar nombres de pestañas ni encabezados de columna; el dashboard los lee por nombre.
- Los jugadores se eligen siempre del desplegable. Un jugador nuevo se da de alta solo en la Plantilla central.
- Filas nuevas siempre debajo de la última.
- Los umbrales de los semáforos están en `js/config.js`; los objetivos antropométricos, en la pestaña Objetivos del Sheet central.

## Estructura del código

| Archivo | Qué hace |
|---|---|
| `index.html` | Página única |
| `css/styles.css` | Estilos (azul VRAC, adaptado a móvil) |
| `js/config.js` | ID de cliente, ID del Sheet y umbrales |
| `js/schema.js` | Columnas esperadas de cada Sheet (generado; debe coincidir con los Sheets) |
| `js/model.js` | Cálculos: estado médico vigente, última antropometría, desviación frente al objetivo, ACWR, wellness… |
| `js/app.js` | Inicio de sesión, lectura de la API y las 5 páginas |
| `js/demo.js` | Datos ficticios para `?demo=1` |
| `vendor/chart.umd.min.js` | Chart.js 4.6.2 (licencia MIT) |

## Tipografías e iconos

Barlow, Barlow Condensed e IBM Plex Mono (SIL Open Font License), servidas desde `assets/fonts`. Iconos de Lucide (licencia ISC), incrustados en `index.html`.
