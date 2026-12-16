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
  else if (freq === 'anual') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}

// -------------------- BASE DE DATOS Y MIGRACIÓN SEGURA (v2/v3/v4 -> v5) --------------------
function emptyDB() {
  return {
    version: 5,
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
      gmailBancosExtra: ''
    },
    aiCache: {
      briefing: { text: '', model: '', updatedAt: 0 },
      rescue: null
    },
    categorias: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
    cuentas: [
      { id: 1, nombre: 'Nómina / Débito', tipo: 'nomina', saldoInicialCents: 0, saldoCents: 0, limiteCreditoCents: 0, diaCorte: 15, diaPago: 5 },
      { id: 2, nombre: 'Efectivo', tipo: 'efectivo', saldoInicialCents: 0, saldoCents: 0, limiteCreditoCents: 0 }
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

  if (raw.version === 4 || raw.version === 5) {
    const d = { ...base, ...raw, version: 5 };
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
    if (!Array.isArray(d.historialCambios)) d.historialCambios = [];
    d.fondoEmergencia = { ...base.fondoEmergencia, ...(raw.fondoEmergencia || {}) };
    if (!Array.isArray(d.fondoEmergencia.aportaciones)) d.fondoEmergencia.aportaciones = [];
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

  d.movimientos.forEach(m => {
    const amt = Number(m.montoCents || 0);
    const src = acctMap[m.cuentaId];
    const dst = m.cuentaDestinoId ? acctMap[m.cuentaDestinoId] : null;
    if (!src) return;
    const srcIsCredit = src.tipo === 'credito';

    if (m.tipo === 'gasto') src.saldoCents += srcIsCredit ? amt : -amt;
    else if (m.tipo === 'ingreso') src.saldoCents += srcIsCredit ? -amt : amt;
    else if (m.tipo === 'transferencia') {
      src.saldoCents += srcIsCredit ? amt : -amt;
      if (dst) dst.saldoCents += dst.tipo === 'credito' ? -amt : amt;
    } else if (m.tipo === 'pago_tarjeta') {
      src.saldoCents -= amt;
      if (dst) dst.saldoCents = Math.max(0, dst.saldoCents - amt);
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

// -------------------- PERIODOS Y MÉTRICAS --------------------
function getPeriodRange(mode = 'quincenal', refDate = new Date()) {
  const y = refDate.getFullYear(), m = refDate.getMonth(), day = refDate.getDate();
  const lastDay = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');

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

  const activosCents = d.cuentas.filter(c => c.tipo !== 'credito').reduce((a, c) => a + Number(c.saldoCents || 0), 0);
  const pasivosTCCents = d.cuentas.filter(c => c.tipo === 'credito').reduce((a, c) => a + Math.max(0, Number(c.saldoCents || 0)), 0);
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

  const factor = mode === 'quincenal' ? 0.5 : 1;
  const presupuestoItems = d.presupuestos.map(p => {
    const limitePeriodoCents = Math.round(Number(p.limiteCents || 0) * factor);
    const gastadoCents = movsPeriodo.filter(m => m.tipo === 'gasto' && m.categoria === p.categoria).reduce((a, b) => a + b.montoCents, 0);
    const restanteCents = limitePeriodoCents - gastadoCents;
    const pct = limitePeriodoCents > 0 ? Math.round((gastadoCents / limitePeriodoCents) * 100) : 0;
    return { ...p, limitePeriodoCents, gastadoCents, restanteCents, pct };
  });

  const presupuestoAsignadoCents = presupuestoItems.reduce((a, p) => a + p.limitePeriodoCents, 0);
  const ingresoPlanCents = mode === 'quincenal' ? Number(d.config.ingresoQuincenalCents || 0) : Number(d.config.ingresoMensualCents || 0);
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
    activosCents, pasivosTCCents, pasivosDeudasCents, pasivosTotalesCents, patrimonioNetoCents,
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

// -------------------- GENERADOR LOCAL DE PLAN DE ONBOARDING --------------------
function buildLocalOnboardingPlan(ans) {
  const freq = ans.frecuenciaPago || 'quincenal';
  const montoPago = toCents(ans.montoPago || 8000);
  const ingMensual = freq === 'mensual' ? montoPago : freq === 'semanal' ? montoPago * 4 : montoPago * 2;
  const ingQuincenal = Math.round(ingMensual / 2);

  const pagosFijosMes = (ans.recurrentes || []).reduce((a, r) => a + toCents(r.monto), 0);
  const deudasMinMes = (ans.deudas || []).reduce((a, x) => a + toCents(x.pagoMinimo), 0);
  const libreDespuesFijos = Math.max(0, ingMensual - pagosFijosMes - deudasMinMes);

  // Porcentaje de ahorro sugerido según objetivo principal
  let pctAhorro = 0.20;
  if (ans.objetivoPrincipal === 'emergencia' || ans.objetivoPrincipal === 'meta') pctAhorro = 0.25;
  else if (ans.objetivoPrincipal === 'deudas') pctAhorro = 0.10;

  const ahorroMensual = Math.min(Math.round(libreDespuesFijos * 0.45), Math.round(ingMensual * pctAhorro));
  const ahorroQuincenal = Math.round(ahorroMensual / 2);
  const varMensual = Math.max(0, libreDespuesFijos - ahorroMensual);

  const servFijo = (ans.recurrentes || []).filter(r => r.categoria === 'Servicios').reduce((a, r) => a + toCents(r.monto), 0);
  const subsFijo = (ans.recurrentes || []).filter(r => r.categoria === 'Suscripciones').reduce((a, r) => a + toCents(r.monto), 0);

  const presupuestos = [
    { categoria: 'Alimentación', limiteCents: Math.max(toCents(1200), Math.round(varMensual * 0.42)), tipoGasto: 'variable' },
    { categoria: 'Transporte', limiteCents: Math.round(varMensual * 0.14), tipoGasto: 'variable' },
    { categoria: 'Gasolina', limiteCents: Math.round(varMensual * 0.12), tipoGasto: 'variable' },
    { categoria: 'Gustos personales', limiteCents: Math.round(varMensual * 0.16), tipoGasto: 'variable' },
    { categoria: 'Compras', limiteCents: Math.round(varMensual * 0.10), tipoGasto: 'variable' },
    { categoria: 'Salud', limiteCents: Math.round(varMensual * 0.06), tipoGasto: 'variable' }
  ].filter(p => p.limiteCents >= toCents(200));

  if (servFijo > 0) presupuestos.push({ categoria: 'Servicios', limiteCents: servFijo, tipoGasto: 'fijo' });
  if (subsFijo > 0) presupuestos.push({ categoria: 'Suscripciones', limiteCents: subsFijo, tipoGasto: 'fijo' });

  const objetivoNombre = ans.metaNombre || (
    ans.objetivoPrincipal === 'emergencia' ? 'Fondo de Emergencia (3 meses)' :
    ans.objetivoPrincipal === 'deudas' ? 'Fondo Anti-Deudas' : 'Mi Primera Meta de Ahorro'
  );
  const objetivoMonto = toCents(ans.metaMonto || 0) || (ans.objetivoPrincipal === 'emergencia' ? ingMensual * 3 : ingMensual);

  return {
    ingresoMensualCents: ingMensual,
    ingresoQuincenalCents: ingQuincenal,
    ahorroQuincenalCents: ahorroQuincenal,
    presupuestos,
    metaSugerida: { nombre: objetivoNombre, objetivoCents: objetivoMonto, fechaLimite: ans.metaFecha || '' },
    consejo: `Con un ingreso mensual de ${fmtCents(ingMensual)} y compromisos fijos/deudas de ${fmtCents(pagosFijosMes + deudasMinMes)}, te sugiero apartar ${fmtCents(ahorroQuincenal)} cada quincena y mantener tus gastos variables dentro de ${fmtCents(varMensual)}/mes.`
  };
}

// -------------------- METAS, DEUDAS, CALENDARIO, ANÁLISIS, IA LOCAL --------------------
function getGoalMetrics(goal) {
  const objetivo = Math.max(1, Number(goal.objetivoCents || 0));
  const acumulado = Number(goal.acumuladoCents || 0);
  const faltante = Math.max(0, objetivo - acumulado);
  const pct = Math.min(100, Math.round((acumulado / objetivo) * 100));

  let diasRestantes = null, reqDiario = 0, reqSemanal = 0, reqQuincenal = 0, reqMensual = 0;
  if (goal.fechaLimite && faltante > 0) {
    const diffMs = new Date(goal.fechaLimite + 'T12:00:00') - new Date(hoy() + 'T12:00:00');
    diasRestantes = Math.max(1, Math.ceil(diffMs / 86400000));
    reqDiario = Math.ceil(faltante / diasRestantes);
    reqSemanal = Math.ceil(faltante / Math.max(1, diasRestantes / 7));
    reqQuincenal = Math.ceil(faltante / Math.max(1, diasRestantes / 15));
    reqMensual = Math.ceil(faltante / Math.max(1, diasRestantes / 30));
  }

  let proyeccionTexto = 'Sin aportaciones aún para proyectar fecha.';
  const aps = goal.aportaciones || [];
  if (faltante === 0) proyeccionTexto = 'Objetivo cumplido al 100%.';
  else if (aps.length > 0) {
    const totalAps = aps.reduce((a, b) => a + Number(b.montoCents || 0), 0);
    const firstDate = aps[aps.length - 1].fecha || goal.fechaCreacion || hoy();
    const mesesTrans = Math.max(1, (new Date(hoy() + 'T12:00:00') - new Date(firstDate + 'T12:00:00')) / (86400000 * 30));
    const ritmoMensual = Math.round(totalAps / mesesTrans);
    if (ritmoMensual > 0) {
      const estDate = new Date();
      estDate.setMonth(estDate.getMonth() + Math.ceil(faltante / ritmoMensual));
      proyeccionTexto = `Est. ${estDate.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' })} (ritmo: ${fmtCents(ritmoMensual)}/mes)`;
    }
  }
  return { faltante, pct, diasRestantes, reqDiario, reqSemanal, reqQuincenal, reqMensual, proyeccionTexto };
}

function simulateDebtPlan(deudas, extraMonthlyCents = 0, method = 'avalancha') {
  const active = deudas.filter(x => Number(x.saldoPendienteCents || 0) > 0).map(x => ({
    id: x.id, nombre: x.nombre, balance: Number(x.saldoPendienteCents),
    apr: Number(x.tasaAnual || 0), minPay: Math.max(100, Number(x.pagoMinimoCents || Math.ceil(Number(x.saldoPendienteCents) * 0.05)))
  }));
  if (!active.length) return { meses: 0, totalInteresCents: 0, orden: [], supuesto: 'No hay deudas activas.' };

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
  return {
    meses, totalInteresCents,
    orden: order.map((x, idx) => ({ posicion: idx + 1, nombre: x.nombre, apr: x.apr, mesesLiquidacion: finishMap[x.id] || meses })),
    supuesto: `Supuesto: tasas fijas sin cargos nuevos, mínimos + ${fmtCents(extraMonthlyCents)} extra/mes (${method === 'avalancha' ? 'Avalancha' : 'Bola de Nieve'}).`
  };
}

function getCalendarEvents(d) {
  const events = [];
  const mes = mesActualStr();
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), last = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');

  String(d.config.fechasPago || '15,30').split(/[^0-9]+/).map(n => parseInt(n, 10)).filter(n => n >= 1 && n <= 31).forEach(pd => {
    events.push({
      id: `nom_${pd}`, fecha: `${y}-${mm}-${String(Math.min(pd, last)).padStart(2, '0')}`,
      titulo: 'Pago de Nómina', tipo: 'nomina',
      montoCents: d.config.frecuenciaPago === 'mensual' ? d.config.ingresoMensualCents : d.config.ingresoQuincenalCents, realizado: false
    });
  });
  d.recurrentes.filter(r => r.activo).forEach(r => {
    events.push({
      id: `rec_${r.id}`, refId: r.id, fecha: r.proximaFecha || nextDateForDay(15),
      titulo: r.nombre, tipo: r.categoria === 'Suscripciones' ? 'suscripcion' : 'servicio',
      montoCents: r.montoCents, realizado: r.ultimoPagoMes === mes
    });
  });
  d.deudas.filter(x => x.saldoPendienteCents > 0).forEach(x => {
    events.push({
      id: `deuda_${x.id}`, refId: x.id, fecha: x.proximoPago || nextDateForDay(x.diaLimite || 15),
      titulo: `Pago deuda: ${x.nombre}`, tipo: 'deuda', montoCents: x.pagoMinimoCents, realizado: false
    });
  });
  d.cuentas.filter(c => c.tipo === 'credito' && c.saldoCents > 0).forEach(c => {
    events.push({
      id: `tc_${c.id}`, refId: c.id, fecha: nextDateForDay(c.diaPago || 5),
      titulo: `Pago TC: ${c.nombre}`, tipo: 'tarjeta', montoCents: c.saldoCents, realizado: false
    });
  });
  (d.calendarioEventos || []).forEach(ev => events.push({ ...ev, id: `cal_${ev.id}`, refId: ev.id }));
  return events.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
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
