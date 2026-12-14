// ==================== FINANZAS PRO 4.0 — CONTROLADOR PRINCIPAL ====================

window.db = normalizeDB(JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'));

const ui = {
  route: 'inicio',
  periodMode: db.config.periodoPresupuesto || 'quincenal',
  movTab: 'historial',      // historial | recurrentes | calendario
  presTab: 'plan',          // plan | categorias | cuentas | deudas
  ahorroTab: 'metas',       // metas | apartados | emergencia
  anTab: 'stats',           // stats | ia | reportes
  fSearch: '',
  fType: 'all',
  fCat: 'all',
  fAcct: 'all',
  fDatePreset: 'all',
  fDateFrom: '',
  fDateTo: '',
  detailMovId: null,
  cuadreAcctId: null,
  debtMethod: 'avalancha',
  debtExtraMonthly: 0,
  importedPreview: null,
  isListening: false,
  aiMessages: []
};

let charts = {};
let toastTimer = null;
let lastUndoIds = null;
let confirmCallback = null;
let speechRec = null;

// ==================== TEMA OSCURO / CLARO ====================
function applyTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'light' ? '#FFFFFF' : '#0B0F19');
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.innerHTML = t === 'light' ? '<i class="fa-solid fa-moon"></i>' : '<i class="fa-solid fa-sun"></i>';
}

function toggleTheme() {
  db.config.tema = db.config.tema === 'light' ? 'dark' : 'light';
  applyTheme(db.config.tema);
  saveDB();
  render();
}

// ==================== TOAST, DESHACER Y CONFIRMACIÓN SEGURA ====================
function toast(msg, isErr = false, allowUndo = false) {
  const t = document.getElementById('toast');
  const btn = document.getElementById('toastUndoBtn');
  if (!t) return;
  document.getElementById('toastText').innerText = msg;
  document.getElementById('toastIcon').className = isErr
    ? 'fa-solid fa-triangle-exclamation text-warn'
    : 'fa-solid fa-circle-check text-pos';
  if (btn) btn.classList.toggle('hidden', !allowUndo);
  t.classList.remove('-translate-y-28', 'opacity-0');
  t.classList.add('translate-y-0', 'opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.add('-translate-y-28', 'opacity-0');
    t.classList.remove('translate-y-0', 'opacity-100');
  }, allowUndo ? 4500 : 2600);
}

function undoLastAction() {
  if (!lastUndoIds || !lastUndoIds.length) return;
  db.movimientos = db.movimientos.filter(m => !lastUndoIds.includes(m.id));
  lastUndoIds = null;
  saveDB();
  render();
  toast('Operación deshecha');
}

function openConfirmModal(title, msg, onConfirm) {
  document.getElementById('confirmTitle').innerText = title;
  document.getElementById('confirmMsg').innerText = msg;
  confirmCallback = onConfirm;
  const m = document.getElementById('confirmModal');
  m.classList.remove('hidden'); m.classList.add('flex');
}

function closeConfirmModal(accepted) {
  const m = document.getElementById('confirmModal');
  m.classList.add('hidden'); m.classList.remove('flex');
  const cb = confirmCallback;
  confirmCallback = null;
  if (accepted && typeof cb === 'function') cb();
}

function copyText(txt, msg) {
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast(msg));
  else toast('Copia manualmente el texto');
}

// ==================== NAVEGACIÓN Y RENDER ====================
function navigate(route) {
  ui.route = route;
  const titles = {
    inicio: 'Inicio',
    movimientos: 'Movimientos',
    presupuesto: 'Presupuesto',
    ahorro: 'Ahorro',
    analisis: 'Análisis',
    config: 'Configuración'
  };
  document.getElementById('pageTitle').innerText = titles[route] || 'Finanzas Pro';
  renderNav();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setPeriodMode(mode) {
  ui.periodMode = mode === 'mensual' ? 'mensual' : 'quincenal';
  db.config.periodoPresupuesto = ui.periodMode;
  saveDB();
  render();
}

function renderNav() {
  const dn = document.getElementById('deskNav');
  if (dn) {
    dn.innerHTML = MAIN_NAV.map(n => `
      <button onclick="navigate('${n.id}')" class="fp-nav-btn tap w-full flex items-center gap-3 px-3 py-2.5 text-left ${ui.route === n.id ? 'active' : ''}">
        <i class="fa-solid ${n.icon} w-5 text-center"></i><span>${n.label}</span>
      </button>
    `).join('');
  }
  const cfgBtn = document.getElementById('deskConfigBtn');
  if (cfgBtn) cfgBtn.className = `fp-nav-btn tap w-full flex items-center gap-3 px-3 py-2 text-xs ${ui.route === 'config' ? 'active' : ''}`;

  document.querySelectorAll('.mob-btn').forEach(b => {
    const act = b.dataset.mob === ui.route;
    b.className = `mob-btn tap flex flex-col items-center py-1 ${act ? 'text-vio font-bold' : 'text-muted'}`;
  });
}

function render() {
  Object.values(charts).forEach(c => c && c.destroy());
  charts = {};
  recalculateAll(db);
  const root = document.getElementById('viewRoot');
  root.classList.remove('view-in'); void root.offsetWidth; root.classList.add('view-in');
  const map = {
    inicio: renderInicio,
    movimientos: renderMovimientos,
    presupuesto: renderPresupuesto,
    ahorro: renderAhorro,
    analisis: renderAnalisis,
    config: renderConfig
  };
  root.innerHTML = (map[ui.route] || renderInicio)();
  if (ui.route === 'analisis' && ui.anTab === 'stats') mountAnalyticsCharts();
}

// ==================== SISTEMA DE REGISTRO RÁPIDO (MODAL + 1 LÍNEA) ====================
function populateDescriptionSuggestions() {
  const dl = document.getElementById('descSuggestions');
  if (!dl) return;
  const uniq = [...new Set(db.movimientos.map(m => m.descripcion).filter(Boolean))].slice(0, 30);
  dl.innerHTML = uniq.map(d => `<option value="${esc(d)}"></option>`).join('');
}

function openMovModal(type = 'gasto', editId = null) {
  const m = document.getElementById('movModal');
  m.classList.remove('hidden'); m.classList.add('flex');
  populateDescriptionSuggestions();

  document.getElementById('mCurrSymbol').innerText = (CURRENCY_MAP[getCurrencyCode()] || CURRENCY_MAP.MXN).symbol;
  document.getElementById('touchKeypad').classList.add('hidden');
  document.getElementById('mDateRow').classList.add('hidden');
  document.getElementById('mSaveFav').checked = false;

  if (editId) {
    const existing = db.movimientos.find(x => x.id === Number(editId));
    if (existing) {
      document.getElementById('mEditId').value = String(existing.id);
      document.getElementById('mAmount').value = fromCents(existing.montoCents).toFixed(2);
      document.getElementById('mDesc').value = existing.descripcion || '';
      document.getElementById('mCat').value = existing.categoria || 'Alimentación';
      document.getElementById('mAcct').value = String(existing.cuentaId);
      document.getElementById('mDate').value = existing.fecha || hoy();
      document.getElementById('mDateBadge').innerText = existing.fecha === hoy() ? 'Hoy' : existing.fecha;
      document.getElementById('mNota').value = existing.nota || '';
      document.getElementById('mSubmitBtn').innerText = 'Guardar Cambios';
      setMovFormType(existing.tipo);
      if (existing.cuentaDestinoId) document.getElementById('mDest').value = String(existing.cuentaDestinoId);
      updateSubCatSelect(existing.categoria, existing.subcategoria || '');
      return;
    }
  }

  document.getElementById('mEditId').value = '';
  document.getElementById('mAmount').value = '';
  document.getElementById('mDesc').value = '';
  document.getElementById('mCat').value = db.config.ultimaCategoria || 'Alimentación';
  document.getElementById('mAcct').value = String(db.config.ultimaCuentaId || db.cuentas[0].id);
  document.getElementById('mDate').value = hoy();
  document.getElementById('mDateBadge').innerText = 'Hoy';
  document.getElementById('mNota').value = '';
  document.getElementById('mSubmitBtn').innerText = 'Guardar Movimiento';
  setMovFormType(type);
  setTimeout(() => document.getElementById('mAmount')?.focus(), 80);
}

function closeMovModal() {
  const m = document.getElementById('movModal');
  m.classList.add('hidden'); m.classList.remove('flex');
}

function setMovFormType(type) {
  document.getElementById('mType').value = type;
  const isTransfer = type === 'transferencia';
  const isPagoTC = type === 'pago_tarjeta';
  document.getElementById('mCatWrap').classList.toggle('hidden', isTransfer || isPagoTC);
  document.getElementById('mDestWrap').classList.toggle('hidden', !isTransfer && !isPagoTC);
  document.getElementById('mAcctLabel').innerText = isTransfer || isPagoTC ? 'Cuenta Origen (de dónde sale)' : 'Cuenta';
  document.getElementById('mDestLabel').innerText = isPagoTC ? 'Tarjeta de Crédito a Pagar' : 'Cuenta Destino';

  const destOptions = isPagoTC ? db.cuentas.filter(c => c.tipo === 'credito') : db.cuentas;
  const destEl = document.getElementById('mDest');
  if (destEl) {
    destEl.innerHTML = destOptions.length
      ? destOptions.map(c => `<option value="${c.id}">${esc(c.nombre)} (${fmtCents(c.saldoCents)})</option>`).join('')
      : '<option value="">Agrega una tarjeta de crédito en Presupuesto → Cuentas</option>';
  }

  ['gasto', 'ingreso', 'transferencia', 'pago_tarjeta'].forEach(t => {
    const b = document.getElementById('mt-' + t);
    if (!b) return;
    b.className = t === type ? 'tap px-3 py-1.5 rounded-lg font-bold bg-vio text-white' : 'tap px-3 py-1.5 rounded-lg font-bold fp-soft text-muted';
  });

  if (type === 'ingreso' && !document.getElementById('mEditId').value) {
    document.getElementById('mCat').value = 'Nómina / Ingresos';
  }
  renderMovModalSelectors();
}

function renderMovModalSelectors() {
  const curCat = document.getElementById('mCat').value;
  const curAcct = String(document.getElementById('mAcct').value);
  const type = document.getElementById('mType').value;

  const cats = db.categorias.filter(c => type === 'ingreso' ? (c.tipo === 'ingreso' || c.tipo === 'ambos') : (c.tipo !== 'ingreso' || c.nombre === curCat));
  document.getElementById('mCatGrid').innerHTML = cats.map(c => `
    <button type="button" onclick="selectModalCat('${esc(c.nombre)}')" class="tap p-2 rounded-xl border flex flex-col items-center gap-1 ${curCat === c.nombre ? 'bg-vio-soft border-[#6366F1] text-vio font-bold' : 'fp-soft text-muted'}">
      <i class="fa-solid ${c.icono} text-xs"></i>
      <span class="truncate w-full text-center">${esc(c.nombre)}</span>
    </button>
  `).join('');

  updateSubCatSelect(curCat);

  const accts = type === 'pago_tarjeta' ? db.cuentas.filter(c => c.tipo !== 'credito') : db.cuentas;
  document.getElementById('mAcctRow').innerHTML = accts.map(c => `
    <button type="button" onclick="document.getElementById('mAcct').value='${c.id}';renderMovModalSelectors()" class="tap shrink-0 px-3 py-1.5 rounded-xl border text-left ${String(c.id) === curAcct ? 'bg-vio-soft border-[#6366F1] text-vio' : 'fp-soft text-muted'}">
      <span class="block text-[11px] font-bold">${esc(c.nombre)}</span>
      <span class="block text-[10px]">${fmtCents(c.saldoCents, false)}</span>
    </button>
  `).join('');
}

function selectModalCat(catName) {
  document.getElementById('mCat').value = catName;
  renderMovModalSelectors();
}

function updateSubCatSelect(catName, selectedSub = '') {
  const sel = document.getElementById('mSubCat');
  if (!sel) return;
  const c = db.categorias.find(x => x.nombre === catName);
  const subs = (c && Array.isArray(c.subcategorias)) ? c.subcategorias : [];
  if (!subs.length) { sel.classList.add('hidden'); sel.innerHTML = ''; return; }
  sel.classList.remove('hidden');
  sel.innerHTML = '<option value="">Subcategoría (opc.)</option>' + subs.map(s => `<option value="${esc(s)}" ${s === selectedSub ? 'selected' : ''}>${esc(s)}</option>`).join('');
}

function onAmountTyped() {
  const el = document.getElementById('mAmount');
  el.value = el.value.replace(/[^0-9.]/g, '');
}

function addQuickAmount(v) {
  const el = document.getElementById('mAmount');
  const cur = parseFloat(el.value) || 0;
  el.value = (cur + v).toFixed(2);
}

function toggleTouchKeypad() {
  document.getElementById('touchKeypad').classList.toggle('hidden');
}

function keypadPress(key) {
  const el = document.getElementById('mAmount');
  if (key === 'back') el.value = el.value.slice(0, -1);
  else if (key === '.') { if (!el.value.includes('.')) el.value += el.value ? '.' : '0.'; }
  else el.value += key;
}

function onDescAutoCategory(val) {
  if (document.getElementById('mType').value !== 'gasto') return;
  const suggested = suggestCategoryForText(val);
  if (suggested && suggested !== document.getElementById('mCat').value) {
    document.getElementById('mCat').value = suggested;
    renderMovModalSelectors();
  }
}

function saveMovementFromModal() {
  const editId = document.getElementById('mEditId').value;
  const tipo = document.getElementById('mType').value;
  const montoCents = toCents(document.getElementById('mAmount').value);
  if (montoCents <= 0) return toast('Ingresa un importe mayor a 0', true);

  const cuentaId = Number(document.getElementById('mAcct').value || db.cuentas[0].id);
  const cuentaDestinoId = (tipo === 'transferencia' || tipo === 'pago_tarjeta') ? Number(document.getElementById('mDest').value) : null;
  if ((tipo === 'transferencia' || tipo === 'pago_tarjeta') && (!cuentaDestinoId || cuentaDestinoId === cuentaId)) {
    return toast('Selecciona una cuenta destino diferente', true);
  }

  const categoria = tipo === 'transferencia' ? 'Transferencia' : tipo === 'pago_tarjeta' ? 'Pago Tarjeta' : (document.getElementById('mCat').value || 'Otros');
  const subcategoria = (tipo === 'gasto' || tipo === 'ingreso') ? (document.getElementById('mSubCat')?.value || '') : '';
  const descripcion = document.getElementById('mDesc').value.trim() || (tipo === 'pago_tarjeta' ? 'Pago ' + getAccountName(cuentaDestinoId) : categoria);
  const fecha = document.getElementById('mDate').value || hoy();
  const nota = document.getElementById('mNota').value.trim();

  if (editId) {
    const idx = db.movimientos.findIndex(x => x.id === Number(editId));
    if (idx !== -1) {
      db.movimientos[idx] = { ...db.movimientos[idx], tipo, montoCents, categoria, subcategoria, descripcion, cuentaId, cuentaDestinoId, fecha, nota };
      logChange(db, 'Edición', `Movimiento editado: ${descripcion} (${fmtCents(montoCents)})`);
      closeMovModal(); saveDB(); render();
      toast('Movimiento actualizado');
      return;
    }
  }

  const newId = uid();
  db.movimientos.unshift({ id: newId, fecha, tipo, montoCents, categoria, subcategoria, descripcion, cuentaId, cuentaDestinoId, nota });
  db.config.ultimaCuentaId = cuentaId;
  if (tipo === 'gasto') db.config.ultimaCategoria = categoria;

  if (document.getElementById('mSaveFav').checked) {
    db.favoritos.push({ id: uid(), nombre: descripcion, tipo, montoCents, categoria, subcategoria, cuentaId, descripcion });
  }

  lastUndoIds = [newId];
  closeMovModal();
  saveDB();
  render();
  toast(`${tipo === 'ingreso' ? '+' : tipo === 'gasto' ? '-' : '⇄ '}${fmtCents(montoCents)} • ${descripcion}`, false, true);
  if (tipo === 'gasto') checkBudgetThresholdToast(categoria);
}

function checkBudgetThresholdToast(categoria) {
  const s = getFinancialSummary(db, ui.periodMode);
  const item = s.presupuestoItems.find(p => p.categoria === categoria);
  if (!item) return;
  if (item.pct >= 100) {
    setTimeout(() => toast(`Alerta: ${categoria} superó el presupuesto (${item.pct}%)`, true), 1200);
  } else if (item.pct >= db.config.alertaPresupuestoPct) {
    setTimeout(() => toast(`Aviso: ${categoria} llegó al ${item.pct}% de su límite`, true), 1200);
  }
}

function submitQuickLine() {
  const inp = document.getElementById('quickLineInput');
  const raw = (inp?.value || '').trim();
  if (!raw) return;

  const parts = raw.split(/(?:\s*[,;]\s*|\s+y\s+(?=[+\$]?\d))/i).map(s => s.trim()).filter(Boolean);
  const created = [];

  parts.forEach(part => {
    const isInc = /^\+/.test(part) || /\b(cobre|cobré|recibi|recibí|ingreso|nomina|nómina|quincena|venta)\b/i.test(part);
    const numMatch = part.match(/[+\-]?\s*\$?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/);
    if (!numMatch) return;
    const montoCents = toCents(numMatch[1].replace(/,/g, ''));
    if (montoCents <= 0) return;

    const lower = part.toLowerCase();
    let acct = db.cuentas.find(c => {
      const toks = c.nombre.toLowerCase().split(/[\s\/\-]+/).filter(t => t.length >= 2);
      return toks.some(t => lower.includes(t));
    });
    if (!acct && /\b(efectivo|cash)\b/i.test(lower)) acct = db.cuentas.find(c => c.tipo === 'efectivo');
    if (!acct) acct = db.cuentas.find(c => c.id === Number(db.config.ultimaCuentaId)) || db.cuentas[0];

    let desc = part.replace(numMatch[0], ' ')
      .replace(/\b(gaste|gasté|pague|pagué|compre|compré|en|de|con|por|pesos|mxn|hoy|efectivo)\b/gi, ' ')
      .replace(/\s+/g, ' ').trim();
    const cat = isInc ? 'Nómina / Ingresos' : (suggestCategoryForText(part) || 'Otros');
    if (!desc) desc = cat;
    desc = desc.charAt(0).toUpperCase() + desc.slice(1);

    const id = uid();
    db.movimientos.unshift({ id, fecha: hoy(), tipo: isInc ? 'ingreso' : 'gasto', montoCents, categoria: cat, subcategoria: '', descripcion: desc, cuentaId: acct.id, cuentaDestinoId: null, nota: '' });
    created.push({ id, tipo: isInc ? 'ingreso' : 'gasto', montoCents, desc, cat });
  });

  if (!created.length) return toast('Escribe importe y concepto (ej: "80 comida efectivo")', true);
  if (inp) { inp.value = ''; inp.focus(); }
  lastUndoIds = created.map(x => x.id);
  saveDB();
  render();
  if (created.length === 1) {
    const x = created[0];
    toast(`${x.tipo === 'ingreso' ? '+' : '-'}${fmtCents(x.montoCents)} • ${x.desc} (${x.cat})`, false, true);
    if (x.tipo === 'gasto') checkBudgetThresholdToast(x.cat);
  } else {
    toast(`${created.length} movimientos registrados`, false, true);
  }
}

function runFavorite(favId) {
  const f = db.favoritos.find(x => x.id === Number(favId));
  if (!f) return;
  const id = uid();
  db.movimientos.unshift({
    id, fecha: hoy(), tipo: f.tipo || 'gasto', montoCents: f.montoCents,
    categoria: f.categoria, subcategoria: f.subcategoria || '',
    descripcion: f.descripcion || f.nombre, cuentaId: f.cuentaId || db.cuentas[0].id,
    cuentaDestinoId: null, nota: 'favorito'
  });
  lastUndoIds = [id];
  saveDB(); render();
  toast(`${f.tipo === 'ingreso' ? '+' : '-'}${fmtCents(f.montoCents)} • ${f.nombre}`, false, true);
  if (f.tipo === 'gasto') checkBudgetThresholdToast(f.categoria);
}

function duplicateMovement(id) {
  const m = db.movimientos.find(x => x.id === Number(id));
  if (!m) return;
  const newId = uid();
  db.movimientos.unshift({ ...m, id: newId, fecha: hoy() });
  lastUndoIds = [newId];
  saveDB(); render();
  toast(`Movimiento duplicado: ${m.descripcion}`, false, true);
}

function confirmDeleteMovement(id) {
  const m = db.movimientos.find(x => x.id === Number(id));
  if (!m) return;
  openConfirmModal('Eliminar movimiento', `¿Eliminar "${m.descripcion}" por ${fmtCents(m.montoCents)}? Los saldos y totales se recalcularán automáticamente.`, () => {
    db.movimientos = db.movimientos.filter(x => x.id !== Number(id));
    logChange(db, 'Eliminación', `Movimiento borrado: ${m.descripcion} (${fmtCents(m.montoCents)})`);
    saveDB(); render();
    toast('Movimiento eliminado y saldos recalculados');
  });
}

function cobrarQuincenaRapido() {
  const isMensual = db.config.frecuenciaPago === 'mensual';
  const montoCents = isMensual ? db.config.ingresoMensualCents : db.config.ingresoQuincenalCents;
  if (montoCents <= 0) { ui.presTab = 'plan'; navigate('presupuesto'); return toast('Configura primero tu ingreso base', true); }
  const ctaId = Number(db.config.cuentaPrincipalId || db.cuentas[0].id);
  const id = uid();
  db.movimientos.unshift({
    id, fecha: hoy(), tipo: 'ingreso', montoCents,
    categoria: 'Nómina / Ingresos', subcategoria: isMensual ? 'Mensual' : 'Quincena',
    descripcion: isMensual ? 'Pago Mensual (Nómina)' : 'Pago Quincenal (Nómina)',
    cuentaId: ctaId, cuentaDestinoId: null, nota: 'nómina'
  });
  lastUndoIds = [id];
  logChange(db, 'Nómina', `Cobro registrado por ${fmtCents(montoCents)}`);
  saveDB(); render();
  toast(`+${fmtCents(montoCents)} depositado en ${getAccountName(ctaId)}`, false, true);
}

// ==================== FILTROS DE MOVIMIENTOS ====================
function getFilteredMovements() {
  const q = (ui.fSearch || '').trim().toLowerCase();
  let range = null;
  if (ui.fDatePreset === 'hoy') range = { start: hoy(), end: hoy() };
  else if (ui.fDatePreset === 'quincena') range = getPeriodRange('quincenal');
  else if (ui.fDatePreset === 'mes') range = getPeriodRange('mensual');
  else if (ui.fDatePreset === 'custom') range = { start: ui.fDateFrom || '1900-01-01', end: ui.fDateTo || '2999-12-31' };

  return db.movimientos.filter(m => {
    if (ui.fType !== 'all' && m.tipo !== ui.fType) return false;
    if (ui.fCat !== 'all' && m.categoria !== ui.fCat) return false;
    if (ui.fAcct !== 'all' && String(m.cuentaId) !== String(ui.fAcct) && String(m.cuentaDestinoId) !== String(ui.fAcct)) return false;
    if (range && !isInRange(m.fecha, range)) return false;
    if (q) {
      const hay = `${m.descripcion} ${m.categoria} ${m.subcategoria || ''} ${m.nota || ''} ${fromCents(m.montoCents)}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateMovListOnly() {
  const box = document.getElementById('movListBox');
  if (box) box.innerHTML = renderDetailedMovRows(getFilteredMovements());
}

// ==================== RECURRENTES Y CALENDARIO ====================
function addRecurringInline() {
  const nombre = document.getElementById('rcNom').value.trim();
  const montoCents = toCents(document.getElementById('rcMon').value);
  const frecuencia = document.getElementById('rcFreq').value;
  const categoria = document.getElementById('rcCat').value;
  const proximaFecha = document.getElementById('rcFec').value || hoy();
  const cuentaId = Number(document.getElementById('rcCta').value);
  if (!nombre || montoCents <= 0) return;
  db.recurrentes.push({ id: uid(), nombre, tipo: 'gasto', montoCents, frecuencia, categoria, proximaFecha, cuentaId, ultimoPagoMes: '', activo: true });
  logChange(db, 'Recurrente', `Programado: ${nombre} (${fmtCents(montoCents)})`);
  saveDB(); render(); toast('Pago recurrente programado');
}

function payRecurring(id) {
  const r = db.recurrentes.find(x => x.id === Number(id));
  if (!r) return;
  const movId = uid();
  db.movimientos.unshift({
    id: movId, fecha: hoy(), tipo: r.tipo || 'gasto', montoCents: r.montoCents,
    categoria: r.categoria, subcategoria: '', descripcion: r.nombre,
    cuentaId: r.cuentaId || db.cuentas[0].id, cuentaDestinoId: null, nota: 'recurrente'
  });
  r.ultimoPagoMes = mesActualStr();
  r.proximaFecha = advanceDateByFrequency(r.proximaFecha || hoy(), r.frecuencia);
  lastUndoIds = [movId];
  saveDB(); render();
  toast(`Pago registrado: ${r.nombre} (${fmtCents(r.montoCents)})`, false, true);
}

function toggleRecurring(id) { const r = db.recurrentes.find(x => x.id === Number(id)); if (r) { r.activo = !r.activo; saveDB(); render(); } }
function deleteRecurring(id) {
  openConfirmModal('Eliminar recurrente', '¿Deseas eliminar este pago programado?', () => {
    db.recurrentes = db.recurrentes.filter(x => x.id !== Number(id));
    saveDB(); render(); toast('Eliminado');
  });
}

function addCalendarEvent() {
  const titulo = document.getElementById('evTit').value.trim();
  const fecha = document.getElementById('evFec').value || hoy();
  const montoCents = toCents(document.getElementById('evMon').value);
  const tipo = document.getElementById('evTip').value;
  if (!titulo) return;
  db.calendarioEventos.push({ id: uid(), titulo, fecha, montoCents, tipo, realizado: false });
  saveDB(); render(); toast('Evento agendado');
}
function deleteCalendarEvent(id) { db.calendarioEventos = db.calendarioEventos.filter(x => x.id !== Number(id)); saveDB(); render(); }

// ==================== PRESUPUESTO, CUENTAS Y DEUDAS ====================
function saveBudgetPlanConfig() {
  db.config.ingresoQuincenalCents = toCents(document.getElementById('bpIngQ').value);
  db.config.ingresoMensualCents = toCents(document.getElementById('bpIngM').value);
  db.config.fechasPago = document.getElementById('bpDias').value.trim() || '15,30';
  db.config.ahorroObjetivoCents = toCents(document.getElementById('bpAho').value);
  db.config.alertaPresupuestoPct = Math.min(100, Math.max(50, Number(document.getElementById('bpAlertPct').value) || 80));
  db.config.cuentaPrincipalId = Number(document.getElementById('bpCta').value);
  logChange(db, 'Presupuesto', 'Configuración de ingresos y plan actualizada');
  saveDB(); render(); toast('Plan guardado');
}

function addOrUpdateBudget() {
  const categoria = document.getElementById('bCat').value;
  const limiteCents = toCents(document.getElementById('bLim').value);
  const tipoGasto = document.getElementById('bTip').value;
  if (limiteCents <= 0) return toast('Ingresa un límite mayor a 0', true);
  const ex = db.presupuestos.find(p => p.categoria === categoria);
  if (ex) { ex.limiteCents = limiteCents; ex.tipoGasto = tipoGasto; }
  else db.presupuestos.push({ id: uid(), categoria, limiteCents, tipoGasto });
  saveDB(); render(); toast(`Límite guardado para ${categoria}`);
}

function deleteBudget(id) { db.presupuestos = db.presupuestos.filter(p => p.id !== Number(id)); saveDB(); render(); }

function addAccountForm() {
  const nombre = document.getElementById('acNom').value.trim();
  const tipo = document.getElementById('acTip').value;
  const saldoInicialCents = toCents(document.getElementById('acSal').value);
  const limiteCreditoCents = tipo === 'credito' ? toCents(document.getElementById('acLim')?.value) : 0;
  if (!nombre) return;
  db.cuentas.push({ id: uid(), nombre, tipo, saldoInicialCents, saldoCents: saldoInicialCents, limiteCreditoCents, diaCorte: 15, diaPago: 5 });
  logChange(db, 'Cuenta', `Nueva cuenta creada: ${nombre}`);
  saveDB(); render(); toast('Cuenta agregada');
}

function adjustAccountBalance(id) {
  const c = db.cuentas.find(x => x.id === Number(id));
  const targetCents = toCents(document.getElementById(`cuadreVal-${id}`)?.value);
  if (!c) return;
  const diff = targetCents - c.saldoCents;
  if (diff === 0) { ui.cuadreAcctId = null; render(); return toast('La cuenta ya coincide con ese saldo'); }
  const movId = uid();
  db.movimientos.unshift({
    id: movId, fecha: hoy(), tipo: 'ajuste',
    direccion: diff > 0 ? 'positivo' : 'negativo',
    montoCents: Math.abs(diff), categoria: 'Otros', subcategoria: '',
    descripcion: `Ajuste de saldo (${c.nombre})`, cuentaId: c.id, cuentaDestinoId: null, nota: 'cuadre'
  });
  ui.cuadreAcctId = null;
  lastUndoIds = [movId];
  logChange(db, 'Cuadre', `${c.nombre} ajustada a ${fmtCents(targetCents)}`);
  saveDB(); render();
  toast(`${c.nombre} cuadrada a ${fmtCents(targetCents)}`, false, true);
}

function confirmDeleteAccount(id) {
  if (db.cuentas.length <= 1) return;
  const c = db.cuentas.find(x => x.id === Number(id));
  openConfirmModal('Eliminar cuenta', `¿Eliminar la cuenta "${c?.nombre}"?`, () => {
    db.cuentas = db.cuentas.filter(x => x.id !== Number(id));
    saveDB(); render(); toast('Cuenta eliminada');
  });
}

function addDebtForm() {
  const nombre = document.getElementById('dNom').value.trim();
  const tipo = document.getElementById('dTip').value;
  const originalCents = toCents(document.getElementById('dOri').value);
  const tasaAnual = Number(document.getElementById('dTas').value || 0);
  const pagoMinimoCents = toCents(document.getElementById('dMin').value);
  const proximoPago = document.getElementById('dFec').value || nextDateForDay(15);
  if (!nombre || originalCents <= 0) return;
  db.deudas.push({
    id: uid(), nombre, tipo, originalCents, saldoBaseCents: originalCents, saldoPendienteCents: originalCents,
    tasaAnual, pagoMinimoCents, diaLimite: parseDiaNum(proximoPago.slice(-2)), proximoPago, abonos: []
  });
  logChange(db, 'Deuda', `Deuda registrada: ${nombre} (${fmtCents(originalCents)})`);
  saveDB(); render(); toast('Deuda registrada');
}

function payDebtAbono(id) {
  const d = db.deudas.find(x => x.id === Number(id));
  const montoCents = toCents(document.getElementById(`abonoAmt-${id}`)?.value);
  const cuentaId = Number(document.getElementById(`abonoCta-${id}`)?.value || db.cuentas[0].id);
  if (!d || montoCents <= 0) return toast('Ingresa un monto válido', true);
  const realPay = Math.min(montoCents, d.saldoPendienteCents);
  if (realPay <= 0) return toast('Esta deuda ya está liquidada');

  const movId = uid();
  d.abonos.unshift({ id: uid(), movId, fecha: hoy(), montoCents: realPay, cuentaId });
  d.proximoPago = advanceDateByFrequency(d.proximoPago || hoy(), 'mensual');

  // Regla 3 y 7: si es tarjeta de crédito no duplica gasto; si es préstamo se registra como pago_deuda
  const tipoMov = d.tipo === 'tarjeta' ? 'pago_tarjeta' : 'pago_deuda';
  db.movimientos.unshift({
    id: movId, fecha: hoy(), tipo: tipoMov, montoCents: realPay,
    categoria: 'Servicios', subcategoria: '', descripcion: `Abono deuda: ${d.nombre}`,
    cuentaId, cuentaDestinoId: null, deudaId: d.id, nota: 'abono-deuda'
  });
  logChange(db, 'Abono deuda', `${d.nombre}: ${fmtCents(realPay)}`);
  saveDB(); render();
  toast(`Abono registrado a ${d.nombre} (${fmtCents(realPay)})`);
}

function confirmDeleteDebt(id) {
  const d = db.deudas.find(x => x.id === Number(id));
  openConfirmModal('Eliminar deuda', `¿Eliminar la deuda "${d?.nombre}"?`, () => {
    db.deudas = db.deudas.filter(x => x.id !== Number(id));
    saveDB(); render(); toast('Deuda eliminada');
  });
}

// ==================== AHORRO (METAS, APARTADOS, EMERGENCIA) ====================
function addGoalForm() {
  const nombre = document.getElementById('gNom').value.trim();
  const tipoObjetivo = document.getElementById('gTip').value;
  const objetivoCents = toCents(document.getElementById('gObj').value);
  const fechaLimite = document.getElementById('gLim').value || '';
  const descripcion = document.getElementById('gDesc').value.trim();
  if (!nombre || objetivoCents <= 0) return;
  db.metas.push({
    id: uid(), nombre, descripcion, tipoObjetivo, objetivoCents,
    saldoInicialCents: 0, acumuladoCents: 0, fechaCreacion: hoy(), fechaLimite, aportaciones: []
  });
  logChange(db, 'Meta ahorro', `Meta creada: ${nombre} (${fmtCents(objetivoCents)})`);
  saveDB(); render(); toast('Meta de ahorro creada');
}

function addGoalContribution(id, sign) {
  const g = db.metas.find(x => x.id === Number(id));
  const raw = toCents(document.getElementById(`gAp-${id}`)?.value);
  if (!g || raw <= 0) return toast('Ingresa un importe válido', true);
  // Regla 2: asignación interna a meta, NO crea movimiento de gasto
  g.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents: raw * sign });
  logChange(db, 'Ahorro', `${sign > 0 ? 'Aportación' : 'Retiro'} en ${g.nombre}: ${fmtCents(raw)}`);
  saveDB(); render();
  toast(`${sign > 0 ? '+' : '-'}${fmtCents(raw)} en ${g.nombre}`);
}

function confirmDeleteGoal(id) {
  const g = db.metas.find(x => x.id === Number(id));
  openConfirmModal('Eliminar meta', `¿Eliminar la meta "${g?.nombre}"? El dinero regresará a tu saldo disponible.`, () => {
    db.metas = db.metas.filter(x => x.id !== Number(id));
    saveDB(); render(); toast('Meta eliminada');
  });
}

function addApartadoForm() {
  const nombre = document.getElementById('apNom').value.trim();
  const objetivoCents = toCents(document.getElementById('apObj').value);
  if (!nombre) return;
  db.apartados.push({ id: uid(), nombre, saldoInicialCents: 0, saldoCents: 0, objetivoCents, aportaciones: [] });
  saveDB(); render(); toast('Apartado creado');
}

function moveApartado(id, sign) {
  const a = db.apartados.find(x => x.id === Number(id));
  const raw = toCents(document.getElementById(`apVal-${id}`)?.value);
  if (!a || raw <= 0) return;
  a.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents: raw * sign });
  saveDB(); render();
  toast(`${sign > 0 ? '+' : '-'}${fmtCents(raw)} en apartado ${a.nombre}`);
}

function confirmDeleteApartado(id) {
  openConfirmModal('Eliminar apartado', '¿Eliminar este apartado? El dinero volverá a tu disponible.', () => {
    db.apartados = db.apartados.filter(x => x.id !== Number(id));
    saveDB(); render();
  });
}

function moveFondoEmergencia(sign) {
  const raw = toCents(document.getElementById('feVal')?.value);
  if (raw <= 0) return;
  db.fondoEmergencia.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents: raw * sign });
  saveDB(); render();
  toast(`${sign > 0 ? '+' : '-'}${fmtCents(raw)} en Fondo de Emergencia`);
}

// ==================== CONFIGURACIÓN PERSONALIZADA ====================
function addCustomCategory() {
  const nombre = document.getElementById('ccNom').value.trim();
  const subs = document.getElementById('ccSub').value.split(',').map(s => s.trim()).filter(Boolean);
  if (!nombre) return;
  if (db.categorias.some(c => c.nombre.toLowerCase() === nombre.toLowerCase())) return toast('Esa categoría ya existe', true);
  db.categorias.push({ id: 'cat_' + uid(), nombre, icono: 'fa-tag', tipo: 'gasto', subcategorias: subs });
  saveDB(); render(); toast(`Categoría "${nombre}" agregada`);
}

function deleteFavorite(id) { db.favoritos = db.favoritos.filter(f => f.id !== Number(id)); saveDB(); render(); }

function confirmFactoryReset() {
  openConfirmModal(
    'Reiniciar Finanzas Pro desde 0',
    'Esta acción eliminará todos tus movimientos, metas, deudas y presupuestos locales y en Google Sheets. Descarga primero un Respaldo JSON si quieres conservarlos.',
    () => {
      db = emptyDB();
      db.config.ingresoQuincenalCents = 0;
      db.config.ingresoMensualCents = 0;
      setSyncQueue([]);
      localStorage.setItem(CACHE_KEY, JSON.stringify(db));
      saveDB(true);
      render();
      toast('Base reiniciada desde 0');
    }
  );
}

// ==================== GRÁFICAS CHART.JS (ANÁLISIS) ====================
function mountAnalyticsCharts() {
  const an = getAnalytics(db);
  const textCol = getComputedStyle(document.documentElement).getPropertyValue('--text-sec').trim() || '#94A3B8';
  const gridCol = getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || '#263348';

  const ctxM = document.getElementById('chartMonthly');
  if (ctxM) {
    charts.monthly = new Chart(ctxM, {
      type: 'bar',
      data: {
        labels: an.months.map(x => x.label),
        datasets: [
          { label: 'Ingresos', data: an.months.map(x => fromCents(x.ingCents)), backgroundColor: '#10B981', borderRadius: 6 },
          { label: 'Gastos', data: an.months.map(x => fromCents(x.gasCents)), backgroundColor: '#EF4444', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textCol, font: { size: 11 } } } },
        scales: { x: { ticks: { color: textCol }, grid: { display: false } }, y: { ticks: { color: textCol }, grid: { color: gridCol } } }
      }
    });
  }

  const ctxC = document.getElementById('chartCategory');
  if (ctxC) {
    const hasCats = an.catList.length > 0;
    charts.cat = new Chart(ctxC, {
      type: 'doughnut',
      data: {
        labels: hasCats ? an.catList.map(c => c.categoria) : ['Sin gastos'],
        datasets: [{
          data: hasCats ? an.catList.map(c => fromCents(c.montoCents)) : [1],
          backgroundColor: ['#6366F1', '#10B981', '#EF4444', '#F59E0B', '#06B6D4', '#EC4899', '#8B5CF6', '#64748B'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '65%',
        plugins: { legend: { position: 'right', labels: { color: textCol, font: { size: 11 } } } }
      }
    });
  }

  const ctxS = document.getElementById('chartSavings');
  if (ctxS) {
    charts.sav = new Chart(ctxS, {
      type: 'line',
      data: {
        labels: an.months.map(x => x.label),
        datasets: [{
          label: 'Excedente mensual',
          data: an.months.map(x => fromCents(x.ahorroCents)),
          borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.14)', fill: true, tension: 0.35
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textCol, font: { size: 11 } } } },
        scales: { x: { ticks: { color: textCol }, grid: { display: false } }, y: { ticks: { color: textCol }, grid: { color: gridCol } } }
      }
    });
  }
}

// ==================== ASISTENTE IA, VOZ Y ESCÁNER ====================
async function askFinancialAI(presetText = null) {
  const inp = document.getElementById('aiInput');
  const q = presetText || (inp ? inp.value.trim() : '');
  if (!q) return;
  if (inp && !presetText) inp.value = '';

  ui.aiMessages.push({ role: 'user', html: esc(q) });
  // Respuesta local determinista instantánea (datos 100% verificados)
  const localReply = answerFinancialQuestionLocal(db, q);
  ui.aiMessages.push({ role: 'ai', html: localReply });
  render();
  const box = document.getElementById('aiChatBox');
  if (box) box.scrollTop = box.scrollHeight;

  // Si existe Apps Script con GEMINI_API_KEY, enriquece solo con recomendaciones basadas en datos reales
  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    const s = getFinancialSummary(db);
    const an = getAnalytics(db);
    const ctx = JSON.stringify({
      moneda: getCurrencyCode(),
      dineroDisponible: fromCents(s.dineroDisponibleCents),
      gastoDiarioPermitido: fromCents(s.gastoDiarioPermitidoCents),
      diasHastaPago: s.diasHastaPago,
      ingresosMes: fromCents(s.ingresosMesCents),
      gastosMes: fromCents(s.gastosMesCents),
      ahorroAcumulado: fromCents(s.ahorroAcumuladoCents),
      patrimonioNeto: fromCents(s.patrimonioNetoCents),
      deudasTotales: fromCents(s.pasivosTotalesCents),
      topCategorias: an.catList.slice(0, 5).map(c => ({ categoria: c.categoria, monto: fromCents(c.montoCents) })),
      gastosHormiga: { cantidad: an.hormigaCount, total: fromCents(an.hormigaTotalCents) }
    });
    try {
      const res = await apiCall('POST', { action: 'ai_chat', prompt: q, contexto: ctx });
      if (res.ok && res.respuesta) {
        ui.aiMessages[ui.aiMessages.length - 1].html = res.respuesta.replace(/\n/g, '<br>');
        render();
        const b2 = document.getElementById('aiChatBox');
        if (b2) b2.scrollTop = b2.scrollHeight;
      }
    } catch {}
  }
}

function toggleVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { document.getElementById('quickLineInput')?.focus(); return toast('Usa el micrófono del teclado de tu celular para dictar', true); }
  if (ui.isListening && speechRec) { speechRec.stop(); ui.isListening = false; render(); return; }
  speechRec = new SR();
  speechRec.lang = 'es-MX';
  ui.isListening = true; render();
  speechRec.onresult = (ev) => {
    const txt = ev.results[0][0].transcript;
    ui.isListening = false;
    const el = document.getElementById('quickLineInput');
    if (el) el.value = txt;
    submitQuickLine();
  };
  speechRec.onerror = () => { ui.isListening = false; render(); toast('No se pudo captar voz', true); };
  speechRec.onend = () => { ui.isListening = false; render(); };
  speechRec.start();
}

function triggerBankScreenshot() {
  const inp = document.getElementById('bankImageInput');
  if (inp) { inp.value = ''; inp.click(); }
}

function handleBankImage(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  ui.route = 'inicio';
  ui.importedPreview = { loading: true, items: [], accountId: db.config.cuentaPrincipalId || db.cuentas[0].id, error: '' };
  renderNav(); render();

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
          ui.importedPreview.loading = false;
          ui.importedPreview.items = res.items.map((it, idx) => {
            const montoCents = toCents(it.monto);
            const dup = db.movimientos.some(m => Math.abs(m.montoCents - montoCents) <= 50 && m.fecha === (it.fecha || hoy()));
            return {
              idx, checked: !dup, dup,
              tipo: it.tipo === 'ingreso' ? 'ingreso' : 'gasto',
              montoCents,
              descripcion: it.descripcion || 'Movimiento',
              categoria: mapLegacyCategory(it.categoria) || suggestCategoryForText(it.descripcion || '') || 'Otros',
              fecha: it.fecha || hoy()
            };
          }).filter(x => x.montoCents > 0);
          render();
        } else {
          ui.importedPreview = { loading: false, items: [], error: res.sinKey ? 'Configura GEMINI_API_KEY en Google Apps Script para escanear imágenes.' : (res.error || 'No se detectaron movimientos.') };
          render();
        }
      } catch {
        ui.importedPreview = { loading: false, items: [], error: 'Error conectando con Google Apps Script.' };
        render();
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function toggleImportRow(idx) {
  if (!ui.importedPreview) return;
  const r = ui.importedPreview.items.find(x => x.idx === idx);
  if (r) { r.checked = !r.checked; render(); }
}

function confirmImportedBatch() {
  if (!ui.importedPreview) return;
  const acctId = Number(document.getElementById('impAcctSel')?.value || db.cuentas[0].id);
  const sel = ui.importedPreview.items.filter(x => x.checked && x.montoCents > 0);
  const ids = [];
  sel.forEach(it => {
    const id = uid();
    db.movimientos.unshift({ id, fecha: it.fecha, tipo: it.tipo, montoCents: it.montoCents, categoria: it.categoria, subcategoria: '', descripcion: it.descripcion, cuentaId: acctId, cuentaDestinoId: null, nota: 'escaneado' });
    ids.push(id);
  });
  lastUndoIds = ids;
  ui.importedPreview = null;
  saveDB(); render();
  toast(`${sel.length} movimiento(s) importado(s)`, false, true);
}

// ==================== EVENTOS GLOBALES Y ARRANQUE ====================
window.addEventListener('click', resetIdleTimer);
window.addEventListener('keydown', (e) => {
  resetIdleTimer();
  if (e.key === 'Escape') { closeMovModal(); closeConfirmModal(false); }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && hasPin && db.config.autoLockMode === 'hide') lockNow();
  if (!document.hidden && navigator.onLine && getSyncQueue().length > 0) flushOfflineQueue(true);
});
window.addEventListener('online', () => {
  if (getSyncQueue().length > 0) flushOfflineQueue(true);
  else updateSyncBadge('ok', 'Conexión recuperada');
});
window.addEventListener('offline', () => updateSyncBadge('offline'));

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister()));
}

window.onload = async () => {
  applyTheme(db.config.tema || 'dark');
  renderNav();
  render();
  resetIdleTimer();
  try {
    const st = await apiCall('GET', { action: 'pin_status' });
    hasPin = !!(st && st.hasPin);
    document.getElementById('btnQuickLock')?.classList.toggle('hidden', !hasPin);
    if (hasPin && !sessionToken) showLock();
    else loadCloudDB();
  } catch { loadCloudDB(); }
};
