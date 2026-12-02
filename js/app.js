// PEGA AQUÍ LA URL /exec DE TU IMPLEMENTACIÓN DE GOOGLE APPS SCRIPT
const API_URL = "https://script.google.com/macros/s/AKfycbzUHKQxZ0L_jKZSTMDchuGf94U6Zl20eFX0o8G2qNJLqRAcnX-v38ha8N4XmrJK8qs5/exec";

const NAV_ITEMS = [
  { id: 'inicio', label: 'Inicio', icon: 'fa-house' },
  { id: 'movimientos', label: 'Movimientos', icon: 'fa-right-left' },
  { id: 'analisis', label: 'Análisis', icon: 'fa-chart-line' },
  { id: 'ahorro', label: 'Ahorro', icon: 'fa-piggy-bank' },
  { id: 'cuentas', label: 'Cuentas y deudas', icon: 'fa-credit-card' },
  { id: 'calendario', label: 'Calendario', icon: 'fa-regular fa-calendar' },
  { id: 'herramientas', label: 'Herramientas', icon: 'fa-toolbox' },
  { id: 'quack', label: 'Quack AI', icon: 'fa-wand-magic-sparkles' },
  { id: 'config', label: 'Configuración', icon: 'fa-gear' }
];

const CATS = [
  { n: 'Comida', i: 'fa-utensils' }, { n: 'Transporte', i: 'fa-gas-pump' },
  { n: 'Servicios', i: 'fa-bolt' }, { n: 'Compras', i: 'fa-bag-shopping' },
  { n: 'Ocio', i: 'fa-gamepad' }, { n: 'Salud', i: 'fa-heart-pulse' },
  { n: 'Nómina', i: 'fa-money-bill-wave' }, { n: 'Otros', i: 'fa-shapes' }
];

const DEFAULT_DB = {
  config: { frecuencia: 'quincenal', ingresoBase: 8000, diaPago: 15, moneda: '$', autoLockMin: 10 },
  cuentas: [
    { id: 1, nombre: 'Nómina / Débito', tipo: 'debito', saldo: 5200 },
    { id: 2, nombre: 'Mercado Pago / Nu', tipo: 'ahorro', saldo: 6400 },
    { id: 3, nombre: 'Efectivo', tipo: 'efectivo', saldo: 850 }
  ],
  movimientos: [
    { id: 1, fecha: hoy(), tipo: 'ingreso', categoria: 'Nómina', descripcion: 'Pago Quincenal', cuentaId: 1, cuentaNombre: 'Nómina / Débito', etiqueta: 'nómina', monto: 8000 },
    { id: 2, fecha: hoy(), tipo: 'gasto', categoria: 'Comida', descripcion: 'Despensa semanal', cuentaId: 1, cuentaNombre: 'Nómina / Débito', etiqueta: 'casa', monto: 950 }
  ],
  presupuestos: [{ id: 1, categoria: 'Comida', limite: 2500 }, { id: 2, categoria: 'Transporte', limite: 1200 }],
  metas: [{ id: 1, nombre: 'Enganche de Carro', objetivo: 60000, ahorrado: 6400, aporte: 1600, fechaLimite: '2027-12-01' }],
  apartados: [{ id: 1, nombre: 'Gasolina y Mantenimiento', saldo: 600, meta: 1200 }, { id: 2, nombre: 'Servicios', saldo: 800, meta: 1400 }],
  fondoEmergencia: { saldo: 2000, mesesMeta: 3 },
  retos: [{ id: 1, nombre: 'Reto 12 Quincenas ($500)', pasos: 12, montoPaso: 500, completados: [1, 2] }],
  deudas: [{ id: 1, acreedor: 'Mercado Libre', original: 3000, saldoPendiente: 2500, tasa: 18, pagoMinimo: 500, vencimiento: 'Día 15' }],
  suscripciones: [{ id: 1, nombre: 'Internet / Celular', monto: 600, frecuencia: 'mensual', proximaFecha: 'Día 20', activa: true }],
  calendario: [{ id: 1, fecha: 'Día 15', titulo: 'Pago de Nómina', tipo: 'nomina', monto: 8000, pagado: false }],
  herramientas: {
    compras: [{ id: 1, item: 'Aceite 10W-40', precio: 220, listo: false }],
    compartidos: [],
    vehiculo: { nombre: 'Mi Vehículo', km: 450, registros: [{ id: 1, fecha: hoy(), tipo: 'Servicio', km: 450, costo: 350, nota: 'Cambio de aceite inicial' }] },
    miVida: { tareas: [{ id: 1, texto: 'Revisar presupuestos del mes', hecha: false }], notas: [], habitos: [{ id: 1, nombre: 'Registrar gastos diarios', dias: 3 }] }
  }
};

let db = JSON.parse(localStorage.getItem('FP2_CACHE')) || JSON.parse(JSON.stringify(DEFAULT_DB));
let currentRoute = 'inicio', currentToolTab = 'calculadoras', pendingAIAction = null;
let sessionToken = sessionStorage.getItem('FP2_TOKEN') || '';
let hasPin = false, syncTimer = null, toastTimer = null, charts = {}, idleTimer = null;

function hoy() { return new Date().toISOString().slice(0, 10); }
function fmt(n) { return (db.config.moneda || '$') + Math.round(Number(n) || 0).toLocaleString('es-MX'); }

function toast(msg, isErr = false) {
  const t = document.getElementById('toast');
  document.getElementById('toastText').innerText = msg;
  document.getElementById('toastIcon').className = isErr ? 'fa-solid fa-circle-exclamation text-neg' : 'fa-solid fa-circle-check text-pos';
  t.classList.remove('-translate-y-24', 'opacity-0');
  t.classList.add('translate-y-0', 'opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.add('-translate-y-24', 'opacity-0'); t.classList.remove('translate-y-0', 'opacity-100'); }, 2400);
}

// ==================== API, SEGURIDAD Y COLA OFFLINE ====================
const QUEUE_KEY = 'FP2_SYNC_QUEUE';
let isFlushing = false;

function getSyncQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY)) || []; }
  catch { return []; }
}
function setSyncQueue(q) { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); }

function updateSyncBadge(mode, extra = '') {
  const dot = document.getElementById('syncDot');
  const txt = document.getElementById('syncText');
  if (!dot || !txt) return;
  const pending = getSyncQueue().length;
  if (mode === 'saving') {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse';
    txt.innerText = 'Sincronizando...';
  } else if (mode === 'offline') {
    dot.className = 'w-2 h-2 rounded-full bg-vio';
    txt.innerText = pending > 0 ? `Offline (${pending} pendiente${pending > 1 ? 's' : ''})` : 'Sin conexión (Local)';
  } else if (mode === 'ok') {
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

  const queue = getSyncQueue();
  queue.push({ ts: db._updatedAt });
  setSyncQueue(queue);

  if (!navigator.onLine) {
    updateSyncBadge('offline');
    return;
  }

  updateSyncBadge('saving');
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => flushOfflineQueue(), immediate ? 50 : 600);
}

async function flushOfflineQueue(showNotice = false) {
  const queue = getSyncQueue();
  if (!queue.length || isFlushing) return true;
  if (!navigator.onLine || (hasPin && !sessionToken)) {
    updateSyncBadge('offline');
    return false;
  }

  isFlushing = true;
  updateSyncBadge('saving');
  try {
    const res = await apiCall('POST', { action: 'save', payload: JSON.stringify(db) });
    if (res.locked) { isFlushing = false; showLock(); return false; }
    if (res.ok) {
      setSyncQueue([]);
      setSheetLinks(res.sheetUrl);
      updateSyncBadge('ok', 'Sheets OK ' + (res.timestamp || ''));
      if (showNotice) toast(`Sincronizado (${queue.length} cambio${queue.length > 1 ? 's' : ''} subido${queue.length > 1 ? 's' : ''})`);
      isFlushing = false;
      return true;
    }
    updateSyncBadge('offline');
  } catch {
    updateSyncBadge('offline');
  }
  isFlushing = false;
  return false;
}

function setSheetLinks(url) {
  if (!url) return;
  ['deskSheetLink', 'mobSheetLink'].forEach(id => { const el = document.getElementById(id); el.href = url; el.classList.remove('hidden'); });
}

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
    sessionToken = res.token;
    sessionStorage.setItem('FP2_TOKEN', res.token);
    errEl.classList.add('hidden');
    document.getElementById('lockScreen').classList.add('hidden');
    document.getElementById('lockScreen').classList.remove('flex');
    loadCloudDB();
  } else {
    errEl.innerText = res.error || 'PIN incorrecto';
    errEl.classList.remove('hidden');
  }
}

async function loadCloudDB() {
  if (getSyncQueue().length > 0) {
    await flushOfflineQueue(true);
    render();
    return;
  }
  if (!navigator.onLine) {
    updateSyncBadge('offline');
    render();
    return;
  }
  try {
    const res = await apiCall('GET', { action: 'load' });
    if (res.locked) return showLock();
    if (res.ok) {
      setSheetLinks(res.sheetUrl);
      if (res.data) {
        const cloudDb = JSON.parse(res.data);
        if (!db._updatedAt || (cloudDb._updatedAt || 0) >= db._updatedAt) {
          db = cloudDb;
          localStorage.setItem('FP2_CACHE', res.data);
        }
      } else {
        saveDB(true);
      }
      updateSyncBadge('ok', 'Sheets conectado');
      render();
    }
  } catch {
    updateSyncBadge('offline');
    render();
  }
}

function resetIdleTimer() {
  if (!hasPin) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => lockNow(), (db.config.autoLockMin || 10) * 60000);
}

// ==================== CÁLCULOS DETERMINISTAS ====================
function getMetrics() {
  const liq = db.cuentas.reduce((a, c) => c.tipo === 'credito' ? a : a + c.saldo, 0);
  const deudas = db.deudas.reduce((a, d) => a + d.saldoPendiente, 0) + db.cuentas.reduce((a, c) => c.tipo === 'credito' ? a + c.saldo : a, 0);
  const ahorro = db.metas.reduce((a, m) => a + m.ahorrado, 0) + db.apartados.reduce((a, x) => a + x.saldo, 0) + db.fondoEmergencia.saldo;
  const mesActual = hoy().slice(0, 7);
  const movsMes = db.movimientos.filter(m => m.fecha.startsWith(mesActual));
  const ingMes = movsMes.filter(m => m.tipo === 'ingreso' || m.tipo === 'reembolso').reduce((a, b) => a + b.monto, 0);
  const gasMes = movsMes.filter(m => m.tipo === 'gasto' || m.tipo === 'pago_deuda').reduce((a, b) => a + b.monto, 0);
  const disponible = liq - ahorro;
  const tasaAhorro = ingMes > 0 ? Math.round(((ingMes - gasMes) / ingMes) * 100) : 0;
  return { liq, deudas, ahorro, ingMes, gasMes, disponible, patrimonio: liq - deudas, tasaAhorro };
}

// ==================== ROUTER ====================
function navigate(route) {
  currentRoute = route;
  const item = NAV_ITEMS.find(x => x.id === route) || NAV_ITEMS[0];
  document.getElementById('pageTitle').innerText = item.label;
  renderNav();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderNav() {
  document.getElementById('deskNav').innerHTML = NAV_ITEMS.map(n => `
    <button onclick="navigate('${n.id}')" class="fp-nav-btn tap w-full flex items-center gap-3 px-3 py-2.5 text-left ${currentRoute === n.id ? 'active' : ''}">
      <i class="fa-solid ${n.icon} w-5 text-center"></i><span>${n.label}</span>
    </button>
  `).join('');
  document.querySelectorAll('.mob-btn').forEach(b => {
    const isMore = !['inicio', 'movimientos', 'ahorro'].includes(currentRoute) && b.dataset.mob === 'mas';
    const act = b.dataset.mob === currentRoute || isMore;
    b.className = `mob-btn tap flex flex-col items-center py-1 ${act ? 'text-vio font-bold' : 'text-muted'}`;
  });
}

function render() {
  Object.values(charts).forEach(c => c && c.destroy());
  charts = {};
  const root = document.getElementById('viewRoot');
  root.classList.remove('view-in'); void root.offsetWidth; root.classList.add('view-in');
  const views = {
    inicio: renderInicio, movimientos: renderMovimientos, analisis: renderAnalisis,
    ahorro: renderAhorro, cuentas: renderCuentas, calendario: renderCalendario,
    herramientas: renderHerramientas, quack: renderQuackAI, config: renderConfig
  };
  root.innerHTML = (views[currentRoute] || renderInicio)();
  if (currentRoute === 'inicio') mountInicioCharts();
  if (currentRoute === 'analisis') mountAnalisisCharts();
}

// ==================== 1. INICIO ====================
function renderInicio() {
  const m = getMetrics();
  const salud = m.tasaAhorro >= 20 ? 'Excelente' : (m.tasaAhorro >= 10 ? 'Estable' : 'Atención');
  const saludCol = m.tasaAhorro >= 20 ? 'text-pos' : (m.tasaAhorro >= 10 ? 'text-vio' : 'text-neg');
  const ultimos = db.movimientos.slice(0, 5);
  const prox = db.calendario.filter(x => !x.pagado).slice(0, 4);

  return `
    <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
      <div class="fp-card p-4 border-l-4 border-l-[#9B8AFB]">
        <span class="text-[11px] uppercase font-bold text-muted">Dinero Disponible</span>
        <p class="text-2xl sm:text-3xl font-black mt-1">${fmt(m.disponible)}</p>
        <span class="text-[10px] text-muted">Sin contar apartados/metas</span>
      </div>
      <div class="fp-card p-4">
        <span class="text-[11px] uppercase font-bold text-muted">Patrimonio Neto</span>
        <p class="text-2xl sm:text-3xl font-black text-pos mt-1">${fmt(m.patrimonio)}</p>
        <span class="text-[10px] text-muted">Salud financiera: <strong class="${saludCol}">${salud}</strong></span>
      </div>
      <div class="fp-card p-4">
        <span class="text-[11px] uppercase font-bold text-muted">Ingresos del Mes</span>
        <p class="text-2xl font-black text-pos mt-1">${fmt(m.ingMes)}</p>
        <span class="text-[10px] text-muted">Base: ${fmt(db.config.ingresoBase)} (${db.config.frecuencia})</span>
      </div>
      <div class="fp-card p-4">
        <span class="text-[11px] uppercase font-bold text-muted">Gastos del Mes</span>
        <p class="text-2xl font-black text-neg mt-1">${fmt(m.gasMes)}</p>
        <span class="text-[10px] text-muted">Margen mensual: ${m.tasaAhorro}%</span>
      </div>
      <div class="fp-card p-4">
        <span class="text-[11px] uppercase font-bold text-muted">Ahorro Acumulado</span>
        <p class="text-2xl font-black text-vio mt-1">${fmt(m.ahorro)}</p>
        <span class="text-[10px] text-muted">Metas + Apartados + Fondo</span>
      </div>
      <div class="fp-card p-4">
        <span class="text-[11px] uppercase font-bold text-muted">Deudas Pendientes</span>
        <p class="text-2xl font-black text-neg mt-1">${fmt(m.deudas)}</p>
        <span class="text-[10px] text-muted">${db.deudas.filter(d => d.saldoPendiente > 0).length} activas</span>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="fp-card p-4"><h3 class="text-xs font-bold uppercase text-muted mb-3">Ingresos vs. Gastos (Mes actual)</h3><div class="h-52"><canvas id="cDashBar"></canvas></div></div>
      <div class="fp-card p-4"><h3 class="text-xs font-bold uppercase text-muted mb-3">Distribución por Categoría</h3><div class="h-52"><canvas id="cDashPie"></canvas></div></div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between"><h3 class="font-bold uppercase text-muted">Actividad Reciente</h3><button onclick="navigate('movimientos')" class="text-vio font-bold">Ver todo</button></div>
        <div class="divide-y divide-[#263244]">
          ${ultimos.length ? ultimos.map(x => `<div class="py-2 flex justify-between"><div><p class="font-bold">${x.descripcion}</p><span class="text-[10px] text-muted">${x.fecha} • ${x.categoria}</span></div><strong class="${x.tipo === 'gasto' || x.tipo === 'pago_deuda' ? 'text-neg' : 'text-pos'}">${x.tipo === 'gasto' || x.tipo === 'pago_deuda' ? '-' : '+'}${fmt(x.monto)}</strong></div>`).join('') : '<p class="text-muted py-4">Sin movimientos aún.</p>'}
        </div>
      </div>

      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between"><h3 class="font-bold uppercase text-muted">Próximos Pagos</h3><button onclick="navigate('calendario')" class="text-vio font-bold">Calendario</button></div>
        <div class="divide-y divide-[#263244]">
          ${prox.length ? prox.map(p => `<div class="py-2 flex justify-between"><div><p class="font-bold">${p.titulo}</p><span class="text-[10px] text-muted">${p.fecha} • Previsto</span></div><strong class="text-vio">${fmt(p.monto || 0)}</strong></div>`).join('') : '<p class="text-muted py-4">Sin pagos pendientes.</p>'}
        </div>
      </div>

      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between"><h3 class="font-bold uppercase text-muted">Presupuestos Activos</h3><button onclick="addBudget()" class="text-pos font-bold">+ Límite</button></div>
        <div class="space-y-3">
          ${db.presupuestos.map(p => {
            const g = db.movimientos.filter(x => x.tipo === 'gasto' && x.categoria === p.categoria).reduce((a, b) => a + b.monto, 0);
            const pct = Math.min(100, Math.round((g / p.limite) * 100));
            const col = pct >= 80 ? 'bg-neg' : 'bg-pos';
            return `<div><div class="flex justify-between mb-1"><strong>${p.categoria}</strong><span>${fmt(g)} / ${fmt(p.limite)} (${pct}%)</span></div><div class="w-full bg-[#101722] h-2 rounded-full overflow-hidden"><div class="${col} h-2 rounded-full" style="width:${pct}%"></div></div></div>`;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}

function mountInicioCharts() {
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
    options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'right', labels: { color: '#8995A7', font: { size: 11 } } } } }
  });
}

// ==================== 2. MOVIMIENTOS ====================
function renderMovimientos() {
  return `
    <div class="fp-card p-3 flex items-center gap-2 border-[#9B8AFB]/40">
      <i class="fa-solid fa-bolt text-vio pl-1"></i>
      <input type="text" id="nlpInput" onkeydown="if(event.key==='Enter')quickNLP()" placeholder='Lenguaje natural: "Hoy gasté 150 en comida con efectivo"...' class="fp-input flex-1 border-0 bg-transparent px-2 py-1 text-xs">
      <button onclick="quickNLP()" class="tap px-3.5 py-2 rounded-xl bg-vio text-[#090D14] font-bold text-xs">Detectar</button>
    </div>

    <div class="fp-card p-4 space-y-3">
      <div class="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
        <input type="text" id="fSearch" oninput="filterMovList()" placeholder="Buscar descripción, etiqueta o monto..." class="fp-input sm:col-span-2 px-3 py-2">
        <select id="fType" onchange="filterMovList()" class="fp-input px-3 py-2">
          <option value="all">Todos los tipos</option><option value="gasto">Gastos</option><option value="ingreso">Ingresos</option>
          <option value="transferencia">Transferencias</option><option value="pago_deuda">Pagos deuda</option><option value="ahorro">Ahorro</option>
        </select>
        <button onclick="openMovModal('gasto')" class="tap py-2 rounded-xl bg-pos text-[#090D14] font-extrabold">+ Registrar</button>
      </div>
      <div id="movListBox" class="divide-y divide-[#263244] text-xs">${buildMovRows(db.movimientos)}</div>
    </div>
  `;
}

function buildMovRows(list) {
  if (!list.length) return '<p class="text-muted text-center py-6">Sin movimientos registrados.</p>';
  return list.map(m => {
    const isOut = m.tipo === 'gasto' || m.tipo === 'pago_deuda';
    const col = m.tipo === 'transferencia' ? 'text-vio' : (isOut ? 'text-neg' : 'text-pos');
    const sign = m.tipo === 'transferencia' ? '⇄ ' : (isOut ? '-' : '+');
    return `<div class="py-3 flex justify-between items-center gap-2">
      <div>
        <p class="font-bold">${m.descripcion} <span class="text-[10px] px-1.5 py-0.5 rounded bg-[#101722] text-muted ml-1">${m.categoria}</span></p>
        <p class="text-[10px] text-muted">${m.fecha} • ${m.cuentaNombre} ${m.etiqueta ? '• #' + m.etiqueta : ''}</p>
      </div>
      <div class="flex items-center gap-3">
        <strong class="${col}">${sign}${fmt(m.monto)}</strong>
        <button onclick="deleteMovement(${m.id})" class="tap text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button>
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

// ==================== 3. ANÁLISIS ====================
function renderAnalisis() {
  const gastos = db.movimientos.filter(m => m.tipo === 'gasto');
  const prom = gastos.length ? gastos.reduce((a, b) => a + b.monto, 0) / gastos.length : 0;
  const inusuales = gastos.filter(g => g.monto > prom * 1.8);
  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div class="fp-card p-4"><h3 class="text-xs font-bold uppercase text-muted mb-3">Proyección a 3, 6 y 12 Meses (Estimación)</h3><div class="h-60"><canvas id="cProy"></canvas></div></div>
      <div class="fp-card p-4 space-y-3 text-xs">
        <h3 class="font-bold uppercase text-neg"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Detección de Gastos Inusuales</h3>
        <p class="text-muted">Gastos que superan en más de 80% tu ticket promedio (${fmt(prom)}):</p>
        <div class="divide-y divide-[#263244]">
          ${inusuales.length ? inusuales.map(g => `<div class="py-2 flex justify-between"><span>${g.descripcion} (${g.fecha})</span><strong class="text-neg">${fmt(g.monto)}</strong></div>`).join('') : '<p class="text-pos py-4">No se detectan gastos atípicos por ahora.</p>'}
        </div>
      </div>
    </div>
  `;
}

function mountAnalisisCharts() {
  const m = getMetrics();
  const ahoM = Math.max(1000, db.config.ingresoBase * (db.config.frecuencia === 'semanal' ? 4 : db.config.frecuencia === 'mensual' ? 1 : 2) * 0.2);
  charts.proy = new Chart(document.getElementById('cProy'), {
    type: 'line',
    data: {
      labels: ['Hoy', '3 Meses', '6 Meses', '12 Meses'],
      datasets: [
        { label: 'Optimista', data: [m.patrimonio, m.patrimonio + ahoM * 3.75, m.patrimonio + ahoM * 7.5, m.patrimonio + ahoM * 15], borderColor: '#20C997', tension: 0.3 },
        { label: 'Realista', data: [m.patrimonio, m.patrimonio + ahoM * 3, m.patrimonio + ahoM * 6, m.patrimonio + ahoM * 12], borderColor: '#9B8AFB', tension: 0.3 },
        { label: 'Conservador', data: [m.patrimonio, m.patrimonio + ahoM * 2, m.patrimonio + ahoM * 4, m.patrimonio + ahoM * 8], borderColor: '#F16B75', tension: 0.3 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#8995A7' } } }, scales: { x: { ticks: { color: '#8995A7' } }, y: { ticks: { color: '#8995A7' }, grid: { color: '#263244' } } } }
  });
}

// ==================== 4. AHORRO ====================
function renderAhorro() {
  const feMeta = Math.max(6000, db.config.ingresoBase * 2 * db.fondoEmergencia.mesesMeta);
  const fePct = Math.min(100, Math.round((db.fondoEmergencia.saldo / feMeta) * 100));
  return `
    <div class="fp-card p-5 border-l-4 border-l-[#20C997] flex flex-col sm:flex-row justify-between gap-4">
      <div class="flex-1 space-y-2">
        <span class="text-xs font-bold uppercase text-pos"><i class="fa-solid fa-shield-halved mr-1"></i>Fondo de Emergencia</span>
        <p class="text-2xl font-black">${fmt(db.fondoEmergencia.saldo)} <span class="text-xs font-normal text-muted">/ ${fmt(feMeta)} (${fePct}%)</span></p>
        <div class="w-full bg-[#101722] h-2.5 rounded-full overflow-hidden"><div class="bg-pos h-2.5 rounded-full" style="width:${fePct}%"></div></div>
      </div>
      <button onclick="moveFE()" class="tap self-center px-4 py-2 rounded-xl bg-[#20C997]/15 text-pos border border-[#20C997]/30 text-xs font-bold">+/- Abonar o Retirar</button>
    </div>

    <div class="flex justify-between items-center"><h3 class="text-sm font-extrabold uppercase">Objetivos de Ahorro</h3><button onclick="addGoal()" class="tap px-3 py-1.5 rounded-xl bg-vio text-[#090D14] text-xs font-bold">+ Nueva Meta</button></div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
      ${db.metas.map(m => {
        const pct = Math.min(100, Math.round((m.ahorrado / m.objetivo) * 100));
        const rest = Math.max(0, m.objetivo - m.ahorrado);
        const periodos = m.aporte > 0 ? Math.ceil(rest / m.aporte) : 0;
        return `<div class="fp-card p-4 space-y-3">
          <div class="flex justify-between"><div><h4 class="font-extrabold text-sm">${m.nombre}</h4><span class="text-muted">Faltan ${periodos} periodos (${fmt(rest)})</span></div><strong class="text-pos">${pct}%</strong></div>
          <div class="w-full bg-[#101722] h-2.5 rounded-full"><div class="bg-pos h-2.5 rounded-full" style="width:${pct}%"></div></div>
          <div class="flex justify-between items-center pt-1">
            <span class="text-muted">${fmt(m.ahorrado)} / ${fmt(m.objetivo)}</span>
            <div class="flex gap-1.5">
              <button onclick="moveGoal(${m.id},${m.aporte})" class="tap px-2.5 py-1 rounded-lg bg-[#20C997]/15 text-pos font-bold">+${fmt(m.aporte)}</button>
              <button onclick="moveGoal(${m.id},null)" class="tap px-2.5 py-1 rounded-lg bg-[#101722] border border-[#263244]">Otro</button>
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>

    <div class="flex justify-between items-center"><h3 class="text-sm font-extrabold uppercase">Apartados y Retos</h3><button onclick="addBucket()" class="tap px-3 py-1.5 rounded-xl bg-[#151E2B] border border-[#263244] text-xs font-bold">+ Apartado</button></div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
      ${db.apartados.map(a => `<div onclick="moveBucket(${a.id})" class="tap fp-card p-4 cursor-pointer flex justify-between items-center"><div><span class="text-[10px] text-vio font-bold uppercase block">Apartado</span><strong>${a.nombre}</strong></div><strong class="text-base text-vio">${fmt(a.saldo)}</strong></div>`).join('')}
    </div>
  `;
}

// ==================== 5. CUENTAS Y DEUDAS ====================
function renderCuentas() {
  const est = window._debtOrder || 'nieve';
  const ord = [...db.deudas].sort((a, b) => est === 'nieve' ? a.saldoPendiente - b.saldoPendiente : b.tasa - a.tasa);
  return `
    <div class="flex justify-between items-center"><h3 class="text-sm font-extrabold uppercase">Mis Cuentas</h3><button onclick="addAccount()" class="tap px-3 py-1.5 rounded-xl bg-vio text-[#090D14] text-xs font-bold">+ Cuenta</button></div>
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      ${db.cuentas.map(c => `<div onclick="editAccount(${c.id})" class="tap fp-card p-4 cursor-pointer border-t-2 border-t-[#20C997]"><span class="text-[10px] uppercase text-muted font-bold">${c.tipo}</span><h4 class="font-extrabold text-sm mt-1">${c.nombre}</h4><p class="text-2xl font-black mt-2">${fmt(c.saldo)}</p></div>`).join('')}
    </div>

    <div class="fp-card p-4 space-y-3 text-xs">
      <div class="flex flex-wrap justify-between items-center gap-2">
        <div><h3 class="font-extrabold text-sm text-neg">Deudas y Simulador</h3><p class="text-muted">Ordena para liquidar primero por menor saldo o mayor interés.</p></div>
        <div class="flex gap-2">
          <select onchange="window._debtOrder=this.value;render()" class="fp-input px-2.5 py-1.5 text-xs">
            <option value="nieve" ${est === 'nieve' ? 'selected' : ''}>Bola de Nieve</option>
            <option value="avalancha" ${est === 'avalancha' ? 'selected' : ''}>Avalancha</option>
          </select>
          <button onclick="addDebt()" class="tap px-3 py-1.5 rounded-xl bg-neg text-[#090D14] font-bold">+ Deuda</button>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${ord.map((d, i) => `<div class="p-3.5 rounded-xl bg-[#101722] border border-[#263244] space-y-2">
          <div class="flex justify-between"><strong>#${i + 1} ${d.acreedor}</strong><span class="text-neg font-bold">${d.tasa}% anual</span></div>
          <div class="flex justify-between text-muted"><span>Pendiente: <strong class="text-white">${fmt(d.saldoPendiente)}</strong></span><span>Mín: ${fmt(d.pagoMinimo)}</span></div>
          <button onclick="payDebt(${d.id})" class="tap w-full py-1.5 rounded-lg bg-[#F16B75]/15 text-neg font-bold">Registrar Pago</button>
        </div>`).join('')}
      </div>
    </div>
  `;
}

// ==================== 6. CALENDARIO ====================
function renderCalendario() {
  return `
    <div class="fp-card p-4 space-y-3 text-xs">
      <div class="flex justify-between items-center">
        <div><h3 class="font-extrabold text-sm">Calendario Financiero</h3><p class="text-muted">Los pagos futuros figuran como Previstos hasta que los confirmes.</p></div>
        <button onclick="addCalEvent()" class="tap px-3 py-1.5 rounded-xl bg-vio text-[#090D14] font-bold">+ Evento</button>
      </div>
      <div class="divide-y divide-[#263244]">
        ${db.calendario.map(e => `<div class="py-3 flex justify-between items-center">
          <div><p class="font-bold">${e.titulo}</p><span class="text-[10px] text-muted">${e.fecha} • ${e.pagado ? '<span class="text-pos font-bold">CONFIRMADO</span>' : '<span class="text-vio">PREVISTO</span>'}</span></div>
          <div class="flex items-center gap-3">
            <strong>${fmt(e.monto || 0)}</strong>
            <button onclick="toggleCal(${e.id})" class="tap px-2.5 py-1 rounded-lg ${e.pagado ? 'bg-[#20C997]/15 text-pos' : 'bg-[#101722] border border-[#263244]'} font-bold">${e.pagado ? '✔ Pagado' : 'Confirmar'}</button>
          </div>
        </div>`).join('')}
      </div>
    </div>
  `;
}

// ==================== 7. HERRAMIENTAS ====================
function renderHerramientas() {
  const tabs = [['calculadoras', 'Calculadoras'], ['auto', 'Automóvil'], ['mivida', 'Mi Vida'], ['suscripciones', 'Suscripciones']];
  let body = '';
  if (currentToolTab === 'calculadoras') {
    body = `<div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
      <div class="fp-card p-4 space-y-2"><h4 class="font-bold text-vio">Descuento</h4><input id="cP" type="number" placeholder="Precio ($)" oninput="calcTools()" class="fp-input w-full px-3 py-2"><input id="cD" type="number" placeholder="% Descuento" oninput="calcTools()" class="fp-input w-full px-3 py-2"><p id="cResD" class="font-bold text-pos pt-1">Final: $0</p></div>
      <div class="fp-card p-4 space-y-2"><h4 class="font-bold text-pos">IVA (16%)</h4><input id="cIva" type="number" placeholder="Subtotal ($)" oninput="calcTools()" class="fp-input w-full px-3 py-2"><p id="cResIva" class="font-bold pt-1">Total con IVA: $0</p></div>
      <div class="fp-card p-4 space-y-2"><h4 class="font-bold text-amber-400">Propina</h4><input id="cProp" type="number" placeholder="Cuenta ($)" oninput="calcTools()" class="fp-input w-full px-3 py-2"><p id="cResProp" class="font-bold pt-1">10%: $0 | 15%: $0</p></div>
    </div>`;
  } else if (currentToolTab === 'auto') {
    const v = db.herramientas.vehiculo;
    body = `<div class="fp-card p-4 space-y-3 text-xs">
      <div class="flex justify-between items-center"><div><h4 class="font-extrabold text-sm">${v.nombre}</h4><span class="text-muted">Kilometraje actual: <strong class="text-white">${v.km} km</strong></span></div><button onclick="addCarLog()" class="tap px-3 py-1.5 rounded-xl bg-vio text-[#090D14] font-bold">+ Servicio / Gas</button></div>
      <div class="divide-y divide-[#263244]">${v.registros.map(r => `<div class="py-2 flex justify-between"><div><strong>${r.tipo}</strong> (${r.km} km)<span class="block text-[10px] text-muted">${r.fecha} • ${r.nota}</span></div><strong class="text-neg">${fmt(r.costo)}</strong></div>`).join('')}</div>
    </div>`;
  } else if (currentToolTab === 'mivida') {
    const mv = db.herramientas.miVida;
    body = `<div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between"><h4 class="font-extrabold text-sm">Lista de Tareas</h4><button onclick="addTask()" class="text-pos font-bold">+ Tarea</button></div>
        <div class="divide-y divide-[#263244]">${mv.tareas.map(t => `<div onclick="toggleTask(${t.id})" class="py-2 flex items-center gap-2 cursor-pointer ${t.hecha ? 'line-through text-muted' : ''}"><i class="fa-regular ${t.hecha ? 'fa-square-check text-pos' : 'fa-square'}"></i><span>${t.texto}</span></div>`).join('')}</div>
      </div>
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between"><h4 class="font-extrabold text-sm">Lista de Compras</h4><button onclick="addShopItem()" class="text-vio font-bold">+ Artículo</button></div>
        <div class="divide-y divide-[#263244]">${db.herramientas.compras.map(c => `<div onclick="toggleShop(${c.id})" class="py-2 flex justify-between cursor-pointer ${c.listo ? 'line-through text-muted' : ''}"><span>${c.item}</span><strong>${fmt(c.precio)}</strong></div>`).join('')}</div>
      </div>
    </div>`;
  } else {
    body = `<div class="fp-card p-4 space-y-3 text-xs">
      <div class="flex justify-between"><h4 class="font-extrabold text-sm">Suscripciones</h4><button onclick="addSub()" class="tap px-3 py-1.5 rounded-xl bg-vio text-[#090D14] font-bold">+ Suscripción</button></div>
      <div class="divide-y divide-[#263244]">${db.suscripciones.map(s => `<div class="py-2.5 flex justify-between"><div><strong>${s.nombre}</strong><span class="block text-[10px] text-muted">${s.frecuencia} • ${s.proximaFecha}</span></div><strong class="text-vio">${fmt(s.monto)}</strong></div>`).join('')}</div>
    </div>`;
  }
  return `
    <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1 text-xs">
      ${tabs.map(([id, lb]) => `<button onclick="currentToolTab='${id}';render()" class="tap px-3.5 py-2 rounded-xl font-bold shrink-0 ${currentToolTab === id ? 'bg-vio text-[#090D14]' : 'bg-[#151E2B] text-muted border border-[#263244]'}">${lb}</button>`).join('')}
    </div>
    ${body}
  `;
}

// ==================== 8. QUACK AI ====================
function renderQuackAI() {
  return `
    <div class="fp-card p-4 space-y-3 border-[#9B8AFB]/40">
      <div class="flex items-center gap-2"><i class="fa-solid fa-wand-magic-sparkles text-vio"></i><h3 class="font-extrabold text-sm">Quack AI — Asistente Financiero</h3></div>
      <div id="aiChat" class="space-y-2 max-h-72 overflow-y-auto text-xs bg-[#101722] p-3 rounded-xl border border-[#263244]">
        <p class="text-muted">Pregunta sobre tus gastos reales, simula compras o escribe un gasto para registrarlo con confirmación.</p>
      </div>
      <div id="aiConfirmBox" class="hidden p-3 rounded-xl bg-[#20C997]/10 border border-[#20C997]/30 text-xs flex justify-between items-center gap-2"></div>
      <div class="flex gap-2">
        <input type="text" id="aiPrompt" onkeydown="if(event.key==='Enter')askQuack()" placeholder='Ej: "¿Cuánto gasté en comida?" o "Hoy gasté 150 en tacos"' class="fp-input flex-1 px-3.5 py-2.5 text-xs">
        <button onclick="askQuack()" class="tap px-4 rounded-xl bg-vio text-[#090D14] font-extrabold text-xs">Enviar</button>
      </div>
    </div>
  `;
}

async function askQuack() {
  const inp = document.getElementById('aiPrompt'), q = inp.value.trim();
  if (!q) return;
  const chat = document.getElementById('aiChat');
  chat.innerHTML += `<div class="text-right"><span class="inline-block bg-[#9B8AFB]/20 text-vio px-3 py-1.5 rounded-xl">${q}</span></div>`;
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
  const ctx = JSON.stringify({ disponible: m.disponible, ingresosMes: m.ingMes, gastosMes: m.gasMes, ahorro: m.ahorro, deudas: db.deudas, metas: db.metas });
  const reply = (txt) => { chat.innerHTML += `<div class="text-left"><span class="inline-block bg-[#151E2B] border border-[#263244] px-3 py-2 rounded-xl">${txt}</span></div>`; chat.scrollTop = chat.scrollHeight; };

  try {
    const res = await apiCall('POST', { action: 'ai_chat', prompt: q, contexto: ctx });
    if (res.ok && res.respuesta) return reply(res.respuesta.replace(/\n/g, '<br>'));
  } catch {}
  reply(`<strong>Datos confirmados:</strong> Disponible: ${fmt(m.disponible)} • Ingresos mes: ${fmt(m.ingMes)} • Gastos mes: ${fmt(m.gasMes)} • Deudas: ${fmt(m.deudas)}.`);
}

function confirmAIAction() {
  if (!pendingAIAction) return;
  const a = pendingAIAction, c = db.cuentas.find(x => x.id === a.cuentaId) || db.cuentas[0];
  if (a.tipo === 'gasto') c.saldo = Math.max(0, c.saldo - a.monto); else c.saldo += a.monto;
  db.movimientos.unshift({ id: Date.now(), fecha: hoy(), tipo: a.tipo, categoria: a.categoria, descripcion: a.descripcion, cuentaId: c.id, cuentaNombre: c.nombre, etiqueta: 'quack-ai', monto: a.monto });
  pendingAIAction = null;
  document.getElementById('aiConfirmBox').classList.add('hidden');
  saveDB(); toast('Movimiento confirmado y guardado');
}

// ==================== 9. CONFIGURACIÓN Y SEGURIDAD ====================
function renderConfig() {
  const hasBio = !!(localStorage.getItem('FP2_BIO_CRED') && localStorage.getItem('FP2_BIO_KEY'));
  return `
    <div class="fp-card p-5 space-y-4 text-xs">
      <h3 class="font-extrabold text-sm">Seguridad (PIN y Face ID)</h3>
      <p class="text-muted">Tu PIN se cifra con SHA-256 en Google Apps Script. Face ID usa WebAuthn nativo de tu dispositivo.</p>
      <div class="flex flex-wrap gap-2">
        <button onclick="setupPinPrompt()" class="tap px-4 py-2.5 rounded-xl bg-vio text-[#090D14] font-bold">${hasPin ? 'Cambiar / Quitar PIN' : 'Activar PIN de 6 dígitos'}</button>
        <button onclick="${hasBio ? 'disableBiometrics()' : 'setupBiometrics()'}" class="tap px-4 py-2.5 rounded-xl bg-[#20C997]/15 text-pos border border-[#20C997]/30 font-bold">
          <i class="fa-solid fa-fingerprint mr-1"></i>${hasBio ? 'Desactivar Face ID' : 'Activar Face ID / Huella'}
        </button>
        <button onclick="saveDB(true)" class="tap px-4 py-2.5 rounded-xl bg-[#101722] border border-[#263244] font-bold">Sincronizar Excel</button>
        <button onclick="exportBackup()" class="tap px-4 py-2.5 rounded-xl bg-[#101722] border border-[#263244] font-bold">Respaldo JSON</button>
        <button onclick="factoryResetAll()" class="tap px-4 py-2.5 rounded-xl bg-[#F16B75]/15 text-neg border border-[#F16B75]/30 font-bold">
          <i class="fa-solid fa-rotate-left mr-1"></i>Borrar Todo (Empezar de 0)
        </button>
      </div>
    </div>
  `;
}
async function factoryResetAll() {
  const code = prompt('Escribe BORRAR para confirmar que deseas eliminar todos los datos y empezar desde 0:');
  if (code !== 'BORRAR') return toast('Reinicio cancelado');

  // Estructura limpia sin datos de ejemplo
  db = {
    config: { frecuencia: 'quincenal', ingresoBase: 0, diaPago: 15, moneda: '$', autoLockMin: 10 },
    cuentas: [
      { id: 1, nombre: 'Débito / Banco', tipo: 'debito', saldo: 0 },
      { id: 2, nombre: 'Efectivo', tipo: 'efectivo', saldo: 0 }
    ],
    movimientos: [],
    presupuestos: [],
    metas: [],
    apartados: [],
    fondoEmergencia: { saldo: 0, mesesMeta: 3 },
    retos: [],
    deudas: [],
    suscripciones: [],
    calendario: [],
    herramientas: {
      compras: [],
      compartidos: [],
      vehiculo: { nombre: 'Mi Vehículo', km: 0, registros: [] },
      miVida: { tareas: [], notas: [], habitos: [] }
    }
  };

  setSyncQueue([]);
  localStorage.setItem('FP2_CACHE', JSON.stringify(db));
  render();
  await flushOfflineQueue(false);
  saveDB(true);
  toast('Base reiniciada desde 0 y sincronizada');
}

async function setupPinPrompt() {
  const p = prompt('Escribe un PIN de 6 dígitos (déjalo vacío para desactivar):');
  if (p === null) return;
  const res = await apiCall('POST', { action: 'set_pin', pin: p.trim() });
  if (res.ok) {
    hasPin = res.hasPin;
    if (res.token) { sessionToken = res.token; sessionStorage.setItem('FP2_TOKEN', res.token); }
    document.getElementById('btnQuickLock').classList.toggle('hidden', !hasPin);
    render(); toast(hasPin ? 'PIN de 6 dígitos activado' : 'PIN desactivado');
  } else toast(res.error || 'Error configurando PIN', true);
}

// ==================== FACE ID / WEBAUTHN ====================
function bufToB64(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function b64ToBuf(b64) { return Uint8Array.from(atob(b64), c => c.charCodeAt(0)); }

async function setupBiometrics() {
  if (!hasPin) return toast('Primero activa tu PIN de 6 dígitos como respaldo', true);
  if (!window.PublicKeyCredential) return toast('Tu navegador no soporta biometría WebAuthn', true);
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Finanzas Pro', id: window.location.hostname },
        user: { id: userId, name: 'finanzas-pro', displayName: 'Usuario Finanzas Pro' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    });
    const res = await apiCall('POST', { action: 'register_bio' });
    if (!res.ok || !res.bioKey) return toast('No se pudo registrar en Apps Script', true);
    localStorage.setItem('FP2_BIO_CRED', bufToB64(cred.rawId));
    localStorage.setItem('FP2_BIO_KEY', res.bioKey);
    render();
    toast('Face ID activado en este dispositivo');
  } catch {
    toast('Cancelado o no disponible en este dispositivo', true);
  }
}

async function disableBiometrics() {
  localStorage.removeItem('FP2_BIO_CRED');
  localStorage.removeItem('FP2_BIO_KEY');
  await apiCall('POST', { action: 'disable_bio' });
  render();
  toast('Face ID desactivado');
}

async function unlockWithBiometrics() {
  const credB64 = localStorage.getItem('FP2_BIO_CRED');
  const bioKey = localStorage.getItem('FP2_BIO_KEY');
  const errEl = document.getElementById('pinError');
  if (!credB64 || !bioKey) return;
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [{ id: b64ToBuf(credB64), type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    const res = await apiCall('POST', { action: 'verify_bio', bioKey });
    if (res.ok && res.token) {
      sessionToken = res.token;
      sessionStorage.setItem('FP2_TOKEN', res.token);
      errEl.classList.add('hidden');
      document.getElementById('lockScreen').classList.add('hidden');
      document.getElementById('lockScreen').classList.remove('flex');
      loadCloudDB();
    } else {
      errEl.innerText = res.error || 'Usa tu PIN para entrar.';
      errEl.classList.remove('hidden');
    }
  } catch {
    errEl.innerText = 'Face ID cancelado. Intenta de nuevo o usa tu PIN.';
    errEl.classList.remove('hidden');
  }
}

// ==================== MODAL MOVIMIENTO & ACCIONES ====================
function openMoreDrawer() { const d = document.getElementById('moreDrawer'); d.classList.remove('hidden'); d.classList.add('flex'); }
function closeModal(id) { const el = document.getElementById(id); el.classList.add('hidden'); el.classList.remove('flex'); }
function addQuickAmt(v) { const i = document.getElementById('mAmount'); i.value = (parseFloat(i.value) || 0) + v; }

function openMovModal(type) {
  const m = document.getElementById('movModal'); m.classList.remove('hidden'); m.classList.add('flex');
  document.getElementById('mDate').value = hoy();
  document.getElementById('mAcct').value = db.cuentas[0] ? db.cuentas[0].id : '';
  document.getElementById('mDest').innerHTML = db.cuentas.map(c => `<option value="${c.id}">${c.nombre} (${fmt(c.saldo)})</option>`).join('');
  setMovType(type);
  renderMovChips();
}

function setMovType(type) {
  document.getElementById('mType').value = type;
  document.getElementById('mDestWrap').classList.toggle('hidden', type !== 'transferencia');
  document.getElementById('mCatWrap').classList.toggle('hidden', type === 'transferencia');
  ['gasto', 'ingreso', 'transferencia', 'reembolso', 'pago_deuda', 'ahorro'].forEach(t => {
    const b = document.getElementById('mt-' + t);
    b.className = t === type ? 'tap py-2 rounded-xl font-bold bg-vio text-[#090D14]' : 'tap py-2 rounded-xl font-bold bg-[#151E2B] text-muted border border-[#263244]';
  });
}

function renderMovChips() {
  const curCat = document.getElementById('mCat').value, curAcct = String(document.getElementById('mAcct').value);
  document.getElementById('mCatGrid').innerHTML = CATS.map(c => `<button type="button" onclick="document.getElementById('mCat').value='${c.n}';renderMovChips()" class="tap p-2 rounded-xl border flex flex-col items-center gap-1 ${curCat === c.n ? 'bg-[#9B8AFB]/20 border-[#9B8AFB] text-white' : 'bg-[#151E2B] border-[#263244] text-muted'}"><i class="fa-solid ${c.i}"></i><span>${c.n}</span></button>`).join('');
  document.getElementById('mAcctRow').innerHTML = db.cuentas.map(c => `<button type="button" onclick="document.getElementById('mAcct').value=${c.id};renderMovChips()" class="tap shrink-0 px-3 py-2 rounded-xl border text-left ${String(c.id) === curAcct ? 'bg-[#9B8AFB]/20 border-[#9B8AFB] text-white' : 'bg-[#151E2B] border-[#263244] text-muted'}"><span class="block text-[11px] font-bold">${c.nombre}</span><span class="block text-[10px]">${fmt(c.saldo)}</span></button>`).join('');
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

function quickNLP() {
  const txt = document.getElementById('nlpInput').value.trim();
  if (!txt) return;
  navigate('quack');
  document.getElementById('aiPrompt').value = txt;
  askQuack();
}

function addBudget() { const c = prompt('Categoría:', 'Comida'), l = parseFloat(prompt('Límite mensual:', '2000')); if (c && l > 0) { db.presupuestos.push({ id: Date.now(), categoria: c, limite: l }); render(); saveDB(); } }
function moveFE() { const v = parseFloat(prompt('Abonar (+) o retirar (-) del Fondo de Emergencia:', '500')); if (!isNaN(v)) { db.fondoEmergencia.saldo = Math.max(0, db.fondoEmergencia.saldo + v); render(); saveDB(); } }
function addGoal() { const n = prompt('Nombre de la meta:'), o = parseFloat(prompt('Objetivo ($):', '10000')), a = parseFloat(prompt('Aporte por periodo ($):', '1000')); if (n && o > 0) { db.metas.push({ id: Date.now(), nombre: n, objetivo: o, ahorrado: 0, aporte: a || 500 }); render(); saveDB(); } }
function moveGoal(id, fijo) { const m = db.metas.find(x => x.id === id); const v = fijo !== null ? fijo : parseFloat(prompt('Monto (+/-):', m.aporte)); if (!isNaN(v)) { m.ahorrado = Math.max(0, Math.min(m.objetivo, m.ahorrado + v)); render(); saveDB(); } }
function addBucket() { const n = prompt('Nombre del apartado:'); if (n) { db.apartados.push({ id: Date.now(), nombre: n, saldo: parseFloat(prompt('Saldo inicial:', '0')) || 0, meta: 0 }); render(); saveDB(); } }
function moveBucket(id) { const a = db.apartados.find(x => x.id === id); const v = parseFloat(prompt(`Mover dinero en ${a.nombre} (+/-):`, '300')); if (!isNaN(v)) { a.saldo = Math.max(0, a.saldo + v); render(); saveDB(); } }
function addAccount() { const n = prompt('Nombre cuenta:'), t = prompt('Tipo (debito/credito/efectivo/ahorro):', 'debito'), s = parseFloat(prompt('Saldo:', '0')) || 0; if (n) { db.cuentas.push({ id: Date.now(), nombre: n, tipo: t, saldo: s }); render(); saveDB(); } }
function editAccount(id) { const c = db.cuentas.find(x => x.id === id); const v = prompt(`Nuevo saldo para ${c.nombre}:`, c.saldo); if (v !== null && !isNaN(parseFloat(v))) { c.saldo = parseFloat(v); render(); saveDB(); } }
function addDebt() { const a = prompt('Acreedor:'), s = parseFloat(prompt('Saldo pendiente:', '3000')) || 0, t = parseFloat(prompt('Tasa anual %:', '0')) || 0, p = parseFloat(prompt('Pago mínimo:', '500')) || 100; if (a) { db.deudas.push({ id: Date.now(), acreedor: a, original: s, saldoPendiente: s, tasa: t, pagoMinimo: p, vencimiento: 'Día 15' }); render(); saveDB(); } }
function payDebt(id) { const d = db.deudas.find(x => x.id === id); const v = parseFloat(prompt(`Pago a ${d.acreedor}:`, d.pagoMinimo)); if (!isNaN(v)) { d.saldoPendiente = Math.max(0, d.saldoPendiente - v); render(); saveDB(); } }
function addCalEvent() { const t = prompt('Concepto:'), f = prompt('Fecha:', 'Día 30'), m = parseFloat(prompt('Monto ($):', '0')) || 0; if (t) { db.calendario.push({ id: Date.now(), fecha: f, titulo: t, tipo: 'recordatorio', monto: m, pagado: false }); render(); saveDB(); } }
function toggleCal(id) { const e = db.calendario.find(x => x.id === id); if (e) { e.pagado = !e.pagado; render(); saveDB(); } }
function addCarLog() { const v = db.herramientas.vehiculo, tipo = prompt('Tipo (Gasolina/Servicio/Reparación):', 'Gasolina'), km = parseFloat(prompt('Kilometraje actual:', v.km)) || v.km, costo = parseFloat(prompt('Costo ($):', '200')) || 0, nota = prompt('Nota:', '') || ''; v.km = Math.max(v.km, km); v.registros.unshift({ id: Date.now(), fecha: hoy(), tipo, km, costo, nota }); render(); saveDB(); }
function addTask() { const t = prompt('Nueva tarea:'); if (t) { db.herramientas.miVida.tareas.unshift({ id: Date.now(), texto: t, hecha: false }); render(); saveDB(); } }
function toggleTask(id) { const t = db.herramientas.miVida.tareas.find(x => x.id === id); if (t) { t.hecha = !t.hecha; render(); saveDB(); } }
function addShopItem() { const i = prompt('Artículo:'), p = parseFloat(prompt('Precio estimado:', '100')) || 0; if (i) { db.herramientas.compras.unshift({ id: Date.now(), item: i, precio: p, listo: false }); render(); saveDB(); } }
function toggleShop(id) { const c = db.herramientas.compras.find(x => x.id === id); if (c) { c.listo = !c.listo; render(); saveDB(); } }
function addSub() { const n = prompt('Suscripción:'), m = parseFloat(prompt('Monto ($):', '200')) || 0; if (n) { db.suscripciones.push({ id: Date.now(), nombre: n, monto: m, frecuencia: 'mensual', proximaFecha: 'Día 15', activa: true }); render(); saveDB(); } }
function calcTools() {
  const p = parseFloat(document.getElementById('cP')?.value) || 0, d = parseFloat(document.getElementById('cD')?.value) || 0;
  if (document.getElementById('cResD')) document.getElementById('cResD').innerText = `Final: ${fmt(p - (p * d / 100))} (Ahorras ${fmt(p * d / 100)})`;
  const iva = parseFloat(document.getElementById('cIva')?.value) || 0;
  if (document.getElementById('cResIva')) document.getElementById('cResIva').innerText = `Total con IVA: ${fmt(iva * 1.16)}`;
  const pr = parseFloat(document.getElementById('cProp')?.value) || 0;
  if (document.getElementById('cResProp')) document.getElementById('cResProp').innerText = `10%: ${fmt(pr * 0.1)} | 15%: ${fmt(pr * 0.15)}`;
}
function exportBackup() { const a = document.createElement('a'); a.href = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(db, null, 2)); a.download = 'finanzas_pro_2_backup.json'; a.click(); }

// ==================== EVENTOS, PWA Y RECONEXIÓN ====================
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

window.addEventListener('offline', () => {
  updateSyncBadge('offline');
  toast('Modo offline: tus cambios se guardarán localmente', true);
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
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
