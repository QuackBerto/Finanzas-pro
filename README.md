# Finanzas Pro 5.1 — Automatización Gmail + Reportes del Contador

Incluye todo lo de la v5.0 más dos automatizaciones en segundo plano dentro de Google Apps Script:
1. **Lector automático de notificaciones bancarias en Gmail (cada hora):** Detecta compras y transferencias reales de bancos en México (Nu, BBVA, Banamex, Santander, Mercado Pago, Liverpool, Hey Banco, Klar, Stori, Plata, Spin, PayPal, etc.), descarta OTPs y promos con la cascada multi-modelo Gemini y los manda a tu bandeja **"Por confirmar"** en Inicio (o los registra directo si activas el modo automático).
2. **Reporte automático del contador por correo:** Envía un correo HTML ejecutivo los domingos y/o días 14 y 29 (pre-quincena) con tu disponible real, gastos de 7 días, top categorías, pagos próximos, alertas de presupuesto y 3 recomendaciones de la IA.

## Activación en 3 pasos
1. Pega `google-apps-script/Codigo.gs` en tu proyecto de Google Apps Script y guarda (`Ctrl + S`).
2. En el menú desplegable de funciones (arriba del editor), selecciona **`autorizarYActivarTodo`** y pulsa **Ejecutar** una sola vez para aprobar permisos de Gmail/Correo/Triggers y activar las tareas automáticas.
3. Publica una **Versión nueva** (*Implementar → Administrar implementaciones → Lápiz → Versión nueva*) y sube el contenido del ZIP a tu repositorio `Finanzas-pro` en GitHub.
