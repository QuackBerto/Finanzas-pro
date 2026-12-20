// ==================== FINANZAS PRO 5.0 — MOTOR CONTABLE, SALUD FINANCIERA Y ONBOARDING ====================
// Aritmética monetaria precisa en centavos enteros (sin errores de redondeo flotante).

const CURRENCY_MAP = {
  MXN: { code: 'MXN', symbol: '$', locale: 'es-MX', label: 'Peso Mexicano (MXN)' },
  USD: { code: 'USD', symbol: 'US$', locale: 'en-US', label: 'Dólar (USD)' },
  EUR: { code: 'EUR', symbol: '€', locale: 'es-ES', label: 'Euro (EUR)' }
};

const DEFAULT_CATEGORIES = [
  { id: 'cat_alim', nombre: 'Alimentación', icono: 'fa-utensils', tipo: 'gasto', subcategorias: ['Despensa', 'Comida fuera', 'Café y snacks'] },
  { id: 'cat_trans', nombre: 'Transporte', icono: 'fa-bus', tipo: 'gasto', subcategorias: ['Transporte público', 'Uber / DiDi', 'Mantenimiento'] },
  { id: 'cat_gas', nombre: 'Gasolina', icono: 'fa-gas-pump', tipo: 'gasto', subcategorias: ['Magna', 'Premium'] },
  { id: 'cat_comp', nombre: 'Compras', icono: 'fa-bag-shopping', tipo: 'gasto', subcategorias: ['Hogar', 'Ropa', 'Tecnología'] },
  { id: 'cat_sal', nombre: 'Salud', icono: 'fa-heart-pulse', tipo: 'gasto', subcategorias: ['Farmacia', 'Consulta', 'Gimnasio'] },
  { id: 'cat_serv', nombre: 'Servicios', icono: 'fa-bolt', tipo: 'gasto', subcategorias: ['Luz (CFE)', 'Internet', 'Teléfono', 'Agua', 'Renta'] },
  { id: 'cat_entr', nombre: 'Entretenimiento', icono: 'fa-gamepad', tipo: 'gasto', subcategorias: ['Cine', 'Videojuegos', 'Salidas'] },
  { id: 'cat_subs', nombre: 'Suscripciones', icono: 'fa-repeat', tipo: 'gasto', subcategorias: ['Streaming', 'Música', 'Gaming', 'Nube'] },
  { id: 'cat_edu', nombre: 'Educación', icono: 'fa-graduation-cap', tipo: 'gasto', subcategorias: ['Colegiatura', 'Cursos', 'Libros'] },
  { id: 'cat_gust', nombre: 'Gustos personales', icono: 'fa-mug-hot', tipo: 'gasto', subcategorias: ['Antojos', 'Regalos', 'Hobbies'] },
  { id: 'cat_nom', nombre: 'Nómina / Ingresos', icono: 'fa-money-bill-wave', tipo: 'ingreso', subcategorias: ['Quincena', 'Bono', 'Venta', 'Reembolso'] },
  { id: 'cat_rend', nombre: 'Rendimientos', icono: 'fa-seedling', tipo: 'ingreso', subcategorias: ['Intereses Cajita/SOFIPO', 'CETES', 'Cashback'] },
  { id: 'cat_otro', nombre: 'Otros', icono: 'fa-shapes', tipo: 'ambos', subcategorias: ['Varios'] }
];

const AUTO_CAT_RULES = [
  { cat: 'Gasolina', re: /\b(gasolina|pemex|bp|shell|mobil|g500|magna|premium|combustible)\b/i },
  { cat: 'Alimentación', re: /\b(comida|taco|tacos|desayuno|cena|almuerzo|cafe|café|starbucks|oxxo|seven|despensa|super|walmart|aurrera|soriana|chedraui|costco|sams|rappi|uber eats|didi food|pizza|pollo|pan|fruta|yogurt|mercado|tortillas|agua|fonda|restaurante)\b/i },
  { cat: 'Transporte', re: /\b(uber|didi|metro|metrobus|pasaje|camion|moto|motoneta|aceite|llanta|taller|estacionamiento|caseta|tag)\b/i },
  { cat: 'Suscripciones', re: /\b(spotify|netflix|youtube|disney|hbo|max|prime|icloud|ps plus|playstation|nintendo|xbox|chatgpt|gemini|crunchyroll)\b/i },
  { cat: 'Servicios', re: /\b(luz|cfe|internet|telmex|totalplay|izzi|megacable|telcel|att|movistar|baits|telefono|teléfono|renta|gas)\b/i },
  { cat: 'Compras', re: /\b(amazon|mercado libre|mercadolibre|liverpool|coppel|shein|temu|ropa|tenis|zapatos|audifonos|ferreteria|home depot)\b/i },
  { cat: 'Salud', re: /\b(farmacia|doctor|medico|dentista|medicina|consulta|laboratorio|gym|gimnasio|proteina|vitaminas|similares|guadalajara|san pablo)\b/i },
  { cat: 'Entretenimiento', re: /\b(cine|cinepolis|cinemex|bar|salida|concierto|boletos|steam|eshop|psn|juego)\b/i },
  { cat: 'Educación', re: /\b(colegiatura|universidad|ucad|curso|udemy|libro|escuela|inscripcion)\b/i },
  { cat: 'Nómina / Ingresos', re: /\b(nomina|nómina|quincena|sueldo|salario|aguinaldo|bono|venta)\b/i }
];

const ACCOUNT_TYPES = {
  efectivo: { label: 'Efectivo', icon: 'fa-money-bill-1', isDebt: false },
  banco: { label: 'Cuenta bancaria', icon: 'fa-building-columns', isDebt: false },
  nomina: { label: 'Cuenta de nómina', icon: 'fa-briefcase', isDebt: false },
  debito: { label: 'Tarjeta de débito', icon: 'fa-credit-card', isDebt: false },
  ahorro: { label: 'Cuenta de ahorro', icon: 'fa-piggy-bank', isDebt: false },
  credito: { label: 'Tarjeta de crédito', icon: 'fa-credit-card', isDebt: true }
};

const DEBT_TYPES = {
  tarjeta: 'Tarjeta de crédito',
  prestamo: 'Préstamo personal',
  universitaria: 'Deuda universitaria',
  msi: 'Meses sin intereses (MSI)',
  personal: 'Deuda personal'
};

// -------------------- UTILIDADES MONETARIAS PRECISAS --------------------
function toCents(val) {
  if (typeof val === 'string') val = val.replace(/[^0-9.\-]/g, '');
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function fromCents(cents) {
  return Math.round(Number(cents) || 0) / 100;
}

function getCurrencyCode() {
  return (window.db && db.config && CURRENCY_MAP[db.config.moneda]) ? db.config.moneda : 'MXN';
}

function fmtCents(cents, showDecimals = true) {
  const code = getCurrencyCode();
  const val = fromCents(cents);
  try {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0
    }).format(val);
  } catch {
    return '$' + val.toFixed(showDecimals ? 2 : 0);
  }
}

function fmt(val, showDecimals = true) {
  return fmtCents(toCents(val), showDecimals);
}

function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function mesActualStr() { return hoy().slice(0, 7); }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function uid() { return Date.now() + Math.floor(Math.random() * 10000); }

function parseDiaNum(str) {
  const m = String(str || '').match(/\d{1,2}/);
  return m ? Math.min(31, Math.max(1, parseInt(m[0], 10))) : 15;
}

function nextDateForDay(dayNum) {
  const now = new Date();
  let y = now.getFullYear(), m = now.getMonth();
  const last = new Date(y, m + 1, 0).getDate();
  const d = Math.min(Math.max(1, parseInt(dayNum, 10) || 15), last);
  if (d < now.getDate()) { m += 1; if (m > 11) { m = 0; y += 1; } }
  const last2 = new Date(y, m + 1, 0).getDate();
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(Math.min(d, last2)).padStart(2, '0')}`;
}

function advanceDateByFrequency(dateStr, freq) {
  const d = new Date((dateStr || hoy()) + 'T12:00:00');
  if (freq === 'semanal') d.setDate(d.getDate() + 7);
  else if (freq === 'quincenal') d.setDate(d.getDate() + 15);
  else if (freq === 'bimestral') d.setMonth(d.getMonth() + 2);
  else if (freq === 'anual') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}

// -------------------- BASE DE DATOS Y MIGRACIÓN SEGURA (v2/v3/v4 -> v5) --------------------
function emptyDB() {
  return {
    version: 6,
    dbVersion: 1,
    _updatedAt: Date.now(),
    config: {
      moneda: 'MXN',
      tema: 'dark',
      onboardingCompleted: false,
      objetivoPrincipal: 'control',
      periodoPresupuesto: 'quincenal',
      frecuenciaPago: 'quincenal',
      ingresoQuincenalCents: toCents(8000),
      ingresoMensualCents: toCents(16000),
      fechasPago: '15,30',
      cuentaPrincipalId: 1,
      alertaPresupuestoPct: 80,
      diasRecordatorio: 3,
      umbralHormigaCents: toCents(150),
      autoLockMode: 'off',
      ahorroObjetivoCents: toCents(1600),
      gastosFijosPlanCents: toCents(2800),
      gastosVariablesPlanCents: toCents(3600),
      ultimaCuentaId: 1,
      ultimaCategoria: 'Alimentación',
      emailReporte: '',
      reporteFrecuencia: 'ambos', // 'ambos' | 'semanal' | 'prequincena' | 'off'
      gmailAutoConfirm: false,
      gmailBancosExtra: '',
      titularNombre: '',
      gmailDesdeTs: Date.now(),
      estiloContador: 'equilibrado', // 'relajado' | 'equilibrado' | 'estricto'
      ingresoExtraMensualCents: 0,
      fugasPrincipales: [],
      ultimoDiagnostico: null,
      telegramEnabled: false,
      telegramAlertDue: true,
      telegramAlertGmail: true,
      telegramAlertBudget: true,
      telegramAlertQuincena: true,
      modoLigero: true,
      ultimoCheckinFecha: ''
    },
    aiCache: {
      briefing: { text: '', model: '', updatedAt: 0 },
      rescue: null
    },
    categorias: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
    cuentas: [
      { id: 1, nombre: 'Nómina / Débito', tipo: 'nomina', saldoInicialCents: 0, saldoCents: 0, limiteCreditoCents: 0, tasaAnual: 0, capitalizacion: 'diaria', topeRendimientoCents: 0, aporteMensualPlanCents: 0, diaCorte: 15, diaPago: 5 },
      { id: 2, nombre: 'Efectivo', tipo: 'efectivo', saldoInicialCents: 0, saldoCents: 0, limiteCreditoCents: 0, tasaAnual: 0, capitalizacion: 'diaria', topeRendimientoCents: 0, aporteMensualPlanCents: 0 }
    ],
    movimientos: [],
    presupuestos: [
      { id: 1, categoria: 'Alimentación', limiteCents: toCents(2800), tipoGasto: 'variable' },
      { id: 2, categoria: 'Gasolina', limiteCents: toCents(1000), tipoGasto: 'variable' },
      { id: 3, categoria: 'Servicios', limiteCents: toCents(1200), tipoGasto: 'fijo' },
      { id: 4, categoria: 'Suscripciones', limiteCents: toCents(600), tipoGasto: 'fijo' }
    ],
    favoritos: [
      { id: 1, nombre: 'Gasolina', tipo: 'gasto', montoCents: toCents(150), categoria: 'Gasolina', subcategoria: '', cuentaId: 2, descripcion: 'Gasolina' },
      { id: 2, nombre: 'Comida', tipo: 'gasto', montoCents: toCents(80), categoria: 'Alimentación', subcategoria: 'Comida fuera', cuentaId: 2, descripcion: 'Comida del día' }
    ],
    metas: [],
    apartados: [],
    fondoEmergencia: { saldoInicialCents: 0, saldoCents: 0, mesesMeta: 3, aportaciones: [] },
    deudas: [],
    recurrentes: [],
    calendarioEventos: [],
    pendientesGmail: [],
    deletedMovIds: [],
    tombstones: {},
    cortesSaldo: [],
    historialCambios: []
  };
}

function mapLegacyCategory(cat) {
  const c = String(cat || '').trim();
  const map = { 'Comida': 'Alimentación', 'Ocio': 'Entretenimiento', 'Nómina': 'Nómina / Ingresos', 'Pagos': 'Servicios', 'Ajuste': 'Otros' };
  return map[c] || c || 'Otros';
}

function normalizeDB(raw) {
  const base = emptyDB();
  if (!raw || typeof raw !== 'object') return recalculateAll(base);

  if (raw.version === 4 || raw.version === 5 || raw.version === 6) {
    const d = { ...base, ...raw, version: 6 };
    d.config = { ...base.config, ...(raw.config || {}) };
    if (raw.version === 4 && typeof raw.config?.onboardingCompleted === 'undefined') {
      // Si ya tiene datos reales en v4, no interrumpirlo con onboarding obligatorio
      d.config.onboardingCompleted = (Array.isArray(raw.movimientos) && raw.movimientos.length > 0)
        || (Array.isArray(raw.cuentas) && raw.cuentas.some(c => Number(c.saldoCents || 0) !== 0));
    }
    d.aiCache = { ...base.aiCache, ...(raw.aiCache || {}) };
    if (!d.aiCache.briefing) d.aiCache.briefing = { text: '', model: '', updatedAt: 0 };
    if (!Array.isArray(d.categorias) || !d.categorias.length) d.categorias = base.categorias;
    if (!Array.isArray(d.cuentas) || !d.cuentas.length) d.cuentas = base.cuentas;
    if (!Array.isArray(d.movimientos)) d.movimientos = [];
    if (!Array.isArray(d.presupuestos)) d.presupuestos = [];
    if (!Array.isArray(d.favoritos)) d.favoritos = [];
    if (!Array.isArray(d.metas)) d.metas = [];
    if (!Array.isArray(d.apartados)) d.apartados = [];
    if (!Array.isArray(d.deudas)) d.deudas = [];
    if (!Array.isArray(d.recurrentes)) d.recurrentes = [];
    if (!Array.isArray(d.calendarioEventos)) d.calendarioEventos = [];
    if (!Array.isArray(d.pendientesGmail)) d.pendientesGmail = [];
    if (!Number.isInteger(d.dbVersion) || d.dbVersion < 1) d.dbVersion = 1;
    if (!Array.isArray(d.deletedMovIds)) d.deletedMovIds = [];
    if (!d.tombstones || typeof d.tombstones !== 'object') d.tombstones = {};
    d.deletedMovIds.forEach(id => { if (id && !d.tombstones[String(id)]) d.tombstones[String(id)] = d._updatedAt || Date.now(); });
    if (!Array.isArray(d.cortesSaldo)) d.cortesSaldo = [];
    if (!d.config.gmailDesdeTs) d.config.gmailDesdeTs = Date.now();
    if (!Array.isArray(d.historialCambios)) d.historialCambios = [];
    d.fondoEmergencia = { ...base.fondoEmergencia, ...(raw.fondoEmergencia || {}) };
    if (!Array.isArray(d.fondoEmergencia.aportaciones)) d.fondoEmergencia.aportaciones = [];
    // Asegura categoría Rendimientos sin sobrescribir personalizadas
    if (!d.categorias.some(c => c.nombre === 'Rendimientos')) {
      d.categorias.push({ id: 'cat_rend', nombre: 'Rendimientos', icono: 'fa-seedling', tipo: 'ingreso', subcategorias: ['Intereses Cajita/SOFIPO', 'CETES', 'Cashback'] });
    }
    // Normaliza campos nuevos en cuentas y metas conservando datos existentes
    d.cuentas = d.cuentas.map(c => ({
      tasaAnual: 0,
      capitalizacion: 'diaria',
      topeRendimientoCents: 0,
      aporteMensualPlanCents: 0,
      diaCorte: 15,
      diaPago: 5,
      ultimaConciliacion: '',
      ...c
    }));
    d.metas = d.metas.map(g => ({
      aportePlanCents: 0,
      frecuenciaPlan: 'quincenal',
      tasaAnual: 0,
      cuentaId: null,
      ...g
    }));
    d.deudas = d.deudas.map(x => ({
      modoPlazo: x.fechaLimite ? 'fecha' : 'plazo',
      plazoUnidad: 'meses',
      plazoCantidad: 0,
      frecuenciaPago: 'mensual',
      fechaInicio: x.fechaInicio || hoy(),
      fechaLimite: x.fechaLimite || '',
      ...x
    }));
    return recalculateAll(d);
  }

  // Migración segura desde v2/v3
  const d = emptyDB();
  const rc = raw.config || {};
  const ingBase = toCents(rc.ingresoBase || 8000);
  d.config.frecuenciaPago = rc.frecuencia || 'quincenal';
  d.config.periodoPresupuesto = rc.frecuencia === 'mensual' ? 'mensual' : 'quincenal';
  d.config.ingresoQuincenalCents = rc.frecuencia === 'mensual' ? Math.round(ingBase / 2) : ingBase;
  d.config.ingresoMensualCents = rc.frecuencia === 'mensual' ? ingBase : ingBase * 2;
  d.config.fechasPago = String(rc.diaPago || '15,30');
  d.config.cuentaPrincipalId = Number(rc.cuentaPrincipalId || rc.cuentaNominaId || 1);
  d.config.moneda = CURRENCY_MAP[rc.moneda] ? rc.moneda : 'MXN';
  d.config.onboardingCompleted = (Array.isArray(raw.movimientos) && raw.movimientos.length > 0);

  if (Array.isArray(raw.cuentas) && raw.cuentas.length) {
    d.cuentas = raw.cuentas.map((c, idx) => ({
      id: Number(c.id) || (idx + 1),
      nombre: c.nombre || 'Cuenta ' + (idx + 1),
      tipo: ACCOUNT_TYPES[c.tipo] ? c.tipo : 'debito',
      saldoInicialCents: toCents(c.saldo || 0),
      saldoCents: toCents(c.saldo || 0),
      limiteCreditoCents: toCents(c.limiteCredito || 0),
      diaCorte: c.diaCorte || 15,
      diaPago: c.diaPago || 5
    }));
  }

  if (Array.isArray(raw.movimientos)) {
    d.movimientos = raw.movimientos.map(m => ({
      id: Number(m.id) || uid(),
      fecha: m.fecha || hoy(),
      tipo: m.tipo === 'reembolso' ? 'ingreso' : (m.tipo || 'gasto'),
      montoCents: toCents(m.monto || 0),
      categoria: mapLegacyCategory(m.categoria),
      subcategoria: m.subcategoria || '',
      descripcion: m.descripcion || mapLegacyCategory(m.categoria),
      cuentaId: Number(m.cuentaId) || d.cuentas[0].id,
      cuentaDestinoId: m.cuentaDestinoId ? Number(m.cuentaDestinoId) : null,
      deudaId: m.deudaId ? Number(m.deudaId) : null,
      nota: m.etiqueta || m.nota || ''
    })).filter(m => m.montoCents > 0);
  }

  const targetSaldos = {};
  d.cuentas.forEach(c => { targetSaldos[c.id] = c.saldoInicialCents; c.saldoInicialCents = 0; });
  recalculateAccountBalancesOnly(d);
  d.cuentas.forEach(c => { c.saldoInicialCents = (targetSaldos[c.id] || 0) - c.saldoCents; });

  if (Array.isArray(raw.presupuestos) && raw.presupuestos.length) {
    d.presupuestos = raw.presupuestos.map(p => ({
      id: Number(p.id) || uid(),
      categoria: mapLegacyCategory(p.categoria),
      limiteCents: toCents(p.limite || 0),
      tipoGasto: ['Servicios', 'Suscripciones'].includes(mapLegacyCategory(p.categoria)) ? 'fijo' : 'variable'
    }));
  }
  if (Array.isArray(raw.metas)) {
    d.metas = raw.metas.map(m => ({
      id: Number(m.id) || uid(), nombre: m.nombre || 'Meta de ahorro', descripcion: m.descripcion || '',
      tipoObjetivo: 'Ahorro libre', objetivoCents: toCents(m.objetivo || 0),
      saldoInicialCents: toCents(m.ahorrado || 0), acumuladoCents: toCents(m.ahorrado || 0),
      fechaCreacion: m.fechaCreacion || hoy(), fechaLimite: m.fechaLimite || '', aportaciones: []
    }));
  }
  if (Array.isArray(raw.apartados)) {
    d.apartados = raw.apartados.map(a => ({
      id: Number(a.id) || uid(), nombre: a.nombre || 'Apartado',
      saldoInicialCents: toCents(a.saldo || 0), saldoCents: toCents(a.saldo || 0),
      objetivoCents: toCents(a.meta || 0), aportaciones: []
    }));
  }
  if (raw.fondoEmergencia) {
    d.fondoEmergencia = {
      saldoInicialCents: toCents(raw.fondoEmergencia.saldo || 0),
      saldoCents: toCents(raw.fondoEmergencia.saldo || 0),
      mesesMeta: Number(raw.fondoEmergencia.mesesMeta || 3), aportaciones: []
    };
  }
  if (Array.isArray(raw.deudas)) {
    raw.deudas.forEach(x => {
      d.deudas.push({
        id: Number(x.id) || uid(), nombre: x.acreedor || 'Deuda', tipo: 'prestamo',
        originalCents: toCents(x.original || x.saldoPendiente || 0),
        saldoBaseCents: toCents(x.saldoPendiente || 0), saldoPendienteCents: toCents(x.saldoPendiente || 0),
        tasaAnual: Number(x.tasa || 0), pagoMinimoCents: toCents(x.pagoMinimo || 0),
        diaLimite: parseDiaNum(x.vencimiento), proximoPago: nextDateForDay(parseDiaNum(x.vencimiento)), abonos: []
      });
    });
  }
  if (Array.isArray(raw.suscripciones)) {
    raw.suscripciones.forEach(s => {
      d.recurrentes.push({
        id: Number(s.id) || uid(), nombre: s.nombre || 'Suscripción', tipo: 'gasto',
        montoCents: toCents(s.monto || 0), frecuencia: s.frecuencia || 'mensual',
        cuentaId: d.cuentas[0].id, categoria: 'Suscripciones',
        proximaFecha: nextDateForDay(parseDiaNum(s.proximaFecha)), ultimoPagoMes: '', activo: s.activa !== false
      });
    });
  }
  if (Array.isArray(raw.pagos)) {
    raw.pagos.forEach(p => {
      if (p.tipo === 'deuda') {
        d.deudas.push({
          id: Number(p.id) || uid(), nombre: p.nombre || 'Deuda', tipo: 'prestamo',
          originalCents: toCents(p.original || p.saldoPendiente || 0),
          saldoBaseCents: toCents(p.saldoPendiente || 0), saldoPendienteCents: toCents(p.saldoPendiente || 0),
          tasaAnual: Number(p.tasa || 0), pagoMinimoCents: toCents(p.monto || 0),
          diaLimite: p.dia || 15, proximoPago: nextDateForDay(p.dia || 15), abonos: []
        });
      } else {
        d.recurrentes.push({
          id: Number(p.id) || uid(), nombre: p.nombre || 'Pago programado', tipo: 'gasto',
          montoCents: toCents(p.monto || 0), frecuencia: p.frecuencia || 'mensual',
          cuentaId: d.cuentas[0].id, categoria: p.tipo === 'sub' ? 'Suscripciones' : 'Servicios',
          proximaFecha: nextDateForDay(p.dia || 15), ultimoPagoMes: p.pagadoMes || '', activo: p.activa !== false
        });
      }
    });
  }

  logChange(d, 'Migración', 'Datos migrados de forma segura a Finanzas Pro 5.0');
  return recalculateAll(d);
}

// -------------------- REGLAS CONTABLES DETERMINISTAS --------------------
function recalculateAccountBalancesOnly(d) {
  const acctMap = {};
  d.cuentas.forEach(c => {
    c.saldoCents = Number(c.saldoInicialCents || 0);
    acctMap[c.id] = c;
  });

  // Orden cronológico determinista: independiente del orden de almacenamiento
  const ordered = [...(d.movimientos || [])].sort((a, b) => {
    const fc = String(a.fecha || '').localeCompare(String(b.fecha || ''));
    return fc !== 0 ? fc : Number(a.id || 0) - Number(b.id || 0);
  });

  ordered.forEach(m => {
    const amt = Math.max(0, Number(m.montoCents || 0));
    const src = acctMap[m.cuentaId];
    const dst = m.cuentaDestinoId ? acctMap[m.cuentaDestinoId] : null;
    if (!src || amt === 0) return;
    const srcIsCredit = src.tipo === 'credito';

    if (m.tipo === 'gasto') {
      src.saldoCents += srcIsCredit ? amt : -amt;
    } else if (m.tipo === 'ingreso' || m.tipo === 'reembolso') {
      src.saldoCents += srcIsCredit ? -amt : amt;
    } else if (m.tipo === 'transferencia') {
      src.saldoCents += srcIsCredit ? amt : -amt;
      if (dst && dst.id !== src.id) dst.saldoCents += dst.tipo === 'credito' ? -amt : amt;
    } else if (m.tipo === 'pago_tarjeta') {
      src.saldoCents += srcIsCredit ? amt : -amt;
      // Sin tope artificial en 0: excedentes de pago quedan como saldo a favor (negativo en TC)
      if (dst && dst.id !== src.id) dst.saldoCents -= amt;
    } else if (m.tipo === 'pago_deuda') {
      src.saldoCents += srcIsCredit ? amt : -amt;
    } else if (m.tipo === 'ajuste') {
      src.saldoCents += (m.direccion === 'negativo' ? -1 : 1) * amt;
    }
  });
}

function recalculateAll(d) {
  recalculateAccountBalancesOnly(d);
  d.deudas.forEach(debt => {
    const abonosDirectos = (debt.abonos || []).reduce((a, b) => a + Number(b.montoCents || 0), 0);
    debt.saldoPendienteCents = Math.max(0, Number(debt.saldoBaseCents || debt.originalCents || 0) - abonosDirectos);
  });
  d.metas.forEach(g => {
    const sum = (g.aportaciones || []).reduce((a, b) => a + Number(b.montoCents || 0), 0);
    g.acumuladoCents = Math.max(0, Number(g.saldoInicialCents || 0) + sum);
  });
  d.apartados.forEach(a => {
    const sum = (a.aportaciones || []).reduce((acc, b) => acc + Number(b.montoCents || 0), 0);
    a.saldoCents = Math.max(0, Number(a.saldoInicialCents || 0) + sum);
  });
  const feSum = (d.fondoEmergencia.aportaciones || []).reduce((acc, b) => acc + Number(b.montoCents || 0), 0);
  d.fondoEmergencia.saldoCents = Math.max(0, Number(d.fondoEmergencia.saldoInicialCents || 0) + feSum);
  return d;
}

function logChange(d, accion, detalle) {
  if (!Array.isArray(d.historialCambios)) d.historialCambios = [];
  d.historialCambios.unshift({
    id: uid(),
    fechaHora: new Date().toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }),
    accion,
    detalle
  });
  if (d.historialCambios.length > 50) d.historialCambios.length = 50;
}

// -------------------- FUSIÓN SEGURA MULTI-DISPOSITIVO (EVITA SOBRESCRIBIR TELEGRAM/IPHONE/PC) --------------------
function trackDeletedMovIds(d, ids) {
  if (!d.tombstones || typeof d.tombstones !== 'object') d.tombstones = {};
  if (!Array.isArray(d.deletedMovIds)) d.deletedMovIds = [];
  const nowTs = Date.now();
  (ids || []).forEach(id => {
    const k = String(id || '').trim();
    if (!k) return;
    d.tombstones[k] = nowTs;
    const n = Number(id);
    if (n && !d.deletedMovIds.includes(n)) d.deletedMovIds.unshift(n);
  });
}

function mergeDatabases(localRaw, cloudRaw) {
  const loc = normalizeDB(localRaw);
  if (!cloudRaw || typeof cloudRaw !== 'object') return loc;
  const cld = normalizeDB(cloudRaw);

  const locTs = Number(loc._updatedAt || 0);
  const cldTs = Number(cld._updatedAt || 0);
  // Base estructural: el más reciente gana en configuración, metas, presupuestos, deudas y cuentas
  const base = JSON.parse(JSON.stringify(cldTs >= locTs ? cld : loc));
  const other = cldTs >= locTs ? loc : cld;

  // 1. Unión persistente de tombstones (un movimiento eliminado nunca resucita al sincronizar)
  const tomb = { ...(cld.tombstones || {}), ...(loc.tombstones || {}) };
  (loc.deletedMovIds || []).forEach(id => { if (id && !tomb[String(id)]) tomb[String(id)] = locTs || Date.now(); });
  (cld.deletedMovIds || []).forEach(id => { if (id && !tomb[String(id)]) tomb[String(id)] = cldTs || Date.now(); });
  base.tombstones = tomb;
  base.deletedMovIds = Object.keys(tomb).map(Number).filter(Boolean);

  // 2. Fusión de movimientos por ID (conserva lo registrado en Telegram, iPhone, Gmail y PC)
  const movMap = new Map();
  (base.movimientos || []).forEach(m => {
    if (!tomb[String(m.id)]) movMap.set(String(m.id), m);
  });
  (other.movimientos || []).forEach(m => {
    const k = String(m.id);
    if (!tomb[k] && !movMap.has(k)) {
      movMap.set(k, m);
    }
  });
  base.movimientos = Array.from(movMap.values()).sort((a, b) => {
    const fc = String(b.fecha || '').localeCompare(String(a.fecha || ''));
    return fc !== 0 ? fc : Number(b.id || 0) - Number(a.id || 0);
  });

  // 3. Fusión de cuentas faltantes (si se creó una cuenta en otro dispositivo)
  const acctIds = new Set((base.cuentas || []).map(c => Number(c.id)));
  (other.cuentas || []).forEach(c => {
    if (!acctIds.has(Number(c.id))) {
      base.cuentas.push(c);
      acctIds.add(Number(c.id));
    }
  });

  // 4. Fusión de pendientes de Gmail (solo los no confirmados ni borrados)
  const pendMap = new Map();
  (cld.pendientesGmail || []).forEach(p => pendMap.set(String(p.gmailMsgId || p.id), p));
  if (locTs > cldTs) {
    // Si local es más reciente, respeta los descartes locales pero añade los más nuevos de la nube
    const locKeys = new Set((loc.pendientesGmail || []).map(p => String(p.gmailMsgId || p.id)));
    base.pendientesGmail = [...(loc.pendientesGmail || [])];
    (cld.pendientesGmail || []).forEach(p => {
      const k = String(p.gmailMsgId || p.id);
      if (!locKeys.has(k) && Number(p.id || 0) > locTs) base.pendientesGmail.unshift(p);
    });
  } else {
    base.pendientesGmail = Array.from(pendMap.values());
  }

  base.dbVersion = Math.max(Number(loc.dbVersion || 1), Number(cld.dbVersion || 1));
  base._updatedAt = Math.max(locTs, cldTs);
  return recalculateAll(base);
}

function findDuplicateMovements(d) {
  const seen = new Map();
  const dups = [];
  (d.movimientos || []).forEach(m => {
    if (m.tipo === 'ajuste') return;
    const key = `${m.fecha}|${m.tipo}|${m.cuentaId}|${Math.round(Number(m.montoCents || 0) / 50)}`;
    if (seen.has(key)) {
      const first = seen.get(key);
      // Evita marcar si son descripciones muy diferentes del mismo monto en el mismo día (ej. dos viajes de $50),
      // pero sí marca si la descripción coincide o uno vino de gmail/telegram
      const sameDesc = String(first.descripcion || '').toLowerCase().trim() === String(m.descripcion || '').toLowerCase().trim();
      const autoSource = String(first.nota || '').match(/gmail|telegram|atajo/i) || String(m.nota || '').match(/gmail|telegram|atajo/i);
      if (sameDesc || autoSource) {
        dups.push({ keep: first, dup: m });
      }
    } else {
      seen.set(key, m);
    }
  });
  return dups;
}

// -------------------- PERIODOS Y MÉTRICAS --------------------
function getPeriodRange(mode = 'quincenal', refDate = new Date()) {
  const y = refDate.getFullYear(), m = refDate.getMonth(), day = refDate.getDate();
  const lastDay = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');

  if (mode === 'semanal') {
    const dow = refDate.getDay();
    const diffMon = dow === 0 ? -6 : 1 - dow;
    const mon = new Date(y, m, day + diffMon);
    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    const fmtD = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const todayMid = new Date(y, m, day);
    const daysLeft = Math.max(1, Math.round((sun - todayMid) / 86400000) + 1);
    return {
      start: fmtD(mon), end: fmtD(sun),
      label: `Semana (${mon.getDate()}–${sun.getDate()} ${sun.toLocaleDateString('es-MX', { month: 'short' })})`,
      daysLeft, totalDays: 7
    };
  }
  if (mode === 'mensual') {
    return {
      start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
      label: refDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }),
      daysLeft: Math.max(1, lastDay - day + 1), totalDays: lastDay
    };
  }
  if (day <= 15) {
    return {
      start: `${y}-${mm}-01`, end: `${y}-${mm}-15`,
      label: `1ra quincena de ${refDate.toLocaleDateString('es-MX', { month: 'short' })}`,
      daysLeft: Math.max(1, 15 - day + 1), totalDays: 15
    };
  }
  return {
    start: `${y}-${mm}-16`, end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
    label: `2da quincena de ${refDate.toLocaleDateString('es-MX', { month: 'short' })}`,
    daysLeft: Math.max(1, lastDay - day + 1), totalDays: lastDay - 15
  };
}

function getPreviousPeriodRange(mode = 'quincenal') {
  const now = new Date();
  if (mode === 'semanal') return getPeriodRange('semanal', new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7));
  if (mode === 'mensual') return getPeriodRange('mensual', new Date(now.getFullYear(), now.getMonth() - 1, 15));
  if (now.getDate() > 15) return getPeriodRange('quincenal', new Date(now.getFullYear(), now.getMonth(), 5));
  return getPeriodRange('quincenal', new Date(now.getFullYear(), now.getMonth() - 1, 20));
}

function getDaysUntilNextPay(d) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), day = now.getDate();
  const last = new Date(y, m + 1, 0).getDate();
  let payDays = String(d.config.fechasPago || '15,30')
    .split(/[^0-9]+/).map(n => parseInt(n, 10)).filter(n => n >= 1 && n <= 31).sort((a, b) => a - b);
  if (!payDays.length) payDays = d.config.frecuenciaPago === 'mensual' ? [1] : [15, last];

  const nextInMonth = payDays.find(pd => Math.min(pd, last) > day);
  if (nextInMonth) {
    const target = Math.min(nextInMonth, last);
    return { dias: Math.max(1, target - day), fechaTexto: `día ${target}` };
  }
  const nextMonthLast = new Date(y, m + 2, 0).getDate();
  const target = Math.min(payDays[0], nextMonthLast);
  const diff = Math.max(1, Math.ceil((new Date(y, m + 1, target) - new Date(y, m, day)) / 86400000));
  return { dias: diff, fechaTexto: `día ${target} del próx. mes` };
}

function isInRange(dateStr, range) { return dateStr >= range.start && dateStr <= range.end; }

function getFinancialSummary(d, periodMode = null) {
  const mode = periodMode || d.config.periodoPresupuesto || 'quincenal';
  const range = getPeriodRange(mode);
  const prevRange = getPreviousPeriodRange(mode);
  const mesRange = getPeriodRange('mensual');

  const efectivoCents = d.cuentas.filter(c => c.tipo === 'efectivo').reduce((a, c) => a + Number(c.saldoCents || 0), 0);
  const bancosCents = d.cuentas.filter(c => c.tipo !== 'credito' && c.tipo !== 'efectivo').reduce((a, c) => a + Number(c.saldoCents || 0), 0);
  const activosCents = efectivoCents + bancosCents;
  const pasivosTCCents = d.cuentas.filter(c => c.tipo === 'credito').reduce((a, c) => a + Math.max(0, Number(c.saldoCents || 0)), 0);
  const saldoAFavorTCCents = d.cuentas.filter(c => c.tipo === 'credito').reduce((a, c) => a + Math.max(0, -Number(c.saldoCents || 0)), 0);
  const creditoDisponibleTotalCents = d.cuentas.filter(c => c.tipo === 'credito' && Number(c.limiteCreditoCents || 0) > 0)
    .reduce((a, c) => a + Math.max(0, Number(c.limiteCreditoCents || 0) - Number(c.saldoCents || 0)), 0);
  const pasivosDeudasCents = d.deudas.reduce((a, x) => a + Number(x.saldoPendienteCents || 0), 0);
  const pasivosTotalesCents = pasivosTCCents + pasivosDeudasCents;
  const patrimonioNetoCents = activosCents - pasivosTotalesCents;

  const metasCents = d.metas.reduce((a, m) => a + Number(m.acumuladoCents || 0), 0);
  const apartadosCents = d.apartados.reduce((a, x) => a + Number(x.saldoCents || 0), 0);
  const fondoEmergenciaCents = Number(d.fondoEmergencia.saldoCents || 0);
  const ahorroAcumuladoCents = metasCents + apartadosCents + fondoEmergenciaCents;
  const dineroDisponibleCents = activosCents - ahorroAcumuladoCents;

  const movsPeriodo = d.movimientos.filter(m => isInRange(m.fecha, range));
  const ingresosPeriodoCents = movsPeriodo.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
  const gastosPeriodoCents = movsPeriodo.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);

  const movsMes = d.movimientos.filter(m => isInRange(m.fecha, mesRange));
  const ingresosMesCents = movsMes.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
  const gastosMesCents = movsMes.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);

  const movsPrev = d.movimientos.filter(m => isInRange(m.fecha, prevRange));
  const ingresosPrevCents = movsPrev.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
  const gastosPrevCents = movsPrev.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);

  const factor = mode === 'semanal' ? 0.25 : mode === 'quincenal' ? 0.5 : 1;
  const presupuestoItems = d.presupuestos.map(p => {
    const limitePeriodoCents = Math.round(Number(p.limiteCents || 0) * factor);
    const gastadoCents = movsPeriodo.filter(m => m.tipo === 'gasto' && m.categoria === p.categoria).reduce((a, b) => a + b.montoCents, 0);
    const restanteCents = limitePeriodoCents - gastadoCents;
    const pct = limitePeriodoCents > 0 ? Math.round((gastadoCents / limitePeriodoCents) * 100) : 0;
    return { ...p, limitePeriodoCents, gastadoCents, restanteCents, pct };
  });

  const presupuestoAsignadoCents = presupuestoItems.reduce((a, p) => a + p.limitePeriodoCents, 0);
  const ingresoPlanCents = mode === 'semanal' ? Math.round(Number(d.config.ingresoMensualCents || 0) / 4) : mode === 'quincenal' ? Number(d.config.ingresoQuincenalCents || 0) : Number(d.config.ingresoMensualCents || 0);
  const presupuestoTotalBaseCents = presupuestoAsignadoCents > 0 ? presupuestoAsignadoCents : Math.max(0, ingresoPlanCents - Number(d.config.ahorroObjetivoCents || 0));
  const presupuestoRestanteCents = presupuestoTotalBaseCents - gastosPeriodoCents;

  const { dias: diasHastaPago, fechaTexto: proxPagoTexto } = getDaysUntilNextPay(d);
  const mes = mesActualStr();
  const recurrentesPendientes = d.recurrentes.filter(r => r.activo && r.ultimoPagoMes !== mes);
  const recurrentesPendientesCents = recurrentesPendientes.reduce((a, r) => a + r.montoCents, 0);

  const diasTranscurridos = Math.max(1, range.totalDays - range.daysLeft + 1);
  const ritmoDiarioActualCents = Math.round(gastosPeriodoCents / diasTranscurridos);
  const gastoDiarioPermitidoCents = Math.floor(Math.max(0, dineroDisponibleCents - recurrentesPendientesCents) / diasHastaPago);

  const umbralPct = Number(d.config.alertaPresupuestoPct || 80);
  const alertas = [];
  presupuestoItems.forEach(p => {
    if (p.pct >= 100) alertas.push({ nivel: 'critica', texto: `${p.categoria} excedió su límite (${p.pct}%: ${fmtCents(p.gastadoCents)} / ${fmtCents(p.limitePeriodoCents)})` });
    else if (p.pct >= umbralPct) alertas.push({ nivel: 'aviso', texto: `${p.categoria} va en ${p.pct}% (${fmtCents(p.gastadoCents)} / ${fmtCents(p.limitePeriodoCents)})` });
  });

  const diasAviso = Number(d.config.diasRecordatorio || 3);
  const hoyMs = new Date(hoy() + 'T12:00:00').getTime();
  getCalendarEvents(d).forEach(ev => {
    if (ev.realizado || ev.tipo === 'nomina') return;
    const diffDays = Math.round((new Date(ev.fecha + 'T12:00:00').getTime() - hoyMs) / 86400000);
    if (diffDays >= 0 && diffDays <= diasAviso) {
      alertas.push({ nivel: diffDays === 0 ? 'critica' : 'info', texto: `${ev.titulo} (${fmtCents(ev.montoCents)}) ${diffDays === 0 ? 'vence hoy' : 'vence en ' + diffDays + ' día(s)'}` });
    }
  });

  return {
    mode, range, prevRange,
    efectivoCents, bancosCents, activosCents, pasivosTCCents, saldoAFavorTCCents, creditoDisponibleTotalCents, pasivosDeudasCents, pasivosTotalesCents, patrimonioNetoCents,
    metasCents, apartadosCents, fondoEmergenciaCents, ahorroAcumuladoCents, dineroDisponibleCents,
    ingresosPeriodoCents, gastosPeriodoCents, ingresosMesCents, gastosMesCents, ingresosPrevCents, gastosPrevCents,
    ingresoPlanCents, presupuestoItems, presupuestoAsignadoCents, presupuestoTotalBaseCents, presupuestoRestanteCents,
    diasHastaPago, proxPagoTexto, recurrentesPendientes, recurrentesPendientesCents,
    ritmoDiarioActualCents, gastoDiarioPermitidoCents, alertas
  };
}

// -------------------- SEMÁFORO FINANCIERO (SCORE 0–100) --------------------
function getFinancialHealthScore(d) {
  const s = getFinancialSummary(d);
  const ingRef = Math.max(s.ingresosMesCents, Number(d.config.ingresoMensualCents || 0), 100);

  // 1. Liquidez vs pagos pendientes (25 pts)
  let pLiq = 25;
  if (s.dineroDisponibleCents < 0) pLiq = 4;
  else if (s.dineroDisponibleCents < s.recurrentesPendientesCents) pLiq = 10;
  else if (s.dineroDisponibleCents < s.recurrentesPendientesCents + toCents(1000)) pLiq = 18;

  // 2. Ahorro y colchón (25 pts)
  const ahorroRatio = s.ahorroAcumuladoCents / ingRef; // meses de ingreso ahorrados
  let pAho = ahorroRatio >= 3 ? 25 : ahorroRatio >= 1 ? 20 : ahorroRatio >= 0.25 ? 14 : s.ahorroAcumuladoCents > 0 ? 8 : 3;

  // 3. Control de deuda (25 pts)
  const debtRatio = s.pasivosTotalesCents / ingRef;
  let pDeuda = s.pasivosTotalesCents === 0 ? 25 : debtRatio <= 0.5 ? 20 : debtRatio <= 1.5 ? 14 : debtRatio <= 3 ? 8 : 3;

  // 4. Apego al presupuesto (25 pts)
  const excedidas = s.presupuestoItems.filter(p => p.pct >= 100).length;
  const enAlerta = s.presupuestoItems.filter(p => p.pct >= d.config.alertaPresupuestoPct && p.pct < 100).length;
  let pPres = Math.max(4, 25 - excedidas * 8 - enAlerta * 3);

  const score = Math.min(100, Math.max(0, pLiq + pAho + pDeuda + pPres));
  let estado = 'Excelente', color = 'var(--green)', badgeClass = 'bg-pos-soft text-pos';
  if (score < 45) { estado = 'En riesgo'; color = 'var(--red)'; badgeClass = 'bg-neg-soft text-neg'; }
  else if (score < 70) { estado = 'Atención'; color = 'var(--amber)'; badgeClass = 'bg-warn-soft text-warn'; }
  else if (score < 85) { estado = 'Saludable'; color = 'var(--accent)'; badgeClass = 'bg-vio-soft text-vio'; }

  // Acción prioritaria concreta basada en el pilar más débil
  let accionPrioritaria = 'Mantén tu ritmo actual y sigue apartando tu meta quincenal.';
  const pilares = [
    { k: 'liq', v: pLiq }, { k: 'pres', v: pPres }, { k: 'deuda', v: pDeuda }, { k: 'aho', v: pAho }
  ].sort((a, b) => a.v - b.v);

  const weak = pilares[0].k;
  if (weak === 'liq' && pLiq < 20) {
    accionPrioritaria = `Tu disponible (${fmtCents(s.dineroDisponibleCents)}) está justo frente a tus pagos pendientes (${fmtCents(s.recurrentesPendientesCents)}). Evita gastos no esenciales hasta el ${s.proxPagoTexto}.`;
  } else if (weak === 'pres' && excedidas > 0) {
    const topEx = s.presupuestoItems.find(p => p.pct >= 100);
    accionPrioritaria = `Recorta ${topEx ? topEx.categoria : 'gastos variables'} y usa "Reajustar quincena con IA" en Presupuesto para cerrar sin déficit.`;
  } else if (weak === 'deuda' && pDeuda < 20) {
    accionPrioritaria = `Tus pasivos suman ${fmtCents(s.pasivosTotalesCents)}. Destina cualquier sobrante de quincena a tu deuda #1 en Presupuesto → Deudas.`;
  } else if (weak === 'aho' && pAho < 20) {
    accionPrioritaria = `Fortalece tu Fondo de Emergencia apartando ${fmtCents(d.config.ahorroObjetivoCents || toCents(1000))} en tu próximo cobro.`;
  }

  return { score, estado, color, badgeClass, pilares: { pLiq, pAho, pDeuda, pPres }, accionPrioritaria };
}

function buildLocalBriefing(d) {
  const s = getFinancialSummary(d);
  const hs = getFinancialHealthScore(d);
  if (d.movimientos.length === 0 && s.activosCents === 0) {
    return `Bienvenido a tu contador personal. Usa "Configurar mi perfil" para armar tus cuentas y presupuestos en 2 minutos, o escribe tu primer gasto en la barra de arriba.`;
  }
  const ritmoMsg = s.ritmoDiarioActualCents > s.gastoDiarioPermitidoCents && s.gastoDiarioPermitidoCents > 0
    ? `Traes un ritmo de ${fmtCents(s.ritmoDiarioActualCents)}/día frente a tu margen seguro de ${fmtCents(s.gastoDiarioPermitidoCents)}/día.`
    : `Tu margen seguro es de ${fmtCents(s.gastoDiarioPermitidoCents)}/día durante los próximos ${s.diasHastaPago} día(s) hasta el ${s.proxPagoTexto}.`;
  return `Salud financiera ${hs.score}/100 (${hs.estado}). ${ritmoMsg} ${hs.accionPrioritaria}`;
}

function buildLocalRescuePlan(d) {
  const s = getFinancialSummary(d);
  const excedidas = s.presupuestoItems.filter(p => p.restanteCents < 0);
  const totalDeficit = excedidas.reduce((a, b) => a + Math.abs(b.restanteCents), 0);
  if (!excedidas.length) {
    return {
      ok: true,
      titulo: 'Tu presupuesto está bajo control',
      resumen: `No tienes categorías excedidas en ${s.range.label}. Tu disponible restante es ${fmtCents(s.presupuestoRestanteCents)}.`,
      ajustes: []
    };
  }
  const variablesConMargen = s.presupuestoItems
    .filter(p => p.tipoGasto !== 'fijo' && p.restanteCents > 0)
    .sort((a, b) => b.restanteCents - a.restanteCents);

  let porCubrir = totalDeficit;
  const ajustes = [];
  variablesConMargen.forEach(v => {
    if (porCubrir <= 0) return;
    const recorte = Math.min(porCubrir, Math.round(v.restanteCents * 0.65));
    if (recorte > 0) {
      ajustes.push(`Recorta ${fmtCents(recorte)} en ${v.categoria} (te quedarían ${fmtCents(v.restanteCents - recorte)} libres).`);
      porCubrir -= recorte;
    }
  });
  if (porCubrir > 0) {
    ajustes.push(`Aún faltan ${fmtCents(porCubrir)} por compensar: reduce gastos hormiga hasta tu cobro del ${s.proxPagoTexto}.`);
  }
  return {
    ok: true,
    titulo: `Plan de Rescate: cubrir déficit de ${fmtCents(totalDeficit)}`,
    resumen: `Excediste ${excedidas.map(e => e.categoria).join(', ')}. Con estos ajustes cierras la quincena sin tocar tu ahorro:`,
    ajustes
  };
}

// -------------------- GENERADOR PROFUNDO DE RADIOGRAFÍA Y PLAN INICIAL (v6.3) --------------------
function monthlyCentsFromFreq(montoCents, freq) {
  const c = Math.max(0, Number(montoCents || 0));
  if (freq === 'semanal') return c * 4;
  if (freq === 'quincenal') return c * 2;
  if (freq === 'bimestral') return Math.round(c / 2);
  if (freq === 'anual') return Math.round(c / 12);
  return c;
}

function buildLocalOnboardingPlan(ans) {
  const freq = ans.frecuenciaPago || 'quincenal';
  const montoPago = toCents(ans.montoPago || 8000);
  const ingExtraMes = toCents(ans.ingresoExtraMensual || 0);
  const ingBaseMes = freq === 'mensual' ? montoPago : freq === 'semanal' ? montoPago * 4 : montoPago * 2;
  const ingMensual = Math.max(toCents(1000), ingBaseMes + ingExtraMes);
  const ingQuincenal = Math.round(ingMensual / 2);

  const cuentasActivas = Array.isArray(ans.cuentas) ? ans.cuentas : [];
  const activosCents = cuentasActivas.filter(c => c.tipo !== 'credito').reduce((a, c) => a + Math.max(0, toCents(c.saldo)), 0);
  const deudaTCCents = cuentasActivas.filter(c => c.tipo === 'credito').reduce((a, c) => a + Math.max(0, toCents(c.saldo)), 0);
  const capitalRendCents = cuentasActivas.filter(c => c.tipo !== 'credito' && Number(c.tasaAnual || 0) > 0).reduce((a, c) => a + Math.max(0, toCents(c.saldo)), 0);
  const saldoCeroCents = Math.max(0, activosCents - capitalRendCents);

  const recurrentes = Array.isArray(ans.recurrentes) ? ans.recurrentes : [];
  const pagosFijosMes = recurrentes.reduce((a, r) => a + monthlyCentsFromFreq(toCents(r.monto), r.frecuencia || 'mensual'), 0);

  const deudas = Array.isArray(ans.deudas) ? ans.deudas : [];
  const deudasTotalCents = deudas.reduce((a, x) => a + Math.max(0, toCents(x.saldo)), 0) + deudaTCCents;
  const deudasMinMes = deudas.reduce((a, x) => a + Math.max(0, toCents(x.pagoMinimo)), 0);

  const compromisosMes = pagosFijosMes + deudasMinMes;
  const libreDespuesCompromisos = Math.max(0, ingMensual - compromisosMes);

  // Estilo del contador ajusta el recorte sugerido en variables y la tasa objetivo de ahorro
  const estilo = ans.estiloContador || 'equilibrado';
  const cutFactor = estilo === 'estricto' ? 0.80 : estilo === 'relajado' ? 0.98 : 0.90;
  let pctAhorroObj = estilo === 'estricto' ? 0.28 : estilo === 'relajado' ? 0.12 : 0.20;
  if (ans.objetivoPrincipal === 'emergencia' || ans.objetivoPrincipal === 'meta') pctAhorroObj += 0.04;
  if (ans.objetivoPrincipal === 'deudas' && deudasMinMes > 0) pctAhorroObj = Math.max(0.10, pctAhorroObj - 0.06);

  // Estimaciones declaradas de estilo de vida (vienen en monto MENSUAL)
  const hab = ans.habitos || {};
  const estAlim = toCents(hab.alimentacionMes || 0);
  const estTrans = toCents(hab.transporteMes || 0);
  const estGas = toCents(hab.gasolinaMes || 0);
  const estGustos = toCents(hab.gustosMes || 0);
  const estCompras = toCents(hab.comprasMes || 0);
  const estSalud = toCents(hab.saludMes || 0);
  const hasHabits = (estAlim + estTrans + estGas + estGustos + estCompras + estSalud) > 0;

  let ahorroMensual = Math.min(Math.round(libreDespuesCompromisos * 0.50), Math.round(ingMensual * pctAhorroObj));
  let varDisponibleMes = Math.max(0, libreDespuesCompromisos - ahorroMensual);

  const servFijo = recurrentes.filter(r => r.categoria === 'Servicios').reduce((a, r) => a + monthlyCentsFromFreq(toCents(r.monto), r.frecuencia || 'mensual'), 0);
  const subsFijo = recurrentes.filter(r => r.categoria === 'Suscripciones').reduce((a, r) => a + monthlyCentsFromFreq(toCents(r.monto), r.frecuencia || 'mensual'), 0);
  const saludFijo = recurrentes.filter(r => r.categoria === 'Salud').reduce((a, r) => a + monthlyCentsFromFreq(toCents(r.monto), r.frecuencia || 'mensual'), 0);
  const eduFijo = recurrentes.filter(r => r.categoria === 'Educación').reduce((a, r) => a + monthlyCentsFromFreq(toCents(r.monto), r.frecuencia || 'mensual'), 0);

  let rawVars = [];
  if (hasHabits) {
    rawVars = [
      { categoria: 'Alimentación', limiteCents: Math.round(estAlim * (estilo === 'estricto' ? 0.90 : 0.96)), tipoGasto: 'variable' },
      { categoria: 'Transporte', limiteCents: Math.round(estTrans * 0.95), tipoGasto: 'variable' },
      { categoria: 'Gasolina', limiteCents: Math.round(estGas), tipoGasto: 'variable' },
      { categoria: 'Gustos personales', limiteCents: Math.round(estGustos * cutFactor), tipoGasto: 'variable' },
      { categoria: 'Compras', limiteCents: Math.round(estCompras * cutFactor), tipoGasto: 'variable' },
      { categoria: 'Salud', limiteCents: Math.round(estSalud) + saludFijo, tipoGasto: 'variable' }
    ].filter(p => p.limiteCents >= toCents(150));

    const sumRawVars = rawVars.reduce((a, b) => a + b.limiteCents, 0);
    if (sumRawVars > varDisponibleMes && varDisponibleMes > 0) {
      // Ajusta suavemente para no exceder el ingreso real
      const scale = varDisponibleMes / sumRawVars;
      rawVars = rawVars.map(p => ({
        ...p,
        limiteCents: Math.max(toCents(200), Math.round(p.limiteCents * scale))
      }));
    } else if (sumRawVars < varDisponibleMes) {
      // Si sobra capacidad real, se suma a la capacidad de ahorro
      ahorroMensual += Math.round((varDisponibleMes - sumRawVars) * 0.65);
    }
  } else {
    rawVars = [
      { categoria: 'Alimentación', limiteCents: Math.max(toCents(1200), Math.round(varDisponibleMes * 0.42)), tipoGasto: 'variable' },
      { categoria: 'Transporte', limiteCents: Math.round(varDisponibleMes * 0.14), tipoGasto: 'variable' },
      { categoria: 'Gasolina', limiteCents: Math.round(varDisponibleMes * 0.12), tipoGasto: 'variable' },
      { categoria: 'Gustos personales', limiteCents: Math.round(varDisponibleMes * 0.16), tipoGasto: 'variable' },
      { categoria: 'Compras', limiteCents: Math.round(varDisponibleMes * 0.10), tipoGasto: 'variable' },
      { categoria: 'Salud', limiteCents: Math.round(varDisponibleMes * 0.06) + saludFijo, tipoGasto: 'variable' }
    ].filter(p => p.limiteCents >= toCents(150));
  }

  const presupuestos = [...rawVars];
  if (servFijo > 0) presupuestos.push({ categoria: 'Servicios', limiteCents: servFijo, tipoGasto: 'fijo' });
  if (subsFijo > 0) presupuestos.push({ categoria: 'Suscripciones', limiteCents: subsFijo, tipoGasto: 'fijo' });
  if (eduFijo > 0) presupuestos.push({ categoria: 'Educación', limiteCents: eduFijo, tipoGasto: 'fijo' });

  const totalVariablesPlanCents = rawVars.reduce((a, b) => a + b.limiteCents, 0);
  const ahorroQuincenalCents = Math.max(0, Math.round(ahorroMensual / 2));
  const margenDiarioCents = Math.floor(totalVariablesPlanCents / 30);

  const ratioFijosPct = Math.round((pagosFijosMes / ingMensual) * 100);
  const ratioDeudasPct = Math.round((deudasMinMes / ingMensual) * 100);
  const ratioVarsPct = Math.round((totalVariablesPlanCents / ingMensual) * 100);
  const ratioAhorroPct = Math.round((ahorroMensual / ingMensual) * 100);

  // Alertas clave (radiografía real)
  const alertasClave = [];
  if (compromisosMes > ingMensual * 0.65) {
    alertasClave.push(`Tus pagos fijos + deudas absorben ${ratioFijosPct + ratioDeudasPct}% de tu ingreso mensual (lo sano es mantenerlo debajo del 55–60%).`);
  }
  if (ratioDeudasPct >= 25) {
    alertasClave.push(`Tu carga de deudas es alta (${ratioDeudasPct}% del ingreso). Evita nuevos MSI hasta bajar del 15%.`);
  }
  const colchonOcioso = pagosFijosMes + toCents(2000);
  if (saldoCeroCents > colchonOcioso) {
    const ocioso = saldoCeroCents - colchonOcioso;
    alertasClave.push(`Tienes aprox. ${fmtCents(ocioso, false)} en cuentas al 0% por encima de tus fijos; moverlo a una cuenta con rendimiento (10–12%) te daría ~${fmtCents(Math.round(ocioso * 0.11), false)}/año.`);
  }
  if ((pagosFijosMes + deudasMinMes + totalVariablesPlanCents) > ingMensual) {
    alertasClave.push(`Tu ritmo actual de gastos supera tu ingreso mensual: necesitas recortar variables o gastos hormiga esta misma quincena.`);
  }

  // Acciones inmediatas personalizadas según fugas y perfil
  const fugas = Array.isArray(ans.fugasPrincipales) ? ans.fugasPrincipales : [];
  const accionesInmediatas = [];
  accionesInmediatas.push(`Al recibir tu próximo pago, aparta primero ${fmtCents(ahorroQuincenalCents, false)} antes de gastar y mantén tus gastos diarios bajo ${fmtCents(margenDiarioCents, false)}/día.`);

  if (fugas.includes('delivery')) {
    accionesInmediatas.push(`Fuga detectada (comida fuera/delivery): fija un tope semanal de ${fmtCents(Math.round((estGustos || toCents(1200)) / 4), false)} y registra cada pedido al momento en la barra rápida.`);
  } else if (fugas.includes('hormiga')) {
    accionesInmediatas.push(`Fuga detectada (gastos hormiga): activaremos alertas para compras menores a ${fmtCents(Math.max(toCents(80), Math.round(ingMensual * 0.01)), false)} y usa los botones de Favoritos en Inicio.`);
  } else if (fugas.includes('msi') || deudas.length > 0) {
    accionesInmediatas.push(`Frena compras a MSI y destina cualquier sobrante de quincena a tu deuda de mayor tasa en el módulo Deudas y MSI.`);
  } else if (fugas.includes('tarjetas')) {
    accionesInmediatas.push(`Usa el módulo Mis Tarjetas cada domingo para cuadrar tus saldos y hacer traspasos sin duplicar gastos.`);
  } else {
    accionesInmediatas.push(`Revisa tu Calendario de Pagos al inicio de cada quincena para separar ${fmtCents(Math.round(pagosFijosMes / 2), false)} para tus servicios y suscripciones.`);
  }

  if (ans.objetivoPrincipal === 'emergencia') {
    accionesInmediatas.push(`Prioridad #1: lleva tu Fondo de Emergencia a ${ans.mesesEmergencia || 3} meses (${fmtCents(ingMensual * (ans.mesesEmergencia || 3), false)}) dentro de una cuenta con rendimiento líquido.`);
  } else if (Array.isArray(ans.metas) && ans.metas.length) {
    const m0 = ans.metas[0];
    accionesInmediatas.push(`Tu meta principal "${m0.nombre}" (${fmt(m0.objetivo)}) queda configurada con depósito de ${fmt(m0.aportePlan || fromCents(ahorroQuincenalCents))}/quincena para darte fecha estimada real.`);
  } else {
    accionesInmediatas.push(`Usa el Ritual de Quincena cada día de cobro (60 seg) para cuadrar tus bancos y mantener tu Semáforo Financiero arriba de 80/100.`);
  }

  const umbralHormigaCents = Math.min(toCents(250), Math.max(toCents(80), Math.round(ingMensual * 0.009)));
  const titularGreet = ans.titularNombre ? `${ans.titularNombre.split(' ')[0]}, con` : 'Con';

  return {
    ingresoMensualCents: ingMensual,
    ingresoQuincenalCents: ingQuincenal,
    pagosFijosMesCents: pagosFijosMes,
    deudasMinMesCents: deudasMinMes,
    totalVariablesPlanCents,
    ahorroMensualCents: ahorroMensual,
    ahorroQuincenalCents,
    margenDiarioCents,
    activosCents,
    deudasTotalCents,
    patrimonioCents: activosCents - deudasTotalCents,
    ratioFijosPct,
    ratioDeudasPct,
    ratioVarsPct,
    ratioAhorroPct,
    umbralHormigaCents,
    presupuestos,
    alertasClave,
    accionesInmediatas: accionesInmediatas.slice(0, 3),
    consejo: `${titularGreet} un ingreso mensual de ${fmtCents(ingMensual, false)} y compromisos fijos/deudas de ${fmtCents(compromisosMes, false)} (${ratioFijosPct + ratioDeudasPct}%), tu capacidad real de ahorro es de ${fmtCents(ahorroQuincenalCents, false)} por quincena (${ratioAhorroPct}%) con un margen variable seguro de ${fmtCents(margenDiarioCents, false)}/día.`
  };
}

// -------------------- METAS, DEUDAS, CALENDARIO, ANÁLISIS, IA LOCAL --------------------
// -------------------- MOTOR DE RENDIMIENTO, INTERÉS COMPUESTO Y METAS (v6.0) --------------------
function simulateCompoundGrowth(saldoInicialCents, aporteMensualCents, tasaAnual, meses, topeCents = 0) {
  let saldo = Math.max(0, Number(saldoInicialCents || 0));
  const aporte = Math.max(0, Number(aporteMensualCents || 0));
  const apr = Math.max(0, Number(tasaAnual || 0)) / 100;
  const rMes = apr / 12;
  const tope = Math.max(0, Number(topeCents || 0));
  let totalIntereses = 0;
  let totalAportado = 0;

  for (let i = 0; i < meses; i++) {
    const baseProductiva = tope > 0 ? Math.min(saldo, tope) : saldo;
    const interes = Math.round(baseProductiva * rMes);
    totalIntereses += interes;
    saldo += interes + aporte;
    totalAportado += aporte;
  }
  return {
    saldoFinalCents: Math.round(saldo),
    aportadoCents: Math.round(totalAportado),
    interesesCents: Math.round(totalIntereses)
  };
}

function getAccountYieldMetrics(acct) {
  const saldo = Math.max(0, Number(acct.saldoCents || 0));
  const tasa = Math.max(0, Number(acct.tasaAnual || 0));
  const tope = Math.max(0, Number(acct.topeRendimientoCents || 0));
  const aporteMes = Math.max(0, Number(acct.aporteMensualPlanCents || 0));
  const cap = acct.capitalizacion || 'diaria';

  if (acct.tipo === 'credito' || tasa <= 0) {
    return {
      activa: false, tasa: 0, capitalProductivoCents: 0, excedenteSinTasaCents: 0,
      diarioCents: 0, mensualCents: 0, anualSoloSaldoCents: 0,
      p3m: { saldoFinalCents: saldo, interesesCents: 0 },
      p6m: { saldoFinalCents: saldo, interesesCents: 0 },
      p12m: { saldoFinalCents: saldo, interesesCents: 0 },
      p36m: { saldoFinalCents: saldo, interesesCents: 0 }
    };
  }

  const capitalProductivoCents = tope > 0 ? Math.min(saldo, tope) : saldo;
  const excedenteSinTasaCents = tope > 0 ? Math.max(0, saldo - tope) : 0;
  const apr = tasa / 100;
  const n = cap === 'diaria' ? 365 : cap === 'mensual' ? 12 : 1;
  const tea = Math.pow(1 + apr / n, n) - 1;

  const diarioCents = Math.round(capitalProductivoCents * (apr / 365));
  const mensualCents = Math.round(capitalProductivoCents * (Math.pow(1 + apr / n, n / 12) - 1));
  const anualSoloSaldoCents = Math.round(capitalProductivoCents * tea);

  return {
    activa: true, tasa, capitalProductivoCents, excedenteSinTasaCents,
    diarioCents, mensualCents, anualSoloSaldoCents,
    p3m: simulateCompoundGrowth(saldo, aporteMes, tasa, 3, tope),
    p6m: simulateCompoundGrowth(saldo, aporteMes, tasa, 6, tope),
    p12m: simulateCompoundGrowth(saldo, aporteMes, tasa, 12, tope),
    p36m: simulateCompoundGrowth(saldo, aporteMes, tasa, 36, tope)
  };
}

function getSavingsAccountsSummary(d) {
  const s = getFinancialSummary(d);
  const cuentasRend = d.cuentas.filter(c => c.tipo !== 'credito' && Number(c.tasaAnual || 0) > 0);
  const cuentasCero = d.cuentas.filter(c => c.tipo !== 'credito' && Number(c.tasaAnual || 0) <= 0);

  let capitalRendCents = 0, weightedSum = 0, diarioTotalCents = 0, mensualTotalCents = 0, anualTotalCents = 0;
  let mejorTasa = 0, mejorCuentaNombre = '';

  cuentasRend.forEach(c => {
    const ym = getAccountYieldMetrics(c);
    const bal = Math.max(0, Number(c.saldoCents || 0));
    capitalRendCents += bal;
    weightedSum += bal * Number(c.tasaAnual || 0);
    diarioTotalCents += ym.diarioCents;
    mensualTotalCents += ym.mensualCents;
    anualTotalCents += ym.anualSoloSaldoCents;
    if (Number(c.tasaAnual || 0) > mejorTasa) {
      mejorTasa = Number(c.tasaAnual || 0);
      mejorCuentaNombre = c.nombre;
    }
  });

  const tasaPromedio = capitalRendCents > 0 ? +(weightedSum / capitalRendCents).toFixed(2) : 0;
  const saldoCeroCents = cuentasCero.reduce((a, c) => a + Math.max(0, Number(c.saldoCents || 0)), 0);
  // Colchón operativo: pagos pendientes del mes + $1,500 para gasto diario inmediato
  const colchonOperativoCents = s.recurrentesPendientesCents + toCents(1500);
  const dineroOciosoCents = Math.max(0, saldoCeroCents - colchonOperativoCents);
  const tasaRef = mejorTasa > 0 ? mejorTasa : 10;
  const costoOportunidadAnualCents = Math.round(dineroOciosoCents * (tasaRef / 100));

  return {
    cuentasRend, cuentasCero, capitalRendCents, tasaPromedio,
    diarioTotalCents, mensualTotalCents, anualTotalCents,
    mejorTasa, mejorCuentaNombre, saldoCeroCents, dineroOciosoCents,
    tasaRef, costoOportunidadAnualCents
  };
}

function simulateGoalCompletion(acumuladoCents, objetivoCents, aporteCents, frecuencia = 'quincenal', tasaAnual = 0) {
  const faltante = Math.max(0, Number(objetivoCents || 0) - Number(acumuladoCents || 0));
  if (faltante <= 0) {
    return { alcanzado: true, periodos: 0, mesesEquiv: 0, interesesGanadosCents: 0, fechaTexto: 'Completada', resumenCorto: 'Meta alcanzada al 100%' };
  }
  const dep = Math.max(0, Number(aporteCents || 0));
  const apr = Math.max(0, Number(tasaAnual || 0)) / 100;
  if (dep <= 0 && (acumuladoCents <= 0 || apr <= 0)) {
    return { alcanzado: false, imposible: true, periodos: null, mesesEquiv: null, interesesGanadosCents: 0, fechaTexto: 'Define un depósito', resumenCorto: 'Define un depósito periódico para calcular tiempo' };
  }

  const periodsPerYear = frecuencia === 'semanal' ? 52 : frecuencia === 'mensual' ? 12 : 24;
  const daysPerPeriod = frecuencia === 'semanal' ? 7 : frecuencia === 'mensual' ? 30.4375 : 15.21875;
  const rPeriod = apr / periodsPerYear;
  let bal = Math.max(0, Number(acumuladoCents || 0));
  let periodos = 0;
  let intereses = 0;
  const maxPeriods = 600;

  while (bal < objetivoCents && periodos < maxPeriods) {
    periodos++;
    const interest = Math.round(bal * rPeriod);
    intereses += interest;
    bal += interest + dep;
  }

  const totalDays = Math.ceil(periodos * daysPerPeriod);
  const estDate = new Date();
  estDate.setDate(estDate.getDate() + totalDays);
  const mesesEquiv = +(totalDays / 30.4375).toFixed(1);
  const unitLabel = frecuencia === 'semanal' ? (periodos === 1 ? 'semana' : 'semanas')
    : frecuencia === 'mensual' ? (periodos === 1 ? 'mes' : 'meses')
    : (periodos === 1 ? 'quincena' : 'quincenas');
  const fechaTexto = periodos >= maxPeriods ? '+20 años' : estDate.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' });
  const tiempoLegible = periodos >= maxPeriods ? '+20 años' : `${periodos} ${unitLabel} (~${mesesEquiv} meses)`;

  return {
    alcanzado: false,
    imposible: false,
    periodos,
    mesesEquiv,
    totalDays,
    interesesGanadosCents: intereses,
    fechaTexto,
    tiempoLegible,
    resumenCorto: `${tiempoLegible} → Est. ${fechaTexto}`
  };
}

function getGoalMetrics(goal) {
  const objetivo = Math.max(1, Number(goal.objetivoCents || 0));
  const acumulado = Number(goal.acumuladoCents || 0);
  const faltante = Math.max(0, objetivo - acumulado);
  const pct = Math.min(100, Math.round((acumulado / objetivo) * 100));

  // Tasa efectiva: la de la meta o la de su cuenta vinculada
  let tasaEfectiva = Number(goal.tasaAnual || 0);
  if (tasaEfectiva <= 0 && goal.cuentaId && window.db && Array.isArray(db.cuentas)) {
    const linked = db.cuentas.find(c => c.id === Number(goal.cuentaId));
    if (linked && Number(linked.tasaAnual || 0) > 0) tasaEfectiva = Number(linked.tasaAnual);
  }

  let diasRestantes = null, reqDiario = 0, reqSemanal = 0, reqQuincenal = 0, reqMensual = 0;
  if (goal.fechaLimite && faltante > 0) {
    const diffMs = new Date(goal.fechaLimite + 'T12:00:00') - new Date(hoy() + 'T12:00:00');
    diasRestantes = Math.max(1, Math.ceil(diffMs / 86400000));
    reqDiario = Math.ceil(faltante / diasRestantes);
    reqSemanal = Math.ceil(faltante / Math.max(1, diasRestantes / 7));
    reqQuincenal = Math.ceil(faltante / Math.max(1, diasRestantes / 15));
    reqMensual = Math.ceil(faltante / Math.max(1, diasRestantes / 30));
  }

  // 1. Proyección según depósito planeado por el usuario (con tasa si aplica)
  const aportePlanCents = Number(goal.aportePlanCents || 0);
  const freqPlan = goal.frecuenciaPlan || 'quincenal';
  const simPlan = aportePlanCents > 0
    ? simulateGoalCompletion(acumulado, objetivo, aportePlanCents, freqPlan, tasaEfectiva)
    : null;

  // Acelerador (+$200 por periodo)
  let aceleradorTexto = '';
  if (simPlan && !simPlan.alcanzado && !simPlan.imposible && simPlan.periodos > 2) {
    const extraStep = toCents(200);
    const simFast = simulateGoalCompletion(acumulado, objetivo, aportePlanCents + extraStep, freqPlan, tasaEfectiva);
    const savedDays = Math.max(0, (simPlan.totalDays || 0) - (simFast.totalDays || 0));
    if (savedDays >= 15) {
      const savedMonths = +(savedDays / 30.4375).toFixed(1);
      aceleradorTexto = `Si subes +${fmtCents(extraStep, false)}/${freqPlan === 'semanal' ? 'sem' : freqPlan === 'mensual' ? 'mes' : 'qna'}, terminas ~${savedMonths >= 1 ? savedMonths + ' meses' : savedDays + ' días'} antes (${simFast.fechaTexto}).`;
    }
  }

  // 2. Proyección según ritmo histórico real de aportaciones
  let proyeccionTexto = simPlan ? simPlan.resumenCorto : 'Define un depósito periódico para ver tu tiempo estimado.';
  const aps = goal.aportaciones || [];
  if (faltante === 0) {
    proyeccionTexto = 'Objetivo cumplido al 100%.';
  } else if (!simPlan && aps.length > 0) {
    const totalAps = aps.reduce((a, b) => a + Number(b.montoCents || 0), 0);
    const firstDate = aps[aps.length - 1].fecha || goal.fechaCreacion || hoy();
    const mesesTrans = Math.max(1, (new Date(hoy() + 'T12:00:00') - new Date(firstDate + 'T12:00:00')) / (86400000 * 30));
    const ritmoMensual = Math.round(totalAps / mesesTrans);
    if (ritmoMensual > 0) {
      const simReal = simulateGoalCompletion(acumulado, objetivo, ritmoMensual, 'mensual', tasaEfectiva);
      proyeccionTexto = `${simReal.resumenCorto} (ritmo real: ${fmtCents(ritmoMensual)}/mes)`;
    }
  }

  return {
    faltante, pct, tasaEfectiva, diasRestantes,
    reqDiario, reqSemanal, reqQuincenal, reqMensual,
    simPlan, aceleradorTexto, proyeccionTexto
  };
}

function getNetWorthProjection12M(d) {
  const s = getFinancialSummary(d, 'mensual');
  const ys = getSavingsAccountsSummary(d);
  const an = getAnalytics(d);
  const monthsWithData = an.months.filter(m => m.ingCents > 0 || m.gasCents > 0);
  const avgNetFlowCents = monthsWithData.length
    ? Math.round(monthsWithData.reduce((a, m) => a + (m.ingCents - m.gasCents), 0) / monthsWithData.length)
    : Number(d.config.ahorroObjetivoCents || 0) * 2;
  const projected12MCents = s.patrimonioNetoCents + (avgNetFlowCents * 12) + ys.anualTotalCents;
  return {
    actualCents: s.patrimonioNetoCents,
    avgNetFlowCents,
    intereses12MCents: ys.anualTotalCents,
    projected12MCents,
    supuesto: `Supuesto: flujo mensual promedio de ${fmtCents(avgNetFlowCents)} + ${fmtCents(ys.anualTotalCents)} en rendimientos estimados durante 12 meses.`
  };
}

function buildLocalBudgetSuggestions(d) {
  const cutoff = new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
  const recent = d.movimientos.filter(m => m.tipo === 'gasto' && m.fecha >= cutoff);
  const byCat = {};
  recent.forEach(m => { byCat[m.categoria] = (byCat[m.categoria] || 0) + m.montoCents; });
  const entries = Object.entries(byCat).map(([categoria, sum60]) => ({
    categoria,
    limiteMensualCents: Math.max(toCents(200), Math.round((sum60 / 2) * 0.95)),
    tipoGasto: ['Servicios', 'Suscripciones'].includes(categoria) ? 'fijo' : 'variable'
  })).sort((a, b) => b.limiteMensualCents - a.limiteMensualCents);
  return {
    resumen: entries.length
      ? 'Sugerencia calculada con tu promedio real de los últimos 60 días aplicando un recorte saludable de 5%.'
      : 'Aún no hay suficientes gastos registrados; registra algunos movimientos o usa el Asistente de Perfil.',
    sugerencias: entries.slice(0, 8)
  };
}

function buildLocalGoalOptimizer(d) {
  const s = getFinancialSummary(d, 'quincenal');
  const active = d.metas.filter(g => g.acumuladoCents < g.objetivoCents);
  const budgetQ = Math.max(Number(d.config.ahorroObjetivoCents || 0), Math.round(Math.max(0, s.ingresosPeriodoCents - s.gastosPeriodoCents) * 0.5));
  if (!active.length) return { titulo: 'Sin metas pendientes', resumen: 'Crea al menos una meta de ahorro para calcular el reparto quincenal.', recomendaciones: [] };
  const perGoal = Math.max(toCents(100), Math.round(budgetQ / active.length));
  const recs = active.map(g => {
    const gm = getGoalMetrics(g);
    const sug = gm.reqQuincenal > 0 ? Math.min(gm.reqQuincenal, budgetQ) : perGoal;
    const sim = simulateGoalCompletion(g.acumuladoCents, g.objetivoCents, sug, 'quincenal', gm.tasaEfectiva);
    return `${g.nombre}: aporta ${fmtCents(sug)}/quincena → terminarías en ${sim.tiempoLegible} (${sim.fechaTexto}).`;
  });
  return {
    titulo: `Plan de reparto quincenal (${fmtCents(budgetQ)}/quincena)`,
    resumen: 'Distribución basada en tu meta de ahorro quincenal y fechas límite registradas.',
    recomendaciones: recs
  };
}

function buildLocalYieldAdvisor(d) {
  const ys = getSavingsAccountsSummary(d);
  const tips = [];
  if (ys.cuentasRend.length === 0) {
    tips.push('Aún no tienes registrada ninguna cuenta con tasa de rendimiento (ej. Cajita Nu, Mercado Pago, CETES, Stori o Klar). Agrégala arriba para proyectar tus ganancias.');
  } else {
    tips.push(`Tu mejor cuenta actual es ${ys.mejorCuentaNombre} (${ys.mejorTasa}% anual). En conjunto generas aprox. ${fmtCents(ys.mensualTotalCents)}/mes (${fmtCents(ys.anualTotalCents)}/año).`);
  }
  if (ys.dineroOciosoCents > toCents(500)) {
    tips.push(`Detectamos aprox. ${fmtCents(ys.dineroOciosoCents)} en cuentas al 0% por encima de tus pagos pendientes. Moverlo al ${ys.tasaRef}% anual te daría ~${fmtCents(ys.costoOportunidadAnualCents)} extra al año.`);
  } else {
    tips.push('Tu dinero líquido está bien equilibrado entre operación diaria y cuentas productivas.');
  }
  ys.cuentasRend.forEach(c => {
    const ym = getAccountYieldMetrics(c);
    if (ym.excedenteSinTasaCents > 0) {
      tips.push(`${c.nombre} supera su tope de rendimiento por ${fmtCents(ym.excedenteSinTasaCents)}; te conviene mover ese excedente a otra cuenta con tasa.`);
    }
  });
  return { titulo: 'Diagnóstico de Rendimiento', resumen: 'Análisis basado en tus saldos y tasas actuales.', consejos: tips };
}

// -------------------- MOTOR DE DEUDAS CON PLAZO FLEXIBLE (DÍAS, SEMANAS, MESES, FECHA LÍMITE) --------------------
function addDurationToDate(startStr, qty, unit) {
  const base = new Date((startStr || hoy()) + 'T12:00:00');
  const n = Math.max(1, parseInt(qty, 10) || 1);
  if (unit === 'dias') base.setDate(base.getDate() + n);
  else if (unit === 'semanas') base.setDate(base.getDate() + n * 7);
  else if (unit === 'meses') base.setMonth(base.getMonth() + n);
  return base.toISOString().slice(0, 10);
}

function daysBetweenDates(fromStr, toStr) {
  if (!fromStr || !toStr) return 0;
  const a = new Date(fromStr + 'T12:00:00').getTime();
  const b = new Date(toStr + 'T12:00:00').getTime();
  return Math.round((b - a) / 86400000);
}

function estimateInstallmentCount(startStr, endStr, frecuencia, plazoQty = 0, plazoUnidad = 'meses') {
  if (frecuencia === 'unico' || plazoUnidad === 'unico') return 1;
  if (plazoQty > 0) {
    if (plazoUnidad === 'meses' && frecuencia === 'mensual') return Math.max(1, plazoQty);
    if (plazoUnidad === 'meses' && frecuencia === 'quincenal') return Math.max(1, plazoQty * 2);
    if (plazoUnidad === 'meses' && frecuencia === 'semanal') return Math.max(1, Math.round(plazoQty * 4.33));
    if (plazoUnidad === 'semanas' && frecuencia === 'semanal') return Math.max(1, plazoQty);
    if (plazoUnidad === 'semanas' && frecuencia === 'quincenal') return Math.max(1, Math.ceil(plazoQty / 2));
    if (plazoUnidad === 'semanas' && frecuencia === 'mensual') return Math.max(1, Math.ceil(plazoQty / 4));
    if (plazoUnidad === 'dias') {
      if (frecuencia === 'semanal') return Math.max(1, Math.ceil(plazoQty / 7));
      if (frecuencia === 'quincenal') return Math.max(1, Math.ceil(plazoQty / 15));
      return 1;
    }
  }
  const days = Math.max(1, daysBetweenDates(startStr || hoy(), endStr || hoy()));
  if (frecuencia === 'semanal') return Math.max(1, Math.ceil(days / 7));
  if (frecuencia === 'quincenal') return Math.max(1, Math.ceil(days / 15));
  if (frecuencia === 'mensual') return Math.max(1, Math.ceil(days / 30));
  return 1;
}

function calculateDebtInstallment(totalCents, tasaAnual, numCuotas, frecuencia = 'mensual') {
  const P = Math.max(0, Number(totalCents || 0));
  const n = Math.max(1, parseInt(numCuotas, 10) || 1);
  if (P <= 0) return 0;
  if (n === 1 || frecuencia === 'unico') return P;
  const apr = Math.max(0, Number(tasaAnual || 0)) / 100;
  if (apr <= 0) return Math.ceil(P / n);
  const periodsPerYear = frecuencia === 'semanal' ? 52 : frecuencia === 'quincenal' ? 24 : 12;
  const r = apr / periodsPerYear;
  const pmt = (P * r) / (1 - Math.pow(1 + r, -n));
  return Number.isFinite(pmt) ? Math.ceil(pmt) : Math.ceil(P / n);
}

function getDebtMetrics(debt) {
  const today = hoy();
  const pendiente = Math.max(0, Number(debt.saldoPendienteCents || 0));
  const original = Math.max(pendiente, Number(debt.originalCents || 0));
  const freq = debt.frecuenciaPago || 'mensual';
  const fechaInicio = debt.fechaInicio || today;
  const fechaLimite = debt.fechaLimite || '';
  const plazoQty = Number(debt.plazoCantidad || 0);
  const plazoUnidad = debt.plazoUnidad || 'meses';

  const totalCuotas = (fechaLimite || plazoQty > 0 || freq === 'unico')
    ? estimateInstallmentCount(fechaInicio, fechaLimite, freq, plazoQty, plazoUnidad)
    : (Number(debt.pagoMinimoCents || 0) > 0 ? Math.max(1, Math.ceil(original / Number(debt.pagoMinimoCents))) : 1);

  const pagosHechos = (debt.abonos || []).length;
  const cuotaBase = Number(debt.pagoMinimoCents || 0) > 0
    ? Math.min(pendiente, Number(debt.pagoMinimoCents))
    : Math.min(pendiente, calculateDebtInstallment(pendiente, debt.tasaAnual, Math.max(1, totalCuotas - pagosHechos), freq));

  const cuotasRestantes = pendiente <= 0 ? 0 : (freq === 'unico' ? 1 : Math.max(1, Math.ceil(pendiente / Math.max(100, cuotaBase))));
  const diasParaVencer = fechaLimite ? daysBetweenDates(today, fechaLimite) : null;
  const diasProxPago = debt.proximoPago ? daysBetweenDates(today, debt.proximoPago) : diasParaVencer;

  let equivalenteMensualCents = cuotaBase;
  if (freq === 'semanal') equivalenteMensualCents = Math.min(pendiente, cuotaBase * 4);
  else if (freq === 'quincenal') equivalenteMensualCents = Math.min(pendiente, cuotaBase * 2);
  else if (freq === 'unico') equivalenteMensualCents = pendiente;

  let etiquetaPlazo = '';
  if (pendiente <= 0) {
    etiquetaPlazo = 'Liquidada ✔';
  } else if (freq === 'unico' || totalCuotas === 1) {
    if (diasParaVencer !== null) {
      etiquetaPlazo = diasParaVencer < 0 ? `Pago único vencido hace ${Math.abs(diasParaVencer)}d`
        : diasParaVencer === 0 ? 'Pago único • vence HOY'
        : diasParaVencer === 1 ? 'Pago único • vence mañana'
        : `Pago único • en ${diasParaVencer} día(s)`;
    } else {
      etiquetaPlazo = 'Pago único';
    }
  } else {
    const freqLb = freq === 'semanal' ? 'semanal' : freq === 'quincenal' ? 'quincenal' : 'mensual';
    const cuotaActual = Math.min(totalCuotas, pagosHechos + 1);
    etiquetaPlazo = `${cuotasRestantes} pago(s) restante(s) (${cuotaActual}/${totalCuotas} • ${freqLb})`;
  }

  let tiempoRestanteCorto = '';
  if (pendiente <= 0) tiempoRestanteCorto = '0 días';
  else if (diasParaVencer !== null) {
    if (diasParaVencer <= 0) tiempoRestanteCorto = diasParaVencer === 0 ? 'Hoy' : `Vencida (${Math.abs(diasParaVencer)}d)`;
    else if (diasParaVencer < 14) tiempoRestanteCorto = `${diasParaVencer} día(s)`;
    else if (diasParaVencer < 50) tiempoRestanteCorto = `${Math.ceil(diasParaVencer / 7)} sem.`;
    else tiempoRestanteCorto = `${+(diasParaVencer / 30.4).toFixed(1)} meses`;
  } else {
    if (freq === 'semanal') tiempoRestanteCorto = `${cuotasRestantes} sem.`;
    else if (freq === 'quincenal') tiempoRestanteCorto = `${cuotasRestantes} qnas`;
    else tiempoRestanteCorto = `${cuotasRestantes} mes(es)`;
  }

  return {
    pendiente, original, freq, fechaLimite, totalCuotas, pagosHechos,
    cuotasRestantes, cuotaBase, equivalenteMensualCents,
    diasParaVencer, diasProxPago, etiquetaPlazo, tiempoRestanteCorto
  };
}

function getDebtDatesInMonth(debt, year, month) {
  if (Number(debt.saldoPendienteCents || 0) <= 0) return [];
  const lastDay = new Date(year, month + 1, 0).getDate();
  const mm = String(month + 1).padStart(2, '0');
  const ym = `${year}-${mm}`;
  const monthStart = `${ym}-01`;
  const monthEnd = `${ym}-${String(lastDay).padStart(2, '0')}`;

  const freq = debt.frecuenciaPago || 'mensual';
  const dm = getDebtMetrics(debt);
  const startDate = debt.proximoPago || debt.fechaInicio || hoy();
  const endDate = debt.fechaLimite || '';

  // 1. Pago único o plazo en días (<= 30 días y 1 cuota): SOLO aparece en su fecha exacta
  if (freq === 'unico' || (debt.plazoUnidad === 'dias' && dm.totalCuotas === 1)) {
    const target = endDate || debt.proximoPago || nextDateForDay(debt.diaLimite || 15);
    if (target >= monthStart && target <= monthEnd) {
      return [{ fecha: target, montoCents: debt.saldoPendienteCents, cuotaLabel: 'Pago único' }];
    }
    return [];
  }

  // 2. Pagos periódicos (semanal / quincenal / mensual) con tope estricto en fechaLimite o cuotas restantes
  const out = [];
  const maxCuotas = Math.min(60, Math.max(1, dm.cuotasRestantes));
  let curStr = startDate;
  const paidCount = dm.pagosHechos;

  for (let i = 0; i < maxCuotas; i++) {
    if (endDate && curStr > endDate && i > 0) break;
    if (curStr > monthEnd) break;
    if (curStr >= monthStart && curStr <= monthEnd) {
      const cuotaNum = Math.min(dm.totalCuotas, paidCount + i + 1);
      const isLast = (i === maxCuotas - 1) || (endDate && curStr === endDate);
      const remAfterPrev = Math.max(0, debt.saldoPendienteCents - (i * dm.cuotaBase));
      const amt = isLast ? Math.min(remAfterPrev, debt.saldoPendienteCents) : Math.min(dm.cuotaBase, remAfterPrev);
      if (amt > 0) {
        out.push({
          fecha: curStr,
          montoCents: amt,
          cuotaLabel: dm.totalCuotas > 1 ? `${cuotaNum}/${dm.totalCuotas}` : 'Cuota'
        });
      }
    }
    curStr = advanceDateByFrequency(curStr, freq);
  }
  return out;
}

function simulateDebtPlan(deudas, extraMonthlyCents = 0, method = 'avalancha') {
  const active = deudas.filter(x => Number(x.saldoPendienteCents || 0) > 0).map(x => {
    const dm = getDebtMetrics(x);
    return {
      id: x.id, nombre: x.nombre, balance: Number(x.saldoPendienteCents),
      apr: Number(x.tasaAnual || 0),
      minPay: Math.max(100, dm.equivalenteMensualCents || Number(x.pagoMinimoCents || Math.ceil(Number(x.saldoPendienteCents) * 0.1))),
      diasParaVencer: dm.diasParaVencer,
      tiempoCorto: dm.tiempoRestanteCorto
    };
  });
  if (!active.length) return { meses: 0, textoPlazo: '0 días', totalInteresCents: 0, orden: [], supuesto: 'No hay deudas activas.' };

  // Si todas las deudas tienen plazo <= 45 días y 0% tasa, reporta días exactos sin inflar a meses
  const allShort = active.every(x => x.diasParaVencer !== null && x.diasParaVencer <= 45 && x.apr === 0);
  if (allShort && Number(extraMonthlyCents || 0) === 0) {
    const maxDays = Math.max(1, ...active.map(x => Math.max(1, x.diasParaVencer)));
    return {
      meses: 1,
      textoPlazo: maxDays < 14 ? `${maxDays} día(s)` : `${Math.ceil(maxDays / 7)} semana(s) (${maxDays} días)`,
      totalInteresCents: 0,
      orden: active.sort((a, b) => (a.diasParaVencer || 999) - (b.diasParaVencer || 999)).map((x, idx) => ({ posicion: idx + 1, nombre: x.nombre, apr: x.apr, mesesLiquidacion: x.tiempoCorto })),
      supuesto: 'Cálculo exacto basado en las fechas límite de tus deudas a corto plazo.'
    };
  }

  const order = [...active].sort((a, b) => method === 'avalancha' ? (b.apr - a.apr || a.balance - b.balance) : (a.balance - b.balance || b.apr - a.apr));
  let meses = 0, totalInteresCents = 0;
  const finishMap = {};

  while (order.some(x => x.balance > 0) && meses < 360) {
    meses++;
    let freedBudget = Number(extraMonthlyCents || 0);
    order.forEach(debt => {
      if (debt.balance <= 0) { freedBudget += debt.minPay; return; }
      const interest = Math.round(debt.balance * (debt.apr / 100 / 12));
      totalInteresCents += interest;
      debt.balance += interest;
      const pay = Math.min(debt.balance, debt.minPay);
      debt.balance -= pay;
      if (debt.balance <= 0 && !finishMap[debt.id]) finishMap[debt.id] = meses;
    });
    for (const debt of order) {
      if (freedBudget <= 0) break;
      if (debt.balance <= 0) continue;
      const extraPay = Math.min(debt.balance, freedBudget);
      debt.balance -= extraPay;
      freedBudget -= extraPay;
      if (debt.balance <= 0 && !finishMap[debt.id]) finishMap[debt.id] = meses;
    }
  }
  const textoPlazo = meses === 1 ? '1 mes (o menos)' : `${meses} meses`;
  return {
    meses, textoPlazo, totalInteresCents,
    orden: order.map((x, idx) => ({ posicion: idx + 1, nombre: x.nombre, apr: x.apr, mesesLiquidacion: finishMap[x.id] || meses })),
    supuesto: `Supuesto: tasas fijas sin cargos nuevos, cuotas programadas + ${fmtCents(extraMonthlyCents)} extra/mes (${method === 'avalancha' ? 'Avalancha' : 'Bola de Nieve'}).`
  };
}

function getRecurringDatesInMonth(r, year, month) {
  const lastDay = new Date(year, month + 1, 0).getDate();
  const mm = String(month + 1).padStart(2, '0');
  const freq = r.frecuencia || 'mensual';
  const anchorStr = r.proximaFecha || nextDateForDay(r.diaPago || 15);
  const anchorParts = anchorStr.split('-').map(n => parseInt(n, 10));
  const ay = anchorParts[0] || year;
  const am = (anchorParts[1] || (month + 1)) - 1;
  const ad = Math.min(31, Math.max(1, r.diaPago || anchorParts[2] || 15));

  if (freq === 'mensual') {
    const dd = String(Math.min(ad, lastDay)).padStart(2, '0');
    return [`${year}-${mm}-${dd}`];
  }
  if (freq === 'bimestral') {
    const monthDiff = (year - ay) * 12 + (month - am);
    if (Math.abs(monthDiff) % 2 !== 0) return [];
    const dd = String(Math.min(ad, lastDay)).padStart(2, '0');
    return [`${year}-${mm}-${dd}`];
  }
  if (freq === 'anual') {
    if (month !== am) return [];
    const dd = String(Math.min(ad, lastDay)).padStart(2, '0');
    return [`${year}-${mm}-${dd}`];
  }
  if (freq === 'quincenal') {
    const d1 = Math.min(ad <= 15 ? ad : Math.max(1, ad - 15), 15);
    const d2 = Math.min(d1 + 15, lastDay);
    return [
      `${year}-${mm}-${String(d1).padStart(2, '0')}`,
      `${year}-${mm}-${String(d2).padStart(2, '0')}`
    ];
  }
  if (freq === 'semanal') {
    const out = [];
    const targetStart = new Date(year, month, 1, 12, 0, 0);
    const targetEnd = new Date(year, month, lastDay, 12, 0, 0);
    const anchorDate = new Date(ay, am, Math.min(ad, 28), 12, 0, 0);
    const diffDays = Math.floor((targetStart - anchorDate) / 86400000);
    const offset = ((diffDays % 7) + 7) % 7;
    const first = new Date(targetStart.getTime() + ((7 - offset) % 7) * 86400000);
    for (let cur = new Date(first); cur <= targetEnd; cur.setDate(cur.getDate() + 7)) {
      out.push(`${year}-${mm}-${String(cur.getDate()).padStart(2, '0')}`);
    }
    return out;
  }
  const dd = String(Math.min(ad, lastDay)).padStart(2, '0');
  return [`${year}-${mm}-${dd}`];
}

function getCalendarEvents(d, yearOpt = null, monthOpt = null) {
  const events = [];
  const now = new Date();
  const y = (yearOpt !== null && yearOpt !== undefined) ? Number(yearOpt) : now.getFullYear();
  const m = (monthOpt !== null && monthOpt !== undefined) ? Number(monthOpt) : now.getMonth();
  const last = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');
  const targetYm = `${y}-${mm}`;
  const isCurrentOrPastMonth = targetYm <= mesActualStr();

  // 1. Fechas de nómina
  String(d.config.fechasPago || '15,30').split(/[^0-9]+/).map(n => parseInt(n, 10)).filter(n => n >= 1 && n <= 31).forEach(pd => {
    events.push({
      id: `nom_${targetYm}_${pd}`,
      fecha: `${y}-${mm}-${String(Math.min(pd, last)).padStart(2, '0')}`,
      titulo: 'Nómina',
      etiquetaCorta: 'Nómina',
      tipo: 'nomina',
      categoria: 'Nómina / Ingresos',
      montoCents: d.config.frecuenciaPago === 'mensual' ? d.config.ingresoMensualCents : d.config.ingresoQuincenalCents,
      realizado: false
    });
  });

  // 2. Pagos recurrentes y suscripciones (Netflix, Spotify, Luz, Internet, etc.)
  d.recurrentes.filter(r => r.activo).forEach(r => {
    const dates = getRecurringDatesInMonth(r, y, m);
    dates.forEach((f, idx) => {
      const pagadoEsteMes = r.ultimoPagoMes === targetYm || (isCurrentOrPastMonth && Array.isArray(r.pagosMeses) && r.pagosMeses.includes(targetYm));
      events.push({
        id: `rec_${r.id}_${idx}`,
        refId: r.id,
        fecha: f,
        titulo: r.nombre,
        etiquetaCorta: String(r.nombre || 'Pago').slice(0, 10),
        tipo: r.categoria === 'Suscripciones' ? 'suscripcion' : 'servicio',
        categoria: r.categoria || 'Servicios',
        frecuencia: r.frecuencia || 'mensual',
        cuentaId: r.cuentaId,
        montoCents: r.montoCents,
        realizado: pagadoEsteMes
      });
    });
  });

  // 3. Deudas y MSI activos — respetando plazo exacto, fecha límite y frecuencia
  d.deudas.filter(x => x.saldoPendienteCents > 0).forEach(x => {
    const debtDates = getDebtDatesInMonth(x, y, m);
    debtDates.forEach((dd, idx) => {
      const abonoEnFecha = (x.abonos || []).some(a => a.fecha === dd.fecha || (x.frecuenciaPago === 'mensual' && (a.fecha || '').startsWith(targetYm)));
      const shortName = String(x.nombre || 'Deuda').slice(0, 7);
      const shortTag = dd.cuotaLabel === 'Pago único' ? `Vence ${shortName}` : `${shortName} ${dd.cuotaLabel}`;
      events.push({
        id: `deuda_${x.id}_${idx}`,
        refId: x.id,
        fecha: dd.fecha,
        titulo: `${x.nombre} (${dd.cuotaLabel})`,
        etiquetaCorta: shortTag.slice(0, 12),
        tipo: 'deuda',
        categoria: 'Deuda',
        frecuencia: x.frecuenciaPago || 'mensual',
        montoCents: dd.montoCents,
        realizado: abonoEnFecha
      });
    });
  });

  // 4. Tarjetas de Crédito: día de corte y fecha límite de pago
  d.cuentas.filter(c => c.tipo === 'credito').forEach(c => {
    const diaCorte = Math.min(Number(c.diaCorte || 15), last);
    events.push({
      id: `tc_corte_${c.id}`,
      refId: c.id,
      fecha: `${y}-${mm}-${String(diaCorte).padStart(2, '0')}`,
      titulo: `Corte TC: ${c.nombre}`,
      etiquetaCorta: `Corte ${String(c.nombre || 'TC').slice(0, 5)}`,
      tipo: 'corte_tc',
      categoria: 'Tarjeta',
      montoCents: 0,
      realizado: false
    });
    const diaPago = Math.min(Number(c.diaPago || 5), last);
    events.push({
      id: `tc_${c.id}`,
      refId: c.id,
      fecha: `${y}-${mm}-${String(diaPago).padStart(2, '0')}`,
      titulo: `Pago TC: ${c.nombre}`,
      etiquetaCorta: `Pago ${String(c.nombre || 'TC').slice(0, 6)}`,
      tipo: 'tarjeta',
      categoria: 'Tarjeta',
      montoCents: Math.max(0, Number(c.saldoCents || 0)),
      realizado: false
    });
  });

  // 5. Eventos manuales / únicos agendados en ese mes
  (d.calendarioEventos || []).filter(ev => (ev.fecha || '').startsWith(targetYm)).forEach(ev => {
    events.push({
      ...ev,
      id: `cal_${ev.id}`,
      refId: ev.id,
      etiquetaCorta: String(ev.titulo || 'Evento').slice(0, 10)
    });
  });

  return events.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
}

function getUpcomingPaymentsRadar(d, daysAhead = 14) {
  const now = new Date();
  const todayStr = hoy();
  const limitDate = new Date(now.getTime() + daysAhead * 86400000);
  const limitStr = `${limitDate.getFullYear()}-${String(limitDate.getMonth() + 1).padStart(2, '0')}-${String(limitDate.getDate()).padStart(2, '0')}`;
  const pastLimit = new Date(now.getTime() - 7 * 86400000);
  const pastStr = `${pastLimit.getFullYear()}-${String(pastLimit.getMonth() + 1).padStart(2, '0')}-${String(pastLimit.getDate()).padStart(2, '0')}`;

  // Une mes actual + mes siguiente (para no cortar eventos cuando es fin de mes)
  const evCur = getCalendarEvents(d, now.getFullYear(), now.getMonth());
  const nextM = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const evNext = getCalendarEvents(d, nextM.getFullYear(), nextM.getMonth());
  const seen = new Set();
  const all = [...evCur, ...evNext].filter(e => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    return !e.realizado && e.tipo !== 'nomina' && e.fecha >= pastStr && e.fecha <= limitStr;
  });

  return all.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
}

function getCalendarMonthSummary(events, d = null) {
  const todayStr = hoy();
  const incomes = events.filter(e => e.tipo === 'nomina');
  const outflows = events.filter(e => e.tipo !== 'nomina' && e.tipo !== 'corte_tc');

  let ingresosMesCents = 0, totalPagosCents = 0, pagadoCents = 0, pendienteCents = 0;
  let q1Cents = 0, q1Count = 0, q2Cents = 0, q2Count = 0;
  let q1IngCents = 0, q2IngCents = 0;
  let subsCents = 0, subsCount = 0, deudasCents = 0, deudasCount = 0;
  let urgentesCount = 0, vencidosCount = 0;

  incomes.forEach(e => {
    const amt = Number(e.montoCents || 0);
    const day = parseInt((e.fecha || '0000-00-15').slice(8, 10), 10);
    ingresosMesCents += amt;
    if (day <= 15) q1IngCents += amt;
    else q2IngCents += amt;
  });

  outflows.forEach(e => {
    const amt = Number(e.montoCents || 0);
    const day = parseInt((e.fecha || '0000-00-15').slice(8, 10), 10);
    totalPagosCents += amt;
    if (e.realizado) pagadoCents += amt;
    else {
      pendienteCents += amt;
      const diff = daysBetweenDates(todayStr, e.fecha);
      if (diff < 0) vencidosCount++;
      else if (diff <= 5) urgentesCount++;
    }

    if (day <= 15) { q1Cents += amt; q1Count++; }
    else { q2Cents += amt; q2Count++; }

    if (e.tipo === 'suscripcion') { subsCents += amt; subsCount++; }
    if (e.tipo === 'deuda') { deudasCents += amt; deudasCount++; }
  });

  const ingFallback = d ? Number(d.config.ingresoMensualCents || 0) : 0;
  const ingRef = ingresosMesCents > 0 ? ingresosMesCents : ingFallback;
  const balanceProyectadoCents = ingRef - totalPagosCents;
  const q1BalanceCents = (q1IngCents || Math.round(ingRef / 2)) - q1Cents;
  const q2BalanceCents = (q2IngCents || Math.round(ingRef / 2)) - q2Cents;

  return {
    ingresosMesCents: ingRef, totalPagosCents, pagadoCents, pendienteCents, balanceProyectadoCents,
    q1Cents, q1Count, q1BalanceCents, q2Cents, q2Count, q2BalanceCents,
    subsCents, subsCount, deudasCents, deudasCount, urgentesCount, vencidosCount
  };
}

function getAnalytics(d) {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const label = dt.toLocaleDateString('es-MX', { month: 'short' });
    const movs = d.movimientos.filter(m => (m.fecha || '').startsWith(key));
    const ing = movs.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
    const gas = movs.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);
    months.push({ key, label, ingCents: ing, gasCents: gas, ahorroCents: Math.max(0, ing - gas) });
  }

  const mes = mesActualStr();
  const gastosMes = d.movimientos.filter(m => m.tipo === 'gasto' && (m.fecha || '').startsWith(mes));
  const porCategoria = {};
  gastosMes.forEach(m => { porCategoria[m.categoria] = (porCategoria[m.categoria] || 0) + m.montoCents; });
  const catList = Object.entries(porCategoria).map(([categoria, montoCents]) => ({ categoria, montoCents })).sort((a, b) => b.montoCents - a.montoCents);

  const umbral = Number(d.config.umbralHormigaCents || toCents(150));
  const hormigaList = gastosMes.filter(m => m.montoCents <= umbral);
  const hormigaTotalCents = hormigaList.reduce((a, b) => a + b.montoCents, 0);
  const totalGastosMes = gastosMes.reduce((a, b) => a + b.montoCents, 0);
  const hormigaPct = totalGastosMes > 0 ? Math.round((hormigaTotalCents / totalGastosMes) * 100) : 0;

  const recMensualCents = d.recurrentes.filter(r => r.activo).reduce((a, r) => {
    if (r.frecuencia === 'semanal') return a + r.montoCents * 4;
    if (r.frecuencia === 'quincenal') return a + r.montoCents * 2;
    if (r.frecuencia === 'bimestral') return a + Math.round(r.montoCents / 2);
    if (r.frecuencia === 'anual') return a + Math.round(r.montoCents / 12);
    return a + r.montoCents;
  }, 0);

  return { months, catList, hormigaCount: hormigaList.length, hormigaTotalCents, hormigaPct, umbralHormigaCents: umbral, recMensualCents, recAnualCents: recMensualCents * 12 };
}

function answerFinancialQuestionLocal(d, qRaw) {
  const q = String(qRaw || '').trim().toLowerCase();
  const s = getFinancialSummary(d);
  const an = getAnalytics(d);

  const extraMatch = q.match(/(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
  if (extraMatch && /(si ahorro|ahorr.*adicional|ahorrar.*mas|ahorrar.*más|pasaria|pasaría)/i.test(q)) {
    const extra = toCents(extraMatch[1].replace(/,/g, ''));
    const isQ = /quincen/i.test(q);
    const mensualExtra = isQ ? extra * 2 : extra;
    return [
      `<strong>Estimación de ahorro adicional (${isQ ? fmtCents(extra) + '/quincena' : fmtCents(extra) + '/mes'}):</strong>`,
      `• En 3 meses: <strong>+${fmtCents(mensualExtra * 3)}</strong> | En 6 meses: <strong>+${fmtCents(mensualExtra * 6)}</strong> | En 12 meses: <strong>+${fmtCents(mensualExtra * 12)}</strong>.`,
      `<span class="text-muted">Supuesto: aportación constante sin retiros sobre tu ahorro confirmado (${fmtCents(s.ahorroAcumuladoCents)}).</span>`
    ].join('<br>');
  }
  if (/(deuda|liquidar|terminar.*pagar|avalancha|bola de nieve)/i.test(q)) {
    if (!d.deudas.some(x => x.saldoPendienteCents > 0)) return `<strong>Dato confirmado:</strong> No tienes deudas activas (Saldo TC: ${fmtCents(s.pasivosTCCents)}).`;
    const av = simulateDebtPlan(d.deudas, 0, 'avalancha');
    const bn = simulateDebtPlan(d.deudas, 0, 'bola_nieve');
    return `<strong>Deuda pendiente confirmada:</strong> ${fmtCents(s.pasivosDeudasCents)}<br>• Avalancha: ${av.meses} meses (interés est. ${fmtCents(av.totalInteresCents)})<br>• Bola de Nieve: ${bn.meses} meses (interés est. ${fmtCents(bn.totalInteresCents)})`;
  }
  const matchedCat = d.categorias.find(c => q.includes(c.nombre.toLowerCase())) || (q.includes('comida') ? { nombre: 'Alimentación' } : null);
  if (matchedCat && /(gast|cuanto|cuánto)/i.test(q)) {
    const mes = mesActualStr();
    const totalMes = d.movimientos.filter(m => m.tipo === 'gasto' && m.categoria === matchedCat.nombre && (m.fecha || '').startsWith(mes)).reduce((a, b) => a + b.montoCents, 0);
    const totalPer = d.movimientos.filter(m => m.tipo === 'gasto' && m.categoria === matchedCat.nombre && isInRange(m.fecha, s.range)).reduce((a, b) => a + b.montoCents, 0);
    return `<strong>${esc(matchedCat.nombre)} (confirmado):</strong> Este mes <strong>${fmtCents(totalMes)}</strong> • Periodo actual (${s.range.label}): <strong>${fmtCents(totalPer)}</strong>.`;
  }
  if (/(hoy|diario|puedo gastar|disponible|alcanza)/i.test(q)) {
    return `<strong>Hoy (confirmado):</strong> Disponible real <strong>${fmtCents(s.dineroDisponibleCents)}</strong> • Pagos pendientes ${fmtCents(s.recurrentesPendientesCents)} • Margen seguro: <strong>${fmtCents(s.gastoDiarioPermitidoCents)}/día</strong> por ${s.diasHastaPago} día(s).`;
  }
  return [
    `<strong>Resumen (${s.range.label}):</strong> Ingresos <strong class="text-pos">${fmtCents(s.ingresosMesCents)}</strong> | Gastos <strong class="text-neg">${fmtCents(s.gastosMesCents)}</strong>`,
    `• Disponible real: <strong>${fmtCents(s.dineroDisponibleCents)}</strong> (${fmtCents(s.gastoDiarioPermitidoCents)}/día) • Patrimonio: <strong>${fmtCents(s.patrimonioNetoCents)}</strong>`,
    an.catList[0] ? `• Mayor gasto del mes: <strong>${esc(an.catList[0].categoria)}</strong> (${fmtCents(an.catList[0].montoCents)}).` : ''
  ].filter(Boolean).join('<br>');
}

function suggestCategoryForText(text) {
  for (const r of AUTO_CAT_RULES) if (r.re.test(text)) return r.cat;
  const low = String(text || '').trim().toLowerCase();
  if (low.length >= 3 && window.db && Array.isArray(db.movimientos)) {
    const prev = db.movimientos.find(m => m.tipo === 'gasto' && (m.descripcion || '').toLowerCase().includes(low));
    if (prev) return prev.categoria;
  }
  return null;
}
