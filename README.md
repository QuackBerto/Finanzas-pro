# Finanzas Pro 4.0 — Evolución Completa (México / MXN)

Gestor financiero personal modular construido sobre GitHub Pages + Google Apps Script + Google Sheets, sin dependencias de pago ni caché problemático de Service Worker.

## Estructura del Proyecto
- `index.html`: Interfaz responsive (5 secciones principales: Inicio, Movimientos, Presupuesto, Ahorro, Análisis + Configuración) y Modal de Registro Rápido con teclado numérico táctil.
- `css/theme.css`: Sistema visual profesional con modo oscuro y modo claro + estilos limpios de impresión PDF.
- `js/engine.js`: Motor contable en centavos enteros (aritmética monetaria precisa), migración automática v2/v3 → v4, cálculos de patrimonio, presupuestos quincenales/mensuales, metas, deudas (Avalancha y Bola de Nieve), calendario, gastos hormiga y asistente determinista local.
- `js/sync.js`: Sincronización con Google Apps Script, cola offline, PIN SHA-256, Face ID (WebAuthn), respaldo y restauración JSON, exportación CSV, Excel (.xls multi-hoja) y PDF.
- `js/views.js`: Vistas limpias de todas las secciones.
- `js/app.js`: Controlador de eventos, gráficas Chart.js, autocompletado inteligente, voz y escaneo de capturas/tickets.
- `google-apps-script/Codigo.gs`: Backend retrocompatible con guardado optimizado en Google Sheets, Atajo de iPhone (`quick_add`) y Gemini 2.5 Flash.

## Instalación / Actualización (3 pasos)
1. **Google Apps Script**: Pega `google-apps-script/Codigo.gs` en tu proyecto y publica una **Versión nueva** (*Implementar → Administrar implementaciones → Lápiz → Versión nueva*).
2. **Conecta tu URL `/exec`**: Abre `js/sync.js` y pega tu URL `/exec` en la **línea 3** (`const API_URL = "...";`).
3. **GitHub Pages**: Sube todos los archivos y carpetas (`index.html`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `css/`, `js/`) a la raíz de tu repositorio `Finanzas-pro` y haz **Commit changes**.
