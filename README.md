# Finanzas Pro 7.0 — Modo Cero Tedio y Saldos Blindados

## Qué cambia en v7.0
1. **Saldos Blindados (nunca suben ni bajan solos):**
   - **Fusión segura en 2 vías (PC + iPhone + Telegram + Gmail):** `mergeDatabases()` y el servidor en `Codigo.gs` fusionan movimientos por `id` respetando borrados (`deletedMovIds`) en lugar de sobrescribir la base completa.
   - **Edición y cuadre exacto de tarjetas:** Editar nombre, tasa o fecha en una tarjeta muestra su **saldo actual real** y nunca vuelve a recalcular mal sobre el historial; cuadrar ajusta la base limpiamente sin crear movimientos fantasma.
   - **Hero transparente en Inicio:** Muestra arriba tu **Dinero Real en tus Cuentas** (idéntico a la suma de tus bancos) y aparte cuánto está apartado en metas y libre para gastar.
   - **Limpiador de duplicados en 1 clic** dentro de *Movimientos*.
2. **Modo Cero Tedio (30 segundos a la semana):**
   - **Chequeo Rápido de Saldos (`⚡ Actualizar saldos`):** Abre tus bancos 1 vez a la semana, pon cuánto tienes hoy y la app calcula sola el gasto real y actualiza tus gráficas sin capturar ticket por ticket.
   - **Telegram interactivo sin abrir la app:** Botones de 1 toque (`Confirmar`, `Traspaso`, `Descartar`, `Ya pagué`, `Deshacer`), **notas de voz**, **fotos de tickets** y cuadre rápido (`saldo bbva 4500`).
   - **Guía de Apple Pay Automático (2 min)** en *Configuración → Apple Pay* para que cada pago con iPhone se registre solo.
