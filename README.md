# Finanzas Pro 7.1 — Estabilización, Protección de Datos y Rediseño Fintech

## Cambios principales en v7.1
1. **Protección de datos y sincronización concurrente:**
   - `LockService` en `guardarEnSheetsCompleto()` para serializar escrituras simultáneas (PC, iPhone, Telegram, Gmail, Apple Pay).
   - Fusión bidireccional completa de movimientos y cuentas en servidor y cliente con `dbVersion` y respaldo automático previo en la hoja oculta `Backup_JSON`.
   - Cola offline por `opId` en `js/sync.js`: solo elimina operaciones confirmadas y reintenta automáticamente ante fallos de red (hasta 3 intentos).
   - `tombstones` persistentes (sin límite de 250) para que ningún movimiento eliminado reaparezca al sincronizar dispositivos antiguos.
   - `procesarAtajoIphone()` valida la lectura de Sheets (nunca crea base vacía ante error) e incorpora idempotencia anti-duplicados.
   - `revisarNotificacionesBancarias()` marca correos como procesados únicamente después de confirmar la escritura en Sheets.
2. **Motor financiero determinista:**
   - Recálculo en orden cronológico (`fecha` ASC, `id` ASC) idéntico en frontend (`engine.js`) y backend (`Codigo.gs`).
   - Tarjetas de crédito sin tope artificial en `$0`: los pagos superiores a la deuda o reembolsos se reflejan como **saldo a favor** y amplían el crédito disponible.
   - Conciliación auditable (tanto en web como en Telegram `saldo <cuenta> <monto>`) mediante movimientos `ajuste` etiquetados como *Conciliación* + fecha de última conciliación por cuenta.
3. **Rediseño UX/UI Fintech (iPhone-first + PC):**
   - Barra inferior móvil de 5 apartados (`Inicio · Movs · + Añadir · Presup. · Más`) sin botón flotante estorboso.
   - Hero de Inicio con selector `Semana / Quincena / Mes` y desglose separado de Cuentas, Efectivo, Libre para gastar, Deuda TC y Crédito disponible.
   - Historial agrupado por fecha (*Hoy*, *Ayer*, día/mes) con subtotales diarios.
