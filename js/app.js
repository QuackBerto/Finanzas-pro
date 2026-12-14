// PEGA AQUÍ TU URL /exec DE GOOGLE APPS SCRIPT
const API_URL = "https://script.google.com/macros/s/TU_ID_AQUI/exec";

const CATS = ['Comida', 'Transporte', 'Servicios', 'Compras', 'Ocio', 'Salud', 'Pagos', 'Nómina', 'Ajuste', 'Otros'];

const CAT_KEYWORDS = [
  { cat: 'Comida', re: /\b(comida|taco|tacos|desayuno|cena|almuerzo|cafe|café|starbucks|oxxo|seven|7eleven|despensa|super|walmart|aurrera|soriana|chedraui|costco|sams|rappi|ubereats|uber eats|didi food|pizza|hamburguesa|pollo|pan|fruta|yogurt|mercado|carniceria|tortillas|agua|refresco|snack|helado|restaurante|fonda|barbacoa|sushi)\b/i },
  { cat: 'Transporte', re: /\b(gasolina|gas|pemex|bp|shell|mobil|g500|uber|didi|metro|metrobus|pasaje|camion|moto|motoneta|aceite|llanta|taller|servicio|estacionamiento|caseta|tag|pase|verificacion|tenencia)\b/i },
  { cat: 'Servicios', re: /\b(luz|cfe|agua|internet|telmex|totalplay|izzi|megacable|celular|telcel|att|movistar|baits|netflix|spotify|disney|hbo|max|prime|youtube|icloud|chatgpt|gemini|ps plus|playstation|nintendo|xbox|renta|gas estacionario)\b/i },
  { cat: 'Compras', re: /\b(amazon|mercado libre|mercadolibre|ml|liverpool|coppel|shein|temu|ropa|tenis|zapatos|audifonos|juego|control|regalo|ferreteria|home depot|papeleria|electronica)\b/i },
  { cat: 'Salud', re: /\b(farmacia|doctor|medico|dentista|medicina|pastillas|consulta|laboratorio|analisis|gym|gimnasio|proteina|vitaminas|similares|guadalajara|benavides|san pablo)\b/i },
  { cat: 'Ocio', re: /\b(cine|cinepolis|cinemex|bar|chelas|cerveza|salida|concierto|boletos|fiesta|billar|boliche|viaje|hotel|steam|eshop|psn)\b/i },
  { cat: 'Pagos', re: /\b(prestamo|préstamo|abono|tarjeta|mensualidad|msi|deuda|credito|crédito|colegiatura|universidad|ucad)\b/i },
  { cat: 'Nómina', re: /\b(nomina|nómina|quincena|sueldo|salario|aguinaldo|bono|utilidades|pago de trabajo)\b/i }
];

function emptyDB() {
  return {
    version: 3,
    config: {
      frecuencia: 'quincenal',
      ingresoBase: 8000,
      diaPago: '15,30',
      moneda: '$',
      cuentaPrincipalId: 1,
      autoDistribuir: true,
      pctAhorro: 20,
      pctPagos: 30,
      pctGastos: 50,
      autoLockMode: '30' // 'off' | '15' | '30' | 'hide'
    },
    cuentas: [
      { id: 1, nombre: 'Débito / Nómina', tipo: 'debito', saldo: 0 },
      { id: 2, nombre: 'Efectivo', tipo: 'efectivo', saldo: 0 }
    ],
    movimientos: [],
    pagos: [], // Unificado: tipo = 'fijo' | 'sub' | 'deuda'
    metas: [],
    fondoEmergencia: { saldo: 0, mesesMeta: 3 },
    atajos: [
      { id: 1, texto: '120 comida' },
      { id: 2, texto: '200 gasolina' },
      { id: 3, texto: '50 oxxo' }
    ]
  };
}

// Migra transparente desde v2.x sin perder cuentas, movimientos, deudas, suscripciones ni metas
function normalizeDB(raw) {
  const base = emptyDB();
  if (!raw || typeof raw !== 'object') return base;
  const d = { ...base, ...raw };
  d.config = { ...base.config, ...(raw.config || {}) };
  if (!d.config.cuentaPrincipalId && raw.config && raw.config.cuentaNominaId) {
    d.config.cuentaPrincipalId = raw.config.cuentaNominaId;
  }
  if (!Array.isArray(d.cuentas) || !d.cuentas.length) d.cuentas = base.cuentas;
  if (!Array.isArray(d.movimientos)) d.movimientos = [];
  if (!Array.isArray(d.metas)) d.metas = [];
  if (!Array.isArray(d.atajos)) d.atajos = base.atajos;
  d.fondoEmergencia = { ...base.fondoEmergencia, ...(raw.fondoEmergencia || {}) };

  if (!Array.isArray(d.pagos)) {
    d.pagos = [];
    // Migrar suscripciones de v2
    if (Array.isArray(raw.suscripciones)) {
      raw.suscripciones.forEach(s => {
        if (!s.nombre) return;
        d.pagos.push({
          id: s.id || Date.now() + Math.floor(Math.random() * 9999),
          nombre: s.nombre,
          tipo: 'sub',
          monto: Number(s.monto || 0),
          dia: parseDia(s.proximaFecha),
          frecuencia: s.frecuencia || 'mensual',
          pagadoMes: '',
          activa: s.activa !== false
        });
      });
    }
    // Migrar deudas de v2
    if (Array.isArray(raw.deudas)) {
      raw.deudas.forEach(x => {
        if (!x.acreedor) return;
        d.pagos.push({
          id: x.id || Date.now() + Math.floor(Math.random() * 9999),
          nombre: x.acreedor,
          tipo: 'deuda',
          monto: Number(x.pagoMinimo || 500),
          saldoPendiente: Number(x.saldoPendiente || 0),
          original: Number(x.original || x.saldoPendiente || 0),
          tasa: Number(x.tasa || 0),
          dia: parseDia(x.vencimiento),
          frecuencia: 'quincenal',
          pagadoMes: '',
          activa: Number(x.saldoPendiente || 0) > 0
        });
      });
    }
    // Migrar calendario de v2 (evitando duplicados)
    if (Array.isArray(raw.calendario)) {
      raw.calendario.forEach(c => {
        if (!c.titulo || c.tipo === 'nomina') return;
        const dup = d.pagos.some(p => p.nombre.toLowerCase() === c.titulo.toLowerCase());
        if (!dup) {
          d.pagos.push({
            id: c.id || Date.now() + Math.floor(Math.random() * 9999),
            nombre: c.titulo,
            tipo: 'fijo',
            monto: Number(c.monto || 0),
            dia: parseDia(c.fecha),
            frecuencia: 'mensual',
            pagadoMes: c.pagado ? mesActualStr() : '',
            activa: true
          });
        }
      });
    }
  }
  d.version = 3;
  return d;
}

function parseDia(str) {
  const m = String(str || '').match(/\d{1,2}/);
  return m ? Math.min(31, Math.max(1, parseInt(m[0], 10))) : 15;
}
function hoy() { return new Date().toISOString().slice(0, 10); }
function mesActualStr() { return hoy().slice(0, 7); }
function fmt(n) { return (db.config.moneda || '$') + Math.round(Number(n) || 0).toLocaleString('es-MX'); }
function esc(s) { return String(s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

let db = normalizeDB(JSON.parse(localStorage.getItem('FP2_CACHE') || 'null'));
let currentTab = 'hoy';       // hoy | pagos | dinero | ajustes
let pagosFilter = 'pendientes'; // pendientes | todos | deudas
let showSimulador = false;
let showTransfer = false;
let showNewAcct = false;
let showNewPago = false;
let showNewMeta = false;
let cuadreAcctId = null;
let showResetConfirm = false;
let importedPreview = null;   // { items: [...], status: '' }
let lastUndoBatch = null;
let shortcutKey = localStorage.getItem('FP3_SHORTCUT_KEY') || '';
let sessionToken = sessionStorage.getItem('FP2_TOKEN') || '';
let hasPin = false, syncTimer = null, toastTimer = null, idleTimer = null;
let recognition = null, isListening = false;

// ==================== TOAST Y DESHACER ====================
function toast(msg, isErr = false, allowUndo = false) {
  const t = document.getElementById('toast');
  const btn = document.getElementById('toastUndoBtn');
  document.getElementById('toastText').innerText = msg;
  document.getElementById('toastIcon').className = isErr
    ? 'fa-solid fa-triangle-exclamation text-amber-400'
    : 'fa-solid fa-circle-check text-pos';
  btn.classList.toggle('hidden', !allowUndo);
  t.classList.remove('-translate-y-28', 'opacity-0');
  t.classList.add('translate-y-0', 'opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.add('-translate-y-28', 'opacity-0');
    t.classList.remove('translate-y-0', 'opacity-100');
  }, allowUndo ? 4500 : 2500);
}

function undoLastAction() {
  if (!lastUndoBatch || !lastUndoBatch.length) return;
  lastUndoBatch.forEach(id => removeMovementById(id, true));
  lastUndoBatch = null;
  render();
  saveDB();
  toast('Movimiento deshecho');
}

// ==================== API, AUTO-SYNC Y COLA OFFLINE ====================
const QUEUE_KEY = 'FP2_SYNC_QUEUE';
let isFlushing = false;

function getSyncQueue() { try { return JSON.parse(localStorage.getItem(QUEUE_KEY)) || []; } catch { return []; } }
function setSyncQueue(q) { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); }

function updateSyncBadge(mode, extra = '') {
  const dot = document.getElementById('syncDot');
  const txt = document.getElementById('syncText');
  if (!dot || !txt) return;
  const pending = getSyncQueue().length;
  if (mode === 'saving') {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
    txt.innerText = extra || 'Guardando...';
  } else if (mode === 'queued') {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400';
    txt.innerText = 'Guardando en Sheets...';
  } else if (mode === 'offline') {
    dot.className = 'w-2 h-2 rounded-full bg-vio';
    txt.innerText = pending > 0 ? `Offline (${pending})` : 'Offline';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-pos';
    txt.innerText = extra || 'Sheets OK';
  }
}

async function apiCall(method, paramsOrBody) {
  if (!API_URL || API_URL.includes('TU_ID_AQUI')) return { ok: false, offline: true };
  if (method === 'GET') {
    const qs = new URLSearchParams({ ...paramsOrBody, token: sessionToken }).toString();
    const r = await fetch(`${API_URL}?${qs}`);
    return r.json();
  }
  const r = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...paramsOrBody, token: sessionToken })
  });
  return r.json();
}

function saveDB(immediate = false) {
  db._updatedAt = Date.now();
  localStorage.setItem('FP2_CACHE', JSON.stringify(db));
  const q = getSyncQueue();
  q.push({ ts: db._updatedAt });
  setSyncQueue(q);

  if (!navigator.onLine) { updateSyncBadge('offline'); return; }
  updateSyncBadge(immediate ? 'saving' : 'queued');
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => flushOfflineQueue(false), immediate ? 80 : 2000);
}

async function flushOfflineQueue(showNotice = false) {
  const q = getSyncQueue();
  if (!q.length || isFlushing) return true;
  if (!navigator.onLine || (hasPin && !sessionToken)) { updateSyncBadge('offline'); return false; }
  isFlushing = true;
  updateSyncBadge('saving');
  try {
    const res = await apiCall('POST', { action: 'save', payload: JSON.stringify(db) });
    if (res.locked) { isFlushing = false; showLock(); return false; }
    if (res.ok) {
      setSyncQueue([]);
      setSheetLink(res.sheetUrl);
      updateSyncBadge('ok', 'Sheets OK ' + (res.timestamp || ''));
      if (showNotice) toast('Sincronizado con Google Sheets');
      isFlushing = false;
      return true;
    }
    updateSyncBadge('offline');
  } catch { updateSyncBadge('offline'); }
  isFlushing = false;
  return false;
}

function setSheetLink(url) {
  if (!url) return;
  const el = document.getElementById('topSheetLink');
  if (el) { el.href = url; el.classList.remove('hidden'); }
  window._sheetUrl = url;
}

async function loadCloudDB() {
  if (getSyncQueue().length > 0) { await flushOfflineQueue(true); render(); return; }
  if (!navigator.onLine) { updateSyncBadge('offline'); render(); return; }
  try {
    const res = await apiCall('GET', { action: 'load' });
    if (res.locked) return showLock();
    if (res.ok) {
      setSheetLink(res.sheetUrl);
      if (res.data) {
        const cloudDb = normalizeDB(JSON.parse(res.data));
        if (!db._updatedAt || (cloudDb._updatedAt || 0) >= db._updatedAt) {
          db = cloudDb;
          localStorage.setItem('FP2_CACHE', JSON.stringify(db));
        }
      } else { saveDB(true); }
      updateSyncBadge('ok', 'Sheets conectado');
      render();
    }
  } catch { updateSyncBadge('offline'); render(); }
}

// ==================== CÁLCULO PRINCIPAL: LIBRE HOY ($X / DÍA) ====================
function getPayCycleInfo() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const lastDayOfMonth = new Date(y, m + 1, 0).getDate();

  let payDays = String(db.config.diaPago || '15,30')
    .split(/[^0-9]+/)
    .map(n => parseInt(n, 10))
    .filter(n => n >= 1 && n <= 31)
    .sort((a, b) => a - b);

  if (!payDays.length) {
    payDays = db.config.frecuencia === 'mensual' ? [1] : [15, lastDayOfMonth];
  }

  let nextPayDay = payDays.find(pd => Math.min(pd, lastDayOfMonth) > d);
  let diasRestantes;
  let nextLabel;

  if (nextPayDay) {
    const targetDay = Math.min(nextPayDay, lastDayOfMonth);
    diasRestantes = Math.max(1, targetDay - d);
    nextLabel = `día ${targetDay}`;
  } else {
    const nextMonthLast = new Date(y, m + 2, 0).getDate();
    const targetDay = Math.min(payDays[0], nextMonthLast);
    const nextDate = new Date(y, m + 1, targetDay);
    diasRestantes = Math.max(1, Math.ceil((nextDate - new Date(y, m, d)) / 86400000));
    nextLabel = `día ${targetDay} del próx. mes`;
  }

  return { diasRestantes, nextLabel };
}

function getMetrics() {
  const mes = mesActualStr();
  const liquidez = db.cuentas.reduce((a, c) => c.tipo === 'credito' ? a : a + Number(c.saldo || 0), 0);
  const deudaTC = db.cuentas.reduce((a, c) => c.tipo === 'credito' ? a + Number(c.saldo || 0) : a, 0);
  const ahorroReservado = db.metas.reduce((a, m) => a + Number(m.ahorrado || 0), 0) + Number(db.fondoEmergencia.saldo || 0);

  const pagosActivos = db.pagos.filter(p => p.activa !== false);
  const pagosPendientesList = pagosActivos.filter(p => p.pagadoMes !== mes && (p.tipo !== 'deuda' || Number(p.saldoPendiente || 0) > 0));
  const pagosPendientes = pagosPendientesList.reduce((a, p) => a + Number(p.monto || 0), 0);
  const pagosRealizados = pagosActivos.filter(p => p.pagadoMes === mes).reduce((a, p) => a + Number(p.monto || 0), 0);
  const totalDeudas = db.pagos.filter(p => p.tipo === 'deuda').reduce((a, p) => a + Number(p.saldoPendiente || 0), 0) + deudaTC;

  const libreTotal = liquidez - ahorroReservado - pagosPendientes;
  const { diasRestantes, nextLabel } = getPayCycleInfo();
  const librePorDia = Math.floor(libreTotal / diasRestantes);

  const hoyStr = hoy();
  const gastadoHoy = db.movimientos
    .filter(m => m.fecha === hoyStr && (m.tipo === 'gasto' || m.tipo === 'pago_deuda'))
    .reduce((a, b) => a + Number(b.monto || 0), 0);

  const movsMes = db.movimientos.filter(m => (m.fecha || '').startsWith(mes));
  const ingMes = movsMes.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + Number(b.monto || 0), 0);
  const gasMes = movsMes.filter(m => m.tipo === 'gasto' || m.tipo === 'pago_deuda').reduce((a, b) => a + Number(b.monto || 0), 0);

  return {
    liquidez, ahorroReservado, pagosPendientes, pagosRealizados,
    pagosPendientesCount: pagosPendientesList.length,
    totalDeudas, libreTotal, librePorDia, diasRestantes, nextLabel,
    gastadoHoy, ingMes, gasMes
  };
}

// ==================== PARSER CERO FRICCIÓN (1 LÍNEA = MÚLTIPLES GASTOS) ====================
function detectCategory(text) {
  for (const rule of CAT_KEYWORDS) {
    if (rule.re.test(text)) return rule.cat;
  }
  return 'Otros';
}

function detectAccount(text) {
  const lower = text.toLowerCase();
  for (const c of db.cuentas) {
    const tokens = c.nombre.toLowerCase().split(/[\s\/\-]+/).filter(t => t.length >= 2);
    if (tokens.some(t => { const escTok = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp('\\b' + escTok + '\\b', 'i').test(lower); })) {
      return c;
    }
  }
  if (/\b(efectivo|cash|billete)\b/i.test(lower)) {
    const ef = db.cuentas.find(c => c.tipo === 'efectivo');
    if (ef) return ef;
  }
  if (/\b(tc|credito|crédito|tarjeta)\b/i.test(lower)) {
    const tc = db.cuentas.find(c => c.tipo === 'credito');
    if (tc) return tc;
  }
  return db.cuentas.find(c => c.id === Number(db.config.cuentaPrincipalId)) || db.cuentas[0];
}

function parseNaturalInput(raw) {
  const clean = raw.trim();
  if (!clean) return [];

  // Separar múltiples gastos: "150 comida y 50 propina", "85 oxxo, 300 gasolina nu"
  const parts = clean
    .split(/(?:\s*[,;]\s*|\s+y\s+(?=[+\$]?\d))/i)
    .map(s => s.trim())
    .filter(Boolean);

  const parsed = [];
  parts.forEach(part => {
    const isIncome = /^\+/.test(part) || /\b(cobre|cobré|recibi|recibí|ingreso|nomina|nómina|quincena|me pagaron|venta|vendí)\b/i.test(part);
    const numMatch = part.match(/[+\-]?\s*\$?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/);
    if (!numMatch) return;

    const monto = parseFloat(numMatch[1].replace(/,/g, ''));
    if (!monto || monto <= 0) return;

    const acct = detectAccount(part);
    let desc = part
      .replace(numMatch[0], ' ')
      .replace(/\b(gaste|gasté|pague|pagué|compre|compré|en|de|con|por|pesos|mxn|hoy|ayer|el|la|los|las|un|una)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const categoria = isIncome ? (/\b(nomina|nómina|quincena|sueldo)\b/i.test(part) ? 'Nómina' : 'Otros') : detectCategory(part);
    if (!desc) desc = categoria;
    desc = desc.charAt(0).toUpperCase() + desc.slice(1);

    parsed.push({
      tipo: isIncome ? 'ingreso' : 'gasto',
      monto,
      categoria,
      descripcion: desc,
      cuentaId: acct.id
    });
  });

  return parsed;
}

function submitQuickInput(customText = null) {
  const inp = document.getElementById('quickChatInput');
  const raw = customText !== null ? customText : (inp ? inp.value.trim() : '');
  if (!raw) return;

  const items = parseNaturalInput(raw);
  if (!items.length) {
    toast('Escribe un monto y concepto. Ej: "85 oxxo" o "+500 venta"', true);
    return;
  }

  const createdIds = [];
  items.forEach(it => {
    const id = addMovement(it, true);
    createdIds.push(id);
  });

  if (inp && customText === null) { inp.value = ''; inp.focus(); }
  lastUndoBatch = createdIds;
  render();
  saveDB();

  if (items.length === 1) {
    const x = items[0];
    toast(`${x.tipo === 'ingreso' ? '+' : '-'}${fmt(x.monto)} • ${x.descripcion} (${x.categoria})`, false, true);
  } else {
    const total = items.reduce((a, b) => a + b.monto, 0);
    toast(`${items.length} movimientos guardados (${fmt(total)})`, false, true);
  }
}

function addMovement({ tipo, monto, categoria, descripcion, cuentaId, fecha = hoy() }, silent = false) {
  const acct = db.cuentas.find(c => c.id === Number(cuentaId)) || db.cuentas[0];
  if (tipo === 'gasto' || tipo === 'pago_deuda') {
    acct.saldo = acct.tipo === 'credito' ? Number(acct.saldo) + monto : Math.max(0, Number(acct.saldo) - monto);
  } else if (tipo === 'ingreso') {
    acct.saldo = acct.tipo === 'credito' ? Math.max(0, Number(acct.saldo) - monto) : Number(acct.saldo) + monto;
  }
  const id = Date.now() + Math.floor(Math.random() * 10000);
  db.movimientos.unshift({
    id, fecha, tipo, categoria, descripcion,
    cuentaId: acct.id, cuentaNombre: acct.nombre, monto: Number(monto)
  });
  if (!silent) {
    lastUndoBatch = [id];
    render();
    saveDB();
    toast(`${tipo === 'ingreso' ? '+' : '-'}${fmt(monto)} • ${descripcion}`, false, true);
  }
  return id;
}

function removeMovementById(id, silent = false) {
  const i = db.movimientos.findIndex(m => m.id === id);
  if (i === -1) return;
  const m = db.movimientos[i];
  const c = db.cuentas.find(x => x.id === m.cuentaId);
  if (c) {
    if (m.tipo === 'gasto' || m.tipo === 'pago_deuda') {
      c.saldo = c.tipo === 'credito' ? Math.max(0, Number(c.saldo) - m.monto) : Number(c.saldo) + m.monto;
    } else if (m.tipo === 'ingreso') {
      c.saldo = c.tipo === 'credito' ? Number(c.saldo) + m.monto : Math.max(0, Number(c.saldo) - m.monto);
    }
  }
  db.movimientos.splice(i, 1);
  if (!silent) { render(); saveDB(); toast('Movimiento eliminado'); }
}

function cycleCategory(id) {
  const m = db.movimientos.find(x => x.id === id);
  if (!m) return;
  const idx = CATS.indexOf(m.categoria);
  m.categoria = CATS[(idx + 1) % CATS.length];
  render(); saveDB();
}

// ==================== DICTADO POR VOZ ====================
function toggleVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    const inp = document.getElementById('quickChatInput');
    if (inp) inp.focus();
    return toast('Toca el micrófono del teclado de tu iPhone para dictar', true);
  }
  if (isListening && recognition) {
    recognition.stop();
    isListening = false;
    render();
    return;
  }
  recognition = new SR();
  recognition.lang = 'es-MX';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  isListening = true;
  render();

  recognition.onresult = (ev) => {
    const transcript = ev.results[0][0].transcript;
    isListening = false;
    const inp = document.getElementById('quickChatInput');
    if (inp) inp.value = transcript;
    submitQuickInput(transcript);
  };
  recognition.onerror = () => {
    isListening = false;
    render();
    toast('No se escuchó audio (puedes usar el mic del teclado)', true);
  };
  recognition.onend = () => { isListening = false; render(); };
  recognition.start();
}

// ==================== CARGA MASIVA: CAPTURA DE BANCO O TICKET (GEMINI VISION) ====================
function triggerBankScreenshot() {
  const inp = document.getElementById('bankImageInput');
  if (inp) { inp.value = ''; inp.click(); }
}

function isProbableDuplicate(item) {
  return db.movimientos.some(m => {
    if (Math.abs(Number(m.monto) - Number(item.monto)) > 0.5) return false;
    const d1 = new Date(m.fecha || hoy()).getTime();
    const d2 = new Date(item.fecha || hoy()).getTime();
    const daysDiff = Math.abs(d1 - d2) / 86400000;
    if (daysDiff > 3) return false;
    const s1 = (m.descripcion || '').toLowerCase();
    const s2 = (item.descripcion || '').toLowerCase();
    return s1 === s2 || s1.includes(s2.slice(0, 5)) || s2.includes(s1.slice(0, 5)) || daysDiff === 0;
  });
}

function handleBankImage(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  currentTab = 'hoy';
  importedPreview = { loading: true, items: [], accountId: db.config.cuentaPrincipalId || db.cuentas[0].id, error: '' };
  render();

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = async () => {
      const maxDim = 1280;
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const base64 = canvas.toDataURL('image/jpeg', 0.78).split(',')[1];

      try {
        const res = await apiCall('POST', { action: 'scan_bank_screenshot', imageBase64: base64, mimeType: 'image/jpeg' });
        if (res.ok && Array.isArray(res.items) && res.items.length) {
          importedPreview.loading = false;
          importedPreview.items = res.items.map((it, idx) => {
            const dup = isProbableDuplicate(it);
            return {
              idx,
              checked: !dup,
              dup,
              tipo: it.tipo === 'ingreso' ? 'ingreso' : 'gasto',
              monto: Number(it.monto || 0),
              descripcion: it.descripcion || 'Movimiento',
              categoria: CATS.includes(it.categoria) ? it.categoria : detectCategory(it.descripcion || ''),
              fecha: it.fecha || hoy()
            };
          }).filter(x => x.monto > 0);
          render();
        } else if (res.sinKey) {
          importedPreview = { loading: false, items: [], error: 'Falta GEMINI_API_KEY en Propiedades de Google Apps Script.' };
          render();
        } else {
          importedPreview = { loading: false, items: [], error: res.error || 'No se detectaron movimientos claros en la imagen.' };
          render();
        }
      } catch {
        importedPreview = { loading: false, items: [], error: 'Error conectando con Google Apps Script.' };
        render();
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function toggleImportRow(idx) {
  if (!importedPreview) return;
  const row = importedPreview.items.find(x => x.idx === idx);
  if (row) { row.checked = !row.checked; render(); }
}

function confirmImportedBatch() {
  if (!importedPreview) return;
  const acctId = Number(document.getElementById('impAcctSel')?.value || db.cuentas[0].id);
  const selected = importedPreview.items.filter(x => x.checked && x.monto > 0);
  if (!selected.length) { importedPreview = null; render(); return; }

  const ids = [];
  selected.forEach(it => {
    ids.push(addMovement({
      tipo: it.tipo, monto: it.monto, categoria: it.categoria,
      descripcion: it.descripcion, cuentaId: acctId, fecha: it.fecha || hoy()
    }, true));
  });

  lastUndoBatch = ids;
  importedPreview = null;
  render();
  saveDB();
  toast(`${selected.length} movimiento${selected.length > 1 ? 's' : ''} importado${selected.length > 1 ? 's' : ''}`, false, true);
}

// ==================== NAVEGACIÓN ====================
function navigate(tab) {
  currentTab = tab;
  renderNav();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openSettingsPanel() {
  navigate(currentTab === 'ajustes' ? 'hoy' : 'ajustes');
}

function renderNav() {
  document.querySelectorAll('.desk-tab').forEach(b => {
    const act = b.dataset.tab === currentTab;
    b.className = `desk-tab tap px-4 py-1.5 rounded-lg font-bold ${act ? 'bg-[#20C997]/15 text-pos' : 'text-muted hover:text-white'}`;
  });
  document.querySelectorAll('.mob-tab').forEach(b => {
    const act = b.dataset.mob === currentTab;
    b.className = `mob-tab tap flex flex-col items-center py-1 ${act ? 'text-pos font-bold' : 'text-muted'}`;
  });
}

function render() {
  const root = document.getElementById('viewRoot');
  root.classList.remove('view-in'); void root.offsetWidth; root.classList.add('view-in');
  if (currentTab === 'hoy') root.innerHTML = renderHoy();
  else if (currentTab === 'pagos') root.innerHTML = renderPagos();
  else if (currentTab === 'dinero') root.innerHTML = renderDinero();
  else root.innerHTML = renderAjustes();
}

// ==================== PANTALLA 1: HOY ====================
function renderHoy() {
  const m = getMetrics();
  const isNeg = m.libreTotal < 0;
  const ultimos = db.movimientos.slice(0, 12);

  const importCard = importedPreview ? `
    <div class="fp-card p-4 border border-[#20C997]/40 space-y-3 text-xs">
      <div class="flex justify-between items-center">
        <span class="font-extrabold text-pos"><i class="fa-solid fa-images mr-1"></i>Importar desde Captura / Ticket</span>
        <button onclick="importedPreview=null;render()" class="text-muted hover:text-white">✕</button>
      </div>
      ${importedPreview.loading ? `<p class="text-vio font-bold py-3 text-center"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Leyendo movimientos con Gemini Vision...</p>` : ''}
      ${importedPreview.error ? `<p class="text-neg">${esc(importedPreview.error)}</p>` : ''}
      ${!importedPreview.loading && importedPreview.items.length ? `
        <div class="flex items-center justify-between gap-2">
          <span class="text-muted">Cuenta destino:</span>
          <select id="impAcctSel" class="fp-input px-2.5 py-1.5 text-xs">
            ${db.cuentas.map(c => `<option value="${c.id}" ${c.id===Number(importedPreview.accountId)?'selected':''}>${esc(c.nombre)} (${fmt(c.saldo)})</option>`).join('')}
          </select>
        </div>
        <div class="divide-y divide-[#243042] max-h-64 overflow-y-auto">
          ${importedPreview.items.map(it => `
            <label class="py-2 flex items-center justify-between gap-2 cursor-pointer ${it.checked ? '' : 'opacity-45'}">
              <div class="flex items-center gap-2.5 min-w-0">
                <input type="checkbox" ${it.checked ? 'checked' : ''} onchange="toggleImportRow(${it.idx})" class="accent-[#20C997]">
                <div class="truncate">
                  <p class="font-bold truncate">${esc(it.descripcion)} ${it.dup ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 ml-1">Posible duplicado</span>' : ''}</p>
                  <span class="text-[10px] text-muted">${esc(it.fecha)} • ${esc(it.categoria)}</span>
                </div>
              </div>
              <strong class="${it.tipo === 'ingreso' ? 'text-pos' : 'text-neg'} shrink-0">${it.tipo === 'ingreso' ? '+' : '-'}${fmt(it.monto)}</strong>
            </label>
          `).join('')}
        </div>
        <button onclick="confirmImportedBatch()" class="tap w-full py-2.5 rounded-xl bg-pos text-[#090D14] font-black">
          Importar ${importedPreview.items.filter(x => x.checked).length} seleccionados
        </button>
      ` : ''}
    </div>
  ` : '';

  const simCard = showSimulador ? `
    <div class="fp-card p-4 border border-[#9B8AFB]/40 space-y-3 text-xs">
      <div class="flex justify-between items-center">
        <span class="font-extrabold text-vio"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Simulador "¿Me alcanza?"</span>
        <button onclick="showSimulador=false;render()" class="text-muted">✕</button>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <input id="simMonto" type="number" inputmode="decimal" oninput="runSimulador()" placeholder="$ Precio" class="fp-input col-span-2 px-3 py-2 font-bold">
        <select id="simMeses" onchange="runSimulador()" class="fp-input px-2 py-2">
          <option value="1">Contado</option>
          <option value="3">3 MSI</option>
          <option value="6">6 MSI</option>
          <option value="12">12 MSI</option>
        </select>
      </div>
      <div id="simOutput" class="p-3 rounded-xl bg-[#101722] border border-[#243042] text-muted">
        Escribe un precio para ver el impacto real en tu dinero libre por día.
      </div>
      <button onclick="askQuackSim()" class="tap w-full py-2 rounded-xl bg-[#9B8AFB]/15 text-vio border border-[#9B8AFB]/30 font-bold">
        Pedir opinión a Quack AI
      </button>
    </div>
  ` : '';

  return `
    <!-- 1. ENTRADA ÚNICA CERO FRICCIÓN (ARRIBA DE TODO) -->
    <form onsubmit="event.preventDefault();submitQuickInput()" class="fp-card p-2.5 flex items-center gap-2 border-[#9B8AFB]/45">
      <input id="quickChatInput" type="text" autocomplete="off"
        placeholder='Ej: 85 oxxo, 300 gas nu, +500 venta...'
        class="flex-1 bg-transparent border-0 text-white placeholder-[#8B98AA] px-2 py-2 focus:outline-none text-[15px]">
      <button type="button" onclick="toggleVoiceInput()" class="tap w-10 h-10 rounded-xl ${isListening ? 'bg-neg text-[#090D14] mic-pulse' : 'bg-[#101722] border border-[#243042] text-muted hover:text-white'} flex items-center justify-center shrink-0" title="Dictar por voz">
        <i class="fa-solid fa-microphone"></i>
      </button>
      <button type="button" onclick="triggerBankScreenshot()" class="tap w-10 h-10 rounded-xl bg-[#20C997]/15 text-pos border border-[#20C997]/30 flex items-center justify-center shrink-0" title="Subir captura de banco o foto de ticket">
        <i class="fa-solid fa-camera"></i>
      </button>
      <button type="submit" class="tap px-4 h-10 rounded-xl bg-vio text-[#090D14] font-black text-xs shrink-0">OK</button>
    </form>

    <!-- ATAJOS 1 TOQUE (COMPACTOS) -->
    <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px]">
      ${db.atajos.map(a => `
        <button onclick="usarChipAtajo(${a.id})" class="tap shrink-0 px-3 py-1.5 rounded-full bg-[#151E2B] border border-[#243042] hover:border-[#9B8AFB] font-bold">
          ⚡ ${esc(a.texto)}
        </button>
      `).join('')}
      <button onclick="triggerBankScreenshot()" class="tap shrink-0 px-3 py-1.5 rounded-full bg-[#20C997]/12 text-pos border border-[#20C997]/30 font-bold">
        <i class="fa-solid fa-receipt mr-1"></i>Subir captura banco
      </button>
    </div>

    ${importCard}

    <!-- 2. EL ÚNICO NÚMERO QUE IMPORTA: LIBRE HOY -->
    <div class="fp-card p-5 space-y-4 border-l-4 ${isNeg ? 'border-l-[#F16B75]' : 'border-l-[#20C997]'}">
      <div class="flex justify-between items-start gap-2">
        <div>
          <span class="text-[11px] uppercase font-extrabold tracking-wider ${isNeg ? 'text-neg' : 'text-pos'}">
            ${isNeg ? 'Te pasaste del límite libre' : 'Puedes gastar hoy'}
          </span>
          <p class="text-4xl font-black tracking-tight mt-1 ${isNeg ? 'text-neg' : 'text-white'}">
            ${fmt(m.librePorDia)}<span class="text-base font-bold text-muted"> / día</span>
          </p>
          <p class="text-xs text-muted mt-1">
            Te quedan <strong class="text-white">${fmt(m.libreTotal)}</strong> libres para <strong>${m.diasRestantes} día${m.diasRestantes > 1 ? 's' : ''}</strong> (próx. cobro: ${m.nextLabel})
          </p>
        </div>
        <div class="text-right shrink-0">
          <span class="text-[10px] uppercase text-muted block">Hoy gastado</span>
          <strong class="text-sm text-neg">-${fmt(m.gastadoHoy)}</strong>
        </div>
      </div>

      <!-- DESGLOSE CLARO EN 3 CIFRAS -->
      <div class="grid grid-cols-3 gap-2 pt-3 border-t border-[#243042] text-center text-xs">
        <div onclick="navigate('dinero')" class="cursor-pointer tap p-2 rounded-xl bg-[#101722]">
          <span class="text-[10px] text-muted block">En cuentas</span>
          <strong class="text-white">${fmt(m.liquidez)}</strong>
        </div>
        <div onclick="navigate('pagos')" class="cursor-pointer tap p-2 rounded-xl bg-[#101722]">
          <span class="text-[10px] text-muted block">Pagos pend.</span>
          <strong class="text-neg">-${fmt(m.pagosPendientes)}</strong>
        </div>
        <div onclick="navigate('dinero')" class="cursor-pointer tap p-2 rounded-xl bg-[#101722]">
          <span class="text-[10px] text-muted block">Ahorro</span>
          <strong class="text-vio">${fmt(m.ahorroReservado)}</strong>
        </div>
      </div>

      <!-- ACCIONES RÁPIDAS -->
      <div class="flex flex-wrap gap-2 text-xs">
        <button onclick="cobrarQuincena()" class="tap flex-1 py-2.5 px-3 rounded-xl bg-[#20C997]/15 text-pos border border-[#20C997]/30 font-extrabold">
          <i class="fa-solid fa-money-bill-wave mr-1"></i>+ Cobrar Quincena (${fmt(db.config.ingresoBase)})
        </button>
        <button onclick="showSimulador=!showSimulador;render()" class="tap py-2.5 px-3.5 rounded-xl bg-[#101722] border border-[#243042] text-vio font-bold">
          ¿Me alcanza?
        </button>
      </div>
    </div>

    ${simCard}

    <!-- 3. ACTIVIDAD RECIENTE (LIMPIA, 1 TOQUE PARA CAMBIAR CATEGORÍA O BORRAR) -->
    <div class="fp-card p-4 space-y-2 text-xs">
      <div class="flex justify-between items-center">
        <span class="font-extrabold uppercase text-muted text-[11px]">Movimientos recientes</span>
        <span class="text-[11px] text-muted">Mes: <strong class="text-pos">+${fmt(m.ingMes)}</strong> / <strong class="text-neg">-${fmt(m.gasMes)}</strong></span>
      </div>
      <div class="divide-y divide-[#243042]">
        ${ultimos.length ? ultimos.map(x => {
          const isOut = x.tipo === 'gasto' || x.tipo === 'pago_deuda';
          const col = x.tipo === 'transferencia' ? 'text-vio' : (isOut ? 'text-neg' : 'text-pos');
          const sign = x.tipo === 'transferencia' ? '⇄ ' : (isOut ? '-' : '+');
          return `
            <div class="py-2.5 flex justify-between items-center gap-2">
              <div class="min-w-0">
                <p class="font-bold truncate">${esc(x.descripcion)}</p>
                <div class="flex items-center gap-1.5 mt-0.5 text-[10px] text-muted">
                  <button onclick="cycleCategory(${x.id})" class="px-1.5 py-0.5 rounded bg-[#101722] border border-[#243042] hover:border-[#9B8AFB] text-[#CBD5E1]" title="Tocar para cambiar categoría">${esc(x.categoria)}</button>
                  <span>${esc(x.fecha)} • ${esc(x.cuentaNombre)}</span>
                </div>
              </div>
              <div class="flex items-center gap-2.5 shrink-0">
                <strong class="${col} text-sm">${sign}${fmt(x.monto)}</strong>
                <button onclick="removeMovementById(${x.id})" class="tap w-6 h-6 rounded-lg text-muted hover:text-neg hover:bg-[#F16B75]/10" title="Borrar">×</button>
              </div>
            </div>
          `;
        }).join('') : '<p class="text-muted text-center py-6">Escribe arriba algo como <strong>"85 oxxo"</strong> y presiona OK.</p>'}
      </div>
    </div>
  `;
}

function runSimulador() {
  const precio = parseFloat(document.getElementById('simMonto')?.value) || 0;
  const meses = parseInt(document.getElementById('simMeses')?.value || '1', 10);
  const out = document.getElementById('simOutput');
  if (!out) return;
  if (precio <= 0) { out.innerHTML = 'Escribe un precio para ver el impacto real en tu dinero libre por día.'; return; }

  const m = getMetrics();
  const cuota = Math.round(precio / meses);
  const nuevoLibre = m.libreTotal - cuota;
  const nuevoDiario = Math.floor(nuevoLibre / m.diasRestantes);
  const ok = nuevoLibre >= 0;

  out.innerHTML = `
    <p class="font-bold ${ok ? 'text-pos' : 'text-neg'}">
      ${ok ? 'Sí te alcanza este periodo' : 'Te dejaría en números rojos este periodo'}
    </p>
    <p class="mt-1 text-[#CBD5E1]">
      ${meses > 1 ? `Pagarías <strong>${fmt(cuota)}/mes</strong> durante ${meses} meses.` : `Pago único de <strong>${fmt(precio)}</strong>.`}
      Tu libre bajaría de <strong>${fmt(m.librePorDia)}/día</strong> a <strong class="${ok ? 'text-white' : 'text-neg'}">${fmt(nuevoDiario)}/día</strong> (libre restante: ${fmt(nuevoLibre)}).
    </p>
  `;
}

async function askQuackSim() {
  const precio = parseFloat(document.getElementById('simMonto')?.value) || 0;
  const meses = parseInt(document.getElementById('simMeses')?.value || '1', 10);
  const out = document.getElementById('simOutput');
  if (precio <= 0 || !out) return toast('Escribe primero un precio', true);
  out.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i>Consultando a Quack AI...';

  const m = getMetrics();
  const prompt = `Quiero saber si me conviene comprar algo de $${precio} ${meses > 1 ? 'a ' + meses + ' meses sin intereses' : 'de contado'}. Dame un veredicto claro en máximo 3 líneas.`;
  const ctx = JSON.stringify({
    libreQuincena: m.libreTotal, librePorDia: m.librePorDia, diasRestantes: m.diasRestantes,
    liquidez: m.liquidez, pagosPendientes: m.pagosPendientes, deudas: m.totalDeudas, ahorro: m.ahorroReservado,
    ingresoQuincenal: db.config.ingresoBase
  });
  try {
    const res = await apiCall('POST', { action: 'ai_chat', prompt, contexto: ctx });
    if (res.ok && res.respuesta) out.innerHTML = res.respuesta.replace(/\n/g, '<br>');
    else runSimulador();
  } catch { runSimulador(); }
}

function cobrarQuincena() {
  const m = Number(db.config.ingresoBase || 0);
  if (m <= 0) { openSettingsPanel(); return toast('Configura el monto de tu quincena en Ajustes', true); }
  const ctaId = db.config.cuentaPrincipalId || db.cuentas[0].id;
  const id = addMovement({ tipo: 'ingreso', monto: m, categoria: 'Nómina', descripcion: 'Pago Quincenal', cuentaId: ctaId }, true);

  let msg = `+${fmt(m)} depositado`;
  if (db.config.autoDistribuir) {
    const montoAhorro = Math.round(m * (Number(db.config.pctAhorro || 0) / 100));
    if (montoAhorro > 0) {
      if (db.metas.length > 0) {
        db.metas[0].ahorrado = Math.min(db.metas[0].objetivo, Number(db.metas[0].ahorrado || 0) + montoAhorro);
      } else {
        db.fondoEmergencia.saldo = Number(db.fondoEmergencia.saldo || 0) + montoAhorro;
      }
      msg = `Quincena: +${fmt(m)} (${fmt(montoAhorro)} apartado a ahorro)`;
    }
  }
  lastUndoBatch = [id];
  render(); saveDB();
  toast(msg, false, true);
}

// ==================== PANTALLA 2: PAGOS (UNIFICADO: FIJOS + SUBS + DEUDAS) ====================
function renderPagos() {
  const m = getMetrics();
  const mes = mesActualStr();
  const activos = db.pagos.filter(p => p.activa !== false);
  const filtered = activos.filter(p => {
    const isPaid = p.pagadoMes === mes;
    if (pagosFilter === 'pendientes') return !isPaid && (p.tipo !== 'deuda' || Number(p.saldoPendiente || 0) > 0);
    if (pagosFilter === 'deudas') return p.tipo === 'deuda';
    return true;
  }).sort((a, b) => (a.dia || 15) - (b.dia || 15));

  return `
    <!-- RESUMEN DE PAGOS -->
    <div class="grid grid-cols-3 gap-2.5 text-xs">
      <div class="fp-card p-3.5 border-l-4 border-l-[#F16B75]">
        <span class="text-[10px] uppercase text-muted font-bold block">Por pagar</span>
        <strong class="text-lg font-black text-neg">${fmt(m.pagosPendientes)}</strong>
      </div>
      <div class="fp-card p-3.5">
        <span class="text-[10px] uppercase text-muted font-bold block">Ya pagado</span>
        <strong class="text-lg font-black text-pos">${fmt(m.pagosRealizados)}</strong>
      </div>
      <div class="fp-card p-3.5">
        <span class="text-[10px] uppercase text-muted font-bold block">Deuda total</span>
        <strong class="text-lg font-black text-vio">${fmt(m.totalDeudas)}</strong>
      </div>
    </div>

    <!-- FILTROS + CUENTA DE PAGO + BOTÓN AGREGAR -->
    <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
      <div class="flex gap-1.5">
        <button onclick="pagosFilter='pendientes';render()" class="tap px-3 py-1.5 rounded-xl font-bold ${pagosFilter==='pendientes'?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#243042]'}">Pendientes (${m.pagosPendientesCount})</button>
        <button onclick="pagosFilter='todos';render()" class="tap px-3 py-1.5 rounded-xl font-bold ${pagosFilter==='todos'?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#243042]'}">Todos</button>
        <button onclick="pagosFilter='deudas';render()" class="tap px-3 py-1.5 rounded-xl font-bold ${pagosFilter==='deudas'?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#243042]'}">Deudas</button>
      </div>
      <button onclick="showNewPago=!showNewPago;render()" class="tap px-3.5 py-1.5 rounded-xl bg-pos text-[#090D14] font-black">+ Nuevo pago</button>
    </div>

    <!-- FORMULARIO INLINE PARA AGREGAR PAGO / SUB / DEUDA -->
    ${showNewPago ? `
      <form onsubmit="event.preventDefault();addPagoInline()" class="fp-card p-4 space-y-2.5 text-xs border-[#20C997]/40">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input id="pgNom" type="text" placeholder="Ej. Luz, Spotify, Mercado Libre" required class="fp-input col-span-2 px-3 py-2">
          <select id="pgTip" onchange="document.getElementById('pgDeudaExtra').classList.toggle('hidden', this.value!=='deuda')" class="fp-input px-2.5 py-2">
            <option value="fijo">Pago fijo</option>
            <option value="sub">Suscripción</option>
            <option value="deuda">Deuda / Préstamo</option>
          </select>
          <input id="pgDia" type="number" min="1" max="31" placeholder="Día (ej. 15)" value="15" class="fp-input px-3 py-2">
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <input id="pgMon" type="number" step="any" placeholder="$ Monto por pago" required class="fp-input px-3 py-2 font-bold">
          <div id="pgDeudaExtra" class="hidden col-span-1 sm:col-span-2 grid grid-cols-2 gap-2">
            <input id="pgSal" type="number" step="any" placeholder="$ Deuda total pendiente" class="fp-input px-3 py-2">
            <input id="pgTas" type="number" step="any" placeholder="% Tasa anual (0 MSI)" class="fp-input px-3 py-2">
          </div>
        </div>
        <div class="flex justify-end gap-2">
          <button type="button" onclick="showNewPago=false;render()" class="tap px-3 py-2 rounded-xl bg-[#101722] text-muted font-bold">Cancelar</button>
          <button type="submit" class="tap px-4 py-2 rounded-xl bg-pos text-[#090D14] font-black">Guardar</button>
        </div>
      </form>
    ` : ''}

    <!-- SELECTOR RÁPIDO DE CUENTA PARA PAGAR -->
    <div class="flex items-center justify-between text-xs px-1">
      <span class="text-muted">Al tocar <strong>Pagar</strong>, descontar de:</span>
      <select id="payFromAcct" onchange="window._payAcctId=Number(this.value)" class="fp-input px-2.5 py-1 text-xs">
        ${db.cuentas.map(c => `<option value="${c.id}" ${(window._payAcctId || db.config.cuentaPrincipalId)===c.id?'selected':''}>${esc(c.nombre)} (${fmt(c.saldo)})</option>`).join('')}
      </select>
    </div>

    <!-- LISTA UNIFICADA DE PAGOS -->
    <div class="space-y-2.5 text-xs">
      ${filtered.length ? filtered.map(p => {
        const isPaid = p.pagadoMes === mes;
        const badge = p.tipo === 'deuda'
          ? '<span class="px-1.5 py-0.5 rounded bg-[#F16B75]/15 text-neg text-[10px] font-bold">Deuda</span>'
          : p.tipo === 'sub'
            ? '<span class="px-1.5 py-0.5 rounded bg-[#9B8AFB]/15 text-vio text-[10px] font-bold">Sub</span>'
            : '<span class="px-1.5 py-0.5 rounded bg-sky-400/15 text-sky-300 text-[10px] font-bold">Fijo</span>';
        const debtPct = p.tipo === 'deuda' && p.original > 0 ? Math.min(100, Math.round(((p.original - p.saldoPendiente) / p.original) * 100)) : 0;
        return `
          <div class="fp-card p-3.5 space-y-2 ${isPaid ? 'opacity-65' : ''}">
            <div class="flex justify-between items-center gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <strong class="text-sm truncate">${esc(p.nombre)}</strong>
                  ${badge}
                </div>
                <p class="text-[11px] text-muted mt-0.5">
                  Día ${p.dia || 15}
                  ${p.tipo === 'deuda' ? ` • Restante: <strong class="text-white">${fmt(p.saldoPendiente)}</strong>` : ''}
                </p>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <strong class="text-sm">${fmt(p.monto)}</strong>
                <button onclick="pagarItem(${p.id})" class="tap px-3.5 py-2 rounded-xl font-black ${isPaid ? 'bg-[#20C997]/15 text-pos border border-[#20C997]/30' : 'bg-vio text-[#090D14]'}">
                  ${isPaid ? '✔ Pagado' : 'Pagar'}
                </button>
                <button onclick="delPago(${p.id})" class="tap text-muted hover:text-neg px-1" title="Eliminar">×</button>
              </div>
            </div>
            ${p.tipo === 'deuda' ? `<div class="w-full bg-[#101722] h-1.5 rounded-full"><div class="bg-pos h-1.5 rounded-full" style="width:${debtPct}%"></div></div>` : ''}
          </div>
        `;
      }).join('') : '<div class="fp-card p-8 text-center text-muted">No hay pagos pendientes aquí. ¡Todo al corriente!</div>'}
    </div>
  `;
}

function addPagoInline() {
  const nombre = document.getElementById('pgNom').value.trim();
  const tipo = document.getElementById('pgTip').value;
  const dia = parseInt(document.getElementById('pgDia').value || '15', 10);
  const monto = parseFloat(document.getElementById('pgMon').value) || 0;
  if (!nombre || monto <= 0) return;

  const item = { id: Date.now(), nombre, tipo, monto, dia, frecuencia: 'mensual', pagadoMes: '', activa: true };
  if (tipo === 'deuda') {
    const sal = parseFloat(document.getElementById('pgSal').value) || monto;
    item.saldoPendiente = sal;
    item.original = sal;
    item.tasa = parseFloat(document.getElementById('pgTas').value) || 0;
  }
  db.pagos.push(item);
  showNewPago = false;
  render(); saveDB();
  toast('Pago agregado');
}

function pagarItem(id) {
  const p = db.pagos.find(x => x.id === id);
  if (!p) return;
  const mes = mesActualStr();
  const ctaId = Number(document.getElementById('payFromAcct')?.value || window._payAcctId || db.config.cuentaPrincipalId || db.cuentas[0].id);

  if (p.pagadoMes === mes) {
    // Desmarcar como pagado (no borra el movimiento previo para evitar errores, solo reabre el pendiente)
    p.pagadoMes = '';
    render(); saveDB();
    return toast('Marcado como pendiente nuevamente');
  }

  const montoPago = p.tipo === 'deuda' ? Math.min(Number(p.monto), Number(p.saldoPendiente || p.monto)) : Number(p.monto);
  p.pagadoMes = mes;
  if (p.tipo === 'deuda') {
    p.saldoPendiente = Math.max(0, Number(p.saldoPendiente || 0) - montoPago);
    if (p.saldoPendiente === 0) p.activa = false;
  }

  const movId = addMovement({
    tipo: p.tipo === 'deuda' ? 'pago_deuda' : 'gasto',
    monto: montoPago,
    categoria: p.tipo === 'deuda' ? 'Pagos' : 'Servicios',
    descripcion: p.nombre,
    cuentaId: ctaId
  }, true);

  lastUndoBatch = [movId];
  render(); saveDB();
  toast(`Pagado: ${p.nombre} (${fmt(montoPago)})`, false, true);
}

function delPago(id) { db.pagos = db.pagos.filter(p => p.id !== id); render(); saveDB(); toast('Pago eliminado'); }

// ==================== PANTALLA 3: DINERO (CUENTAS + CUADRE 5 SEG + METAS) ====================
function renderDinero() {
  const m = getMetrics();
  const feMeta = Math.max(6000, db.config.ingresoBase * 2 * (db.fondoEmergencia.mesesMeta || 3));
  const fePct = Math.min(100, Math.round((db.fondoEmergencia.saldo / feMeta) * 100));

  return `
    <!-- CUENTAS CON BOTÓN "CUADRAR SALDO" EN 5 SEGUNDOS -->
    <div class="space-y-2.5 text-xs">
      <div class="flex flex-wrap justify-between items-center gap-2">
        <div>
          <h2 class="text-sm font-extrabold">Mis Cuentas <span class="text-pos ml-1">${fmt(m.liquidez)}</span></h2>
          <p class="text-[11px] text-muted">Si olvidaste anotar gastos, toca <strong>Cuadrar</strong> y pon lo que dice tu banco.</p>
        </div>
        <div class="flex gap-1.5">
          <button onclick="showTransfer=!showTransfer;showNewAcct=false;render()" class="tap px-3 py-1.5 rounded-xl bg-[#151E2B] border border-[#243042] font-bold">⇄ Transferir</button>
          <button onclick="showNewAcct=!showNewAcct;showTransfer=false;render()" class="tap px-3 py-1.5 rounded-xl bg-vio text-[#090D14] font-black">+ Cuenta</button>
        </div>
      </div>

      ${showNewAcct ? `
        <form onsubmit="event.preventDefault();addAccountInline()" class="fp-card p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 border-[#9B8AFB]/40">
          <input id="acNom" type="text" placeholder="Ej. Nu, BBVA, Efectivo" required class="fp-input px-3 py-2">
          <select id="acTip" class="fp-input px-2.5 py-2">
            <option value="debito">Débito</option><option value="efectivo">Efectivo</option>
            <option value="ahorro">Ahorro</option><option value="credito">Crédito</option>
          </select>
          <input id="acSal" type="number" step="any" placeholder="$ Saldo actual" required class="fp-input px-3 py-2">
          <button type="submit" class="tap py-2 rounded-xl bg-vio text-[#090D14] font-black">Guardar</button>
        </form>
      ` : ''}

      ${showTransfer && db.cuentas.length > 1 ? `
        <form onsubmit="event.preventDefault();transferInline()" class="fp-card p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 border-[#20C997]/40">
          <select id="trFrom" class="fp-input px-2.5 py-2">${db.cuentas.map(c => `<option value="${c.id}">De: ${esc(c.nombre)}</option>`).join('')}</select>
          <select id="trTo" class="fp-input px-2.5 py-2">${db.cuentas.map((c, idx) => `<option value="${c.id}" ${idx===1?'selected':''}>A: ${esc(c.nombre)}</option>`).join('')}</select>
          <input id="trAmt" type="number" step="any" placeholder="$ Monto" required class="fp-input px-3 py-2 font-bold">
          <button type="submit" class="tap py-2 rounded-xl bg-pos text-[#090D14] font-black">Transferir</button>
        </form>
      ` : ''}

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${db.cuentas.map(c => `
          <div class="fp-card p-4 space-y-3 border-t-2 ${c.tipo==='credito'?'border-t-[#F16B75]':'border-t-[#20C997]'}">
            <div class="flex justify-between items-start gap-2">
              <div>
                <span class="text-[10px] uppercase font-bold text-muted">${esc(c.tipo)}</span>
                <h3 class="font-extrabold text-sm">${esc(c.nombre)}</h3>
                <p class="text-2xl font-black mt-1">${fmt(c.saldo)}</p>
              </div>
              <div class="flex items-center gap-1.5">
                <button onclick="cuadreAcctId=(cuadreAcctId===${c.id}?null:${c.id});render()" class="tap px-3 py-1.5 rounded-xl bg-[#20C997]/15 text-pos border border-[#20C997]/30 font-extrabold">
                  <i class="fa-solid fa-scale-balanced mr-1"></i>Cuadrar
                </button>
                ${db.cuentas.length > 1 ? `<button onclick="delAccount(${c.id})" class="tap w-8 h-8 rounded-xl bg-[#101722] text-muted hover:text-neg" title="Eliminar">×</button>` : ''}
              </div>
            </div>
            ${cuadreAcctId === c.id ? `
              <form onsubmit="event.preventDefault();cuadrarCuenta(${c.id})" class="pt-3 border-t border-[#243042] space-y-2">
                <label class="text-[11px] text-pos font-bold block">¿Cuánto dice tu banco / cartera exactamente hoy?</label>
                <div class="flex gap-2">
                  <input id="cuadreInput-${c.id}" type="number" step="any" inputmode="decimal" value="${c.saldo}" required class="fp-input flex-1 px-3 py-2 font-black">
                  <button type="submit" class="tap px-4 py-2 rounded-xl bg-pos text-[#090D14] font-black">Ajustar</button>
                </div>
              </form>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>

    <!-- AHORRO Y METAS -->
    <div class="space-y-2.5 pt-2 text-xs">
      <div class="flex justify-between items-center">
        <h2 class="text-sm font-extrabold">Ahorro y Metas <span class="text-vio ml-1">${fmt(m.ahorroReservado)}</span></h2>
        <button onclick="showNewMeta=!showNewMeta;render()" class="tap px-3 py-1.5 rounded-xl bg-[#151E2B] border border-[#243042] font-bold">+ Meta</button>
      </div>

      ${showNewMeta ? `
        <form onsubmit="event.preventDefault();addMetaInline()" class="fp-card p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 border-[#9B8AFB]/40">
          <input id="mtNom" type="text" placeholder="Ej. Carro, Viaje" required class="fp-input px-3 py-2">
          <input id="mtObj" type="number" step="any" placeholder="$ Objetivo" required class="fp-input px-3 py-2">
          <input id="mtApo" type="number" step="any" placeholder="$ Aporte rápido" value="500" class="fp-input px-3 py-2">
          <button type="submit" class="tap py-2 rounded-xl bg-vio text-[#090D14] font-black">Crear</button>
        </form>
      ` : ''}

      <!-- FONDO DE EMERGENCIA -->
      <div class="fp-card p-4 flex flex-wrap justify-between items-center gap-3">
        <div class="flex-1 min-w-[180px] space-y-1.5">
          <div class="flex justify-between"><strong class="text-pos">Fondo de Emergencia</strong><span class="text-muted">${fePct}%</span></div>
          <p class="text-lg font-black">${fmt(db.fondoEmergencia.saldo)} <span class="text-xs font-normal text-muted">/ ${fmt(feMeta)}</span></p>
          <div class="w-full bg-[#101722] h-2 rounded-full"><div class="bg-pos h-2 rounded-full" style="width:${fePct}%"></div></div>
        </div>
        <div class="flex gap-1.5">
          <input id="feAmt" type="number" step="any" placeholder="$" value="500" class="fp-input w-20 px-2.5 py-1.5">
          <button onclick="moveFE(1)" class="tap px-3 py-1.5 rounded-xl bg-pos text-[#090D14] font-black">+</button>
          <button onclick="moveFE(-1)" class="tap px-3 py-1.5 rounded-xl bg-[#F16B75]/15 text-neg font-black">-</button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${db.metas.map(g => {
          const pct = g.objetivo > 0 ? Math.min(100, Math.round((g.ahorrado / g.objetivo) * 100)) : 0;
          return `
            <div class="fp-card p-4 space-y-2">
              <div class="flex justify-between items-center">
                <strong class="text-sm">${esc(g.nombre)}</strong>
                <div class="flex items-center gap-2"><strong class="text-vio">${pct}%</strong><button onclick="delMeta(${g.id})" class="text-muted hover:text-neg">×</button></div>
              </div>
              <div class="w-full bg-[#101722] h-2 rounded-full"><div class="bg-vio h-2 rounded-full" style="width:${pct}%"></div></div>
              <div class="flex justify-between items-center pt-1">
                <span class="text-muted">${fmt(g.ahorrado)} / ${fmt(g.objetivo)}</span>
                <button onclick="abonarMeta(${g.id})" class="tap px-3 py-1 rounded-lg bg-[#9B8AFB]/15 text-vio font-bold">+${fmt(g.aporte || 500)}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function cuadrarCuenta(id) {
  const c = db.cuentas.find(x => x.id === id);
  const realSaldo = parseFloat(document.getElementById(`cuadreInput-${id}`)?.value);
  if (!c || isNaN(realSaldo)) return;

  const diff = realSaldo - Number(c.saldo || 0);
  if (Math.abs(diff) < 0.01) {
    cuadreAcctId = null; render();
    return toast('Tu saldo ya estaba cuadrado');
  }

  const tipo = c.tipo === 'credito'
    ? (diff > 0 ? 'gasto' : 'ingreso')
    : (diff < 0 ? 'gasto' : 'ingreso');

  const absDiff = Math.abs(diff);
  const movId = Date.now() + Math.floor(Math.random() * 999);
  c.saldo = realSaldo;
  db.movimientos.unshift({
    id: movId,
    fecha: hoy(),
    tipo,
    categoria: 'Ajuste',
    descripcion: tipo === 'gasto' ? 'Cuadre rápido (gastos sin clasificar)' : 'Cuadre rápido (ajuste positivo)',
    cuentaId: c.id,
    cuentaNombre: c.nombre,
    monto: absDiff
  });

  cuadreAcctId = null;
  lastUndoBatch = [movId];
  render(); saveDB();
  toast(`${c.nombre} cuadrada a ${fmt(realSaldo)} (${tipo === 'gasto' ? '-' : '+'}${fmt(absDiff)})`, false, true);
}

function addAccountInline() {
  const nombre = document.getElementById('acNom').value.trim();
  const tipo = document.getElementById('acTip').value;
  const saldo = parseFloat(document.getElementById('acSal').value) || 0;
  if (!nombre) return;
  db.cuentas.push({ id: Date.now(), nombre, tipo, saldo });
  showNewAcct = false; render(); saveDB(); toast('Cuenta agregada');
}
function delAccount(id) { if (db.cuentas.length <= 1) return; db.cuentas = db.cuentas.filter(c => c.id !== id); render(); saveDB(); }
function transferInline() {
  const from = db.cuentas.find(c => c.id === Number(document.getElementById('trFrom').value));
  const to = db.cuentas.find(c => c.id === Number(document.getElementById('trTo').value));
  const monto = parseFloat(document.getElementById('trAmt').value) || 0;
  if (!from || !to || from.id === to.id || monto <= 0) return toast('Elige cuentas distintas y monto válido', true);
  from.saldo = Math.max(0, Number(from.saldo) - monto);
  to.saldo = Number(to.saldo) + monto;
  db.movimientos.unshift({ id: Date.now(), fecha: hoy(), tipo: 'transferencia', categoria: 'Transferencia', descripcion: `${from.nombre} → ${to.nombre}`, cuentaId: from.id, cuentaNombre: from.nombre, monto });
  showTransfer = false; render(); saveDB(); toast(`Transferidos ${fmt(monto)}`);
}
function moveFE(dir) {
  const v = parseFloat(document.getElementById('feAmt')?.value) || 0;
  if (v <= 0) return;
  db.fondoEmergencia.saldo = Math.max(0, Number(db.fondoEmergencia.saldo || 0) + (v * dir));
  render(); saveDB(); toast('Fondo actualizado');
}
function addMetaInline() {
  const nombre = document.getElementById('mtNom').value.trim();
  const objetivo = parseFloat(document.getElementById('mtObj').value) || 0;
  const aporte = parseFloat(document.getElementById('mtApo').value) || 500;
  if (!nombre || objetivo <= 0) return;
  db.metas.push({ id: Date.now(), nombre, objetivo, ahorrado: 0, aporte });
  showNewMeta = false; render(); saveDB(); toast('Meta creada');
}
function abonarMeta(id) {
  const g = db.metas.find(x => x.id === id);
  if (!g) return;
  g.ahorrado = Math.min(g.objetivo, Number(g.ahorrado || 0) + Number(g.aporte || 500));
  render(); saveDB(); toast(`+${fmt(g.aporte || 500)} a ${g.nombre}`);
}
function delMeta(id) { db.metas = db.metas.filter(x => x.id !== id); render(); saveDB(); }

// ==================== AJUSTES, QUINCENA Y ATAJO DE IPHONE ====================
function renderAjustes() {
  const hasBio = !!(localStorage.getItem('FP2_BIO_CRED') && localStorage.getItem('FP2_BIO_KEY'));
  return `
    <div class="flex justify-between items-center">
      <h2 class="text-base font-extrabold">Ajustes</h2>
      <button onclick="navigate('hoy')" class="tap px-3 py-1.5 rounded-xl bg-[#151E2B] border border-[#243042] text-xs font-bold">← Volver</button>
    </div>

    <!-- 1. QUINCENA -->
    <form onsubmit="event.preventDefault();saveSettingsQuincena()" class="fp-card p-4 space-y-3 text-xs">
      <h3 class="font-extrabold text-sm text-pos">Quincena y Auto-distribución</h3>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div><label class="text-[10px] text-muted block mb-1">Ingreso por pago ($)</label><input id="stIng" type="number" step="any" value="${db.config.ingresoBase}" class="fp-input w-full px-2.5 py-2"></div>
        <div><label class="text-[10px] text-muted block mb-1">Frecuencia</label><select id="stFreq" class="fp-input w-full px-2 py-2"><option value="quincenal" ${db.config.frecuencia==='quincenal'?'selected':''}>Quincenal</option><option value="semanal" ${db.config.frecuencia==='semanal'?'selected':''}>Semanal</option><option value="mensual" ${db.config.frecuencia==='mensual'?'selected':''}>Mensual</option></select></div>
        <div><label class="text-[10px] text-muted block mb-1">Días de cobro</label><input id="stDias" type="text" value="${esc(db.config.diaPago)}" placeholder="15,30" class="fp-input w-full px-2.5 py-2"></div>
        <div><label class="text-[10px] text-muted block mb-1">Cuenta principal</label><select id="stCta" class="fp-input w-full px-2 py-2">${db.cuentas.map(c => `<option value="${c.id}" ${Number(db.config.cuentaPrincipalId)===c.id?'selected':''}>${esc(c.nombre)}</option>`).join('')}</select></div>
      </div>
      <div class="flex flex-wrap items-center gap-3 pt-1">
        <label class="flex items-center gap-2 font-bold cursor-pointer">
          <input id="stAuto" type="checkbox" ${db.config.autoDistribuir ? 'checked' : ''} class="accent-[#20C997]">
          <span>Apartar automáticamente</span>
        </label>
        <div class="flex items-center gap-1.5">
          <input id="stPctA" type="number" min="0" max="100" value="${db.config.pctAhorro || 20}" class="fp-input w-16 px-2 py-1 text-center">
          <span class="text-muted">% a Ahorro al cobrar quincena</span>
        </div>
      </div>
      <button type="submit" class="tap px-4 py-2 rounded-xl bg-pos text-[#090D14] font-black">Guardar Quincena</button>
    </form>

    <!-- 2. ATAJO DE IPHONE (REGISTRAR SIN ABRIR LA APP / APPLE PAY) -->
    <div class="fp-card p-4 space-y-3 text-xs border-[#9B8AFB]/35">
      <div class="flex justify-between items-center">
        <h3 class="font-extrabold text-sm text-vio"><i class="fa-brands fa-apple mr-1"></i>Atajo rápido de iPhone (Shortcuts)</h3>
        <button onclick="fetchOrRotateShortcutKey(false)" class="tap px-3 py-1.5 rounded-lg bg-[#9B8AFB]/15 text-vio font-bold">
          ${shortcutKey ? 'Ver / Recargar llave' : 'Generar llave'}
        </button>
      </div>
      <p class="text-muted">Permite registrar gastos desde la pantalla de bloqueo, doble toque trasero o al pagar con <strong>Apple Pay</strong> sin abrir la web app.</p>
      <div class="space-y-2 p-3 rounded-xl bg-[#101722] border border-[#243042]">
        <div class="flex justify-between items-center gap-2">
          <span class="text-muted truncate"><strong>URL:</strong> ${esc(API_URL)}</span>
          <button onclick="copyText(API_URL,'URL copiada')" class="tap px-2 py-1 rounded bg-[#151E2B] text-pos font-bold shrink-0">Copiar</button>
        </div>
        <div class="flex justify-between items-center gap-2">
          <span class="text-muted truncate"><strong>Llave (key):</strong> ${shortcutKey ? esc(shortcutKey) : 'Toca "Generar llave"'}</span>
          ${shortcutKey ? `<button onclick="copyText(shortcutKey,'Llave copiada')" class="tap px-2 py-1 rounded bg-[#151E2B] text-pos font-bold shrink-0">Copiar</button>` : ''}
        </div>
      </div>
    </div>

    <!-- 3. ATAJOS DE 1 TOQUE EN INICIO -->
    <div class="fp-card p-4 space-y-2.5 text-xs">
      <h3 class="font-extrabold text-sm">Atajos de 1 toque en Hoy</h3>
      <form onsubmit="event.preventDefault();addChipAtajo()" class="flex gap-2">
        <input id="newChipTxt" type="text" placeholder="Ej: 180 comida, 250 gas" required class="fp-input flex-1 px-3 py-2">
        <button type="submit" class="tap px-3.5 py-2 rounded-xl bg-vio text-[#090D14] font-black">+ Agregar</button>
      </form>
      <div class="flex flex-wrap gap-1.5">
        ${db.atajos.map(a => `<span class="px-2.5 py-1 rounded-full bg-[#101722] border border-[#243042] flex items-center gap-2"><span>${esc(a.texto)}</span><button onclick="delChipAtajo(${a.id})" class="text-muted hover:text-neg">×</button></span>`).join('')}
      </div>
    </div>

    <!-- 4. SEGURIDAD SIN FRICCIÓN Y DATOS -->
    <div class="fp-card p-4 space-y-3 text-xs">
      <h3 class="font-extrabold text-sm">Seguridad y Datos</h3>
      <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#101722] border border-[#243042]">
        <span class="text-muted">Cuándo volver a pedir PIN/Face ID:</span>
        <select onchange="setAutoLockMode(this.value)" class="fp-input px-2.5 py-1 text-xs">
          <option value="30" ${(db.config.autoLockMode||'30')==='30'?'selected':''}>Tras 30 min sin uso (Recomendado)</option>
          <option value="15" ${db.config.autoLockMode==='15'?'selected':''}>Tras 15 min sin uso</option>
          <option value="off" ${db.config.autoLockMode==='off'?'selected':''}>Solo al cerrar la sesión</option>
          <option value="hide" ${db.config.autoLockMode==='hide'?'selected':''}>Cada vez que salgo de la app</option>
        </select>
      </div>
      <div class="flex flex-wrap gap-2">
        <button onclick="setupPinPrompt()" class="tap px-3.5 py-2 rounded-xl bg-vio text-[#090D14] font-bold">${hasPin ? 'Cambiar / Quitar PIN' : 'Activar PIN (opcional)'}</button>
        <button onclick="${hasBio ? 'disableBiometrics()' : 'setupBiometrics()'}" class="tap px-3.5 py-2 rounded-xl bg-[#20C997]/15 text-pos border border-[#20C997]/30 font-bold">
          <i class="fa-solid fa-fingerprint mr-1"></i>${hasBio ? 'Desactivar Face ID' : 'Activar Face ID'}
        </button>
        <button onclick="exportBackup()" class="tap px-3.5 py-2 rounded-xl bg-[#101722] border border-[#243042] font-bold">Respaldo JSON</button>
        <button onclick="showResetConfirm=!showResetConfirm;render()" class="tap px-3.5 py-2 rounded-xl bg-[#F16B75]/15 text-neg border border-[#F16B75]/30 font-bold">Empezar de 0</button>
      </div>
      ${showResetConfirm ? `
        <div class="p-3 rounded-xl bg-[#F16B75]/10 border border-[#F16B75]/35 flex flex-wrap justify-between items-center gap-2">
          <span class="text-neg font-bold">¿Seguro? Borra todo y limpia Google Sheets.</span>
          <div class="flex gap-2">
            <button onclick="showResetConfirm=false;render()" class="tap px-3 py-1.5 rounded-lg bg-[#101722] font-bold">Cancelar</button>
            <button onclick="factoryResetAll()" class="tap px-3 py-1.5 rounded-lg bg-neg text-[#090D14] font-black">Sí, borrar todo</button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function saveSettingsQuincena() {
  db.config.ingresoBase = parseFloat(document.getElementById('stIng').value) || 0;
  db.config.frecuencia = document.getElementById('stFreq').value;
  db.config.diaPago = document.getElementById('stDias').value.trim() || '15,30';
  db.config.cuentaPrincipalId = Number(document.getElementById('stCta').value);
  db.config.autoDistribuir = document.getElementById('stAuto').checked;
  db.config.pctAhorro = parseFloat(document.getElementById('stPctA').value) || 0;
  render(); saveDB(); toast('Configuración guardada');
}

function usarChipAtajo(id) {
  const a = db.atajos.find(x => x.id === id);
  if (a) submitQuickInput(a.texto);
}

function addChipAtajo() {
  const txt = document.getElementById('newChipTxt').value.trim();
  if (!txt) return;
  db.atajos.push({ id: Date.now(), texto: txt });
  render(); saveDB(); toast('Atajo agregado');
}
function delChipAtajo(id) { db.atajos = db.atajos.filter(a => a.id !== id); render(); saveDB(); }
function setAutoLockMode(mode) { db.config.autoLockMode = mode; saveDB(); resetIdleTimer(); toast('Preferencia guardada'); }

async function fetchOrRotateShortcutKey(rotate = false) {
  try {
    const res = await apiCall('POST', { action: rotate ? 'rotate_shortcut_key' : 'get_shortcut_key' });
    if (res.ok && res.key) {
      shortcutKey = res.key;
      localStorage.setItem('FP3_SHORTCUT_KEY', res.key);
      render();
      toast('Llave lista para tu Atajo de iPhone');
    } else toast(res.error || 'Publica la versión nueva de Codigo.gs primero', true);
  } catch { toast('Sin conexión con Apps Script', true); }
}

function copyText(txt, msg) {
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast(msg));
  else toast('Copia manualmente el texto mostrado');
}

function factoryResetAll() {
  db = emptyDB();
  db.config.ingresoBase = 0;
  showResetConfirm = false;
  setSyncQueue([]);
  localStorage.setItem('FP2_CACHE', JSON.stringify(db));
  render(); saveDB(true);
  toast('App y Sheets reiniciados desde 0');
}

function exportBackup() {
  const a = document.createElement('a');
  a.href = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(db, null, 2));
  a.download = 'finanzas_pro_3_0_backup.json';
  a.click();
}

// ==================== SEGURIDAD (PIN + FACE ID) ====================
function showLock() {
  const el = document.getElementById('lockScreen');
  el.classList.remove('hidden'); el.classList.add('flex');
  document.getElementById('pinUnlockInput').value = '';
  const hasBio = !!(localStorage.getItem('FP2_BIO_CRED') && localStorage.getItem('FP2_BIO_KEY'));
  document.getElementById('btnBioUnlock')?.classList.toggle('hidden', !hasBio);
  if (!hasBio) setTimeout(() => document.getElementById('pinUnlockInput').focus(), 120);
}
function lockNow() {
  if (!hasPin) return;
  sessionToken = ''; sessionStorage.removeItem('FP2_TOKEN');
  showLock();
}
async function unlockWithPin() {
  const pin = document.getElementById('pinUnlockInput').value.trim();
  const errEl = document.getElementById('pinError');
  const res = await apiCall('POST', { action: 'verify_pin', pin });
  if (res.ok && res.token) {
    sessionToken = res.token; sessionStorage.setItem('FP2_TOKEN', res.token);
    errEl.classList.add('hidden');
    document.getElementById('lockScreen').classList.add('hidden');
    document.getElementById('lockScreen').classList.remove('flex');
    loadCloudDB();
  } else { errEl.innerText = res.error || 'PIN incorrecto'; errEl.classList.remove('hidden'); }
}
async function setupPinPrompt() {
  const p = prompt('PIN de 6 dígitos (déjalo vacío para quitar el bloqueo):');
  if (p === null) return;
  const res = await apiCall('POST', { action: 'set_pin', pin: p.trim() });
  if (res.ok) {
    hasPin = res.hasPin;
    if (res.token) { sessionToken = res.token; sessionStorage.setItem('FP2_TOKEN', res.token); }
    document.getElementById('btnQuickLock').classList.toggle('hidden', !hasPin);
    render(); toast(hasPin ? 'PIN activado' : 'Bloqueo desactivado');
  } else toast(res.error || 'Error configurando PIN', true);
}
function bufToB64(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function b64ToBuf(b64) { return Uint8Array.from(atob(b64), c => c.charCodeAt(0)); }
async function setupBiometrics() {
  if (!hasPin) return toast('Primero activa un PIN de 6 dígitos', true);
  if (!window.PublicKeyCredential) return toast('No soportado en este navegador', true);
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'Finanzas Pro', id: window.location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'finanzas-pro', displayName: 'Usuario Finanzas Pro' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    });
    const res = await apiCall('POST', { action: 'register_bio' });
    if (!res.ok || !res.bioKey) return toast('Error en Apps Script', true);
    localStorage.setItem('FP2_BIO_CRED', bufToB64(cred.rawId));
    localStorage.setItem('FP2_BIO_KEY', res.bioKey);
    render(); toast('Face ID activado');
  } catch { toast('Cancelado o no disponible', true); }
}
async function disableBiometrics() {
  localStorage.removeItem('FP2_BIO_CRED'); localStorage.removeItem('FP2_BIO_KEY');
  await apiCall('POST', { action: 'disable_bio' });
  render(); toast('Face ID desactivado');
}
async function unlockWithBiometrics() {
  const credB64 = localStorage.getItem('FP2_BIO_CRED'), bioKey = localStorage.getItem('FP2_BIO_KEY');
  const errEl = document.getElementById('pinError');
  if (!credB64 || !bioKey) return;
  try {
    await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: window.location.hostname,
        allowCredentials: [{ id: b64ToBuf(credB64), type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    const res = await apiCall('POST', { action: 'verify_bio', bioKey });
    if (res.ok && res.token) {
      sessionToken = res.token; sessionStorage.setItem('FP2_TOKEN', res.token);
      errEl.classList.add('hidden');
      document.getElementById('lockScreen').classList.add('hidden');
      document.getElementById('lockScreen').classList.remove('flex');
      loadCloudDB();
    } else { errEl.innerText = res.error || 'Usa tu PIN.'; errEl.classList.remove('hidden'); }
  } catch { errEl.innerText = 'Face ID cancelado.'; errEl.classList.remove('hidden'); }
}

function resetIdleTimer() {
  clearTimeout(idleTimer);
  const mode = db.config.autoLockMode || '30';
  if (!hasPin || mode === 'off' || mode === 'hide') return;
  const mins = parseInt(mode, 10) || 30;
  idleTimer = setTimeout(() => lockNow(), mins * 60000);
}

// ==================== EVENTOS Y ARRANQUE ====================
window.addEventListener('click', resetIdleTimer);
window.addEventListener('keydown', resetIdleTimer);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && hasPin && db.config.autoLockMode === 'hide') lockNow();
  if (!document.hidden && navigator.onLine && getSyncQueue().length > 0) flushOfflineQueue(true);
});
window.addEventListener('online', () => {
  if (getSyncQueue().length > 0) flushOfflineQueue(true);
  else updateSyncBadge('ok', 'Conexión OK');
});
window.addEventListener('offline', () => updateSyncBadge('offline'));

// Desactivar cualquier Service Worker antiguo
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
}

window.onload = async () => {
  renderNav();
  render();
  resetIdleTimer();
  try {
    const st = await apiCall('GET', { action: 'pin_status' });
    hasPin = !!(st && st.hasPin);
    document.getElementById('btnQuickLock').classList.toggle('hidden', !hasPin);
    if (hasPin && !sessionToken) showLock();
    else loadCloudDB();
  } catch { loadCloudDB(); }
};
