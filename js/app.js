// PEGA AQUÍ TU URL /exec DE GOOGLE APPS SCRIPT
const API_URL = "https://script.google.com/macros/s/AKfycbzUHKQxZ0L_jKZSTMDchuGf94U6Zl20eFX0o8G2qNJLqRAcnX-v38ha8N4XmrJK8qs5/exec";

const DESK_NAV = [
  { id: 'inicio', label: 'Inicio', icon: 'fa-house' },
  { id: 'movimientos', label: 'Movimientos y Calendario', icon: 'fa-right-left' },
  { id: 'patrimonio', label: 'Cuentas, Deudas y Metas', icon: 'fa-wallet' },
  { id: 'suscripciones', label: 'Suscripciones', icon: 'fa-repeat' },
  { id: 'analisis', label: 'Análisis y Gráficas', icon: 'fa-chart-line' },
  { id: 'quack', label: 'Quack AI', icon: 'fa-wand-magic-sparkles' },
  { id: 'mas', label: 'Herramientas', icon: 'fa-toolbox' },
  { id: 'config', label: 'Configuración', icon: 'fa-gear' }
];

const CATS = [
  { n: 'Comida', i: 'fa-utensils' }, { n: 'Transporte', i: 'fa-gas-pump' },
  { n: 'Servicios', i: 'fa-bolt' }, { n: 'Compras', i: 'fa-bag-shopping' },
  { n: 'Ocio', i: 'fa-gamepad' }, { n: 'Salud', i: 'fa-heart-pulse' },
  { n: 'Nómina', i: 'fa-money-bill-wave' }, { n: 'Otros', i: 'fa-shapes' }
];

function emptyDB() {
  return {
    config: { frecuencia: 'quincenal', ingresoBase: 8000, diaPago: '15 y 30', moneda: '$', autoLockMin: 10, cuentaNominaId: 1 },
    atajos: [
      { id: 1, nombre: 'Comida', monto: 120, categoria: 'Comida', tipo: 'gasto' },
      { id: 2, nombre: 'Gasolina', monto: 200, categoria: 'Transporte', tipo: 'gasto' },
      { id: 3, nombre: 'Café / Snack', monto: 50, categoria: 'Comida', tipo: 'gasto' }
    ],
    cuentas: [
      { id: 1, nombre: 'Nómina / Débito', tipo: 'debito', saldo: 0 },
      { id: 2, nombre: 'Efectivo', tipo: 'efectivo', saldo: 0 }
    ],
    movimientos: [],
    presupuestos: [],
    metas: [],
    apartados: [],
    fondoEmergencia: { saldo: 0, mesesMeta: 3 },
    deudas: [],
    suscripciones: [],
    calendario: [],
    herramientas: {
      compras: [],
      vehiculo: { nombre: 'Mi Vehículo', km: 0, registros: [] },
      miVida: { tareas: [], habitos: [] }
    }
  };
}

let db = normalizeDB(JSON.parse(localStorage.getItem('FP2_CACHE')) || emptyDB());
let currentRoute = 'inicio';
let patTab = 'cuentas';      // cuentas | deudas | suscripciones | ahorro | presupuestos
let movTab = 'historial';    // historial | calendario
let toolTab = 'auto';        // auto | mivida | calculadoras
let pendingAIAction = null;
let sessionToken = sessionStorage.getItem('FP2_TOKEN') || '';
let hasPin = false, syncTimer = null, toastTimer = null, charts = {}, idleTimer = null;

function normalizeDB(d) {
  const base = emptyDB();
  const out = { ...base, ...d };
  out.config = { ...base.config, ...(d.config || {}) };
  if (!Array.isArray(out.atajos)) out.atajos = base.atajos;
  if (!Array.isArray(out.cuentas) || !out.cuentas.length) out.cuentas = base.cuentas;
  if (!Array.isArray(out.movimientos)) out.movimientos = [];
  if (!Array.isArray(out.presupuestos)) out.presupuestos = [];
  if (!Array.isArray(out.metas)) out.metas = [];
  if (!Array.isArray(out.apartados)) out.apartados = [];
  if (!Array.isArray(out.deudas)) out.deudas = [];
  if (!Array.isArray(out.suscripciones)) out.suscripciones = [];
  if (!Array.isArray(out.calendario)) out.calendario = [];
  out.fondoEmergencia = { ...base.fondoEmergencia, ...(d.fondoEmergencia || {}) };
  out.herramientas = { ...base.herramientas, ...(d.herramientas || {}) };
  out.herramientas.vehiculo = { ...base.herramientas.vehiculo, ...(out.herramientas.vehiculo || {}) };
  out.herramientas.miVida = { ...base.herramientas.miVida, ...(out.herramientas.miVida || {}) };
  return out;
}

function hoy() { return new Date().toISOString().slice(0, 10); }
function fmt(n) { return (db.config.moneda || '$') + Math.round(Number(n) || 0).toLocaleString('es-MX'); }
function esc(s) { return String(s || '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

function toast(msg, isErr = false) {
  const t = document.getElementById('toast');
  document.getElementById('toastText').innerText = msg;
  document.getElementById('toastIcon').className = isErr ? 'fa-solid fa-circle-exclamation text-neg' : 'fa-solid fa-circle-check text-pos';
  t.classList.remove('-translate-y-24', 'opacity-0');
  t.classList.add('translate-y-0', 'opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.add('-translate-y-24', 'opacity-0'); t.classList.remove('translate-y-0', 'opacity-100'); }, 2200);
}

// ==================== API, COLA OFFLINE Y GUARDADO RÁPIDO ====================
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
    txt.innerText = 'Guardado local (enviando en 2s)...';
  } else if (mode === 'offline') {
    dot.className = 'w-2 h-2 rounded-full bg-vio';
    txt.innerText = pending > 0 ? `Offline (${pending} pendiente${pending > 1 ? 's' : ''})` : 'Sin conexión';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-pos';
    txt.innerText = extra || 'Sincronizado';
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

// Guardado ultra-rápido: responde 0ms en pantalla y agrupa cambios cada 2.5s
function saveDB(immediate = false) {
  db._updatedAt = Date.now();
  localStorage.setItem('FP2_CACHE', JSON.stringify(db));
  const queue = getSyncQueue();
  queue.push({ ts: db._updatedAt });
  setSyncQueue(queue);

  if (!navigator.onLine) { updateSyncBadge('offline'); return; }
  updateSyncBadge(immediate ? 'saving' : 'queued');
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => flushOfflineQueue(false), immediate ? 50 : 2500);
}

async function flushOfflineQueue(showNotice = false) {
  const queue = getSyncQueue();
  if (!queue.length || isFlushing) return true;
  if (!navigator.onLine || (hasPin && !sessionToken)) { updateSyncBadge('offline'); return false; }

  isFlushing = true;
  updateSyncBadge('saving');
  try {
    const res = await apiCall('POST', { action: 'save', payload: JSON.stringify(db) });
    if (res.locked) { isFlushing = false; showLock(); return false; }
    if (res.ok) {
      setSyncQueue([]);
      setSheetLinks(res.sheetUrl);
      updateSyncBadge('ok', 'Nube OK ' + (res.timestamp || ''));
      if (showNotice) toast('Cambios subidos a la nube');
      isFlushing = false;
      return true;
    }
    updateSyncBadge('offline');
  } catch { updateSyncBadge('offline'); }
  isFlushing = false;
  return false;
}

// Actualiza las 7 pestañas visuales de Google Sheets solo bajo demanda
async function syncExcelTables() {
  if (!navigator.onLine) return toast('Sin conexión a internet', true);
  updateSyncBadge('saving', 'Actualizando tablas Excel...');
  try {
    const res = await apiCall('POST', { action: 'sync_tables', payload: JSON.stringify(db) });
    if (res.locked) return showLock();
    if (res.ok) {
      setSyncQueue([]);
      setSheetLinks(res.sheetUrl);
      updateSyncBadge('ok', 'Excel OK ' + (res.timestamp || ''));
      toast('Hojas de Google Sheets actualizadas');
    } else toast(res.error || 'Error actualizando Excel', true);
  } catch { toast('No se pudo conectar con Google Sheets', true); }
}

function setSheetLinks(url) {
  if (!url) return;
  const d = document.getElementById('deskSheetLink');
  if (d) { d.href = url; d.classList.remove('hidden'); }
  window._sheetUrl = url;
}

async function loadCloudDB() {
  if (getSyncQueue().length > 0) { await flushOfflineQueue(true); render(); return; }
  if (!navigator.onLine) { updateSyncBadge('offline'); render(); return; }
  try {
    const res = await apiCall('GET', { action: 'load' });
    if (res.locked) return showLock();
    if (res.ok) {
      setSheetLinks(res.sheetUrl);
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

// ==================== SEGURIDAD (PIN + FACE ID) ====================
function showLock() {
  const el = document.getElementById('lockScreen');
  el.classList.remove('hidden'); el.classList.add('flex');
  document.getElementById('pinUnlockInput').value = '';
  const hasBio = !!(localStorage.getItem('FP2_BIO_CRED') && localStorage.getItem('FP2_BIO_KEY'));
  const btnBio = document.getElementById('btnBioUnlock');
  if (btnBio) btnBio.classList.toggle('hidden', !hasBio);
  if (!hasBio) setTimeout(() => document.getElementById('pinUnlockInput').focus(), 150);
}

function lockNow() {
  if (!hasPin) return toast('Activa un PIN en Configuración primero', true);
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
  } else {
    errEl.innerText = res.error || 'PIN incorrecto';
    errEl.classList.remove('hidden');
  }
}

function bufToB64(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function b64ToBuf(b64) { return Uint8Array.from(atob(b64), c => c.charCodeAt(0)); }

async function setupBiometrics() {
  if (!hasPin) return toast('Primero activa tu PIN de 6 dígitos', true);
  if (!window.PublicKeyCredential) return toast('Tu navegador no soporta biometría', true);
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
    if (!res.ok || !res.bioKey) return toast('Error registrando en Apps Script', true);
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
  } catch { errEl.innerText = 'Face ID cancelado. Usa tu PIN.'; errEl.classList.remove('hidden'); }
}

function resetIdleTimer() {
  if (!hasPin) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => lockNow(), (db.config.autoLockMin || 10) * 60000);
}

// ==================== MÉTRICAS ====================
function getMetrics() {
  const liq = db.cuentas.reduce((a, c) => c.tipo === 'credito' ? a : a + Number(c.saldo || 0), 0);
  const deudas = db.deudas.reduce((a, d) => a + Number(d.saldoPendiente || 0), 0) + db.cuentas.reduce((a, c) => c.tipo === 'credito' ? a + Number(c.saldo || 0) : a, 0);
  const ahorro = db.metas.reduce((a, m) => a + Number(m.ahorrado || 0), 0) + db.apartados.reduce((a, x) => a + Number(x.saldo || 0), 0) + Number(db.fondoEmergencia.saldo || 0);
  const mesActual = hoy().slice(0, 7);
  const movsMes = db.movimientos.filter(m => (m.fecha || '').startsWith(mesActual));
  const ingMes = movsMes.filter(m => m.tipo === 'ingreso' || m.tipo === 'reembolso').reduce((a, b) => a + Number(b.monto || 0), 0);
  const gasMes = movsMes.filter(m => m.tipo === 'gasto' || m.tipo === 'pago_deuda').reduce((a, b) => a + Number(b.monto || 0), 0);
  const subsMes = db.suscripciones.filter(s => s.activa).reduce((a, s) => a + (s.frecuencia === 'anual' ? s.monto / 12 : s.monto), 0);
  const disponible = liq - ahorro;
  const tasaAhorro = ingMes > 0 ? Math.round(((ingMes - gasMes) / ingMes) * 100) : 0;
  return { liq, deudas, ahorro, ingMes, gasMes, subsMes, disponible, patrimonio: liq - deudas, tasaAhorro };
}

// ==================== NAVEGACIÓN ====================
function navigate(route, subTab = null) {
  if (route === 'suscripciones') { currentRoute = 'patrimonio'; patTab = 'suscripciones'; }
  else { currentRoute = route; if (subTab && route === 'patrimonio') patTab = subTab; }

  const titles = {
    inicio: 'Inicio', movimientos: 'Movimientos y Calendario', patrimonio: 'Patrimonio',
    analisis: 'Análisis y Gráficas', quack: 'Quack AI', mas: 'Más Herramientas', config: 'Configuración'
  };
  document.getElementById('pageTitle').innerText = titles[currentRoute] || 'Finanzas Pro';
  renderNav();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderNav() {
  document.getElementById('deskNav').innerHTML = DESK_NAV.map(n => {
    const isAct = (n.id === 'suscripciones' && currentRoute === 'patrimonio' && patTab === 'suscripciones')
      || (n.id === 'patrimonio' && currentRoute === 'patrimonio' && patTab !== 'suscripciones')
      || (n.id === currentRoute && n.id !== 'patrimonio');
    return `<button onclick="navigate('${n.id}')" class="fp-nav-btn tap w-full flex items-center gap-3 px-3 py-2.5 text-left ${isAct ? 'active' : ''}">
      <i class="fa-solid ${n.icon} w-5 text-center"></i><span>${n.label}</span>
    </button>`;
  }).join('');

  document.querySelectorAll('.mob-btn').forEach(b => {
    const isMas = ['mas', 'analisis', 'quack', 'config'].includes(currentRoute) && b.dataset.mob === 'mas';
    const act = b.dataset.mob === currentRoute || isMas;
    b.className = `mob-btn tap flex flex-col items-center py-1 ${act ? 'text-vio font-bold' : 'text-muted'}`;
  });
}

function render() {
  Object.values(charts).forEach(c => c && c.destroy());
  charts = {};
  const root = document.getElementById('viewRoot');
  root.classList.remove('view-in'); void root.offsetWidth; root.classList.add('view-in');
  const views = {
    inicio: renderInicio, movimientos: renderMovimientos, patrimonio: renderPatrimonio,
    analisis: renderAnalisis, quack: renderQuackAI, mas: renderMas, config: renderConfig
  };
  root.innerHTML = (views[currentRoute] || renderInicio)();
  if (currentRoute === 'analisis') mountAnalisisCharts();
}

// ==================== COMPONENTE: BARRA DE CAPTURA RÁPIDA EN LÍNEA ====================
function renderInlineQuickAdd() {
  return `
    <form onsubmit="event.preventDefault();saveInlineMov()" class="fp-card p-3 space-y-2 border-[#9B8AFB]/35">
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-extrabold uppercase text-vio"><i class="fa-solid fa-bolt mr-1"></i>Registro Rápido (escribe y presiona Enter)</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
        <select id="qType" class="fp-input px-2.5 py-2 font-bold">
          <option value="gasto">Gasto (-)</option>
          <option value="ingreso">Ingreso (+)</option>
          <option value="pago_deuda">Pago Deuda</option>
          <option value="ahorro">Ahorro</option>
        </select>
        <input id="qAmt" type="number" step="any" inputmode="decimal" placeholder="$ Monto" required class="fp-input px-3 py-2 font-bold">
        <input id="qDesc" type="text" placeholder="Descripción (ej. Tacos)" class="fp-input sm:col-span-2 px-3 py-2">
        <select id="qCat" class="fp-input px-2.5 py-2">
          ${CATS.map(c => `<option value="${c.n}">${c.n}</option>`).join('')}
        </select>
        <button type="submit" class="tap py-2 px-3 rounded-xl bg-vio text-[#090D14] font-black">Guardar</button>
      </div>
    </form>
  `;
}

function saveInlineMov() {
  const tipo = document.getElementById('qType').value;
  const monto = parseFloat(document.getElementById('qAmt').value) || 0;
  const categoria = document.getElementById('qCat').value;
  const descripcion = document.getElementById('qDesc').value.trim() || categoria;
  if (monto <= 0) return toast('Ingresa un monto mayor a 0', true);
  registrarMovimientoDirecto({ tipo, monto, categoria, descripcion, cuentaId: db.cuentas[0].id });
  document.getElementById('qAmt').value = '';
  document.getElementById('qDesc').value = '';
  document.getElementById('qAmt').focus();
}

function registrarMovimientoDirecto({ tipo, monto, categoria, descripcion, cuentaId, fecha = hoy(), etiqueta = '' }) {
  const acct = db.cuentas.find(c => c.id === Number(cuentaId)) || db.cuentas[0];
  if (tipo === 'gasto' || tipo === 'pago_deuda') acct.saldo = acct.tipo === 'credito' ? acct.saldo + monto : Math.max(0, acct.saldo - monto);
  else if (tipo === 'ingreso' || tipo === 'reembolso') acct.saldo += monto;
  db.movimientos.unshift({ id: Date.now() + Math.floor(Math.random() * 999), fecha, tipo, categoria, descripcion, cuentaId: acct.id, cuentaNombre: acct.nombre, etiqueta, monto });
  render();
  saveDB();
  toast(`${tipo === 'ingreso' ? '+' : '-'}${fmt(monto)} (${descripcion})`);
}

// ==================== 1. INICIO ====================
function renderInicio() {
  const m = getMetrics();
  const ultimos = db.movimientos.slice(0, 6);
  const nomAcct = db.cuentas.find(c => c.id === Number(db.config.cuentaNominaId)) || db.cuentas[0];

  return `
    <!-- TARJETA DE QUINCENA / INGRESO BASE AL FRENTE -->
    <div class="fp-card p-4 border-l-4 border-l-[#20C997] space-y-3">
      <div class="flex flex-wrap justify-between items-center gap-3">
        <div>
          <span class="text-[11px] uppercase font-bold text-pos"><i class="fa-solid fa-money-bill-wave mr-1"></i>Mi ${db.config.frecuencia === 'semanal' ? 'Semana' : db.config.frecuencia === 'mensual' ? 'Mes' : 'Quincena'}</span>
          <p class="text-xl font-black mt-0.5">${fmt(db.config.ingresoBase)} <span class="text-xs font-normal text-muted">• Día ${esc(db.config.diaPago)} • Entra a ${esc(nomAcct?.nombre || 'Cuenta')}</span></p>
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <button onclick="cobrarQuincena()" class="tap px-3.5 py-2 rounded-xl bg-pos text-[#090D14] font-black">
            <i class="fa-solid fa-plus mr-1"></i>Cobrar ${db.config.frecuencia === 'semanal' ? 'Semana' : db.config.frecuencia === 'mensual' ? 'Mes' : 'Quincena'}
          </button>
          <button onclick="toggleQuincenaEdit()" class="tap px-3 py-2 rounded-xl bg-[#101722] border border-[#263244] font-bold">
            <i class="fa-solid fa-pen mr-1"></i>Editar
          </button>
        </div>
      </div>

      <!-- EDITOR EN LÍNEA DE QUINCENA -->
      <form id="quincenaForm" onsubmit="event.preventDefault();saveQuincenaConfig()" class="hidden pt-3 border-t border-[#263244] grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
        <div>
          <label class="text-[10px] text-muted block mb-1">Monto por pago ($)</label>
          <input id="cfgIng" type="number" step="any" value="${db.config.ingresoBase}" class="fp-input w-full px-2.5 py-2">
        </div>
        <div>
          <label class="text-[10px] text-muted block mb-1">Frecuencia</label>
          <select id="cfgFreq" class="fp-input w-full px-2 py-2">
            <option value="quincenal" ${db.config.frecuencia==='quincenal'?'selected':''}>Quincenal</option>
            <option value="semanal" ${db.config.frecuencia==='semanal'?'selected':''}>Semanal</option>
            <option value="mensual" ${db.config.frecuencia==='mensual'?'selected':''}>Mensual</option>
          </select>
        </div>
        <div>
          <label class="text-[10px] text-muted block mb-1">Día(s) de pago</label>
          <input id="cfgDia" type="text" value="${esc(db.config.diaPago)}" placeholder="15 y 30" class="fp-input w-full px-2.5 py-2">
        </div>
        <div>
          <label class="text-[10px] text-muted block mb-1">Cuenta destino</label>
          <select id="cfgCta" class="fp-input w-full px-2 py-2">
            ${db.cuentas.map(c => `<option value="${c.id}" ${Number(db.config.cuentaNominaId)===c.id?'selected':''}>${esc(c.nombre)}</option>`).join('')}
          </select>
        </div>
        <div class="flex items-end">
          <button type="submit" class="tap w-full py-2 rounded-xl bg-vio text-[#090D14] font-black">Guardar</button>
        </div>
      </form>
    </div>

    <!-- ATAJOS DE 1 TOQUE -->
    <div class="space-y-2">
      <div class="flex justify-between items-center">
        <span class="text-[11px] font-bold uppercase text-muted">Atajos de 1 toque</span>
        <button onclick="toggleAtajoForm()" class="text-[11px] text-vio font-bold">+ Nuevo atajo</button>
      </div>
      <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1 text-xs">
        ${db.atajos.map(a => `
          <div class="shrink-0 flex items-center bg-[#151E2B] border border-[#263244] rounded-xl overflow-hidden">
            <button onclick="usarAtajo(${a.id})" class="tap px-3 py-2 font-bold hover:bg-white/5 flex items-center gap-1.5">
              <span>${esc(a.nombre)}</span><span class="text-neg font-black">${fmt(a.monto)}</span>
            </button>
            <button onclick="borrarAtajo(${a.id})" class="px-2 py-2 text-muted hover:text-neg border-l border-[#263244]" title="Quitar">×</button>
          </div>
        `).join('')}
      </div>
      <form id="atajoForm" onsubmit="event.preventDefault();addAtajo()" class="hidden fp-card p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <input id="atNom" type="text" placeholder="Nombre (ej. Metro)" required class="fp-input px-2.5 py-2">
        <input id="atMon" type="number" step="any" placeholder="$ Monto" required class="fp-input px-2.5 py-2">
        <select id="atCat" class="fp-input px-2.5 py-2">${CATS.map(c => `<option value="${c.n}">${c.n}</option>`).join('')}</select>
        <button type="submit" class="tap py-2 rounded-xl bg-pos text-[#090D14] font-black">Agregar Atajo</button>
      </form>
    </div>

    <!-- BARRA DE REGISTRO RÁPIDO EN LÍNEA -->
    ${renderInlineQuickAdd()}

    <!-- RESUMEN PRINCIPAL -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div class="fp-card p-4 border-l-4 border-l-[#9B8AFB]">
        <span class="text-[11px] uppercase font-bold text-muted">Disponible Real</span>
        <p class="text-2xl font-black mt-1">${fmt(m.disponible)}</p>
        <span class="text-[10px] text-muted">Liquidez total: ${fmt(m.liq)}</span>
      </div>
      <div class="fp-card p-4">
        <span class="text-[11px] uppercase font-bold text-muted">Ingresos / Gastos Mes</span>
        <p class="text-lg font-black text-pos mt-1">+${fmt(m.ingMes)}</p>
        <p class="text-sm font-bold text-neg">-${fmt(m.gasMes)}</p>
      </div>
      <div class="fp-card p-4 cursor-pointer tap" onclick="navigate('patrimonio','ahorro')">
        <span class="text-[11px] uppercase font-bold text-muted">Ahorro Acumulado</span>
        <p class="text-2xl font-black text-vio mt-1">${fmt(m.ahorro)}</p>
        <span class="text-[10px] text-muted">Metas + Apartados + Fondo</span>
      </div>
      <div class="fp-card p-4 cursor-pointer tap" onclick="navigate('patrimonio','deudas')">
        <span class="text-[11px] uppercase font-bold text-muted">Deudas y Subs</span>
        <p class="text-2xl font-black text-neg mt-1">${fmt(m.deudas)}</p>
        <span class="text-[10px] text-muted">Subs/mes: ${fmt(m.subsMes)}</span>
      </div>
    </div>

    <!-- ÚLTIMOS MOVIMIENTOS -->
    <div class="fp-card p-4 space-y-2 text-xs">
      <div class="flex justify-between items-center">
        <h3 class="font-bold uppercase text-muted">Últimos Movimientos</h3>
        <button onclick="navigate('movimientos')" class="text-vio font-bold">Ver historial completo</button>
      </div>
      <div class="divide-y divide-[#263244]">
        ${ultimos.length ? buildMovRows(ultimos) : '<p class="text-muted py-5 text-center">Sin movimientos aún. Usa la barra de arriba o tus atajos.</p>'}
      </div>
    </div>
  `;
}

function toggleQuincenaEdit() { document.getElementById('quincenaForm').classList.toggle('hidden'); }
function saveQuincenaConfig() {
  db.config.ingresoBase = parseFloat(document.getElementById('cfgIng').value) || 0;
  db.config.frecuencia = document.getElementById('cfgFreq').value;
  db.config.diaPago = document.getElementById('cfgDia').value.trim() || '15 y 30';
  db.config.cuentaNominaId = Number(document.getElementById('cfgCta').value);
  saveDB(); render(); toast('Datos de quincena guardados');
}
function cobrarQuincena() {
  const m = Number(db.config.ingresoBase || 0);
  if (m <= 0) { toggleQuincenaEdit(); return toast('Primero configura cuánto ganas por quincena', true); }
  const label = db.config.frecuencia === 'semanal' ? 'Pago Semanal' : db.config.frecuencia === 'mensual' ? 'Pago Mensual' : 'Pago Quincenal';
  registrarMovimientoDirecto({ tipo: 'ingreso', monto: m, categoria: 'Nómina', descripcion: label, cuentaId: db.config.cuentaNominaId || db.cuentas[0].id, etiqueta: 'nómina' });
}
function toggleAtajoForm() { document.getElementById('atajoForm').classList.toggle('hidden'); }
function addAtajo() {
  const nombre = document.getElementById('atNom').value.trim();
  const monto = parseFloat(document.getElementById('atMon').value) || 0;
  const categoria = document.getElementById('atCat').value;
  if (!nombre || monto <= 0) return;
  db.atajos.push({ id: Date.now(), nombre, monto, categoria, tipo: 'gasto' });
  saveDB(); render(); toast('Atajo agregado');
}
function usarAtajo(id) {
  const a = db.atajos.find(x => x.id === id);
  if (!a) return;
  registrarMovimientoDirecto({ tipo: a.tipo || 'gasto', monto: a.monto, categoria: a.categoria, descripcion: a.nombre, cuentaId: db.cuentas[0].id });
}
function borrarAtajo(id) { db.atajos = db.atajos.filter(x => x.id !== id); saveDB(); render(); }

// ==================== 2. MOVIMIENTOS Y CALENDARIO ====================
function renderMovimientos() {
  const body = movTab === 'historial' ? `
    ${renderInlineQuickAdd()}
    <div class="fp-card p-4 space-y-3">
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <input type="text" id="fSearch" oninput="filterMovList()" placeholder="Buscar descripción, monto o #etiqueta..." class="fp-input sm:col-span-2 px-3 py-2">
        <select id="fType" onchange="filterMovList()" class="fp-input px-3 py-2">
          <option value="all">Todos los tipos</option><option value="gasto">Gastos</option><option value="ingreso">Ingresos</option>
          <option value="transferencia">Transferencias</option><option value="pago_deuda">Pagos deuda</option><option value="ahorro">Ahorro</option>
        </select>
      </div>
      <div id="movListBox" class="divide-y divide-[#263244] text-xs">${buildMovRows(db.movimientos)}</div>
    </div>
  ` : `
    <form onsubmit="event.preventDefault();addCalInline()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
      <input id="calTit" type="text" placeholder="Concepto (ej. Luz, Renta)" required class="fp-input sm:col-span-2 px-3 py-2">
      <input id="calFec" type="text" placeholder="Fecha (ej. Día 15)" required class="fp-input px-3 py-2">
      <input id="calMon" type="number" step="any" placeholder="$ Monto" class="fp-input px-3 py-2">
      <button type="submit" class="tap py-2 rounded-xl bg-vio text-[#090D14] font-black">+ Agregar</button>
    </form>
    <div class="fp-card p-4 divide-y divide-[#263244] text-xs">
      ${db.calendario.length ? db.calendario.map(e => `
        <div class="py-3 flex justify-between items-center gap-2">
          <div>
            <p class="font-bold">${esc(e.titulo)}</p>
            <span class="text-[10px] text-muted">${esc(e.fecha)} • ${e.pagado ? '<span class="text-pos font-bold">CONFIRMADO</span>' : '<span class="text-vio">PREVISTO</span>'}</span>
          </div>
          <div class="flex items-center gap-2">
            <strong>${fmt(e.monto || 0)}</strong>
            <button onclick="toggleCal(${e.id})" class="tap px-2.5 py-1 rounded-lg ${e.pagado ? 'bg-[#20C997]/15 text-pos' : 'bg-[#101722] border border-[#263244]'} font-bold">${e.pagado ? '✔ Pagado' : 'Confirmar'}</button>
            <button onclick="delCal(${e.id})" class="tap text-muted hover:text-neg px-1"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      `).join('') : '<p class="text-muted text-center py-6">Sin pagos programados.</p>'}
    </div>
  `;

  return `
    <div class="flex gap-2 text-xs">
      <button onclick="movTab='historial';render()" class="tap px-4 py-2 rounded-xl font-bold ${movTab==='historial'?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#263244]'}">Historial (${db.movimientos.length})</button>
      <button onclick="movTab='calendario';render()" class="tap px-4 py-2 rounded-xl font-bold ${movTab==='calendario'?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#263244]'}">Calendario (${db.calendario.length})</button>
    </div>
    ${body}
  `;
}

function buildMovRows(list) {
  if (!list.length) return '<p class="text-muted text-center py-6">Sin movimientos registrados.</p>';
  return list.map(m => {
    const isOut = m.tipo === 'gasto' || m.tipo === 'pago_deuda';
    const col = m.tipo === 'transferencia' ? 'text-vio' : (isOut ? 'text-neg' : 'text-pos');
    const sign = m.tipo === 'transferencia' ? '⇄ ' : (isOut ? '-' : '+');
    return `<div class="py-2.5 flex justify-between items-center gap-2">
      <div>
        <p class="font-bold">${esc(m.descripcion)} <span class="text-[10px] px-1.5 py-0.5 rounded bg-[#101722] text-muted ml-1">${esc(m.categoria)}</span></p>
        <p class="text-[10px] text-muted">${esc(m.fecha)} • ${esc(m.cuentaNombre)} ${m.etiqueta ? '• #' + esc(m.etiqueta) : ''}</p>
      </div>
      <div class="flex items-center gap-3">
        <strong class="${col}">${sign}${fmt(m.monto)}</strong>
        <button onclick="deleteMovement(${m.id})" class="tap text-muted hover:text-neg" title="Eliminar"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>`;
  }).join('');
}

function filterMovList() {
  const q = (document.getElementById('fSearch').value || '').toLowerCase();
  const tp = document.getElementById('fType').value;
  const res = db.movimientos.filter(m => (tp === 'all' || m.tipo === tp) && (!q || m.descripcion.toLowerCase().includes(q) || String(m.monto).includes(q) || (m.etiqueta || '').toLowerCase().includes(q)));
  document.getElementById('movListBox').innerHTML = buildMovRows(res);
}

function addCalInline() {
  const titulo = document.getElementById('calTit').value.trim();
  const fecha = document.getElementById('calFec').value.trim();
  const monto = parseFloat(document.getElementById('calMon').value) || 0;
  if (!titulo) return;
  db.calendario.push({ id: Date.now(), titulo, fecha, monto, tipo: 'recordatorio', pagado: false });
  saveDB(); render(); toast('Evento agregado');
}
function toggleCal(id) { const e = db.calendario.find(x => x.id === id); if (e) { e.pagado = !e.pagado; saveDB(); render(); } }
function delCal(id) { db.calendario = db.calendario.filter(x => x.id !== id); saveDB(); render(); }

// ==================== 3. PATRIMONIO (CUENTAS, DEUDAS, SUSCRIPCIONES, AHORRO, PRESUPUESTOS) ====================
function renderPatrimonio() {
  const tabs = [
    ['cuentas', 'Cuentas'], ['deudas', 'Deudas'], ['suscripciones', 'Suscripciones'],
    ['ahorro', 'Metas y Ahorro'], ['presupuestos', 'Presupuestos']
  ];
  let content = '';

  if (patTab === 'cuentas') {
    content = `
      <form onsubmit="event.preventDefault();addAccountInline()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <input id="acNom" type="text" placeholder="Nombre (ej. Nu, BBVA, Efectivo)" required class="fp-input px-3 py-2">
        <select id="acTip" class="fp-input px-2.5 py-2">
          <option value="debito">Débito</option><option value="efectivo">Efectivo</option>
          <option value="ahorro">Ahorro / Inversión</option><option value="credito">Tarjeta Crédito</option>
        </select>
        <input id="acSal" type="number" step="any" placeholder="$ Saldo actual" required class="fp-input px-3 py-2">
        <button type="submit" class="tap py-2 rounded-xl bg-vio text-[#090D14] font-black">+ Agregar Cuenta</button>
      </form>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        ${db.cuentas.map(c => `
          <div class="fp-card p-4 border-t-2 ${c.tipo==='credito'?'border-t-[#F16B75]':'border-t-[#20C997]'} space-y-2">
            <div class="flex justify-between items-start">
              <div><span class="text-[10px] uppercase text-muted font-bold">${esc(c.tipo)}</span><h4 class="font-extrabold text-sm">${esc(c.nombre)}</h4></div>
              <div class="flex gap-1.5">
                <button onclick="editAccountInline(${c.id})" class="tap w-7 h-7 rounded-lg bg-[#101722] border border-[#263244] text-muted hover:text-white" title="Editar saldo"><i class="fa-solid fa-pen"></i></button>
                ${db.cuentas.length > 1 ? `<button onclick="delAccount(${c.id})" class="tap w-7 h-7 rounded-lg bg-[#101722] border border-[#263244] text-muted hover:text-neg" title="Eliminar"><i class="fa-solid fa-trash"></i></button>` : ''}
              </div>
            </div>
            <p class="text-2xl font-black">${fmt(c.saldo)}</p>
          </div>
        `).join('')}
      </div>
    `;
  } else if (patTab === 'deudas') {
    const est = window._debtOrder || 'nieve';
    const ord = [...db.deudas].sort((a, b) => est === 'nieve' ? a.saldoPendiente - b.saldoPendiente : b.tasa - a.tasa);
    content = `
      <form onsubmit="event.preventDefault();addDebtInline()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
        <input id="dbAcr" type="text" placeholder="Acreedor (ej. Mercado Libre)" required class="fp-input px-3 py-2">
        <input id="dbSal" type="number" step="any" placeholder="$ Saldo pendiente" required class="fp-input px-3 py-2">
        <input id="dbMin" type="number" step="any" placeholder="$ Pago quincenal/mín" required class="fp-input px-3 py-2">
        <input id="dbTas" type="number" step="any" placeholder="% Tasa anual (0 si MSI)" class="fp-input px-3 py-2">
        <button type="submit" class="tap py-2 rounded-xl bg-neg text-[#090D14] font-black">+ Agregar Deuda</button>
      </form>
      <div class="flex justify-between items-center text-xs">
        <span class="text-muted">Estrategia de pago:</span>
        <select onchange="window._debtOrder=this.value;render()" class="fp-input px-3 py-1.5 text-xs">
          <option value="nieve" ${est==='nieve'?'selected':''}>Bola de Nieve (menor saldo primero)</option>
          <option value="avalancha" ${est==='avalancha'?'selected':''}>Avalancha (mayor tasa primero)</option>
        </select>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${ord.length ? ord.map((d, i) => `
          <div class="fp-card p-4 space-y-2.5">
            <div class="flex justify-between items-center">
              <strong class="text-sm">#${i+1} ${esc(d.acreedor)}</strong>
              <div class="flex items-center gap-2">
                <span class="text-neg font-bold">${d.tasa || 0}%</span>
                <button onclick="delDebt(${d.id})" class="tap text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button>
              </div>
            </div>
            <div class="flex justify-between text-muted">
              <span>Pendiente: <strong class="text-white text-base">${fmt(d.saldoPendiente)}</strong></span>
              <span>Pago mín: ${fmt(d.pagoMinimo)}</span>
            </div>
            <div class="flex gap-2">
              <input id="payAmt-${d.id}" type="number" step="any" value="${d.pagoMinimo}" class="fp-input w-28 px-2.5 py-1.5">
              <button onclick="payDebtInline(${d.id})" class="tap flex-1 py-1.5 rounded-lg bg-[#F16B75]/15 text-neg border border-[#F16B75]/30 font-bold">Abonar a Deuda</button>
            </div>
          </div>
        `).join('') : '<p class="text-muted text-center py-6 col-span-2 fp-card">No tienes deudas registradas.</p>'}
      </div>
    `;
  } else if (patTab === 'suscripciones') {
    const totalMes = db.suscripciones.filter(s => s.activa).reduce((a, s) => a + (s.frecuencia === 'anual' ? s.monto / 12 : s.monto), 0);
    content = `
      <form onsubmit="event.preventDefault();addSubInline()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
        <input id="subNom" type="text" placeholder="Nombre (ej. Spotify, PS Plus)" required class="fp-input px-3 py-2">
        <input id="subMon" type="number" step="any" placeholder="$ Monto" required class="fp-input px-3 py-2">
        <select id="subFreq" class="fp-input px-2.5 py-2"><option value="mensual">Mensual</option><option value="anual">Anual</option></select>
        <input id="subDia" type="text" placeholder="Día cobro (ej. Día 15)" class="fp-input px-3 py-2">
        <button type="submit" class="tap py-2 rounded-xl bg-vio text-[#090D14] font-black">+ Suscripción</button>
      </form>
      <div class="fp-card p-4 space-y-3 text-xs">
        <div class="flex justify-between items-center">
          <span class="font-bold uppercase text-muted">Suscripciones Activas</span>
          <span class="text-vio font-black">Total mensual aprox: ${fmt(totalMes)}</span>
        </div>
        <div class="divide-y divide-[#263244]">
          ${db.suscripciones.length ? db.suscripciones.map(s => `
            <div class="py-2.5 flex justify-between items-center gap-2 ${s.activa ? '' : 'opacity-50'}">
              <div>
                <strong class="text-sm">${esc(s.nombre)}</strong>
                <span class="block text-[10px] text-muted">${esc(s.frecuencia)} • ${esc(s.proximaFecha || 'Sin fecha')}</span>
              </div>
              <div class="flex items-center gap-2">
                <strong class="text-vio text-sm">${fmt(s.monto)}</strong>
                <button onclick="toggleSub(${s.id})" class="tap px-2 py-1 rounded-lg bg-[#101722] border border-[#263244] font-bold">${s.activa ? 'Pausar' : 'Activar'}</button>
                <button onclick="delSub(${s.id})" class="tap text-muted hover:text-neg px-1"><i class="fa-solid fa-trash"></i></button>
              </div>
            </div>
          `).join('') : '<p class="text-muted text-center py-6">Sin suscripciones registradas. Agrega arriba con Enter.</p>'}
        </div>
      </div>
    `;
  } else if (patTab === 'ahorro') {
    const feMeta = Math.max(6000, db.config.ingresoBase * 2 * (db.fondoEmergencia.mesesMeta || 3));
    const fePct = Math.min(100, Math.round((db.fondoEmergencia.saldo / feMeta) * 100));
    content = `
      <div class="fp-card p-4 border-l-4 border-l-[#20C997] flex flex-wrap justify-between items-center gap-3 text-xs">
        <div class="flex-1 min-w-[200px] space-y-1.5">
          <span class="font-bold uppercase text-pos">Fondo de Emergencia</span>
          <p class="text-xl font-black">${fmt(db.fondoEmergencia.saldo)} <span class="text-xs font-normal text-muted">/ ${fmt(feMeta)} (${fePct}%)</span></p>
          <div class="w-full bg-[#101722] h-2 rounded-full"><div class="bg-pos h-2 rounded-full" style="width:${fePct}%"></div></div>
        </div>
        <div class="flex gap-2">
          <input id="feAmt" type="number" step="any" placeholder="$ Monto" class="fp-input w-24 px-2.5 py-2">
          <button onclick="moveFEInline(1)" class="tap px-3 py-2 rounded-xl bg-pos text-[#090D14] font-black">+</button>
          <button onclick="moveFEInline(-1)" class="tap px-3 py-2 rounded-xl bg-[#F16B75]/15 text-neg font-black">-</button>
        </div>
      </div>

      <form onsubmit="event.preventDefault();addGoalInline()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <input id="glNom" type="text" placeholder="Nueva Meta (ej. Viaje, Carro)" required class="fp-input px-3 py-2">
        <input id="glObj" type="number" step="any" placeholder="$ Objetivo total" required class="fp-input px-3 py-2">
        <input id="glApo" type="number" step="any" placeholder="$ Aporte quincenal" required class="fp-input px-3 py-2">
        <button type="submit" class="tap py-2 rounded-xl bg-vio text-[#090D14] font-black">+ Crear Meta</button>
      </form>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${db.metas.map(m => {
          const pct = Math.min(100, Math.round((m.ahorrado / m.objetivo) * 100));
          return `<div class="fp-card p-4 space-y-2.5">
            <div class="flex justify-between items-center">
              <strong class="text-sm">${esc(m.nombre)}</strong>
              <div class="flex items-center gap-2"><strong class="text-pos">${pct}%</strong><button onclick="delGoal(${m.id})" class="tap text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button></div>
            </div>
            <div class="w-full bg-[#101722] h-2 rounded-full"><div class="bg-pos h-2 rounded-full" style="width:${pct}%"></div></div>
            <div class="flex justify-between items-center">
              <span class="text-muted">${fmt(m.ahorrado)} / ${fmt(m.objetivo)}</span>
              <button onclick="abonarMeta(${m.id},${m.aporte})" class="tap px-3 py-1 rounded-lg bg-[#20C997]/15 text-pos font-bold">+${fmt(m.aporte)}</button>
            </div>
          </div>`;
        }).join('')}
      </div>

      <form onsubmit="event.preventDefault();addBucketInline()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
        <input id="bkNom" type="text" placeholder="Nuevo Apartado (ej. Servicios)" required class="fp-input px-3 py-2">
        <input id="bkSal" type="number" step="any" placeholder="$ Saldo inicial" class="fp-input px-3 py-2">
        <button type="submit" class="tap py-2 rounded-xl bg-[#101722] border border-[#263244] font-black">+ Agregar Apartado</button>
      </form>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        ${db.apartados.map(a => `
          <div class="fp-card p-3.5 flex justify-between items-center">
            <div><span class="text-[10px] text-vio font-bold uppercase block">Apartado</span><strong>${esc(a.nombre)}</strong><p class="text-base font-black text-vio mt-0.5">${fmt(a.saldo)}</p></div>
            <div class="flex flex-col gap-1">
              <button onclick="abonarApartado(${a.id},200)" class="tap px-2 py-1 rounded bg-[#20C997]/15 text-pos font-bold">+$200</button>
              <button onclick="delBucket(${a.id})" class="tap px-2 py-1 rounded bg-[#101722] text-muted hover:text-neg">Borrar</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } else {
    content = `
      <form onsubmit="event.preventDefault();addBudgetInline()" class="fp-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <select id="bgCat" class="fp-input px-3 py-2">${CATS.map(c => `<option value="${c.n}">${c.n}</option>`).join('')}</select>
        <input id="bgLim" type="number" step="any" placeholder="$ Límite mensual" required class="fp-input px-3 py-2">
        <button type="submit" class="tap py-2 rounded-xl bg-pos text-[#090D14] font-black">+ Fijar Presupuesto</button>
      </form>
      <div class="fp-card p-4 space-y-3 text-xs">
        ${db.presupuestos.length ? db.presupuestos.map(p => {
          const mes = hoy().slice(0, 7);
          const g = db.movimientos.filter(x => x.tipo === 'gasto' && x.categoria === p.categoria && (x.fecha || '').startsWith(mes)).reduce((a, b) => a + b.monto, 0);
          const pct = Math.min(100, Math.round((g / p.limite) * 100));
          return `<div>
            <div class="flex justify-between mb-1">
              <strong>${esc(p.categoria)}</strong>
              <div class="flex items-center gap-2"><span>${fmt(g)} / ${fmt(p.limite)} (${pct}%)</span><button onclick="delBudget(${p.id})" class="text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button></div>
            </div>
            <div class="w-full bg-[#101722] h-2 rounded-full"><div class="${pct>=80?'bg-neg':'bg-pos'} h-2 rounded-full" style="width:${pct}%"></div></div>
          </div>`;
        }).join('') : '<p class="text-muted text-center py-5">Sin presupuestos fijados.</p>'}
      </div>
    `;
  }

  return `
    <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1 text-xs">
      ${tabs.map(([id, lb]) => `<button onclick="patTab='${id}';render()" class="tap px-3.5 py-2 rounded-xl font-bold shrink-0 ${patTab===id?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#263244]'}">${lb}</button>`).join('')}
    </div>
    ${content}
  `;
}

// Acciones inline de Patrimonio
function addAccountInline() {
  const nombre = document.getElementById('acNom').value.trim();
  const tipo = document.getElementById('acTip').value;
  const saldo = parseFloat(document.getElementById('acSal').value) || 0;
  if (!nombre) return;
  db.cuentas.push({ id: Date.now(), nombre, tipo, saldo });
  saveDB(); render(); toast('Cuenta agregada');
}
function editAccountInline(id) {
  const c = db.cuentas.find(x => x.id === id);
  const v = prompt(`Nuevo saldo para ${c.nombre}:`, c.saldo);
  if (v !== null && !isNaN(parseFloat(v))) { c.saldo = parseFloat(v); saveDB(); render(); toast('Saldo actualizado'); }
}
function delAccount(id) { if (db.cuentas.length <= 1) return; db.cuentas = db.cuentas.filter(x => x.id !== id); saveDB(); render(); }

function addDebtInline() {
  const acreedor = document.getElementById('dbAcr').value.trim();
  const saldoPendiente = parseFloat(document.getElementById('dbSal').value) || 0;
  const pagoMinimo = parseFloat(document.getElementById('dbMin').value) || 100;
  const tasa = parseFloat(document.getElementById('dbTas').value) || 0;
  if (!acreedor || saldoPendiente <= 0) return;
  db.deudas.push({ id: Date.now(), acreedor, original: saldoPendiente, saldoPendiente, tasa, pagoMinimo, vencimiento: 'Día 15' });
  saveDB(); render(); toast('Deuda agregada');
}
function payDebtInline(id) {
  const d = db.deudas.find(x => x.id === id);
  const v = parseFloat(document.getElementById(`payAmt-${id}`).value) || 0;
  if (!d || v <= 0) return;
  d.saldoPendiente = Math.max(0, d.saldoPendiente - v);
  registrarMovimientoDirecto({ tipo: 'pago_deuda', monto: v, categoria: 'Otros', descripcion: 'Pago ' + d.acreedor, cuentaId: db.cuentas[0].id });
}
function delDebt(id) { db.deudas = db.deudas.filter(x => x.id !== id); saveDB(); render(); }

function addSubInline() {
  const nombre = document.getElementById('subNom').value.trim();
  const monto = parseFloat(document.getElementById('subMon').value) || 0;
  const frecuencia = document.getElementById('subFreq').value;
  const proximaFecha = document.getElementById('subDia').value.trim() || 'Día 15';
  if (!nombre || monto <= 0) return;
  db.suscripciones.push({ id: Date.now(), nombre, monto, frecuencia, proximaFecha, activa: true });
  saveDB(); render(); toast('Suscripción agregada');
}
function toggleSub(id) { const s = db.suscripciones.find(x => x.id === id); if (s) { s.activa = !s.activa; saveDB(); render(); } }
function delSub(id) { db.suscripciones = db.suscripciones.filter(x => x.id !== id); saveDB(); render(); }

function moveFEInline(dir) {
  const v = parseFloat(document.getElementById('feAmt').value) || 0;
  if (v <= 0) return;
  db.fondoEmergencia.saldo = Math.max(0, db.fondoEmergencia.saldo + (v * dir));
  saveDB(); render(); toast('Fondo actualizado');
}
function addGoalInline() {
  const nombre = document.getElementById('glNom').value.trim();
  const objetivo = parseFloat(document.getElementById('glObj').value) || 0;
  const aporte = parseFloat(document.getElementById('glApo').value) || 500;
  if (!nombre || objetivo <= 0) return;
  db.metas.push({ id: Date.now(), nombre, objetivo, ahorrado: 0, aporte });
  saveDB(); render(); toast('Meta creada');
}
function abonarMeta(id, v) { const m = db.metas.find(x => x.id === id); if (m) { m.ahorrado = Math.min(m.objetivo, m.ahorrado + v); saveDB(); render(); toast(`+${fmt(v)} a ${m.nombre}`); } }
function delGoal(id) { db.metas = db.metas.filter(x => x.id !== id); saveDB(); render(); }
function addBucketInline() {
  const nombre = document.getElementById('bkNom').value.trim();
  const saldo = parseFloat(document.getElementById('bkSal').value) || 0;
  if (!nombre) return;
  db.apartados.push({ id: Date.now(), nombre, saldo, meta: 0 });
  saveDB(); render(); toast('Apartado agregado');
}
function abonarApartado(id, v) { const a = db.apartados.find(x => x.id === id); if (a) { a.saldo += v; saveDB(); render(); } }
function delBucket(id) { db.apartados = db.apartados.filter(x => x.id !== id); saveDB(); render(); }
function addBudgetInline() {
  const categoria = document.getElementById('bgCat').value;
  const limite = parseFloat(document.getElementById('bgLim').value) || 0;
  if (limite <= 0) return;
  const ex = db.presupuestos.find(p => p.categoria === categoria);
  if (ex) ex.limite = limite; else db.presupuestos.push({ id: Date.now(), categoria, limite });
  saveDB(); render(); toast('Presupuesto guardado');
}
function delBudget(id) { db.presupuestos = db.presupuestos.filter(x => x.id !== id); saveDB(); render(); }

// ==================== 4. ANÁLISIS Y GRÁFICAS ====================
function renderAnalisis() {
  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="fp-card p-4"><h3 class="text-xs font-bold uppercase text-muted mb-3">Ingresos vs. Gastos (Mes actual)</h3><div class="h-52"><canvas id="cDashBar"></canvas></div></div>
      <div class="fp-card p-4"><h3 class="text-xs font-bold uppercase text-muted mb-3">Gastos por Categoría</h3><div class="h-52"><canvas id="cDashPie"></canvas></div></div>
    </div>
    <div class="fp-card p-4"><h3 class="text-xs font-bold uppercase text-muted mb-3">Proyección Patrimonial (3, 6 y 12 Meses)</h3><div class="h-56"><canvas id="cProy"></canvas></div></div>
  `;
}

function mountAnalisisCharts() {
  const m = getMetrics();
  charts.bar = new Chart(document.getElementById('cDashBar'), {
    type: 'bar',
    data: { labels: ['Ingresos', 'Gastos', 'Ahorro'], datasets: [{ data: [m.ingMes, m.gasMes, m.ahorro], backgroundColor: ['#20C997', '#F16B75', '#9B8AFB'], borderRadius: 8 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: '#8995A7' } }, y: { ticks: { color: '#8995A7' }, grid: { color: '#263244' } } } }
  });
  const map = {};
  db.movimientos.filter(x => x.tipo === 'gasto').forEach(x => map[x.categoria] = (map[x.categoria] || 0) + x.monto);
  charts.pie = new Chart(document.getElementById('cDashPie'), {
    type: 'doughnut',
    data: { labels: Object.keys(map).length ? Object.keys(map) : ['Sin gastos'], datasets: [{ data: Object.values(map).length ? Object.values(map) : [1], backgroundColor: ['#9B8AFB', '#20C997', '#F16B75', '#38BDF8', '#FBBF24'], borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'right', labels: { color: '#8995A7', font: { size: 11 } } } } }
  });
  const ahoM = Math.max(1000, db.config.ingresoBase * (db.config.frecuencia === 'semanal' ? 4 : db.config.frecuencia === 'mensual' ? 1 : 2) * 0.2);
  charts.proy = new Chart(document.getElementById('cProy'), {
    type: 'line',
    data: {
      labels: ['Hoy', '3 Meses', '6 Meses', '12 Meses'],
      datasets: [
        { label: 'Optimista', data: [m.patrimonio, m.patrimonio + ahoM * 3.75, m.patrimonio + ahoM * 7.5, m.patrimonio + ahoM * 15], borderColor: '#20C997', tension: 0.3 },
        { label: 'Realista', data: [m.patrimonio, m.patrimonio + ahoM * 3, m.patrimonio + ahoM * 6, m.patrimonio + ahoM * 12], borderColor: '#9B8AFB', tension: 0.3 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#8995A7' } } }, scales: { x: { ticks: { color: '#8995A7' } }, y: { ticks: { color: '#8995A7' }, grid: { color: '#263244' } } } }
  });
}

// ==================== 5. QUACK AI ====================
function renderQuackAI() {
  return `
    <div class="fp-card p-4 space-y-3 border-[#9B8AFB]/40">
      <div class="flex items-center gap-2"><i class="fa-solid fa-wand-magic-sparkles text-vio"></i><h3 class="font-extrabold text-sm">Quack AI — Asistente Financiero</h3></div>
      <div id="aiChat" class="space-y-2 max-h-72 overflow-y-auto text-xs bg-[#101722] p-3 rounded-xl border border-[#263244]">
        <p class="text-muted">Escribe en lenguaje natural para consultar tus finanzas o registrar un movimiento (ej. "Hoy gasté 180 en comida").</p>
      </div>
      <div id="aiConfirmBox" class="hidden p-3 rounded-xl bg-[#20C997]/10 border border-[#20C997]/30 text-xs flex justify-between items-center gap-2"></div>
      <div class="flex gap-2">
        <input type="text" id="aiPrompt" onkeydown="if(event.key==='Enter')askQuack()" placeholder='Ej: "¿Cuánto tengo disponible?" o "Gasté 150 en tacos"' class="fp-input flex-1 px-3.5 py-2.5 text-xs">
        <button onclick="askQuack()" class="tap px-4 rounded-xl bg-vio text-[#090D14] font-extrabold text-xs">Enviar</button>
      </div>
    </div>
  `;
}

async function askQuack() {
  const inp = document.getElementById('aiPrompt'), q = inp.value.trim();
  if (!q) return;
  const chat = document.getElementById('aiChat');
  chat.innerHTML += `<div class="text-right"><span class="inline-block bg-[#9B8AFB]/20 text-vio px-3 py-1.5 rounded-xl">${esc(q)}</span></div>`;
  inp.value = '';

  const num = q.match(/(\d+(?:\.\d+)?)/);
  if (num && /(gast|pagu|compr|recib|cobr|ingres)/i.test(q)) {
    const tipo = /(recib|cobr|ingres)/i.test(q) ? 'ingreso' : 'gasto';
    const monto = parseFloat(num[1]);
    const cat = /comida|taco|cena|desayuno/i.test(q) ? 'Comida' : (/gas|uber|moto|carro/i.test(q) ? 'Transporte' : 'Otros');
    pendingAIAction = { tipo, monto, categoria: cat, descripcion: q, cuentaId: db.cuentas[0].id };
    const box = document.getElementById('aiConfirmBox');
    box.classList.remove('hidden');
    box.innerHTML = `<span>Confirmar <strong>${tipo.toUpperCase()}</strong> de <strong>${fmt(monto)}</strong> en <strong>${cat}</strong>?</span>
      <button onclick="confirmAIAction()" class="tap px-3 py-1.5 rounded-lg bg-pos text-[#090D14] font-bold shrink-0">Confirmar</button>`;
    return;
  }

  const m = getMetrics();
  const ctx = JSON.stringify({ disponible: m.disponible, ingresosMes: m.ingMes, gastosMes: m.gasMes, ahorro: m.ahorro, deudas: db.deudas, suscripciones: db.suscripciones });
  const reply = (txt) => { chat.innerHTML += `<div class="text-left"><span class="inline-block bg-[#151E2B] border border-[#263244] px-3 py-2 rounded-xl">${txt}</span></div>`; chat.scrollTop = chat.scrollHeight; };
  try {
    const res = await apiCall('POST', { action: 'ai_chat', prompt: q, contexto: ctx });
    if (res.ok && res.respuesta) return reply(res.respuesta.replace(/\n/g, '<br>'));
  } catch {}
  reply(`<strong>Resumen real:</strong> Disponible: ${fmt(m.disponible)} • Ingresos mes: ${fmt(m.ingMes)} • Gastos mes: ${fmt(m.gasMes)} • Deudas: ${fmt(m.deudas)}.`);
}

function confirmAIAction() {
  if (!pendingAIAction) return;
  registrarMovimientoDirecto({ ...pendingAIAction, etiqueta: 'quack-ai' });
  pendingAIAction = null;
  document.getElementById('aiConfirmBox').classList.add('hidden');
}

// ==================== 6. MÁS Y HERRAMIENTAS ====================
function renderMas() {
  const v = db.herramientas.vehiculo;
  const mv = db.herramientas.miVida;
  let toolBody = '';
  if (toolTab === 'auto') {
    toolBody = `
      <form onsubmit="event.preventDefault();addCarInline()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
        <select id="carTip" class="fp-input px-2.5 py-2"><option>Gasolina</option><option>Servicio</option><option>Aceite</option><option>Reparación</option></select>
        <input id="carKm" type="number" placeholder="Km (actual: ${v.km})" class="fp-input px-3 py-2">
        <input id="carCos" type="number" step="any" placeholder="$ Costo" required class="fp-input px-3 py-2">
        <input id="carNot" type="text" placeholder="Nota (ej. 10W-40)" class="fp-input px-3 py-2">
        <button type="submit" class="tap py-2 rounded-xl bg-vio text-[#090D14] font-black">+ Registrar</button>
      </form>
      <div class="fp-card p-4 divide-y divide-[#263244] text-xs">
        ${v.registros.length ? v.registros.map(r => `<div class="py-2 flex justify-between"><div><strong>${esc(r.tipo)}</strong> (${r.km} km)<span class="block text-[10px] text-muted">${esc(r.fecha)} • ${esc(r.nota)}</span></div><strong class="text-neg">${fmt(r.costo)}</strong></div>`).join('') : '<p class="text-muted text-center py-4">Sin registros de vehículo.</p>'}
      </div>
    `;
  } else if (toolTab === 'mivida') {
    toolBody = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div class="fp-card p-4 space-y-3">
          <h4 class="font-extrabold text-sm">Tareas</h4>
          <form onsubmit="event.preventDefault();addTaskInline()" class="flex gap-2">
            <input id="tkTxt" type="text" placeholder="Nueva tarea..." required class="fp-input flex-1 px-3 py-2">
            <button type="submit" class="tap px-3 rounded-xl bg-pos text-[#090D14] font-black">+</button>
          </form>
          <div class="divide-y divide-[#263244]">${mv.tareas.map(t => `<div onclick="toggleTask(${t.id})" class="py-2 flex items-center gap-2 cursor-pointer ${t.hecha?'line-through text-muted':''}"><i class="fa-regular ${t.hecha?'fa-square-check text-pos':'fa-square'}"></i><span>${esc(t.texto)}</span></div>`).join('')}</div>
        </div>
        <div class="fp-card p-4 space-y-3">
          <h4 class="font-extrabold text-sm">Lista de Compras</h4>
          <form onsubmit="event.preventDefault();addShopInline()" class="flex gap-2">
            <input id="shItm" type="text" placeholder="Artículo..." required class="fp-input flex-1 px-3 py-2">
            <input id="shPre" type="number" step="any" placeholder="$" class="fp-input w-20 px-2 py-2">
            <button type="submit" class="tap px-3 rounded-xl bg-vio text-[#090D14] font-black">+</button>
          </form>
          <div class="divide-y divide-[#263244]">${db.herramientas.compras.map(c => `<div onclick="toggleShop(${c.id})" class="py-2 flex justify-between cursor-pointer ${c.listo?'line-through text-muted':''}"><span>${esc(c.item)}</span><strong>${fmt(c.precio)}</strong></div>`).join('')}</div>
        </div>
      </div>
    `;
  } else {
    toolBody = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div class="fp-card p-4 space-y-2"><h4 class="font-bold text-vio">Descuento</h4><input id="cP" type="number" placeholder="Precio ($)" oninput="calcTools()" class="fp-input w-full px-3 py-2"><input id="cD" type="number" placeholder="% Descuento" oninput="calcTools()" class="fp-input w-full px-3 py-2"><p id="cResD" class="font-bold text-pos pt-1">Final: $0</p></div>
        <div class="fp-card p-4 space-y-2"><h4 class="font-bold text-pos">IVA (16%)</h4><input id="cIva" type="number" placeholder="Subtotal ($)" oninput="calcTools()" class="fp-input w-full px-3 py-2"><p id="cResIva" class="font-bold pt-1">Total con IVA: $0</p></div>
        <div class="fp-card p-4 space-y-2"><h4 class="font-bold text-amber-400">Propina</h4><input id="cProp" type="number" placeholder="Cuenta ($)" oninput="calcTools()" class="fp-input w-full px-3 py-2"><p id="cResProp" class="font-bold pt-1">10%: $0 | 15%: $0</p></div>
      </div>
    `;
  }

  return `
    <!-- ACCESOS DIRECTOS DE 1 TOQUE -->
    <div class="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-xs">
      <button onclick="navigate('analisis')" class="tap fp-card p-3 flex flex-col items-center gap-1.5"><i class="fa-solid fa-chart-line text-lg text-pos"></i><span class="font-bold">Gráficas</span></button>
      <button onclick="navigate('quack')" class="tap fp-card p-3 flex flex-col items-center gap-1.5"><i class="fa-solid fa-wand-magic-sparkles text-lg text-vio"></i><span class="font-bold">Quack AI</span></button>
      <button onclick="navigate('patrimonio','suscripciones')" class="tap fp-card p-3 flex flex-col items-center gap-1.5"><i class="fa-solid fa-repeat text-lg text-sky-400"></i><span class="font-bold">Suscripciones</span></button>
      <button onclick="navigate('config')" class="tap fp-card p-3 flex flex-col items-center gap-1.5"><i class="fa-solid fa-gear text-lg text-muted"></i><span class="font-bold">Ajustes</span></button>
      <button onclick="syncExcelTables()" class="tap fp-card p-3 flex flex-col items-center gap-1.5"><i class="fa-solid fa-file-excel text-lg text-pos"></i><span class="font-bold">Sync Excel</span></button>
      <button onclick="exportBackup()" class="tap fp-card p-3 flex flex-col items-center gap-1.5"><i class="fa-solid fa-download text-lg text-amber-400"></i><span class="font-bold">Respaldo</span></button>
    </div>

    <div class="flex gap-2 text-xs pt-2">
      <button onclick="toolTab='auto';render()" class="tap px-3.5 py-2 rounded-xl font-bold ${toolTab==='auto'?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#263244]'}">Vehículo</button>
      <button onclick="toolTab='mivida';render()" class="tap px-3.5 py-2 rounded-xl font-bold ${toolTab==='mivida'?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#263244]'}">Tareas y Compras</button>
      <button onclick="toolTab='calculadoras';render()" class="tap px-3.5 py-2 rounded-xl font-bold ${toolTab==='calculadoras'?'bg-vio text-[#090D14]':'bg-[#151E2B] text-muted border border-[#263244]'}">Calculadoras</button>
    </div>
    ${toolBody}
  `;
}

function addCarInline() {
  const v = db.herramientas.vehiculo;
  const tipo = document.getElementById('carTip').value;
  const km = parseFloat(document.getElementById('carKm').value) || v.km;
  const costo = parseFloat(document.getElementById('carCos').value) || 0;
  const nota = document.getElementById('carNot').value.trim();
  v.km = Math.max(v.km, km);
  v.registros.unshift({ id: Date.now(), fecha: hoy(), tipo, km, costo, nota });
  saveDB(); render(); toast('Registro de vehículo guardado');
}
function addTaskInline() { const t = document.getElementById('tkTxt').value.trim(); if (t) { db.herramientas.miVida.tareas.unshift({ id: Date.now(), texto: t, hecha: false }); saveDB(); render(); } }
function toggleTask(id) { const t = db.herramientas.miVida.tareas.find(x => x.id === id); if (t) { t.hecha = !t.hecha; saveDB(); render(); } }
function addShopInline() { const item = document.getElementById('shItm').value.trim(), precio = parseFloat(document.getElementById('shPre').value) || 0; if (item) { db.herramientas.compras.unshift({ id: Date.now(), item, precio, listo: false }); saveDB(); render(); } }
function toggleShop(id) { const c = db.herramientas.compras.find(x => x.id === id); if (c) { c.listo = !c.listo; saveDB(); render(); } }
function calcTools() {
  const p = parseFloat(document.getElementById('cP')?.value) || 0, d = parseFloat(document.getElementById('cD')?.value) || 0;
  if (document.getElementById('cResD')) document.getElementById('cResD').innerText = `Final: ${fmt(p - (p * d / 100))} (Ahorras ${fmt(p * d / 100)})`;
  const iva = parseFloat(document.getElementById('cIva')?.value) || 0;
  if (document.getElementById('cResIva')) document.getElementById('cResIva').innerText = `Total con IVA: ${fmt(iva * 1.16)}`;
  const pr = parseFloat(document.getElementById('cProp')?.value) || 0;
  if (document.getElementById('cResProp')) document.getElementById('cResProp').innerText = `10%: ${fmt(pr * 0.1)} | 15%: ${fmt(pr * 0.15)}`;
}

// ==================== 7. CONFIGURACIÓN ====================
function renderConfig() {
  const hasBio = !!(localStorage.getItem('FP2_BIO_CRED') && localStorage.getItem('FP2_BIO_KEY'));
  return `
    <div class="fp-card p-5 space-y-4 text-xs">
      <h3 class="font-extrabold text-sm">Seguridad, Excel y Reinicio</h3>
      <p class="text-muted">Los cambios se guardan rápido en la nube (JSON). Usa <strong>Actualizar tablas Excel</strong> cuando quieras refrescar las 7 pestañas visuales de Google Sheets.</p>
      <div class="flex flex-wrap gap-2">
        <button onclick="setupPinPrompt()" class="tap px-4 py-2.5 rounded-xl bg-vio text-[#090D14] font-bold">${hasPin ? 'Cambiar / Quitar PIN' : 'Activar PIN de 6 dígitos'}</button>
        <button onclick="${hasBio ? 'disableBiometrics()' : 'setupBiometrics()'}" class="tap px-4 py-2.5 rounded-xl bg-[#20C997]/15 text-pos border border-[#20C997]/30 font-bold">
          <i class="fa-solid fa-fingerprint mr-1"></i>${hasBio ? 'Desactivar Face ID' : 'Activar Face ID / Huella'}
        </button>
        <button onclick="syncExcelTables()" class="tap px-4 py-2.5 rounded-xl bg-[#101722] border border-[#263244] font-bold">Actualizar tablas Excel</button>
        <button onclick="exportBackup()" class="tap px-4 py-2.5 rounded-xl bg-[#101722] border border-[#263244] font-bold">Respaldo JSON</button>
        <button onclick="factoryResetAll()" class="tap px-4 py-2.5 rounded-xl bg-[#F16B75]/15 text-neg border border-[#F16B75]/30 font-bold">
          <i class="fa-solid fa-rotate-left mr-1"></i>Borrar Todo (Empezar de 0)
        </button>
      </div>
    </div>
  `;
}

async function setupPinPrompt() {
  const p = prompt('Escribe un PIN de 6 dígitos (déjalo vacío para desactivar):');
  if (p === null) return;
  const res = await apiCall('POST', { action: 'set_pin', pin: p.trim() });
  if (res.ok) {
    hasPin = res.hasPin;
    if (res.token) { sessionToken = res.token; sessionStorage.setItem('FP2_TOKEN', res.token); }
    document.getElementById('btnQuickLock').classList.toggle('hidden', !hasPin);
    render(); toast(hasPin ? 'PIN activado' : 'PIN desactivado');
  } else toast(res.error || 'Error configurando PIN', true);
}

async function factoryResetAll() {
  const code = prompt('Escribe BORRAR en mayúsculas para dejar todo en $0 y limpiar Google Sheets:');
  if (code !== 'BORRAR') return toast('Reinicio cancelado');
  db = emptyDB();
  db.config.ingresoBase = 0;
  setSyncQueue([]);
  localStorage.setItem('FP2_CACHE', JSON.stringify(db));
  render();
  await syncExcelTables();
  toast('Base reiniciada desde 0');
}

function exportBackup() {
  const a = document.createElement('a');
  a.href = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(db, null, 2));
  a.download = 'finanzas_pro_2_1_backup.json';
  a.click();
}

// ==================== MODAL EXPRESS ====================
function closeModal(id) { const el = document.getElementById(id); el.classList.add('hidden'); el.classList.remove('flex'); }
function addQuickAmt(v) { const i = document.getElementById('mAmount'); i.value = (parseFloat(i.value) || 0) + v; }

function toggleMoreMovFields() {
  const box = document.getElementById('moreMovBox');
  const ch = document.getElementById('moreMovChevron');
  box.classList.toggle('hidden');
  ch.className = box.classList.contains('hidden') ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-up';
}

function openMovModal(type) {
  const m = document.getElementById('movModal'); m.classList.remove('hidden'); m.classList.add('flex');
  document.getElementById('mDate').value = hoy();
  document.getElementById('mAcct').value = db.cuentas[0] ? db.cuentas[0].id : '';
  document.getElementById('mDest').innerHTML = db.cuentas.map(c => `<option value="${c.id}">${esc(c.nombre)} (${fmt(c.saldo)})</option>`).join('');
  document.getElementById('moreMovBox').classList.add('hidden');
  document.getElementById('moreMovChevron').className = 'fa-solid fa-chevron-down';
  setMovType(type);
  renderMovChips();
  setTimeout(() => document.getElementById('mAmount').focus(), 100);
}

function setMovType(type) {
  document.getElementById('mType').value = type;
  document.getElementById('mDestWrap').classList.toggle('hidden', type !== 'transferencia');
  document.getElementById('mCatWrap').classList.toggle('hidden', type === 'transferencia');
  ['gasto', 'ingreso', 'transferencia', 'reembolso', 'pago_deuda', 'ahorro'].forEach(t => {
    const b = document.getElementById('mt-' + t);
    if (!b) return;
    b.className = t === type ? 'tap px-3 py-1.5 rounded-lg font-bold bg-vio text-[#090D14]' : 'tap px-3 py-1.5 rounded-lg font-bold bg-[#151E2B] text-muted border border-[#263244]';
  });
}

function renderMovChips() {
  const curCat = document.getElementById('mCat').value, curAcct = String(document.getElementById('mAcct').value);
  document.getElementById('mCatGrid').innerHTML = CATS.map(c => `<button type="button" onclick="document.getElementById('mCat').value='${c.n}';renderMovChips()" class="tap p-2 rounded-xl border flex flex-col items-center gap-1 ${curCat === c.n ? 'bg-[#9B8AFB]/20 border-[#9B8AFB] text-white' : 'bg-[#151E2B] border-[#263244] text-muted'}"><i class="fa-solid ${c.i}"></i><span>${c.n}</span></button>`).join('');
  document.getElementById('mAcctRow').innerHTML = db.cuentas.map(c => `<button type="button" onclick="document.getElementById('mAcct').value=${c.id};renderMovChips()" class="tap shrink-0 px-3 py-1.5 rounded-xl border text-left ${String(c.id) === curAcct ? 'bg-[#9B8AFB]/20 border-[#9B8AFB] text-white' : 'bg-[#151E2B] border-[#263244] text-muted'}"><span class="block text-[11px] font-bold">${esc(c.nombre)}</span><span class="block text-[10px]">${fmt(c.saldo)}</span></button>`).join('');
}

function saveMovement() {
  const tipo = document.getElementById('mType').value;
  const monto = parseFloat(document.getElementById('mAmount').value) || 0;
  const categoria = tipo === 'transferencia' ? 'Transferencia' : document.getElementById('mCat').value;
  const descripcion = document.getElementById('mDesc').value.trim() || categoria;
  const fecha = document.getElementById('mDate').value || hoy();
  const etiqueta = document.getElementById('mTag').value.trim();
  const acct = db.cuentas.find(c => c.id === parseInt(document.getElementById('mAcct').value)) || db.cuentas[0];
  if (monto <= 0) return toast('Ingresa un monto válido', true);

  let acctName = acct.nombre;
  if (tipo === 'gasto' || tipo === 'pago_deuda') acct.saldo = acct.tipo === 'credito' ? acct.saldo + monto : Math.max(0, acct.saldo - monto);
  else if (tipo === 'ingreso' || tipo === 'reembolso') acct.saldo += monto;
  else if (tipo === 'transferencia') {
    const dest = db.cuentas.find(c => c.id === parseInt(document.getElementById('mDest').value));
    if (!dest || dest.id === acct.id) return toast('Elige otra cuenta destino', true);
    acct.saldo = Math.max(0, acct.saldo - monto); dest.saldo += monto;
    acctName = `${acct.nombre} → ${dest.nombre}`;
  }
  db.movimientos.unshift({ id: Date.now(), fecha, tipo, categoria, descripcion, cuentaId: acct.id, cuentaNombre: acctName, etiqueta, monto });
  document.getElementById('mAmount').value = ''; document.getElementById('mDesc').value = '';
  closeModal('movModal'); render(); saveDB(); toast('Movimiento guardado');
}

function deleteMovement(id) {
  const i = db.movimientos.findIndex(x => x.id === id); if (i === -1) return;
  const m = db.movimientos[i], c = db.cuentas.find(x => x.id === m.cuentaId);
  if (c && (m.tipo === 'gasto' || m.tipo === 'pago_deuda')) c.saldo += m.monto;
  if (c && (m.tipo === 'ingreso' || m.tipo === 'reembolso')) c.saldo = Math.max(0, c.saldo - m.monto);
  db.movimientos.splice(i, 1); render(); saveDB(); toast('Movimiento eliminado');
}

// ==================== EVENTOS Y DESINSTALACIÓN DE CACHÉ SW ====================
window.addEventListener('click', resetIdleTimer);
window.addEventListener('keydown', resetIdleTimer);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && hasPin) lockNow();
  if (!document.hidden && navigator.onLine && getSyncQueue().length > 0) flushOfflineQueue(true);
});
window.addEventListener('online', () => {
  if (getSyncQueue().length > 0) flushOfflineQueue(true);
  else updateSyncBadge('ok', 'Conexión recuperada');
});
window.addEventListener('offline', () => { updateSyncBadge('offline'); });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((reg) => reg.unregister());
  });
}

window.onload = async () => {
  renderNav();
  render();
  try {
    const st = await apiCall('GET', { action: 'pin_status' });
    hasPin = !!(st && st.hasPin);
    document.getElementById('btnQuickLock').classList.toggle('hidden', !hasPin);
    if (hasPin && !sessionToken) showLock();
    else loadCloudDB();
  } catch { loadCloudDB(); }
};
