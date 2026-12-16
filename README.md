# Finanzas Pro 5.0 — Contador de Bolsillo con IA Multi-Modelo

## Novedades v5.0
- **Interfaz Profesional (Fintech Ejecutiva):** Hero con degradado sutil, tipografía `tabular-nums`, anillos SVG de progreso, formularios ocultos en paneles desplegables (`+`) para cero ruido visual y modo oscuro/claro.
- **Cascada Multi-Modelo Gemini en `Codigo.gs`:**
  - Texto/Acciones: `gemini-3.5-flash-lite` → `gemini-3.8-flash` → `gemini-4-hydrogen` → `gemini-3.1-flash-lite` → `gemini-2.5-flash`.
  - Tickets/Visión: `gemini-3.8-flash` → `gemini-3.5-flash-lite` → `gemini-4-hydrogen` → `gemini-3.1-flash-lite` → `gemini-2.5-flash`.
  - Si un modelo falla (429, 404, saturación o JSON inválido), salta automáticamente al siguiente y muestra qué modelo respondió.
- **Asistente de Perfil (Entrevista 5 pasos):** Arma cuentas, fijos, deudas, presupuestos y primera meta automáticamente.
- **Corte del Contador (Briefing IA proactivo)** + **Semáforo Financiero (0–100)**.
- **Barra Universal con IA Ejecutora:** Registra múltiples gastos, aparta a metas, transfiere o responde "¿Me alcanza?" desde una sola barra.
- **Ritual de Cierre de Quincena (60 seg):** Nómina + cuadre rápido de cuentas + reparto automático de ahorro.
- **Escáner de Tickets blindado:** `<label>` nativo para iOS, manejo de errores HEIC/canvas y `responseMimeType: application/json`.
- **Sesión persistente de 30 días** y URL `/exec` ya conectada en `js/sync.js`.
