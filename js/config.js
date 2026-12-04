// Configuración del dashboard. Es lo único que hay que editar al desplegar (ver README).
window.VRAC_CONFIG = {
  // ID de cliente OAuth de Google Cloud (tipo "Aplicación web"). Ejemplo: "1234-abc.apps.googleusercontent.com"
  CLIENT_ID: "",
  // ID del Sheet central: la parte de la URL entre /d/ y /edit
  SPREADSHEET_ID: "1XSi1W9K3DxvjOsu7b6tt8qZbiaYwCEzDfqJTjaJpnvM",
  // Umbrales de los semáforos (los mismos que en el Excel)
  THRESHOLDS: {
    acwr: { low: 0.8, high: 1.3, danger: 1.5 },
    wellness: { red: 15, amber: 18 },          // media 5-25: <15 rojo, 15-17,9 ámbar, ≥18 verde
    objective: { amber: 0.01, red: 0.05 },      // desviación frente al objetivo: ≤1 % verde, 1-5 % ámbar, >5 % rojo
    weightLoss: { amber: 0.01, red: 0.02 }      // % pérdida de peso en partido
  }
};
