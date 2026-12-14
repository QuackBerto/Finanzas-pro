// ==================== FINANZAS PRO 4.0 — MOTOR CONTABLE Y ANALÍTICO ====================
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
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function mesActualStr() { return hoy().slice(0, 7); }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function uid() {
  return Date.now() + Math.floor(Math.random() * 10000);
}

function parseDiaNum(str) {
  const m = String(str || '').match(/\d{1,2}/);
  return m ? Math.min(31, Math.max(1, parseInt(m[0], 10))) : 15;
}

// -------------------- BASE DE DATOS VACÍA Y MIGRACIÓN SEGURA --------------------
function emptyDB() {
  return {
    version: 4,
    config: {
      moneda: 'MXN',
      tema: 'dark',
      periodoPresupuesto: 'quincenal', // 'quincenal' | 'mensual'
      frecuenciaPago: 'quincenal',
      ingresoQuincenalCents: toCents(8000),
      ingresoMensualCents: toCents(16000),
      fechasPago: '15,30',
      cuentaPrincipalId: 1,
      alertaPresupuestoPct: 80,
      diasRecordatorio: 3,
      umbralHormigaCents: toCents(150),
      autoLockMode: '30',
      ahorroObjetivoCents: toCents(1600),
      gastosFijosPlanCents: toCents(2800),
      gastosVariablesPlanCents: toCents(3600),
      ultimaCuentaId: 1,
      ultimaCategoria: 'Alimentación'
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
    historialCambios: []
  };
}

function mapLegacyCategory(cat) {
  const c = String(cat || '').trim();
  const map = {
    'Comida': 'Alimentación',
    'Ocio': 'Entretenimiento',
    'Nómina': 'Nómina / Ingresos',
    'Pagos': 'Servicios',
    'Ajuste': 'Otros'
  };
  return map[c] || c || 'Otros';
}

function normalizeDB(raw) {
  const base = emptyDB();
  if (!raw || typeof raw !== 'object') return recalculateAll(base);

  // Si ya es versión 4
  if (raw.version === 4) {
    const d = { ...base, ...raw };
    d.config = { ...base.config, ...(raw.config || {}) };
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
    if (!Array.isArray(d.historialCambios)) d.historialCambios = [];
    d.fondoEmergencia = { ...base.fondoEmergencia, ...(raw.fondoEmergencia || {}) };
    if (!Array.isArray(d.fondoEmergencia.aportaciones)) d.fondoEmergencia.aportaciones = [];
    return recalculateAll(d);
  }

  // MIGRACIÓN SEGURA DESDE v2.x / v3.0 SIN PERDER DATOS
  const d = emptyDB();
  const rc = raw.config || {};
  const ingBase = toCents(rc.ingresoBase || 8000);
  d.config.frecuenciaPago = rc.frecuencia || 'quincenal';
  d.config.periodoPresupuesto = rc.frecuencia === 'mensual' ? 'mensual' : 'quincenal';
  d.config.ingresoQuincenalCents = rc.frecuencia === 'mensual' ? Math.round(ingBase / 2) : ingBase;
  d.config.ingresoMensualCents = rc.frecuencia === 'mensual' ? ingBase : ingBase * 2;
  d.config.fechasPago = String(rc.diaPago || '15,30');
  d.config.cuentaPrincipalId = Number(rc.cuentaPrincipalId || rc.cuentaNominaId || 1);
  d.config.autoLockMode = rc.autoLockMode || '30';
  d.config.moneda = CURRENCY_MAP[rc.moneda] ? rc.moneda : 'MXN';

  // Migrar cuentas preservando saldos exactos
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

  // Migrar movimientos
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

  // Ajustar saldoInicialCents de cuentas migradas para que (saldoInicial + deltas de movimientos existentes) == saldo guardado en v2/v3
  const targetSaldos = {};
  d.cuentas.forEach(c => { targetSaldos[c.id] = c.saldoInicialCents; c.saldoInicialCents = 0; });
  recalculateAccountBalancesOnly(d);
  d.cuentas.forEach(c => {
    const diff = (targetSaldos[c.id] || 0) - c.saldoCents;
    c.saldoInicialCents = diff;
  });

  // Migrar presupuestos
  if (Array.isArray(raw.presupuestos) && raw.presupuestos.length) {
    d.presupuestos = raw.presupuestos.map(p => ({
      id: Number(p.id) || uid(),
      categoria: mapLegacyCategory(p.categoria),
      limiteCents: toCents(p.limite || 0),
      tipoGasto: ['Servicios', 'Suscripciones'].includes(mapLegacyCategory(p.categoria)) ? 'fijo' : 'variable'
    }));
  }

  // Migrar metas
  if (Array.isArray(raw.metas)) {
    d.metas = raw.metas.map(m => ({
      id: Number(m.id) || uid(),
      nombre: m.nombre || 'Meta de ahorro',
      descripcion: m.descripcion || '',
      tipoObjetivo: 'Ahorro libre',
      objetivoCents: toCents(m.objetivo || 0),
      saldoInicialCents: toCents(m.ahorrado || 0),
      acumuladoCents: toCents(m.ahorrado || 0),
      fechaCreacion: m.fechaCreacion || hoy(),
      fechaLimite: m.fechaLimite || '',
      aportaciones: []
    }));
  }

  // Migrar apartados
  if (Array.isArray(raw.apartados)) {
    d.apartados = raw.apartados.map(a => ({
      id: Number(a.id) || uid(),
      nombre: a.nombre || 'Apartado',
      saldoInicialCents: toCents(a.saldo || 0),
      saldoCents: toCents(a.saldo || 0),
      objetivoCents: toCents(a.meta || 0),
      aportaciones: []
    }));
  }

  // Migrar fondo de emergencia
  if (raw.fondoEmergencia) {
    d.fondoEmergencia = {
      saldoInicialCents: toCents(raw.fondoEmergencia.saldo || 0),
      saldoCents: toCents(raw.fondoEmergencia.saldo || 0),
      mesesMeta: Number(raw.fondoEmergencia.mesesMeta || 3),
      aportaciones: []
    };
  }

  // Migrar deudas (desde v2 raw.deudas o v3 raw.pagos)
  if (Array.isArray(raw.deudas)) {
    raw.deudas.forEach(x => {
      d.deudas.push({
        id: Number(x.id) || uid(),
        nombre: x.acreedor || 'Deuda',
        tipo: 'prestamo',
        originalCents: toCents(x.original || x.saldoPendiente || 0),
        saldoBaseCents: toCents(x.saldoPendiente || 0),
        saldoPendienteCents: toCents(x.saldoPendiente || 0),
        tasaAnual: Number(x.tasa || 0),
        pagoMinimoCents: toCents(x.pagoMinimo || 0),
        diaLimite: parseDiaNum(x.vencimiento),
        proximoPago: nextDateForDay(parseDiaNum(x.vencimiento)),
        abonos: []
      });
    });
  }
  if (Array.isArray(raw.suscripciones)) {
    raw.suscripciones.forEach(s => {
      d.recurrentes.push({
        id: Number(s.id) || uid(),
        nombre: s.nombre || 'Suscripción',
        tipo: 'gasto',
        montoCents: toCents(s.monto || 0),
        frecuencia: s.frecuencia || 'mensual',
        cuentaId: d.cuentas[0].id,
        categoria: 'Suscripciones',
        proximaFecha: nextDateForDay(parseDiaNum(s.proximaFecha)),
        ultimoPagoMes: '',
        activo: s.activa !== false
      });
    });
  }
  if (Array.isArray(raw.pagos)) {
    raw.pagos.forEach(p => {
      if (p.tipo === 'deuda') {
        d.deudas.push({
          id: Number(p.id) || uid(),
          nombre: p.nombre || 'Deuda',
          tipo: 'prestamo',
          originalCents: toCents(p.original || p.saldoPendiente || 0),
          saldoBaseCents: toCents(p.saldoPendiente || 0),
          saldoPendienteCents: toCents(p.saldoPendiente || 0),
          tasaAnual: Number(p.tasa || 0),
          pagoMinimoCents: toCents(p.monto || 0),
          diaLimite: p.dia || 15,
          proximoPago: nextDateForDay(p.dia || 15),
          abonos: []
        });
      } else {
        d.recurrentes.push({
          id: Number(p.id) || uid(),
          nombre: p.nombre || 'Pago programado',
          tipo: 'gasto',
          montoCents: toCents(p.monto || 0),
          frecuencia: p.frecuencia || 'mensual',
          cuentaId: d.cuentas[0].id,
          categoria: p.tipo === 'sub' ? 'Suscripciones' : 'Servicios',
          proximaFecha: nextDateForDay(p.dia || 15),
          ultimoPagoMes: p.pagadoMes || '',
          activo: p.activa !== false
        });
      }
    });
  }

  logChange(d, 'Migración', 'Datos migrados de forma segura a Finanzas Pro 4.0');
  return recalculateAll(d);
}

function nextDateForDay(dayNum) {
  const now = new Date();
  let y = now.getFullYear(), m = now.getMonth();
  const last = new Date(y, m + 1, 0).getDate();
  const d = Math.min(Math.max(1, parseInt(dayNum, 10) || 15), last);
  if (d < now.getDate()) {
    m += 1;
    if (m > 11) { m = 0; y += 1; }
  }
  const last2 = new Date(y, m + 1, 0).getDate();
  const dd = String(Math.min(d, last2)).padStart(2, '0');
  const mm = String(m + 1).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

function advanceDateByFrequency(dateStr, freq) {
  const d = new Date((dateStr || hoy()) + 'T12:00:00');
  if (freq === 'semanal') d.setDate(d.getDate() + 7);
  else if (freq === 'quincenal') d.setDate(d.getDate() + 15);
  else if (freq === 'anual') d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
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

    if (m.tipo === 'gasto') {
      // Compra con tarjeta de crédito AUMENTA deuda de TC; compra en débito/efectivo RESTA liquidez
      src.saldoCents += srcIsCredit ? amt : -amt;
    } else if (m.tipo === 'ingreso') {
      src.saldoCents += srcIsCredit ? -amt : amt;
    } else if (m.tipo === 'transferencia') {
      // Regla 1: transferencia no es gasto ni ingreso
      src.saldoCents += srcIsCredit ? amt : -amt;
      if (dst) {
        dst.saldoCents += dst.tipo === 'credito' ? -amt : amt;
      }
    } else if (m.tipo === 'pago_tarjeta') {
      // Regla 3: pago de tarjeta baja cuenta bancaria y reduce saldo deuda TC sin duplicar gasto
      src.saldoCents -= amt;
      if (dst) {
        dst.saldoCents = Math.max(0, dst.saldoCents - amt);
      }
    } else if (m.tipo === 'pago_deuda') {
      // Regla 7: pago a deuda sale de cuenta y reduce deuda vinculada
      src.saldoCents += srcIsCredit ? amt : -amt;
    } else if (m.tipo === 'ajuste') {
      // Ajuste explícito de saldo (puede ser positivo o negativo según direccion)
      const sign = m.direccion === 'negativo' ? -1 : 1;
      src.saldoCents += sign * amt;
    }
    // Nota Regla 2: 'ahorro_asignacion' es asignación interna, no resta dinero real del banco
  });
}

function recalculateAll(d) {
  recalculateAccountBalancesOnly(d);

  // Recalcular deudas desde saldoBaseCents - abonos
  d.deudas.forEach(debt => {
    const abonosDirectos = (debt.abonos || []).reduce((a, b) => a + Number(b.montoCents || 0), 0);
    debt.saldoPendienteCents = Math.max(0, Number(debt.saldoBaseCents || debt.originalCents || 0) - abonosDirectos);
  });

  // Recalcular metas desde saldoInicialCents + aportaciones
  d.metas.forEach(g => {
    const sum = (g.aportaciones || []).reduce((a, b) => a + Number(b.montoCents || 0), 0);
    g.acumuladoCents = Math.max(0, Number(g.saldoInicialCents || 0) + sum);
  });

  // Recalcular apartados
  d.apartados.forEach(a => {
    const sum = (a.aportaciones || []).reduce((acc, b) => acc + Number(b.montoCents || 0), 0);
    a.saldoCents = Math.max(0, Number(a.saldoInicialCents || 0) + sum);
  });

  // Recalcular fondo de emergencia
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

// -------------------- PERIODOS (QUINCENAL Y MENSUAL MÉXICO) --------------------
function getPeriodRange(mode = 'quincenal', refDate = new Date()) {
  const y = refDate.getFullYear(), m = refDate.getMonth(), day = refDate.getDate();
  const lastDay = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');

  if (mode === 'mensual') {
    return {
      start: `${y}-${mm}-01`,
      end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
      label: refDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }),
      daysLeft: Math.max(1, lastDay - day + 1),
      totalDays: lastDay
    };
  }

  // Modo quincenal (1-15 o 16-fin de mes)
  if (day <= 15) {
    return {
      start: `${y}-${mm}-01`,
      end: `${y}-${mm}-15`,
      label: `1ra quincena de ${refDate.toLocaleDateString('es-MX', { month: 'short' })}`,
      daysLeft: Math.max(1, 15 - day + 1),
      totalDays: 15
    };
  }
  return {
    start: `${y}-${mm}-16`,
    end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
    label: `2da quincena de ${refDate.toLocaleDateString('es-MX', { month: 'short' })}`,
    daysLeft: Math.max(1, lastDay - day + 1),
    totalDays: lastDay - 15
  };
}

function getPreviousPeriodRange(mode = 'quincenal') {
  const now = new Date();
  if (mode === 'mensual') {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    return getPeriodRange('mensual', prev);
  }
  const day = now.getDate();
  if (day > 15) {
    return getPeriodRange('quincenal', new Date(now.getFullYear(), now.getMonth(), 5));
  }
  return getPeriodRange('quincenal', new Date(now.getFullYear(), now.getMonth() - 1, 20));
}

function getDaysUntilNextPay(d) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), day = now.getDate();
  const last = new Date(y, m + 1, 0).getDate();
  let payDays = String(d.config.fechasPago || '15,30')
    .split(/[^0-9]+/)
    .map(n => parseInt(n, 10))
    .filter(n => n >= 1 && n <= 31)
    .sort((a, b) => a - b);
  if (!payDays.length) payDays = d.config.frecuenciaPago === 'mensual' ? [1] : [15, last];

  const nextInMonth = payDays.find(pd => Math.min(pd, last) > day);
  if (nextInMonth) {
    const target = Math.min(nextInMonth, last);
    return { dias: Math.max(1, target - day), fechaTexto: `día ${target}` };
  }
  const nextMonthLast = new Date(y, m + 2, 0).getDate();
  const target = Math.min(payDays[0], nextMonthLast);
  const nextDate = new Date(y, m + 1, target);
  const diff = Math.max(1, Math.ceil((nextDate - new Date(y, m, day)) / 86400000));
  return { dias: diff, fechaTexto: `día ${target} del próx. mes` };
}

function isInRange(dateStr, range) {
  return dateStr >= range.start && dateStr <= range.end;
}

// -------------------- MÉTRICAS CONSOLIDADAS (PRECISAS) --------------------
function getFinancialSummary(d, periodMode = null) {
  const mode = periodMode || d.config.periodoPresupuesto || 'quincenal';
  const range = getPeriodRange(mode);
  const prevRange = getPreviousPeriodRange(mode);
  const mesRange = getPeriodRange('mensual');

  // Activos (SOLO dinero propio; nunca límite de tarjeta de crédito)
  const activosCents = d.cuentas
    .filter(c => c.tipo !== 'credito')
    .reduce((a, c) => a + Number(c.saldoCents || 0), 0);

  // Pasivos (saldo usado en tarjetas de crédito + saldo pendiente de deudas)
  const pasivosTCCents = d.cuentas
    .filter(c => c.tipo === 'credito')
    .reduce((a, c) => a + Math.max(0, Number(c.saldoCents || 0)), 0);
  const pasivosDeudasCents = d.deudas
    .reduce((a, x) => a + Number(x.saldoPendienteCents || 0), 0);
  const pasivosTotalesCents = pasivosTCCents + pasivosDeudasCents;

  // Patrimonio neto = Activos - Pasivos
  const patrimonioNetoCents = activosCents - pasivosTotalesCents;

  // Ahorro asignado (asignaciones internas, no gastos)
  const metasCents = d.metas.reduce((a, m) => a + Number(m.acumuladoCents || 0), 0);
  const apartadosCents = d.apartados.reduce((a, x) => a + Number(x.saldoCents || 0), 0);
  const fondoEmergenciaCents = Number(d.fondoEmergencia.saldoCents || 0);
  const ahorroAcumuladoCents = metasCents + apartadosCents + fondoEmergenciaCents;

  // Dinero disponible real (activos propios menos asignaciones de ahorro/apartados)
  const dineroDisponibleCents = activosCents - ahorroAcumuladoCents;

  // Flujos del periodo seleccionado (Reglas 1, 2, 3: solo 'ingreso' y 'gasto' reales)
  const movsPeriodo = d.movimientos.filter(m => isInRange(m.fecha, range));
  const ingresosPeriodoCents = movsPeriodo.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
  const gastosPeriodoCents = movsPeriodo.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);

  // Flujos del mes completo
  const movsMes = d.movimientos.filter(m => isInRange(m.fecha, mesRange));
  const ingresosMesCents = movsMes.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
  const gastosMesCents = movsMes.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);

  // Flujos del periodo anterior (para comparación)
  const movsPrev = d.movimientos.filter(m => isInRange(m.fecha, prevRange));
  const ingresosPrevCents = movsPrev.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
  const gastosPrevCents = movsPrev.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);

  // Presupuestos del periodo (los límites se almacenan mensuales; si el modo es quincenal se divide /2)
  const factor = mode === 'quincenal' ? 0.5 : 1;
  const presupuestoItems = d.presupuestos.map(p => {
    const limitePeriodoCents = Math.round(Number(p.limiteCents || 0) * factor);
    const gastadoCents = movsPeriodo
      .filter(m => m.tipo === 'gasto' && m.categoria === p.categoria)
      .reduce((a, b) => a + b.montoCents, 0);
    const restanteCents = limitePeriodoCents - gastadoCents;
    const pct = limitePeriodoCents > 0 ? Math.round((gastadoCents / limitePeriodoCents) * 100) : 0;
    return { ...p, limitePeriodoCents, gastadoCents, restanteCents, pct };
  });

  const presupuestoAsignadoCents = presupuestoItems.reduce((a, p) => a + p.limitePeriodoCents, 0);
  const ingresoPlanCents = mode === 'quincenal'
    ? Number(d.config.ingresoQuincenalCents || 0)
    : Number(d.config.ingresoMensualCents || 0);
  const presupuestoTotalBaseCents = presupuestoAsignadoCents > 0 ? presupuestoAsignadoCents : Math.max(0, ingresoPlanCents - Number(d.config.ahorroObjetivoCents || 0));
  const presupuestoRestanteCents = presupuestoTotalBaseCents - gastosPeriodoCents;

  const { dias: diasHastaPago, fechaTexto: proxPagoTexto } = getDaysUntilNextPay(d);

  // Pagos recurrentes pendientes del mes actual
  const mes = mesActualStr();
  const recurrentesPendientes = d.recurrentes.filter(r => r.activo && r.ultimoPagoMes !== mes);
  const recurrentesPendientesCents = recurrentesPendientes.reduce((a, r) => a + r.montoCents, 0);

  // Dinero que se puede gastar hasta siguiente ingreso y por día
  const disponibleHastaPagoCents = Math.min(dineroDisponibleCents, presupuestoRestanteCents > 0 ? presupuestoRestanteCents : dineroDisponibleCents);
  const gastoDiarioPermitidoCents = Math.floor(Math.max(0, dineroDisponibleCents - recurrentesPendientesCents) / diasHastaPago);

  // Alertas activas (presupuesto >= umbral configurado + pagos en próximos N días)
  const umbralPct = Number(d.config.alertaPresupuestoPct || 80);
  const alertas = [];
  presupuestoItems.forEach(p => {
    if (p.pct >= 100) {
      alertas.push({ nivel: 'critica', texto: `${p.categoria} excedió su presupuesto (${p.pct}%: ${fmtCents(p.gastadoCents)} / ${fmtCents(p.limitePeriodoCents)})` });
    } else if (p.pct >= umbralPct) {
      alertas.push({ nivel: 'aviso', texto: `${p.categoria} alcanzó ${p.pct}% del límite (${fmtCents(p.gastadoCents)} / ${fmtCents(p.limitePeriodoCents)})` });
    }
  });

  const diasAviso = Number(d.config.diasRecordatorio || 3);
  const hoyMs = new Date(hoy() + 'T12:00:00').getTime();
  getCalendarEvents(d).forEach(ev => {
    if (ev.realizado) return;
    const evMs = new Date(ev.fecha + 'T12:00:00').getTime();
    const diffDays = Math.round((evMs - hoyMs) / 86400000);
    if (diffDays >= 0 && diffDays <= diasAviso && ev.tipo !== 'nomina') {
      alertas.push({
        nivel: diffDays === 0 ? 'critica' : 'info',
        texto: `${ev.titulo} (${fmtCents(ev.montoCents)}) ${diffDays === 0 ? 'vence hoy' : 'vence en ' + diffDays + ' día(s)'}`
      });
    }
  });

  return {
    mode, range, prevRange,
    activosCents, pasivosTCCents, pasivosDeudasCents, pasivosTotalesCents, patrimonioNetoCents,
    metasCents, apartadosCents, fondoEmergenciaCents, ahorroAcumuladoCents,
    dineroDisponibleCents,
    ingresosPeriodoCents, gastosPeriodoCents,
    ingresosMesCents, gastosMesCents,
    ingresosPrevCents, gastosPrevCents,
    ingresoPlanCents, presupuestoItems, presupuestoAsignadoCents, presupuestoTotalBaseCents, presupuestoRestanteCents,
    diasHastaPago, proxPagoTexto, recurrentesPendientes, recurrentesPendientesCents,
    disponibleHastaPagoCents, gastoDiarioPermitidoCents,
    alertas
  };
}

// -------------------- METAS DE AHORRO Y PROYECCIONES --------------------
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

  // Proyección basada en ritmo real de aportaciones (con supuesto explícito)
  let proyeccionTexto = 'Sin aportaciones aún para proyectar fecha.';
  const aps = goal.aportaciones || [];
  if (faltante === 0) {
    proyeccionTexto = 'Objetivo cumplido al 100%.';
  } else if (aps.length > 0) {
    const totalAps = aps.reduce((a, b) => a + Number(b.montoCents || 0), 0);
    const firstDate = aps[aps.length - 1].fecha || goal.fechaCreacion || hoy();
    const mesesTranscurridos = Math.max(1, (new Date(hoy() + 'T12:00:00') - new Date(firstDate + 'T12:00:00')) / (86400000 * 30));
    const ritmoMensual = Math.round(totalAps / mesesTranscurridos);
    if (ritmoMensual > 0) {
      const mesesFaltan = Math.ceil(faltante / ritmoMensual);
      const estDate = new Date();
      estDate.setMonth(estDate.getMonth() + mesesFaltan);
      proyeccionTexto = `Est. ${estDate.toLocaleDateString('es-MX', { month: 'short', year: 'numeric' })} (supuesto: ritmo constante de ${fmtCents(ritmoMensual)}/mes)`;
    }
  }
  return { faltante, pct, diasRestantes, reqDiario, reqSemanal, reqQuincenal, reqMensual, proyeccionTexto };
}

// -------------------- SIMULADOR DE DEUDAS (AVALANCHA VS BOLA DE NIEVE) --------------------
function simulateDebtPlan(deudas, extraMonthlyCents = 0, method = 'avalancha') {
  const active = deudas
    .filter(x => Number(x.saldoPendienteCents || 0) > 0)
    .map(x => ({
      id: x.id,
      nombre: x.nombre,
      balance: Number(x.saldoPendienteCents),
      apr: Number(x.tasaAnual || 0),
      minPay: Math.max(100, Number(x.pagoMinimoCents || Math.ceil(Number(x.saldoPendienteCents) * 0.05)))
    }));

  if (!active.length) return { meses: 0, totalInteresCents: 0, orden: [], supuesto: 'No hay deudas activas.' };

  const order = [...active].sort((a, b) =>
    method === 'avalancha' ? (b.apr - a.apr || a.balance - b.balance) : (a.balance - b.balance || b.apr - a.apr)
  );

  let meses = 0;
  let totalInteresCents = 0;
  const maxMonths = 360;
  const finishMap = {};

  while (order.some(x => x.balance > 0) && meses < maxMonths) {
    meses++;
    let freedBudget = Number(extraMonthlyCents || 0);

    // 1. Interés mensual + pago mínimo
    order.forEach(debt => {
      if (debt.balance <= 0) {
        freedBudget += debt.minPay;
        return;
      }
      const monthlyInterest = Math.round(debt.balance * (debt.apr / 100 / 12));
      totalInteresCents += monthlyInterest;
      debt.balance += monthlyInterest;
      const pay = Math.min(debt.balance, debt.minPay);
      debt.balance -= pay;
      if (debt.balance <= 0 && !finishMap[debt.id]) finishMap[debt.id] = meses;
    });

    // 2. Aplicar excedente + bola de nieve a la prioridad #1 activa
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
    meses,
    totalInteresCents,
    orden: order.map((x, idx) => ({ posicion: idx + 1, nombre: x.nombre, apr: x.apr, mesesLiquidacion: finishMap[x.id] || meses })),
    supuesto: `Supuesto: tasas anuales fijas sin cargos nuevos, pagando mínimos + ${fmtCents(extraMonthlyCents)} extra/mes con método ${method === 'avalancha' ? 'Avalancha' : 'Bola de Nieve'}.`
  };
}

// -------------------- CALENDARIO FINANCIERO UNIFICADO --------------------
function getCalendarEvents(d) {
  const events = [];
  const mes = mesActualStr();
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const last = new Date(y, m + 1, 0).getDate();
  const mm = String(m + 1).padStart(2, '0');

  // 1. Fechas de nómina
  const payDays = String(d.config.fechasPago || '15,30').split(/[^0-9]+/).map(n => parseInt(n, 10)).filter(n => n >= 1 && n <= 31);
  payDays.forEach(pd => {
    const dd = String(Math.min(pd, last)).padStart(2, '0');
    events.push({
      id: `nom_${pd}`, fecha: `${y}-${mm}-${dd}`, titulo: 'Pago de Nómina',
      tipo: 'nomina', montoCents: d.config.frecuenciaPago === 'mensual' ? d.config.ingresoMensualCents : d.config.ingresoQuincenalCents,
      realizado: false
    });
  });

  // 2. Gastos recurrentes y suscripciones
  d.recurrentes.filter(r => r.activo).forEach(r => {
    events.push({
      id: `rec_${r.id}`, refId: r.id, fecha: r.proximaFecha || nextDateForDay(15),
      titulo: r.nombre, tipo: r.categoria === 'Suscripciones' ? 'suscripcion' : 'servicio',
      montoCents: r.montoCents, realizado: r.ultimoPagoMes === mes
    });
  });

  // 3. Deudas y vencimientos
  d.deudas.filter(x => x.saldoPendienteCents > 0).forEach(x => {
    events.push({
      id: `deuda_${x.id}`, refId: x.id, fecha: x.proximoPago || nextDateForDay(x.diaLimite || 15),
      titulo: `Pago deuda: ${x.nombre}`, tipo: 'deuda', montoCents: x.pagoMinimoCents, realizado: false
    });
  });

  // 4. Pagos de tarjetas de crédito
  d.cuentas.filter(c => c.tipo === 'credito' && c.saldoCents > 0).forEach(c => {
    events.push({
      id: `tc_${c.id}`, refId: c.id, fecha: nextDateForDay(c.diaPago || 5),
      titulo: `Pago TC: ${c.nombre}`, tipo: 'tarjeta', montoCents: c.saldoCents, realizado: false
    });
  });

  // 5. Eventos manuales / aportaciones programadas
  (d.calendarioEventos || []).forEach(ev => {
    events.push({ ...ev, id: `cal_${ev.id}`, refId: ev.id });
  });

  return events.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
}

// -------------------- ANÁLISIS AVANZADO Y GASTOS HORMIGA --------------------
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
  const catList = Object.entries(porCategoria)
    .map(([categoria, montoCents]) => ({ categoria, montoCents }))
    .sort((a, b) => b.montoCents - a.montoCents);

  // Gastos hormiga (gastos pequeños <= umbral configurado)
  const umbral = Number(d.config.umbralHormigaCents || toCents(150));
  const hormigaList = gastosMes.filter(m => m.montoCents <= umbral);
  const hormigaTotalCents = hormigaList.reduce((a, b) => a + b.montoCents, 0);
  const totalGastosMes = gastosMes.reduce((a, b) => a + b.montoCents, 0);
  const hormigaPct = totalGastosMes > 0 ? Math.round((hormigaTotalCents / totalGastosMes) * 100) : 0;

  // Recurrentes
  const recMensualCents = d.recurrentes.filter(r => r.activo).reduce((a, r) => {
    if (r.frecuencia === 'semanal') return a + r.montoCents * 4;
    if (r.frecuencia === 'quincenal') return a + r.montoCents * 2;
    if (r.frecuencia === 'anual') return a + Math.round(r.montoCents / 12);
    return a + r.montoCents;
  }, 0);

  return {
    months, catList,
    hormigaCount: hormigaList.length, hormigaTotalCents, hormigaPct, umbralHormigaCents: umbral,
    recMensualCents, recAnualCents: recMensualCents * 12
  };
}

// -------------------- MOTOR LOCAL DE INTELIGENCIA FINANCIERA (SIN INVENTAR DATOS) --------------------
function answerFinancialQuestionLocal(d, qRaw) {
  const q = String(qRaw || '').trim().toLowerCase();
  const s = getFinancialSummary(d);
  const an = getAnalytics(d);

  // 1. Simulación: "¿Qué pasaría si ahorro $X adicionales por quincena/mes?"
  const extraMatch = q.match(/(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
  if (extraMatch && /(si ahorro|ahorr.*adicional|ahorrar.*mas|ahorrar.*más|pasaria|pasaría)/i.test(q)) {
    const extra = toCents(extraMatch[1].replace(/,/g, ''));
    const isQuincena = /quincen/i.test(q);
    const mensualExtra = isQuincena ? extra * 2 : extra;
    const baseMensual = Math.max(0, s.ingresosMesCents - s.gastosMesCents);
    const nuevoMensual = baseMensual + mensualExtra;
    return [
      `<strong>Estimación de ahorro adicional (${isQuincena ? fmtCents(extra) + '/quincena' : fmtCents(extra) + '/mes'}):</strong>`,
      `• En 3 meses acumularías <strong>${fmtCents(mensualExtra * 3)}</strong> adicionales (total est.: ${fmtCents(s.ahorroAcumuladoCents + nuevoMensual * 3)}).`,
      `• En 6 meses: <strong>${fmtCents(mensualExtra * 6)}</strong> adicionales.`,
      `• En 12 meses: <strong>${fmtCents(mensualExtra * 12)}</strong> adicionales.`,
      `<span class="text-muted">Supuesto: aportación constante sin rendimientos ni retiros, partiendo de tu ahorro confirmado actual (${fmtCents(s.ahorroAcumuladoCents)}).</span>`
    ].join('<br>');
  }

  // 2. Deudas: "¿Cuándo terminaré de pagar mis deudas?"
  if (/(deuda|liquidar|terminar.*pagar|avalancha|bola de nieve)/i.test(q)) {
    if (!d.deudas.some(x => x.saldoPendienteCents > 0)) {
      return `<strong>Dato confirmado:</strong> Actualmente no tienes deudas activas registradas (Pasivos TC: ${fmtCents(s.pasivosTCCents)}).`;
    }
    const av = simulateDebtPlan(d.deudas, 0, 'avalancha');
    const bn = simulateDebtPlan(d.deudas, 0, 'bola_nieve');
    return [
      `<strong>Dato confirmado:</strong> Tu saldo pendiente en deudas es <strong>${fmtCents(s.pasivosDeudasCents)}</strong>.`,
      `• <strong>Estimación Avalancha:</strong> ${av.meses} meses (interés aprox.: ${fmtCents(av.totalInteresCents)}).`,
      `• <strong>Estimación Bola de Nieve:</strong> ${bn.meses} meses (interés aprox.: ${fmtCents(bn.totalInteresCents)}).`,
      `<span class="text-muted">${av.supuesto}</span>`
    ].join('<br>');
  }

  // 3. Categoría específica: "¿Cuánto he gastado en comida / gasolina / ...?"
  const matchedCat = d.categorias.find(c => q.includes(c.nombre.toLowerCase())) ||
    (q.includes('comida') ? { nombre: 'Alimentación' } : null);
  if (matchedCat && /(gast|cuanto|cuánto)/i.test(q)) {
    const mes = mesActualStr();
    const totalMes = d.movimientos
      .filter(m => m.tipo === 'gasto' && m.categoria === matchedCat.nombre && (m.fecha || '').startsWith(mes))
      .reduce((a, b) => a + b.montoCents, 0);
    const totalPer = d.movimientos
      .filter(m => m.tipo === 'gasto' && m.categoria === matchedCat.nombre && isInRange(m.fecha, s.range))
      .reduce((a, b) => a + b.montoCents, 0);
    return `<strong>Dato confirmado en ${esc(matchedCat.nombre)}:</strong><br>• Este mes: <strong>${fmtCents(totalMes)}</strong><br>• En el periodo actual (${s.range.label}): <strong>${fmtCents(totalPer)}</strong>.`;
  }

  // 4. Categoría que consume más dinero
  if (/(categor|consume m|mayor gasto|dónde se va|donde se va)/i.test(q)) {
    if (!an.catList.length) return '<strong>Dato confirmado:</strong> Aún no tienes gastos registrados este mes.';
    const top = an.catList.slice(0, 3).map((c, i) => `${i + 1}. ${esc(c.categoria)}: <strong>${fmtCents(c.montoCents)}</strong>`).join('<br>');
    return `<strong>Categorías con mayor gasto este mes (datos confirmados):</strong><br>${top}<br>• Gastos hormiga (≤${fmtCents(an.umbralHormigaCents)}): ${an.hormigaCount} operaciones por <strong>${fmtCents(an.hormigaTotalCents)}</strong> (${an.hormigaPct}%).`;
  }

  // 5. Cuánto puedo gastar hoy
  if (/(hoy|diario|puedo gastar|disponible)/i.test(q)) {
    return [
      `<strong>Datos confirmados hoy:</strong>`,
      `• Dinero disponible real: <strong>${fmtCents(s.dineroDisponibleCents)}</strong> (Activos ${fmtCents(s.activosCents)} − Ahorro asignado ${fmtCents(s.ahorroAcumuladoCents)}).`,
      `• Pagos recurrentes pendientes del mes: <strong>${fmtCents(s.recurrentesPendientesCents)}</strong>.`,
      `• <strong>Estimación diaria:</strong> Puedes gastar hasta <strong>${fmtCents(s.gastoDiarioPermitidoCents)}/día</strong> durante los próximos ${s.diasHastaPago} día(s) hasta tu siguiente pago (${s.proxPagoTexto}).`
    ].join('<br>');
  }

  // 6. Cómo voy con mis ahorros / cuánto puedo ahorrar
  if (/(ahorr|meta|emergencia)/i.test(q)) {
    const surplus = Math.max(0, s.ingresosMesCents - s.gastosMesCents);
    return [
      `<strong>Datos confirmados de ahorro:</strong>`,
      `• Ahorro acumulado total: <strong>${fmtCents(s.ahorroAcumuladoCents)}</strong> (Metas: ${fmtCents(s.metasCents)}, Apartados: ${fmtCents(s.apartadosCents)}, Fondo de emergencia: ${fmtCents(s.fondoEmergenciaCents)}).`,
      `• Excedente real este mes (ingresos − gastos): <strong>${fmtCents(surplus)}</strong>.`,
      `• <strong>Proyección (3 / 6 meses):</strong> Si mantienes un ahorro de ${fmtCents(surplus)}/mes, sumarías ${fmtCents(surplus * 3)} en 3 meses y ${fmtCents(surplus * 6)} en 6 meses.`
    ].join('<br>');
  }

  // 7. Resumen general (cuánto he gastado este mes, etc.)
  return [
    `<strong>Resumen financiero confirmado (${s.range.label}):</strong>`,
    `• Ingresos del mes: <strong class="text-pos">${fmtCents(s.ingresosMesCents)}</strong> | Gastos del mes: <strong class="text-neg">${fmtCents(s.gastosMesCents)}</strong>`,
    `• Dinero disponible real: <strong>${fmtCents(s.dineroDisponibleCents)}</strong> (est. <strong>${fmtCents(s.gastoDiarioPermitidoCents)}/día</strong>)`,
    `• Patrimonio neto: <strong>${fmtCents(s.patrimonioNetoCents)}</strong> (Activos ${fmtCents(s.activosCents)} − Pasivos ${fmtCents(s.pasivosTotalesCents)})`,
    an.catList[0] ? `• Mayor gasto del mes: <strong>${esc(an.catList[0].categoria)}</strong> (${fmtCents(an.catList[0].montoCents)}).` : ''
  ].filter(Boolean).join('<br>');
}

// -------------------- AUTOCOMPLETADO Y PARSER RÁPIDO --------------------
function suggestCategoryForText(text) {
  for (const r of AUTO_CAT_RULES) {
    if (r.re.test(text)) return r.cat;
  }
  // Buscar en historial del usuario descripciones parecidas
  const low = String(text || '').trim().toLowerCase();
  if (low.length >= 3 && window.db && Array.isArray(db.movimientos)) {
    const prev = db.movimientos.find(m => m.tipo === 'gasto' && (m.descripcion || '').toLowerCase().includes(low));
    if (prev) return prev.categoria;
  }
  return null;
}
