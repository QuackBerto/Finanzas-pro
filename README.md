# Finanzas Pro 6.5 — Bot de Telegram + Notificaciones Push Proactivas

## Novedades v6.5
- **Notificaciones Push en Telegram (100% gratis, sin Service Worker ni caché pegada):**
  - **Corte diario a las 9:00 AM:** Vencimientos de hoy/mañana (Netflix, servicios, deudas/MSI con fecha límite, cortes y pagos de TC), alertas de presupuesto (≥80% / 100%) y recordatorio de **Ritual de Quincena** en días de cobro.
  - **Aviso inmediato al detectar cargos en Gmail:** En cuanto el lector horario detecta movimientos bancarios nuevos, te avisa por Telegram.
- **Chat bidireccional (tu contador en Telegram 24/7):**
  - Comandos `/resumen`, `/tarjetas`, `/pagos`, `/ayuda`.
  - Registro de gastos/ingresos escribiendo natural (`120 tacos`, `350 gasolina nu`, `+8000 quincena`) con alerta instantánea de presupuesto.
  - Consultas a la cascada multi-modelo Gemini directamente desde el chat (`¿Me alcanza para...?`).
- **Configuración guiada sin fricción en *Configuración*:** Botón **Detectar** para obtener tu Chat ID automáticamente tras enviar `/start` a tu bot, interruptores independientes por tipo de alerta y botones de prueba.
