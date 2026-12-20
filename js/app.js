// ==================== FINANZAS PRO 5.0 — CONTROLADOR PRINCIPAL ====================

let _initRaw = null;
try { _initRaw = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { localStorage.removeItem(CACHE_KEY); }
window.db = normalizeDB(_initRaw);

const ui = {
  route: 'inicio',
  periodMode: db.config.periodoPresupuesto || 'quincenal',
  movTab: 'historial',      // historial | recurrentes | calendario
  presTab: 'plan',          // plan | categorias | cuentas | deudas
  ahorroTab: 'metas',       // metas | apartados | emergencia
  anTab: 'stats',           // stats | ia | reportes
  openForm: null,           // rec | cal | budget | acct | debt | goal | ap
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
  pendingAIResult: null,
  rescuePlan: null,
  loadingBriefing: false,
  triggersStatus: '',
  isListening: false,
  aiMessages: [],
  editAcctId: null,
  editGoalId: null,
  goalHistId: null,
  trFromId: null,
  trToId: null,
  simInit: 5000,
  simMonthly: 1000,
  simRate: 12,
  simYears: 2,
  budgetSuggestions: null,
  goalAIResult: null,
  yieldAIResult: null,
  auditRecurringResult: null,
  debtAIResult: null,
  calYear: new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  calSelectedDate: null,
  calFilter: 'all',
  cardFilter: 'all',
  editDebtId: null,
  calAIResult: null,
  telegramStatus: { configured: false, chatIdMasked: '', webhookOk: false }
};

let wizardState = null; // { mode: 'onboarding'|'ritual', step: 1, data: {...}, plan: null, loadingPlan: false }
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
  if (meta) meta.setAttribute('content', t === 'light' ? '#FFFFFF' : '#090C12');
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.innerHTML = t === 'light' ? '<i class="fa-solid fa-moon"></i>' : '<i class="fa-solid fa-sun"></i>';
}

function toggleTheme() {
  db.config.tema = db.config.tema === 'light' ? 'dark' : 'light';
  applyTheme(db.config.tema);
  saveDB();
  render();
}

function toggleForm(name) {
  ui.openForm = ui.openForm === name ? null : name;
  render();
}

// ==================== TOAST, DESHACER Y CONFIRMACIÓN ====================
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
  }, allowUndo ? 4500 : 2800);
}

function undoLastAction() {
  if (!lastUndoIds || !lastUndoIds.length) return;
  trackDeletedMovIds(db, lastUndoIds);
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

// ==================== NAVEGACIÓN DIRECTA Y RENDER (v6.2) ====================
function navigate(route) {
  ui.route = route;
  ui.openForm = null;
  const titles = {
    inicio: 'Inicio',
    tarjetas: 'Mis Tarjetas y Cuentas',
    movimientos: 'Movimientos',
    calendario: 'Calendario de Pagos',
    presupuesto: 'Presupuesto',
    ahorro: 'Ahorro y Metas',
    rendimiento: 'Rendimientos',
    deudas: 'Deudas y MSI',
    ia: 'Contador IA',
    analisis: 'Análisis y Reportes',
    config: 'Configuración'
  };
  document.getElementById('pageTitle').innerText = titles[route] || 'Finanzas Pro';
  renderNav();
  render();
  if (route === 'config') refreshTelegramStatusSilent();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openMobileMenu() {
  const modal = document.getElementById('mobileMenuModal');
  const box = document.getElementById('mobileMenuContent');
  if (!modal || !box) return;
  box.innerHTML = renderMobileMenuHtml();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeMobileMenu() {
  const modal = document.getElementById('mobileMenuModal');
  if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
}

function openNewCardForm() {
  ui.editAcctId = null;
  ui.route = 'tarjetas';
  ui.openForm = 'acct';
  document.getElementById('pageTitle').innerText = 'Mis Tarjetas y Cuentas';
  renderNav(); render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openMovForAccount(acctId, type = 'gasto') {
  openMovModal(type);
  const el = document.getElementById('mAcct');
  if (el) { el.value = String(acctId); renderMovModalSelectors(); }
}

function fillBankAcctPreset(nombre, tipo, tasa) {
  const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setV('acNom', nombre);
  setV('acTip', tipo);
  setV('acTasa', tasa);
  onAcctTypeChanged(tipo);
  document.getElementById('acSal')?.focus();
}

function setPeriodMode(mode) {
  ui.periodMode = ['semanal', 'quincenal', 'mensual'].includes(mode) ? mode : 'quincenal';
  db.config.periodoPresupuesto = ui.periodMode;
  saveDB();
  render();
}

function renderNav() {
  const dn = document.getElementById('deskNav');
  if (dn && typeof NAV_GROUPS !== 'undefined') {
    dn.innerHTML = NAV_GROUPS.map(g => `
      <div class="space-y-1">
        <span class="px-3 text-[10px] font-extrabold uppercase tracking-wider text-muted block">${g.titulo}</span>
        ${g.items.map(n => {
          const badge = typeof n.badgeFn === 'function' ? n.badgeFn() : '';
          return `
            <button onclick="navigate('${n.id}')" class="fp-nav-btn tap w-full flex items-center justify-between gap-2 px-3 py-2 text-left ${ui.route === n.id ? 'active' : ''}">
              <span class="flex items-center gap-2.5 min-w-0">
                <i class="fa-solid ${n.icon} w-4 text-center"></i>
                <span class="truncate">${n.label}</span>
              </span>
              ${badge ? `<span class="px-1.5 py-0.5 rounded-md fp-soft text-[10px] font-bold tabular-nums">${badge}</span>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    `).join('');
  }
  const cfgBtn = document.getElementById('deskConfigBtn');
  if (cfgBtn) cfgBtn.className = `fp-nav-btn tap w-full flex items-center gap-3 px-3 py-2 text-xs ${ui.route === 'config' ? 'active' : ''}`;

  const directMob = new Set(['inicio', 'movimientos', 'presupuesto']);
  document.querySelectorAll('.mob-btn').forEach(b => {
    const key = b.dataset.mob;
    const act = key === 'menu' ? !directMob.has(ui.route) : key === ui.route;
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
    tarjetas: renderTarjetas,
    movimientos: renderMovimientos,
    calendario: renderCalendario,
    presupuesto: renderPresupuesto,
    ahorro: renderAhorro,
    rendimiento: renderRendimiento,
    deudas: renderDeudas,
    ia: renderIA,
    analisis: renderAnalisis,
    config: renderConfig
  };
  root.innerHTML = (map[ui.route] || renderInicio)();
  renderNav();
  if (ui.route === 'analisis' && ui.anTab !== 'reportes') mountAnalyticsCharts();
}

// ==================== IA PROACTIVA: BRIEFING, BARRA UNIVERSAL Y RESCATE ====================
function buildCompactContext() {
  const s = getFinancialSummary(db, ui.periodMode);
  const an = getAnalytics(db);
  const hs = getFinancialHealthScore(db);
  return JSON.stringify({
    moneda: getCurrencyCode(),
    periodo: s.range.label,
    estiloContador: db.config.estiloContador || 'equilibrado',
    objetivoPrincipal: db.config.objetivoPrincipal || 'control',
    fugasDeclaradas: db.config.fugasPrincipales || [],
    saludScore: hs.score,
    disponibleReal: fromCents(s.dineroDisponibleCents),
    margenDiario: fromCents(s.gastoDiarioPermitidoCents),
    ritmoDiarioActual: fromCents(s.ritmoDiarioActualCents),
    diasHastaPago: s.diasHastaPago,
    ingresosPeriodo: fromCents(s.ingresosPeriodoCents),
    gastosPeriodo: fromCents(s.gastosPeriodoCents),
    ingresosMes: fromCents(s.ingresosMesCents),
    gastosMes: fromCents(s.gastosMesCents),
    ahorroAcumulado: fromCents(s.ahorroAcumuladoCents),
    patrimonioNeto: fromCents(s.patrimonioNetoCents),
    deudasTotales: fromCents(s.pasivosTotalesCents),
    pagosPendientes: fromCents(s.recurrentesPendientesCents),
    cuentas: db.cuentas.map(c => ({ nombre: c.nombre, tipo: c.tipo, saldo: fromCents(c.saldoCents), tasaAnual: Number(c.tasaAnual || 0), limiteCredito: fromCents(c.limiteCreditoCents || 0) })),
    metas: db.metas.map(g => { const gm = getGoalMetrics(g); return { nombre: g.nombre, acumulado: fromCents(g.acumuladoCents), objetivo: fromCents(g.objetivoCents), aportePlan: fromCents(g.aportePlanCents || 0), frecuencia: g.frecuenciaPlan || 'quincenal', tasaAnual: gm.tasaEfectiva, tiempoEstimado: gm.simPlan ? gm.simPlan.resumenCorto : gm.proyeccionTexto }; }),
    rendimientos: (() => { const ys = getSavingsAccountsSummary(db); return { capitalProductivo: fromCents(ys.capitalRendCents), tasaPromedio: ys.tasaPromedio, gananciaMensualEst: fromCents(ys.mensualTotalCents), gananciaAnualEst: fromCents(ys.anualTotalCents), dineroOcioso: fromCents(ys.dineroOciosoCents) }; })(),
    recurrentes: db.recurrentes.filter(r => r.activo).map(r => ({ nombre: r.nombre, monto: fromCents(r.montoCents), frecuencia: r.frecuencia, categoria: r.categoria })),
    deudas: db.deudas.filter(x => x.saldoPendienteCents > 0).map(x => { const dm = getDebtMetrics(x); return { nombre: x.nombre, pendiente: fromCents(x.saldoPendienteCents), tasaAnual: x.tasaAnual, cuota: fromCents(dm.cuotaBase), frecuencia: x.frecuenciaPago || 'mensual', fechaLimite: x.fechaLimite || '', tiempoRestante: dm.tiempoRestanteCorto }; }),
    presupuestos: s.presupuestoItems.map(p => ({ categoria: p.categoria, gastado: fromCents(p.gastadoCents), limite: fromCents(p.limitePeriodoCents), pct: p.pct, tipo: p.tipoGasto })),
    topCategoriasMes: an.catList.slice(0, 5).map(c => ({ categoria: c.categoria, monto: fromCents(c.montoCents) })),
    gastosHormiga: { cantidad: an.hormigaCount, total: fromCents(an.hormigaTotalCents) }
  });
}

function maybeRefreshBriefingSilent() {
  const ageMs = Date.now() - Number((db.aiCache && db.aiCache.briefing && db.aiCache.briefing.updatedAt) || 0);
  if (db.movimientos.length > 0 && ageMs > 12 * 3600 * 1000) {
    refreshAIBriefing(false);
  }
}

async function refreshAIBriefing(manual = false) {
  if (ui.loadingBriefing) return;
  if (API_URL.includes('TU_ID_AQUI') || !navigator.onLine) {
    db.aiCache.briefing = { text: buildLocalBriefing(db), model: 'Análisis local', updatedAt: Date.now() };
    saveDB(); render();
    if (manual) toast('Resumen actualizado localmente');
    return;
  }
  ui.loadingBriefing = true;
  if (manual) render();
  try {
    const res = await apiCall('POST', { action: 'ai_briefing', contexto: buildCompactContext() });
    if (res.ok && res.briefing) {
      db.aiCache.briefing = { text: res.briefing, model: res.modelUsed || 'Gemini', updatedAt: Date.now() };
      saveDB();
      if (manual) toast(`Corte actualizado (${res.modelUsed || 'Gemini'})`);
    } else if (manual) {
      db.aiCache.briefing = { text: buildLocalBriefing(db), model: 'Análisis local', updatedAt: Date.now() };
      toast(res.sinKey ? 'Configura GEMINI_API_KEY en Apps Script' : (res.error || 'Se usó resumen local'), true);
    }
  } catch {
    if (manual) toast('No se pudo actualizar con IA', true);
  }
  ui.loadingBriefing = false;
  render();
}

async function runUniversalAI() {
  const inp = document.getElementById('quickLineInput');
  const txt = (inp?.value || '').trim();
  if (!txt) return toast('Escribe primero una instrucción o pregunta arriba', true);

  ui.pendingAIResult = { loading: true, respuesta: '', acciones: [], error: '', modelUsed: '' };
  render();

  try {
    const res = await apiCall('POST', { action: 'ai_action', prompt: txt, contexto: buildCompactContext() });
    if (res.ok && res.result) {
      ui.pendingAIResult = {
        loading: false,
        respuesta: res.result.respuesta || '',
        acciones: Array.isArray(res.result.acciones) ? res.result.acciones : [],
        error: '',
        modelUsed: res.modelUsed || ''
      };
      if (inp && ui.pendingAIResult.acciones.length) inp.value = '';
    } else if (res.sinKey) {
      ui.pendingAIResult = { loading: false, respuesta: answerFinancialQuestionLocal(db, txt), acciones: [], error: 'Tip: agrega GEMINI_API_KEY en Apps Script para comandos multi-acción.', modelUsed: 'Local' };
    } else {
      ui.pendingAIResult = { loading: false, respuesta: answerFinancialQuestionLocal(db, txt), acciones: [], error: res.error || '', modelUsed: 'Local' };
    }
  } catch {
    ui.pendingAIResult = { loading: false, respuesta: answerFinancialQuestionLocal(db, txt), acciones: [], error: '', modelUsed: 'Local' };
  }
  render();
}

function confirmPendingAIActions() {
  if (!ui.pendingAIResult || !Array.isArray(ui.pendingAIResult.acciones)) return;
  const createdIds = [];
  let applied = 0;

  ui.pendingAIResult.acciones.forEach(a => {
    const montoCents = toCents(a.monto);
    if (montoCents <= 0) return;

    const findAcct = (name) => {
      if (!name) return db.cuentas.find(c => c.id === Number(db.config.ultimaCuentaId)) || db.cuentas[0];
      const low = String(name).toLowerCase();
      return db.cuentas.find(c => c.nombre.toLowerCase().includes(low)) || db.cuentas[0];
    };

    if (a.accion === 'ahorro') {
      const g = a.metaNombre ? db.metas.find(x => x.nombre.toLowerCase().includes(String(a.metaNombre).toLowerCase())) : db.metas[0];
      if (g) g.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents });
      else db.fondoEmergencia.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents });
      applied++;
    } else if (a.accion === 'transferencia' || a.accion === 'pago_tarjeta') {
      const src = findAcct(a.cuenta);
      const dst = findAcct(a.cuentaDestino);
      if (src && dst && src.id !== dst.id) {
        const id = uid();
        db.movimientos.unshift({ id, fecha: a.fecha || hoy(), tipo: a.accion, montoCents, categoria: a.accion === 'pago_tarjeta' ? 'Pago Tarjeta' : 'Transferencia', subcategoria: '', descripcion: a.descripcion || 'Movimiento IA', cuentaId: src.id, cuentaDestinoId: dst.id, nota: 'ia' });
        createdIds.push(id); applied++;
      }
    } else {
      const src = findAcct(a.cuenta);
      const id = uid();
      const tipo = a.accion === 'ingreso' ? 'ingreso' : 'gasto';
      const cat = mapLegacyCategory(a.categoria) || suggestCategoryForText(a.descripcion || '') || 'Otros';
      db.movimientos.unshift({ id, fecha: a.fecha || hoy(), tipo, montoCents, categoria: cat, subcategoria: '', descripcion: a.descripcion || cat, cuentaId: src.id, cuentaDestinoId: null, nota: 'ia' });
      createdIds.push(id); applied++;
    }
  });

  ui.pendingAIResult = null;
  if (createdIds.length) lastUndoIds = createdIds;
  saveDB();
  render();
  toast(`${applied} acción(es) aplicada(s)`, false, createdIds.length > 0);
}

async function runRescuePlanAI() {
  ui.rescuePlan = buildLocalRescuePlan(db);
  render();
  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const res = await apiCall('POST', { action: 'ai_rescue', contexto: buildCompactContext() });
      if (res.ok && res.rescue) {
        ui.rescuePlan = res.rescue;
        render();
        toast(`Plan de rescate IA listo (${res.modelUsed || 'Gemini'})`);
      }
    } catch {}
  }
}

// ==================== MODAL DE REGISTRO RÁPIDO ====================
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
  const isTransfer = type === 'transferencia', isPagoTC = type === 'pago_tarjeta';
  document.getElementById('mCatWrap').classList.toggle('hidden', isTransfer || isPagoTC);
  document.getElementById('mDestWrap').classList.toggle('hidden', !isTransfer && !isPagoTC);
  document.getElementById('mAcctLabel').innerText = isTransfer || isPagoTC ? 'Cuenta Origen' : 'Cuenta';
  document.getElementById('mDestLabel').innerText = isPagoTC ? 'Tarjeta de Crédito a Pagar' : 'Cuenta Destino';

  const destOptions = isPagoTC ? db.cuentas.filter(c => c.tipo === 'credito') : db.cuentas;
  const destEl = document.getElementById('mDest');
  if (destEl) {
    destEl.innerHTML = destOptions.length
      ? destOptions.map(c => `<option value="${c.id}">${esc(c.nombre)} (${fmtCents(c.saldoCents)})</option>`).join('')
      : '<option value="">Crea una tarjeta de crédito en Presupuesto → Cuentas</option>';
  }
  ['gasto', 'ingreso', 'transferencia', 'pago_tarjeta'].forEach(t => {
    const b = document.getElementById('mt-' + t);
    if (!b) return;
    b.className = t === type ? 'tap px-3 py-1.5 rounded-lg font-bold bg-vio text-white' : 'tap px-3 py-1.5 rounded-lg font-bold fp-soft text-muted';
  });
  if (type === 'ingreso' && !document.getElementById('mEditId').value) document.getElementById('mCat').value = 'Nómina / Ingresos';
  renderMovModalSelectors();
}

function renderMovModalSelectors() {
  const curCat = document.getElementById('mCat').value;
  const curAcct = String(document.getElementById('mAcct').value);
  const type = document.getElementById('mType').value;

  const cats = db.categorias.filter(c => type === 'ingreso' ? (c.tipo === 'ingreso' || c.tipo === 'ambos') : (c.tipo !== 'ingreso' || c.nombre === curCat));
  document.getElementById('mCatGrid').innerHTML = cats.map(c => `
    <button type="button" onclick="selectModalCat('${esc(c.nombre)}')" class="tap p-2 rounded-xl border flex flex-col items-center gap-1 ${curCat === c.nombre ? 'bg-vio-soft border-[#6366F1] text-vio font-bold' : 'fp-soft text-muted'}">
      <i class="fa-solid ${c.icono} text-xs"></i><span class="truncate w-full text-center">${esc(c.nombre)}</span>
    </button>
  `).join('');

  updateSubCatSelect(curCat);
  const accts = type === 'pago_tarjeta' ? db.cuentas.filter(c => c.tipo !== 'credito') : db.cuentas;
  document.getElementById('mAcctRow').innerHTML = accts.map(c => `
    <button type="button" onclick="document.getElementById('mAcct').value='${c.id}';renderMovModalSelectors()" class="tap shrink-0 px-3 py-1.5 rounded-xl border text-left ${String(c.id) === curAcct ? 'bg-vio-soft border-[#6366F1] text-vio' : 'fp-soft text-muted'}">
      <span class="block text-[11px] font-bold">${esc(c.nombre)}</span><span class="block text-[10px] tabular-nums">${fmtCents(c.saldoCents, false)}</span>
    </button>
  `).join('');
}

function selectModalCat(catName) { document.getElementById('mCat').value = catName; renderMovModalSelectors(); }

function updateSubCatSelect(catName, selectedSub = '') {
  const sel = document.getElementById('mSubCat');
  if (!sel) return;
  const c = db.categorias.find(x => x.nombre === catName);
  const subs = (c && Array.isArray(c.subcategorias)) ? c.subcategorias : [];
  if (!subs.length) { sel.classList.add('hidden'); sel.innerHTML = ''; return; }
  sel.classList.remove('hidden');
  sel.innerHTML = '<option value="">Subcategoría (opc.)</option>' + subs.map(s => `<option value="${esc(s)}" ${s === selectedSub ? 'selected' : ''}>${esc(s)}</option>`).join('');
}

function onAmountTyped() { const el = document.getElementById('mAmount'); el.value = el.value.replace(/[^0-9.]/g, ''); }
function addQuickAmount(v) { const el = document.getElementById('mAmount'); el.value = ((parseFloat(el.value) || 0) + v).toFixed(2); }
function toggleTouchKeypad() { document.getElementById('touchKeypad').classList.toggle('hidden'); }
function keypadPress(key) {
  const el = document.getElementById('mAmount');
  if (key === 'back') el.value = el.value.slice(0, -1);
  else if (key === '.') { if (!el.value.includes('.')) el.value += el.value ? '.' : '0.'; }
  else el.value += key;
}
function onDescAutoCategory(val) {
  if (document.getElementById('mType').value !== 'gasto') return;
  const sug = suggestCategoryForText(val);
  if (sug && sug !== document.getElementById('mCat').value) { document.getElementById('mCat').value = sug; renderMovModalSelectors(); }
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
      logChange(db, 'Edición', `${descripcion} (${fmtCents(montoCents)})`);
      closeMovModal(); saveDB(); render();
      return toast('Movimiento actualizado');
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
  closeMovModal(); saveDB(); render();
  toast(`${tipo === 'ingreso' ? '+' : tipo === 'gasto' ? '-' : '⇄ '}${fmtCents(montoCents)} • ${descripcion}`, false, true);
  if (tipo === 'gasto') checkBudgetThresholdToast(categoria);
}

function checkBudgetThresholdToast(categoria) {
  const item = getFinancialSummary(db, ui.periodMode).presupuestoItems.find(p => p.categoria === categoria);
  if (!item) return;
  if (item.pct >= 100) setTimeout(() => toast(`Alerta: ${categoria} superó el presupuesto (${item.pct}%)`, true), 1200);
  else if (item.pct >= db.config.alertaPresupuestoPct) setTimeout(() => toast(`Aviso: ${categoria} va al ${item.pct}% de su límite`, true), 1200);
}

function submitQuickLine() {
  const inp = document.getElementById('quickLineInput');
  const raw = (inp?.value || '').trim();
  if (!raw) return;

  // Si es una pregunta o comando complejo (aparta / transfiere / me alcanza), delega a la IA universal automáticamente
  if (/[¿?]|\b(aparta|apartar|transfiere|transferir|alcanza|puedo comprar|cuanto|cuánto|como voy|cómo voy)\b/i.test(raw)) {
    return runUniversalAI();
  }

  const parts = raw.split(/(?:\s*[,;]\s*|\s+y\s+(?=[+\$]?\d))/i).map(s => s.trim()).filter(Boolean);
  const created = [];
  parts.forEach(part => {
    const isInc = /^\+/.test(part) || /\b(cobre|cobré|recibi|recibí|ingreso|nomina|nómina|quincena|venta)\b/i.test(part);
    const numMatch = part.match(/[+\-]?\s*\$?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/);
    if (!numMatch) return;
    const montoCents = toCents(numMatch[1].replace(/,/g, ''));
    if (montoCents <= 0) return;

    const lower = part.toLowerCase();
    let acct = db.cuentas.find(c => c.nombre.toLowerCase().split(/[\s\/\-]+/).filter(t => t.length >= 2).some(t => lower.includes(t)));
    if (!acct && /\b(efectivo|cash)\b/i.test(lower)) acct = db.cuentas.find(c => c.tipo === 'efectivo');
    if (!acct) acct = db.cuentas.find(c => c.id === Number(db.config.ultimaCuentaId)) || db.cuentas[0];

    let desc = part.replace(numMatch[0], ' ').replace(/\b(gaste|gasté|pague|pagué|compre|compré|en|de|con|por|pesos|mxn|hoy|efectivo)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    const cat = isInc ? 'Nómina / Ingresos' : (suggestCategoryForText(part) || 'Otros');
    if (!desc) desc = cat;
    desc = desc.charAt(0).toUpperCase() + desc.slice(1);

    const id = uid();
    db.movimientos.unshift({ id, fecha: hoy(), tipo: isInc ? 'ingreso' : 'gasto', montoCents, categoria: cat, subcategoria: '', descripcion: desc, cuentaId: acct.id, cuentaDestinoId: null, nota: '' });
    created.push({ id, tipo: isInc ? 'ingreso' : 'gasto', montoCents, desc, cat });
  });

  if (!created.length) return runUniversalAI();
  if (inp) { inp.value = ''; inp.focus(); }
  lastUndoIds = created.map(x => x.id);
  saveDB(); render();
  if (created.length === 1) {
    const x = created[0];
    toast(`${x.tipo === 'ingreso' ? '+' : '-'}${fmtCents(x.montoCents)} • ${x.desc} (${x.cat})`, false, true);
    if (x.tipo === 'gasto') checkBudgetThresholdToast(x.cat);
  } else toast(`${created.length} movimientos registrados`, false, true);
}

function runFavorite(favId) {
  const f = db.favoritos.find(x => x.id === Number(favId));
  if (!f) return;
  const id = uid();
  db.movimientos.unshift({ id, fecha: hoy(), tipo: f.tipo || 'gasto', montoCents: f.montoCents, categoria: f.categoria, subcategoria: f.subcategoria || '', descripcion: f.descripcion || f.nombre, cuentaId: f.cuentaId || db.cuentas[0].id, cuentaDestinoId: null, nota: 'favorito' });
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
  toast(`Duplicado: ${m.descripcion}`, false, true);
}

function confirmDeleteMovement(id) {
  const m = db.movimientos.find(x => x.id === Number(id));
  if (!m) return;
  openConfirmModal('Eliminar movimiento', `¿Eliminar "${m.descripcion}" por ${fmtCents(m.montoCents)}? Los saldos se recalcularán.`, () => {
    trackDeletedMovIds(db, [Number(id)]);
    db.movimientos = db.movimientos.filter(x => x.id !== Number(id));
    logChange(db, 'Eliminación', `${m.descripcion} (${fmtCents(m.montoCents)})`);
    saveDB(); render();
    toast('Movimiento eliminado');
  });
}

// ==================== FILTROS, RECURRENTES, PRESUPUESTO, CUENTAS, DEUDAS, AHORRO ====================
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
    if (q && !`${m.descripcion} ${m.categoria} ${m.subcategoria || ''} ${m.nota || ''} ${fromCents(m.montoCents)}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function updateMovListOnly() { const box = document.getElementById('movListBox'); if (box) box.innerHTML = renderDetailedMovRows(getFilteredMovements()); }

function addRecurringInline() {
  const nombre = document.getElementById('rcNom').value.trim(), montoCents = toCents(document.getElementById('rcMon').value);
  if (!nombre || montoCents <= 0) return;
  db.recurrentes.push({
    id: uid(), nombre, tipo: 'gasto', montoCents,
    frecuencia: document.getElementById('rcFreq').value,
    categoria: document.getElementById('rcCat').value,
    proximaFecha: document.getElementById('rcFec').value || hoy(),
    cuentaId: Number(document.getElementById('rcCta').value), ultimoPagoMes: '', activo: true
  });
  ui.openForm = null; saveDB(); render(); toast('Pago recurrente programado');
}

function payRecurring(id) {
  const r = db.recurrentes.find(x => x.id === Number(id));
  if (!r) return;
  const movId = uid();
  db.movimientos.unshift({ id: movId, fecha: hoy(), tipo: r.tipo || 'gasto', montoCents: r.montoCents, categoria: r.categoria, subcategoria: '', descripcion: r.nombre, cuentaId: r.cuentaId || db.cuentas[0].id, cuentaDestinoId: null, nota: 'recurrente' });
  const mesPagado = mesActualStr();
  r.ultimoPagoMes = mesPagado;
  if (!Array.isArray(r.pagosMeses)) r.pagosMeses = [];
  if (!r.pagosMeses.includes(mesPagado)) r.pagosMeses.push(mesPagado);
  r.proximaFecha = advanceDateByFrequency(r.proximaFecha || hoy(), r.frecuencia);
  lastUndoIds = [movId]; saveDB(); render();
  toast(`Pagado: ${r.nombre} (${fmtCents(r.montoCents)})`, false, true);
}

function toggleRecurring(id) { const r = db.recurrentes.find(x => x.id === Number(id)); if (r) { r.activo = !r.activo; saveDB(); render(); } }
function deleteRecurring(id) { openConfirmModal('Eliminar recurrente', '¿Eliminar este pago programado?', () => { db.recurrentes = db.recurrentes.filter(x => x.id !== Number(id)); saveDB(); render(); }); }

function openPaymentCalendar() {
  navigate('calendario');
}

function changeCalendarMonth(delta) {
  const dt = new Date(ui.calYear, ui.calMonth + delta, 1);
  ui.calYear = dt.getFullYear();
  ui.calMonth = dt.getMonth();
  ui.calSelectedDate = null;
  render();
}

function jumpCalendarToday() {
  const now = new Date();
  ui.calYear = now.getFullYear();
  ui.calMonth = now.getMonth();
  ui.calSelectedDate = hoy();
  render();
}

function selectCalendarDay(dateStr) {
  ui.calSelectedDate = ui.calSelectedDate === dateStr ? null : dateStr;
  render();
}

function fillCalPreset(nombre, monto, cat, freq) {
  const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setV('evTit', nombre);
  setV('evMon', monto);
  setV('evCat', cat);
  setV('evFreq', freq);
  document.getElementById('evFec')?.focus();
}

function addCalendarItemUnified() {
  const titulo = document.getElementById('evTit').value.trim();
  const montoCents = toCents(document.getElementById('evMon').value);
  const fecha = document.getElementById('evFec').value || hoy();
  const freq = document.getElementById('evFreq').value || 'mensual';
  const categoria = document.getElementById('evCat').value || 'Suscripciones';
  const cuentaId = Number(document.getElementById('evCta').value || db.cuentas[0].id);
  if (!titulo || montoCents <= 0) return toast('Escribe nombre e importe mayor a $0', true);

  if (freq === 'unico') {
    db.calendarioEventos.push({
      id: uid(), titulo, fecha, montoCents,
      tipo: categoria === 'Suscripciones' ? 'suscripcion' : 'servicio',
      categoria, cuentaId, realizado: false
    });
    logChange(db, 'Calendario', `Pago único agendado: ${titulo} (${fecha})`);
  } else {
    const diaPago = parseInt(fecha.slice(8, 10), 10) || 15;
    db.recurrentes.push({
      id: uid(), nombre: titulo, tipo: 'gasto', montoCents,
      frecuencia: freq, categoria, diaPago, proximaFecha: fecha,
      cuentaId, ultimoPagoMes: '', pagosMeses: [], activo: true
    });
    logChange(db, 'Calendario', `Pago ${freq} agendado: ${titulo} (día ${diaPago})`);
  }

  ui.openForm = null;
  saveDB(); render();
  toast(`${titulo} agregado al calendario (${freq === 'unico' ? fecha : 'cada ' + freq})`);
}

function toggleManualCalEventPaid(id) {
  const ev = db.calendarioEventos.find(x => x.id === Number(id));
  if (!ev) return;
  ev.realizado = !ev.realizado;
  if (ev.realizado && ev.montoCents > 0) {
    const movId = uid();
    db.movimientos.unshift({
      id: movId, fecha: hoy(), tipo: 'gasto', montoCents: ev.montoCents,
      categoria: ev.categoria || 'Servicios', subcategoria: '',
      descripcion: ev.titulo, cuentaId: ev.cuentaId || db.config.cuentaPrincipalId || db.cuentas[0].id,
      cuentaDestinoId: null, nota: 'calendario'
    });
    lastUndoIds = [movId];
    saveDB(); render();
    return toast(`Pagado: ${ev.titulo} (${fmtCents(ev.montoCents)})`, false, true);
  }
  saveDB(); render();
  toast(ev.realizado ? 'Marcado como pagado' : 'Marcado como pendiente');
}

function deleteCalendarEvent(id) { db.calendarioEventos = db.calendarioEventos.filter(x => x.id !== Number(id)); saveDB(); render(); }

function saveBudgetPlanConfig() {
  db.config.ingresoQuincenalCents = toCents(document.getElementById('bpIngQ').value);
  db.config.ingresoMensualCents = toCents(document.getElementById('bpIngM').value);
  db.config.fechasPago = document.getElementById('bpDias').value.trim() || '15,30';
  db.config.ahorroObjetivoCents = toCents(document.getElementById('bpAho').value);
  db.config.alertaPresupuestoPct = Math.min(100, Math.max(50, Number(document.getElementById('bpAlertPct').value) || 80));
  db.config.cuentaPrincipalId = Number(document.getElementById('bpCta').value);
  saveDB(); render(); toast('Plan guardado');
}

function addOrUpdateBudget() {
  const categoria = document.getElementById('bCat').value, limiteCents = toCents(document.getElementById('bLim').value), tipoGasto = document.getElementById('bTip').value;
  if (limiteCents <= 0) return toast('Ingresa un límite mayor a 0', true);
  const ex = db.presupuestos.find(p => p.categoria === categoria);
  if (ex) { ex.limiteCents = limiteCents; ex.tipoGasto = tipoGasto; }
  else db.presupuestos.push({ id: uid(), categoria, limiteCents, tipoGasto });
  ui.openForm = null; saveDB(); render(); toast(`Límite guardado para ${categoria}`);
}
function deleteBudget(id) { db.presupuestos = db.presupuestos.filter(p => p.id !== Number(id)); saveDB(); render(); }

function onAcctTypeChanged(val) {
  const isTC = val === 'credito';
  document.getElementById('acCredExtra')?.classList.toggle('hidden', !isTC);
  document.getElementById('acYieldFields')?.classList.toggle('hidden', isTC);
}

function openEditAccount(id) {
  ui.route = 'tarjetas';
  ui.editAcctId = Number(id);
  ui.openForm = 'acct';
  document.getElementById('pageTitle').innerText = 'Mis Tarjetas y Cuentas';
  renderNav(); render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function saveAccountForm() {
  const editId = document.getElementById('acEditId')?.value;
  const nombre = document.getElementById('acNom').value.trim();
  const tipo = document.getElementById('acTip').value;
  const saldoInicialCents = toCents(document.getElementById('acSal').value);
  const tasaAnual = tipo === 'credito' ? 0 : Math.max(0, Math.min(100, Number(document.getElementById('acTasa')?.value || 0)));
  const capitalizacion = document.getElementById('acCap')?.value || 'diaria';
  const topeRendimientoCents = tipo === 'credito' ? 0 : toCents(document.getElementById('acTope')?.value || 0);
  const aporteMensualPlanCents = tipo === 'credito' ? 0 : toCents(document.getElementById('acAporte')?.value || 0);
  const limiteCreditoCents = tipo === 'credito' ? toCents(document.getElementById('acLim')?.value || 0) : 0;
  const diaCorte = Math.min(31, Math.max(1, Number(document.getElementById('acCorte')?.value || 15)));
  const diaPago = Math.min(31, Math.max(1, Number(document.getElementById('acPago')?.value || 5)));
  if (!nombre) return;

  if (editId) {
    const idx = db.cuentas.findIndex(c => c.id === Number(editId));
    if (idx !== -1) {
      const oldAcct = db.cuentas[idx];
      const diffCents = saldoInicialCents - Number(oldAcct.saldoCents || 0);
      const nextBase = Number(oldAcct.saldoInicialCents || 0) + diffCents;
      db.cuentas[idx] = {
        ...oldAcct,
        nombre, tipo,
        saldoInicialCents: nextBase,
        tasaAnual, capitalizacion,
        topeRendimientoCents, aporteMensualPlanCents, limiteCreditoCents, diaCorte, diaPago
      };
      logChange(db, 'Cuenta editada', `${nombre} (saldo: ${fmtCents(saldoInicialCents)}, tasa: ${tasaAnual}%)`);
      ui.editAcctId = null; ui.openForm = null; saveDB(); render();
      return toast(`Cuenta "${nombre}" actualizada`);
    }
  }

  db.cuentas.push({
    id: uid(), nombre, tipo, saldoInicialCents, saldoCents: saldoInicialCents,
    tasaAnual, capitalizacion, topeRendimientoCents, aporteMensualPlanCents,
    limiteCreditoCents, diaCorte, diaPago
  });
  logChange(db, 'Cuenta nueva', `${nombre} (${fmtCents(saldoInicialCents)})`);
  ui.openForm = null; saveDB(); render(); toast('Cuenta creada');
}

function openQuickTransferFromAcct(acctId) {
  const nonCredit = db.cuentas.filter(c => c.tipo !== 'credito');
  if (db.cuentas.length < 2) {
    openNewCardForm();
    return toast('Agrega al menos 2 tarjetas/cuentas para poder transferir entre ellas', true);
  }
  const clicked = acctId ? db.cuentas.find(c => c.id === Number(acctId)) : null;
  if (clicked && clicked.tipo === 'credito') {
    // Si tocó "Pagar TC", la TC es el destino y la cuenta principal es el origen
    ui.trFromId = Number((nonCredit[0] && nonCredit[0].id) || db.cuentas[0].id);
    ui.trToId = clicked.id;
  } else if (clicked) {
    ui.trFromId = clicked.id;
    const other = db.cuentas.find(c => c.id !== clicked.id);
    ui.trToId = other ? other.id : clicked.id;
  } else {
    ui.trFromId = Number(db.config.cuentaPrincipalId || (nonCredit[0] && nonCredit[0].id) || db.cuentas[0].id);
    const other = db.cuentas.find(c => c.id !== ui.trFromId);
    ui.trToId = other ? other.id : ui.trFromId;
  }
  ui.route = 'tarjetas';
  ui.openForm = 'transfer';
  document.getElementById('pageTitle').innerText = 'Mis Tarjetas y Cuentas';
  renderNav(); render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  setTimeout(() => document.getElementById('qtAmt')?.focus(), 80);
}

function updateTransferPreview() {
  const fromId = Number(document.getElementById('qtFrom')?.value);
  const toId = Number(document.getElementById('qtTo')?.value);
  const amtCents = toCents(document.getElementById('qtAmt')?.value);
  const box = document.getElementById('qtPreview');
  if (!box) return;
  const src = db.cuentas.find(c => c.id === fromId);
  const dst = db.cuentas.find(c => c.id === toId);
  if (!src || !dst || src.id === dst.id) {
    box.innerHTML = '<span class="text-neg font-bold">Selecciona dos cuentas o tarjetas diferentes.</span>';
    return;
  }
  if (amtCents <= 0) {
    box.innerHTML = `<strong>${esc(src.nombre)}</strong> (${fmtCents(src.saldoCents)}) → <strong>${esc(dst.nombre)}</strong> (${fmtCents(dst.saldoCents)}).`;
    return;
  }
  const newSrc = src.saldoCents - amtCents;
  const isTC = dst.tipo === 'credito';
  const newDst = isTC ? Math.max(0, dst.saldoCents - amtCents) : dst.saldoCents + amtCents;
  box.innerHTML = `
    <div class="flex flex-wrap justify-between gap-2 tabular-nums">
      <span><strong>${esc(src.nombre)}:</strong> ${fmtCents(src.saldoCents)} → <strong class="${newSrc < 0 ? 'text-neg' : 'text-vio'}">${fmtCents(newSrc)}</strong></span>
      <span><strong>${esc(dst.nombre)}${isTC ? ' (Deuda)' : ''}:</strong> ${fmtCents(dst.saldoCents)} → <strong class="text-pos">${fmtCents(newDst)}</strong></span>
    </div>
  `;
}

function executeCardTransfer() {
  const fromId = Number(document.getElementById('qtFrom')?.value);
  const toId = Number(document.getElementById('qtTo')?.value);
  const montoCents = toCents(document.getElementById('qtAmt')?.value);
  const customDesc = (document.getElementById('qtDesc')?.value || '').trim();
  const src = db.cuentas.find(c => c.id === fromId);
  const dst = db.cuentas.find(c => c.id === toId);
  if (!src || !dst || src.id === dst.id) return toast('Elige dos tarjetas/cuentas distintas', true);
  if (montoCents <= 0) return toast('Ingresa un monto mayor a $0', true);

  const isTC = dst.tipo === 'credito';
  const tipo = isTC ? 'pago_tarjeta' : 'transferencia';
  const descripcion = customDesc || (isTC ? `Pago TC: ${dst.nombre}` : `Traspaso ${src.nombre} → ${dst.nombre}`);
  const id = uid();
  db.movimientos.unshift({
    id, fecha: hoy(), tipo, montoCents,
    categoria: isTC ? 'Pago Tarjeta' : 'Transferencia',
    subcategoria: '', descripcion,
    cuentaId: src.id, cuentaDestinoId: dst.id, nota: 'traspaso-directo'
  });
  logChange(db, isTC ? 'Pago TC' : 'Transferencia', `${src.nombre} → ${dst.nombre} (${fmtCents(montoCents)})`);
  lastUndoIds = [id];
  ui.openForm = null;
  saveDB(); render();
  toast(`${isTC ? 'Pago a tarjeta' : 'Transferencia'} aplicado: ${fmtCents(montoCents)} (${src.nombre} → ${dst.nombre})`, false, true);
}

function fillYieldPreset(nombre, tasa, cap, tope) {
  const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setV('yaNom', nombre);
  setV('yaTasa', tasa);
  setV('yaCap', cap);
  setV('yaTope', tope);
  document.getElementById('yaSal')?.focus();
}

function addYieldAccountQuick() {
  const nombre = document.getElementById('yaNom').value.trim();
  const saldoInicialCents = toCents(document.getElementById('yaSal').value);
  const tasaAnual = Math.max(0, Math.min(100, Number(document.getElementById('yaTasa').value || 0)));
  const capitalizacion = document.getElementById('yaCap').value || 'diaria';
  const topeRendimientoCents = toCents(document.getElementById('yaTope').value || 0);
  const aporteMensualPlanCents = toCents(document.getElementById('yaApo').value || 0);
  if (!nombre) return;
  db.cuentas.push({
    id: uid(), nombre, tipo: 'ahorro', saldoInicialCents, saldoCents: saldoInicialCents,
    tasaAnual, capitalizacion, topeRendimientoCents, aporteMensualPlanCents,
    limiteCreditoCents: 0, diaCorte: 15, diaPago: 5
  });
  logChange(db, 'Cuenta Ahorro', `${nombre} al ${tasaAnual}% anual`);
  ui.openForm = null; saveDB(); render();
  toast(`Cuenta "${nombre}" (${tasaAnual}%) agregada`);
}

function registerAccountYield(acctId) {
  const c = db.cuentas.find(x => x.id === Number(acctId));
  if (!c) return;
  const ym = getAccountYieldMetrics(c);
  const defaultVal = fromCents(ym.mensualCents || ym.diarioCents || toCents(50)).toFixed(2);
  const raw = prompt(`¿Cuánto interés real generó "${c.nombre}"?\n(Estimación mensual actual: $${defaultVal})`, defaultVal);
  if (raw === null) return;
  const montoCents = toCents(raw);
  if (montoCents <= 0) return toast('Importe inválido', true);
  const id = uid();
  db.movimientos.unshift({
    id, fecha: hoy(), tipo: 'ingreso', montoCents,
    categoria: 'Rendimientos', subcategoria: 'Intereses Cajita/SOFIPO',
    descripcion: `Intereses ${c.nombre} (${c.tasaAnual}%)`,
    cuentaId: c.id, cuentaDestinoId: null, nota: 'rendimiento'
  });
  lastUndoIds = [id];
  logChange(db, 'Rendimiento', `+${fmtCents(montoCents)} en ${c.nombre}`);
  saveDB(); render();
  toast(`+${fmtCents(montoCents)} en rendimientos registrados en ${c.nombre}`, false, true);
}

function adjustAccountBalance(id) {
  const c = db.cuentas.find(x => x.id === Number(id)), targetCents = toCents(document.getElementById(`cuadreVal-${id}`)?.value);
  if (!c) return;
  const diff = targetCents - Number(c.saldoCents || 0);
  c.ultimaConciliacion = hoy();
  if (diff === 0) { ui.cuadreAcctId = null; saveDB(true); render(); return toast('Saldo ya cuadrado y conciliado'); }
  const movId = uid();
  db.movimientos.unshift({
    id: movId, fecha: hoy(), tipo: 'ajuste',
    direccion: diff > 0 ? 'positivo' : 'negativo',
    montoCents: Math.abs(diff), categoria: 'Otros', subcategoria: 'Conciliación',
    descripcion: `Conciliación de saldo (${c.nombre})`, cuentaId: c.id, cuentaDestinoId: null, nota: 'conciliacion'
  });
  ui.cuadreAcctId = null;
  lastUndoIds = [movId];
  logChange(db, 'Conciliación', `${c.nombre} → ${fmtCents(targetCents)} (${diff > 0 ? '+' : ''}${fmtCents(diff)})`);
  saveDB(true); render();
  toast(`${c.nombre} conciliada a ${fmtCents(targetCents)}`, false, true);
}

function cleanDuplicateMovements() {
  const dups = findDuplicateMovements(db);
  if (!dups.length) return toast('No hay movimientos duplicados');
  const dupIds = dups.map(x => Number(x.dup.id));
  openConfirmModal(
    'Limpiar movimientos duplicados',
    `Se eliminarán ${dupIds.length} movimiento(s) duplicado(s) y se recalcularán tus saldos automáticamente. ¿Continuar?`,
    () => {
      trackDeletedMovIds(db, dupIds);
      db.movimientos = db.movimientos.filter(m => !dupIds.includes(Number(m.id)));
      logChange(db, 'Limpieza', `${dupIds.length} duplicado(s) eliminado(s)`);
      saveDB(true); render();
      toast(`${dupIds.length} duplicado(s) eliminado(s)`);
    }
  );
}

function confirmDeleteAccount(id) {
  if (db.cuentas.length <= 1) return;
  const c = db.cuentas.find(x => x.id === Number(id));
  openConfirmModal('Eliminar cuenta', `¿Eliminar "${c?.nombre}"?`, () => { db.cuentas = db.cuentas.filter(x => x.id !== Number(id)); saveDB(); render(); });
}

function openNewDebtFromCalendar() {
  ui.editDebtId = null;
  ui.route = 'deudas';
  ui.openForm = 'debt';
  document.getElementById('pageTitle').innerText = 'Deudas y MSI';
  renderNav(); render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openEditDebt(id) {
  ui.editDebtId = Number(id);
  ui.openForm = 'debt';
  render();
  setTimeout(() => syncDebtFormPreview('init'), 40);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setDebtPreset(qty, unit, freq) {
  const qEl = document.getElementById('dPlazoQty');
  const uEl = document.getElementById('dPlazoUnit');
  const fEl = document.getElementById('dFreq');
  if (qEl) qEl.value = qty;
  if (uEl) uEl.value = unit;
  if (fEl) fEl.value = freq;
  syncDebtFormPreview('plazo');
  document.getElementById('dOri')?.focus();
}

function syncDebtFormPreview(source) {
  const totalCents = toCents(document.getElementById('dOri')?.value || 0);
  const qtyEl = document.getElementById('dPlazoQty');
  const unitEl = document.getElementById('dPlazoUnit');
  const limEl = document.getElementById('dLim');
  const freqEl = document.getElementById('dFreq');
  const proxEl = document.getElementById('dFec');
  const tasEl = document.getElementById('dTas');
  const minEl = document.getElementById('dMin');
  const box = document.getElementById('dCalcPreview');
  if (!qtyEl || !unitEl || !limEl || !freqEl || !proxEl) return;

  const today = hoy();
  let qty = Math.max(1, parseInt(qtyEl.value, 10) || 1);
  let unit = unitEl.value || 'meses';
  let freq = freqEl.value || 'mensual';

  if (source === 'plazo') {
    if (unit === 'unico') {
      freq = 'unico'; freqEl.value = 'unico';
      if (!limEl.value || limEl.value <= today) limEl.value = addDurationToDate(today, 15, 'dias');
      proxEl.value = limEl.value;
    } else {
      const calcLim = addDurationToDate(today, qty, unit);
      limEl.value = calcLim;
      if ((unit === 'dias' && qty <= 30) || (unit === 'semanas' && qty === 1)) {
        freq = 'unico'; freqEl.value = 'unico'; proxEl.value = calcLim;
      } else {
        proxEl.value = freq === 'unico' ? calcLim : advanceDateByFrequency(today, freq);
      }
    }
  } else if (source === 'fecha' && limEl.value) {
    const diffD = Math.max(1, daysBetweenDates(today, limEl.value));
    if (diffD <= 30) {
      unit = 'dias'; qty = diffD; unitEl.value = 'dias'; qtyEl.value = diffD;
      freq = 'unico'; freqEl.value = 'unico'; proxEl.value = limEl.value;
    } else if (diffD < 60) {
      unit = 'semanas'; qty = Math.ceil(diffD / 7); unitEl.value = 'semanas'; qtyEl.value = qty;
      proxEl.value = freq === 'unico' ? limEl.value : advanceDateByFrequency(today, freq);
    } else {
      unit = 'meses'; qty = Math.max(1, Math.round(diffD / 30.4)); unitEl.value = 'meses'; qtyEl.value = qty;
      proxEl.value = freq === 'unico' ? limEl.value : advanceDateByFrequency(today, freq);
    }
  } else if (source === 'freq') {
    if (freq === 'unico') proxEl.value = limEl.value || addDurationToDate(today, 15, 'dias');
    else proxEl.value = advanceDateByFrequency(today, freq);
  }

  const numCuotas = estimateInstallmentCount(today, limEl.value, freq, qty, unit);
  const tasa = Number(tasEl?.value || 0);
  const cuotaCents = calculateDebtInstallment(totalCents, tasa, numCuotas, freq);
  if (minEl && totalCents > 0 && source !== 'init') minEl.value = fromCents(cuotaCents).toFixed(2);

  if (box) {
    if (totalCents <= 0) {
      box.innerHTML = `Límite: <strong>${esc(limEl.value || '-')}</strong> • ${numCuotas} pago(s) (${esc(freq)}). Escribe el monto total para calcular tu cuota.`;
    } else {
      box.innerHTML = numCuotas === 1
        ? `<strong>Pago único</strong> de <strong class="text-neg">${fmtCents(cuotaCents)}</strong> el <strong>${esc(limEl.value || proxEl.value)}</strong> (aparecerá solo en esa fecha de tu Calendario).`
        : `<strong>${numCuotas} pago(s) (${esc(freq)})</strong> de <strong class="text-neg">${fmtCents(cuotaCents)}</strong> • Próximo: <strong>${esc(proxEl.value)}</strong> • Termina: <strong>${esc(limEl.value)}</strong>.`;
    }
  }
}

function saveDebtForm() {
  const editId = document.getElementById('dEditId')?.value;
  const nombre = document.getElementById('dNom').value.trim();
  const tipo = document.getElementById('dTip').value;
  const originalCents = toCents(document.getElementById('dOri').value);
  const plazoCantidad = Math.max(1, parseInt(document.getElementById('dPlazoQty')?.value, 10) || 1);
  const plazoUnidad = document.getElementById('dPlazoUnit')?.value || 'meses';
  const frecuenciaPago = document.getElementById('dFreq')?.value || 'mensual';
  const fechaLimite = document.getElementById('dLim')?.value || addDurationToDate(hoy(), plazoCantidad, plazoUnidad === 'unico' ? 'dias' : plazoUnidad);
  const proximoPago = document.getElementById('dFec')?.value || (frecuenciaPago === 'unico' ? fechaLimite : advanceDateByFrequency(hoy(), frecuenciaPago));
  const tasaAnual = Number(document.getElementById('dTas')?.value || 0);
  let pagoMinimoCents = toCents(document.getElementById('dMin')?.value || 0);

  if (!nombre || originalCents <= 0) return toast('Escribe nombre y monto total mayor a $0', true);
  if (pagoMinimoCents <= 0) {
    const n = estimateInstallmentCount(hoy(), fechaLimite, frecuenciaPago, plazoCantidad, plazoUnidad);
    pagoMinimoCents = calculateDebtInstallment(originalCents, tasaAnual, n, frecuenciaPago);
  }
  const diaLimite = parseInt((proximoPago || fechaLimite || '2026-01-15').slice(8, 10), 10) || 15;

  if (editId) {
    const idx = db.deudas.findIndex(x => x.id === Number(editId));
    if (idx !== -1) {
      db.deudas[idx] = {
        ...db.deudas[idx],
        nombre, tipo, originalCents, saldoBaseCents: originalCents,
        tasaAnual, pagoMinimoCents, modoPlazo: 'fecha',
        plazoCantidad, plazoUnidad, frecuenciaPago,
        diaLimite, proximoPago, fechaLimite
      };
      logChange(db, 'Deuda editada', `${nombre} • límite ${fechaLimite}`);
      ui.editDebtId = null; ui.openForm = null; saveDB(); render();
      return toast(`Deuda "${nombre}" actualizada y sincronizada en Calendario`);
    }
  }

  db.deudas.push({
    id: uid(), nombre, tipo, originalCents, saldoBaseCents: originalCents, saldoPendienteCents: originalCents,
    tasaAnual, pagoMinimoCents, modoPlazo: 'fecha',
    plazoCantidad, plazoUnidad, frecuenciaPago,
    fechaInicio: hoy(), diaLimite, proximoPago, fechaLimite, abonos: []
  });
  logChange(db, 'Deuda nueva', `${nombre} (${fmtCents(originalCents)} • límite ${fechaLimite})`);
  ui.openForm = null; saveDB(); render();
  toast('Deuda registrada y agendada en tu Calendario');
}

function payDebtAbono(id, customCents = null, customAcctId = null) {
  const d = db.deudas.find(x => x.id === Number(id));
  const montoCents = customCents !== null ? Number(customCents) : toCents(document.getElementById(`abonoAmt-${id}`)?.value);
  const nonCredit = db.cuentas.filter(c => c.tipo !== 'credito');
  const defaultAcctId = Number(db.config.cuentaPrincipalId || (nonCredit[0] && nonCredit[0].id) || db.cuentas[0].id);
  const cuentaId = customAcctId !== null ? Number(customAcctId) : Number(document.getElementById(`abonoCta-${id}`)?.value || defaultAcctId);
  if (!d || montoCents <= 0) return toast('Monto inválido', true);
  const realPay = Math.min(montoCents, d.saldoPendienteCents);
  if (realPay <= 0) return toast('Deuda ya liquidada');
  const movId = uid();
  d.abonos.unshift({ id: uid(), movId, fecha: hoy(), montoCents: realPay, cuentaId });
  const freq = d.frecuenciaPago || 'mensual';
  if (freq !== 'unico') {
    d.proximoPago = advanceDateByFrequency(d.proximoPago || hoy(), freq);
  }
  db.movimientos.unshift({ id: movId, fecha: hoy(), tipo: d.tipo === 'tarjeta' ? 'pago_tarjeta' : 'pago_deuda', montoCents: realPay, categoria: 'Servicios', subcategoria: '', descripcion: `Abono deuda: ${d.nombre}`, cuentaId, cuentaDestinoId: null, deudaId: d.id, nota: 'abono-deuda' });
  lastUndoIds = [movId];
  saveDB(); render();
  const restante = Math.max(0, d.saldoPendienteCents);
  toast(restante === 0 ? `¡Deuda "${d.nombre}" liquidada al 100%!` : `Abono registrado (${fmtCents(realPay)}) • Falta ${fmtCents(restante)}`, false, true);
}

function payDebtFromCalendar(debtId, montoCents) {
  const d = db.deudas.find(x => x.id === Number(debtId));
  if (!d) return;
  const amt = Math.min(Number(montoCents || d.pagoMinimoCents || d.saldoPendienteCents), d.saldoPendienteCents);
  openConfirmModal(
    `Abonar a ${d.nombre}`,
    `¿Registrar pago de ${fmtCents(amt)} desde tu cuenta principal (${getAccountName(db.config.cuentaPrincipalId || db.cuentas[0].id)})?`,
    () => payDebtAbono(debtId, amt, Number(db.config.cuentaPrincipalId || db.cuentas[0].id))
  );
}

function liquidateDebtFull(id) {
  const d = db.deudas.find(x => x.id === Number(id));
  if (!d || d.saldoPendienteCents <= 0) return;
  const acctId = Number(document.getElementById(`abonoCta-${id}`)?.value || db.config.cuentaPrincipalId || db.cuentas[0].id);
  openConfirmModal(
    `Liquidar "${d.nombre}"`,
    `¿Pagar el saldo restante completo de ${fmtCents(d.saldoPendienteCents)} desde ${getAccountName(acctId)}?`,
    () => payDebtAbono(id, d.saldoPendienteCents, acctId)
  );
}

async function runCalendarAI() {
  const now = new Date();
  const y = Number.isInteger(ui.calYear) ? ui.calYear : now.getFullYear();
  const m = Number.isInteger(ui.calMonth) ? ui.calMonth : now.getMonth();
  const evs = getCalendarEvents(db, y, m);
  const sum = getCalendarMonthSummary(evs, db);
  const heavyQ = sum.q1Cents >= sum.q2Cents ? `1ra quincena (${fmtCents(sum.q1Cents)})` : `2da quincena (${fmtCents(sum.q2Cents)})`;

  ui.calAIResult = `En este mes tienes ${fmtCents(sum.totalPagosCents)} en pagos programados frente a ${fmtCents(sum.ingresosMesCents)} de ingresos estimados (flujo proyectado: ${fmtCents(sum.balanceProyectadoCents)}). Tu quincena más pesada es la ${heavyQ}; separa esa cantidad apenas recibas tu depósito.`;
  render();

  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const calCtx = JSON.stringify({
        mes: `${y}-${String(m + 1).padStart(2, '0')}`,
        ingresosEsperados: fromCents(sum.ingresosMesCents),
        totalPagos: fromCents(sum.totalPagosCents),
        q1Pagos: fromCents(sum.q1Cents),
        q2Pagos: fromCents(sum.q2Cents),
        eventos: evs.filter(e => e.tipo !== 'nomina').slice(0, 20).map(e => ({ fecha: e.fecha, titulo: e.titulo, tipo: e.tipo, monto: fromCents(e.montoCents), pagado: e.realizado }))
      });
      const res = await apiCall('POST', { action: 'ai_chat', prompt: 'Analiza este calendario de pagos del mes en 3 puntos concretos: 1) qué días o quincena están más saturados, 2) cuánto debo apartar desde el día de cobro, y 3) si algún pago o deuda requiere atención urgente.', contexto: calCtx });
      if (res.ok && res.respuesta) {
        ui.calAIResult = res.respuesta + (res.modelUsed ? `\n(${res.modelUsed})` : '');
        render();
      }
    } catch {}
  }
}

function confirmDeleteDebt(id) { const d = db.deudas.find(x => x.id === Number(id)); openConfirmModal('Eliminar deuda', `¿Eliminar "${d?.nombre}"?`, () => { db.deudas = db.deudas.filter(x => x.id !== Number(id)); saveDB(); render(); }); }

function openEditGoal(id) {
  ui.editGoalId = Number(id);
  ui.openForm = 'goal';
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function saveGoalForm() {
  const editId = document.getElementById('gEditId')?.value;
  const nombre = document.getElementById('gNom').value.trim();
  const objetivoCents = toCents(document.getElementById('gObj').value);
  const aportePlanCents = toCents(document.getElementById('gApo')?.value || 0);
  const frecuenciaPlan = document.getElementById('gFreq')?.value || 'quincenal';
  const tasaAnual = Math.max(0, Math.min(100, Number(document.getElementById('gTasa')?.value || 0)));
  const ctaVal = document.getElementById('gCta')?.value;
  const cuentaId = ctaVal ? Number(ctaVal) : null;
  const tipoObjetivo = document.getElementById('gTip').value;
  const descripcion = document.getElementById('gDesc').value.trim();
  const fechaLimite = document.getElementById('gLim').value || '';
  if (!nombre || objetivoCents <= 0) return;

  if (editId) {
    const idx = db.metas.findIndex(g => g.id === Number(editId));
    if (idx !== -1) {
      db.metas[idx] = { ...db.metas[idx], nombre, descripcion, tipoObjetivo, objetivoCents, aportePlanCents, frecuenciaPlan, tasaAnual, cuentaId, fechaLimite };
      ui.editGoalId = null; ui.openForm = null; saveDB(); render();
      return toast(`Meta "${nombre}" actualizada`);
    }
  }

  db.metas.push({
    id: uid(), nombre, descripcion, tipoObjetivo, objetivoCents,
    aportePlanCents, frecuenciaPlan, tasaAnual, cuentaId,
    saldoInicialCents: 0, acumuladoCents: 0, fechaCreacion: hoy(), fechaLimite, aportaciones: []
  });
  ui.openForm = null; saveDB(); render(); toast('Meta creada con estimación de tiempo');
}

function addGoalContribution(id, sign) {
  const g = db.metas.find(x => x.id === Number(id)), raw = toCents(document.getElementById(`gAp-${id}`)?.value);
  if (!g || raw <= 0) return toast('Importe inválido', true);
  g.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents: raw * sign });
  saveDB(); render(); toast(`${sign > 0 ? '+' : '-'}${fmtCents(raw)} en ${g.nombre}`);
}
function confirmDeleteGoal(id) { const g = db.metas.find(x => x.id === Number(id)); openConfirmModal('Eliminar meta', `¿Eliminar "${g?.nombre}"?`, () => { db.metas = db.metas.filter(x => x.id !== Number(id)); saveDB(); render(); }); }

function addApartadoForm() {
  const nombre = document.getElementById('apNom').value.trim();
  if (!nombre) return;
  db.apartados.push({ id: uid(), nombre, saldoInicialCents: 0, saldoCents: 0, objetivoCents: toCents(document.getElementById('apObj').value), aportaciones: [] });
  ui.openForm = null; saveDB(); render(); toast('Apartado creado');
}
function moveApartado(id, sign) {
  const a = db.apartados.find(x => x.id === Number(id)), raw = toCents(document.getElementById(`apVal-${id}`)?.value);
  if (!a || raw <= 0) return;
  a.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents: raw * sign });
  saveDB(); render(); toast(`${sign > 0 ? '+' : '-'}${fmtCents(raw)} en ${a.nombre}`);
}
function confirmDeleteApartado(id) { openConfirmModal('Eliminar apartado', '¿Eliminar este apartado?', () => { db.apartados = db.apartados.filter(x => x.id !== Number(id)); saveDB(); render(); }); }

function moveFondoEmergencia(sign) {
  const raw = toCents(document.getElementById('feVal')?.value);
  if (raw <= 0) return;
  db.fondoEmergencia.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents: raw * sign });
  saveDB(); render(); toast(`${sign > 0 ? '+' : '-'}${fmtCents(raw)} en Fondo de Emergencia`);
}

function addCustomCategory() {
  const nombre = document.getElementById('ccNom').value.trim();
  if (!nombre) return;
  if (db.categorias.some(c => c.nombre.toLowerCase() === nombre.toLowerCase())) return toast('Categoría ya existente', true);
  db.categorias.push({ id: 'cat_' + uid(), nombre, icono: 'fa-tag', tipo: 'gasto', subcategorias: document.getElementById('ccSub').value.split(',').map(s => s.trim()).filter(Boolean) });
  saveDB(); render(); toast(`Categoría "${nombre}" agregada`);
}

function confirmFactoryReset() {
  openConfirmModal('Reiniciar desde 0', 'Elimina todos tus datos locales y de Google Sheets. Descarga primero un Respaldo JSON si deseas guardarlos.', () => {
    db = emptyDB();
    setSyncQueue([]);
    localStorage.setItem(CACHE_KEY, JSON.stringify(db));
    saveDB(true); render();
    toast('Base reiniciada desde 0');
  });
}

// ==================== CHART.JS ====================
function mountAnalyticsCharts() {
  const an = getAnalytics(db);
  const textCol = getComputedStyle(document.documentElement).getPropertyValue('--text-sec').trim() || '#94A3B8';
  const gridCol = getComputedStyle(document.documentElement).getPropertyValue('--border').trim() || '#233046';

  const ctxM = document.getElementById('chartMonthly');
  if (ctxM) {
    charts.monthly = new Chart(ctxM, {
      type: 'bar',
      data: { labels: an.months.map(x => x.label), datasets: [{ label: 'Ingresos', data: an.months.map(x => fromCents(x.ingCents)), backgroundColor: '#10B981', borderRadius: 6 }, { label: 'Gastos', data: an.months.map(x => fromCents(x.gasCents)), backgroundColor: '#F43F5E', borderRadius: 6 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textCol, font: { size: 11 } } } }, scales: { x: { ticks: { color: textCol }, grid: { display: false } }, y: { ticks: { color: textCol }, grid: { color: gridCol } } } }
    });
  }
  const ctxC = document.getElementById('chartCategory');
  if (ctxC) {
    const hasCats = an.catList.length > 0;
    charts.cat = new Chart(ctxC, {
      type: 'doughnut',
      data: { labels: hasCats ? an.catList.map(c => c.categoria) : ['Sin gastos'], datasets: [{ data: hasCats ? an.catList.map(c => fromCents(c.montoCents)) : [1], backgroundColor: ['#6366F1', '#10B981', '#F43F5E', '#F59E0B', '#06B6D4', '#EC4899', '#8B5CF6', '#64748B'], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'right', labels: { color: textCol, font: { size: 11 } } } } }
    });
  }
  const ctxS = document.getElementById('chartSavings');
  if (ctxS) {
    charts.sav = new Chart(ctxS, {
      type: 'line',
      data: { labels: an.months.map(x => x.label), datasets: [{ label: 'Excedente mensual', data: an.months.map(x => fromCents(x.ahorroCents)), borderColor: '#6366F1', backgroundColor: 'rgba(99,102,241,0.14)', fill: true, tension: 0.35 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: textCol, font: { size: 11 } } } }, scales: { x: { ticks: { color: textCol }, grid: { display: false } }, y: { ticks: { color: textCol }, grid: { color: gridCol } } } }
    });
  }
}

// ==================== CHAT IA, VOZ Y ESCÁNER BLINDADO (iOS + PC) ====================
async function askFinancialAI(presetText = null) {
  const inp = document.getElementById('aiInput');
  const q = presetText || (inp ? inp.value.trim() : '');
  if (!q) return;
  if (inp && !presetText) inp.value = '';

  ui.aiMessages.push({ role: 'user', html: esc(q) });
  ui.aiMessages.push({ role: 'ai', html: answerFinancialQuestionLocal(db, q) });
  render();
  const box = document.getElementById('aiChatBox');
  if (box) box.scrollTop = box.scrollHeight;

  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const res = await apiCall('POST', { action: 'ai_chat', prompt: q, contexto: buildCompactContext() });
      if (res.ok && res.respuesta) {
        const badge = res.modelUsed ? `<div class="text-[10px] text-muted mt-1.5">${esc(res.modelUsed)}</div>` : '';
        ui.aiMessages[ui.aiMessages.length - 1].html = esc(res.respuesta).replace(/\n/g, '<br>') + badge;
        render();
        const b2 = document.getElementById('aiChatBox');
        if (b2) b2.scrollTop = b2.scrollHeight;
      }
    } catch {}
  }
}

function toggleVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { document.getElementById('quickLineInput')?.focus(); return toast('Usa el micrófono del teclado de tu iPhone para dictar', true); }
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
  speechRec.onerror = () => { ui.isListening = false; render(); toast('No se captó audio', true); };
  speechRec.onend = () => { ui.isListening = false; render(); };
  speechRec.start();
}

async function sendImageBase64ToScanner(base64, mimeType) {
  try {
    const res = await apiCall('POST', { action: 'scan_bank_screenshot', imageBase64: base64, mimeType: mimeType || 'image/jpeg' });
    if (res.locked) { ui.importedPreview = null; render(); return showLock(); }
    if (res.ok && Array.isArray(res.items) && res.items.length) {
      ui.importedPreview.loading = false;
      ui.importedPreview.modelUsed = res.modelUsed || '';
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
      if (!ui.importedPreview.items.length) {
        ui.importedPreview.error = 'La IA leyó la imagen pero no encontró importes mayores a $0.';
      }
      render();
    } else {
      ui.importedPreview = {
        loading: false, items: [], modelUsed: res.modelUsed || '',
        error: res.sinKey ? 'Falta guardar GEMINI_API_KEY en Propiedades de secuencia de comandos de Google Apps Script.' : (res.error || 'No se detectaron movimientos claros.')
      };
      render();
    }
  } catch (err) {
    ui.importedPreview = { loading: false, items: [], error: 'Error conectando con Apps Script: ' + err.message };
    render();
  }
}

function handleBankImage(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  ev.target.value = '';
  ui.route = 'inicio';
  ui.importedPreview = { loading: true, items: [], accountId: db.config.cuentaPrincipalId || db.cuentas[0].id, error: '', modelUsed: '' };
  renderNav(); render();

  const reader = new FileReader();
  reader.onerror = () => {
    ui.importedPreview = { loading: false, items: [], error: 'No se pudo leer el archivo seleccionado.' };
    render();
  };
  reader.onload = (e) => {
    const dataUrl = e.target.result;
    const rawBase64 = String(dataUrl).split(',')[1] || '';
    const rawMime = file.type || 'image/jpeg';

    const img = new Image();
    img.onerror = () => {
      // Fallback directo si el formato (ej. HEIC) no decodifica en canvas pero sí en Gemini
      if (rawBase64 && rawBase64.length < 4500000) {
        sendImageBase64ToScanner(rawBase64, rawMime);
      } else {
        ui.importedPreview = { loading: false, items: [], error: 'Formato de imagen no soportado o muy pesado. Toma un screenshot (PNG/JPG) e intenta de nuevo.' };
        render();
      }
    };
    img.onload = () => {
      try {
        const maxDim = 1280;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
          else { w = Math.round(w * maxDim / h); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.78).split(',')[1];
        sendImageBase64ToScanner(compressed, 'image/jpeg');
      } catch {
        sendImageBase64ToScanner(rawBase64, rawMime);
      }
    };
    img.src = dataUrl;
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



// ==================== HERRAMIENTAS IA ESPECIALIZADAS POR MENÚ (v6.0) ====================
async function runSuggestBudgetsAI() {
  ui.budgetSuggestions = buildLocalBudgetSuggestions(db);
  render();
  toast('Calculando presupuestos sugeridos...');
  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const res = await apiCall('POST', { action: 'ai_suggest_budgets', contexto: buildCompactContext() });
      if (res.ok && res.result && Array.isArray(res.result.sugerencias)) {
        ui.budgetSuggestions = {
          resumen: res.result.resumen || ui.budgetSuggestions.resumen,
          modelUsed: res.modelUsed || 'Gemini',
          sugerencias: res.result.sugerencias.map(x => ({
            categoria: mapLegacyCategory(x.categoria),
            limiteMensualCents: toCents(x.limiteMensual),
            tipoGasto: x.tipoGasto === 'fijo' ? 'fijo' : 'variable'
          })).filter(x => x.limiteMensualCents > 0)
        };
        render();
        toast(`Presupuestos sugeridos (${res.modelUsed || 'IA'})`);
      }
    } catch {}
  }
}

function applyBudgetSuggestions() {
  if (!ui.budgetSuggestions || !Array.isArray(ui.budgetSuggestions.sugerencias)) return;
  ui.budgetSuggestions.sugerencias.forEach(s => {
    const ex = db.presupuestos.find(p => p.categoria === s.categoria);
    if (ex) { ex.limiteCents = s.limiteMensualCents; ex.tipoGasto = s.tipoGasto; }
    else db.presupuestos.push({ id: uid(), categoria: s.categoria, limiteCents: s.limiteMensualCents, tipoGasto: s.tipoGasto });
  });
  ui.budgetSuggestions = null;
  logChange(db, 'Presupuesto IA', 'Límites sugeridos aplicados');
  saveDB(); render();
  toast('Límites de presupuesto aplicados');
}

async function runOptimizeGoalsAI() {
  ui.goalAIResult = buildLocalGoalOptimizer(db);
  render();
  toast('Optimizando tus metas de ahorro...');
  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const res = await apiCall('POST', { action: 'ai_optimize_goals', contexto: buildCompactContext() });
      if (res.ok && res.result) {
        ui.goalAIResult = { ...res.result, modelUsed: res.modelUsed || 'Gemini' };
        render();
        toast(`Plan de metas optimizado (${res.modelUsed || 'IA'})`);
      }
    } catch {}
  }
}

async function runYieldStrategyAI() {
  ui.yieldAIResult = buildLocalYieldAdvisor(db);
  render();
  toast('Analizando tus cuentas de ahorro y tasas...');
  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const res = await apiCall('POST', { action: 'ai_yield_strategy', contexto: buildCompactContext() });
      if (res.ok && res.result) {
        ui.yieldAIResult = { ...res.result, modelUsed: res.modelUsed || 'Gemini' };
        render();
        toast(`Estrategia de rendimiento lista (${res.modelUsed || 'IA'})`);
      }
    } catch {}
  }
}

async function runAuditRecurringAI() {
  const an = getAnalytics(db);
  ui.auditRecurringResult = {
    resumen: `Tus pagos recurrentes activos suman ${fmtCents(an.recMensualCents)}/mes (${fmtCents(an.recAnualCents)} al año).`,
    acciones: db.recurrentes.filter(r => r.activo).sort((a, b) => b.montoCents - a.montoCents).slice(0, 3).map(r => `Revisa "${r.nombre}" (${fmtCents(r.montoCents)}/${r.frecuencia}) — representa ${fmtCents(r.frecuencia === 'mensual' ? r.montoCents * 12 : r.montoCents)}/año.`)
  };
  render();
  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const res = await apiCall('POST', { action: 'ai_audit_recurring', contexto: buildCompactContext() });
      if (res.ok && res.result) {
        ui.auditRecurringResult = { ...res.result, modelUsed: res.modelUsed || 'Gemini' };
        render();
        toast(`Auditoría lista (${res.modelUsed || 'IA'})`);
      }
    } catch {}
  }
}

async function runDebtStrategyAI() {
  const av = simulateDebtPlan(db.deudas, toCents(ui.debtExtraMonthly || 0), 'avalancha');
  const bn = simulateDebtPlan(db.deudas, toCents(ui.debtExtraMonthly || 0), 'bola_nieve');
  const ahorroInt = Math.max(0, bn.totalInteresCents - av.totalInteresCents);
  ui.debtAIResult = `Con Avalancha liquidas en ${av.meses} meses (interés aprox. ${fmtCents(av.totalInteresCents)}) y ahorras ${fmtCents(ahorroInt)} en intereses frente a Bola de Nieve (${bn.meses} meses). Prioridad #1: ${av.orden[0] ? av.orden[0].nombre : 'tu deuda de mayor tasa'}.`;
  render();
  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const res = await apiCall('POST', { action: 'ai_chat', prompt: 'Dame un plan concreto de 4 líneas para liquidar mis deudas más rápido comparando Avalancha vs Bola de Nieve con mis datos reales.', contexto: buildCompactContext() });
      if (res.ok && res.respuesta) {
        ui.debtAIResult = res.respuesta + (res.modelUsed ? `\n(${res.modelUsed})` : '');
        render();
      }
    } catch {}
  }
}

// ==================== GESTIÓN DE BANDEJA GMAIL Y CONFIG DE AUTOMATIZACIONES ====================
function saveAutoConfig() {
  db.config.emailReporte = (document.getElementById('autoEmail')?.value || '').trim();
  db.config.titularNombre = (document.getElementById('autoTitular')?.value || '').trim();
  db.config.reporteFrecuencia = document.getElementById('autoFreq')?.value || 'ambos';
  db.config.gmailAutoConfirm = document.getElementById('autoGmailMode')?.value === 'auto';
  db.config.gmailBancosExtra = (document.getElementById('autoExtra')?.value || '').trim();
  logChange(db, 'Automatización', `Reporte: ${db.config.reporteFrecuencia} • Gmail: ${db.config.gmailAutoConfirm ? 'Directo' : 'Por confirmar'}`);
  saveDB(true);
  render();
  toast('Preferencias de automatización guardadas');
}

function updateGmailPendingField(id, field, value) {
  const item = (db.pendientesGmail || []).find(x => x.id === Number(id));
  if (!item) return;
  item[field] = value;
  render();
}

function buildMovFromGmailItem(item) {
  const selTipo = document.getElementById(`gmTipo-${item.id}`);
  const selAcct = document.getElementById(`gmAcct-${item.id}`);
  const selDest = document.getElementById(`gmDest-${item.id}`);
  const tipo = selTipo ? selTipo.value : (['gasto', 'ingreso', 'transferencia', 'pago_tarjeta'].includes(item.tipo) ? item.tipo : 'gasto');
  const cuentaId = Number(selAcct ? selAcct.value : (item.cuentaSugeridaId || db.config.cuentaPrincipalId || db.cuentas[0].id));
  const isTr = tipo === 'transferencia' || tipo === 'pago_tarjeta';
  let cuentaDestinoId = null;
  if (isTr) {
    const fallbackDest = (db.cuentas.find(c => c.id !== cuentaId) || db.cuentas[0]).id;
    cuentaDestinoId = Number(selDest ? selDest.value : (item.cuentaDestinoId || fallbackDest));
    if (cuentaDestinoId === cuentaId) return null; // Evita transferencia a la misma cuenta
  }
  const categoria = tipo === 'transferencia' ? 'Transferencia' : tipo === 'pago_tarjeta' ? 'Pago Tarjeta' : (mapLegacyCategory(item.categoria) || suggestCategoryForText(item.descripcion || '') || 'Otros');
  return {
    id: uid(),
    fecha: item.fecha || hoy(),
    tipo,
    montoCents: Number(item.montoCents || 0),
    categoria,
    subcategoria: '',
    descripcion: item.descripcion || 'Movimiento bancario',
    cuentaId,
    cuentaDestinoId,
    nota: item.banco ? 'gmail-' + item.banco.toLowerCase() : 'gmail'
  };
}

function confirmGmailPending(id) {
  const idx = (db.pendientesGmail || []).findIndex(x => x.id === Number(id));
  if (idx === -1) return;
  const item = db.pendientesGmail[idx];
  const mov = buildMovFromGmailItem(item);
  if (!mov) return toast('En transferencias o pagos de TC elige dos cuentas distintas', true);
  db.movimientos.unshift(mov);
  db.pendientesGmail.splice(idx, 1);
  lastUndoIds = [mov.id];
  saveDB();
  render();
  toast(`Confirmado: ${mov.descripcion} (${fmtCents(mov.montoCents)})`, false, true);
  if (mov.tipo === 'gasto') checkBudgetThresholdToast(mov.categoria);
}

function confirmAllGmailPending() {
  const list = [...(db.pendientesGmail || [])];
  if (!list.length) return;
  const createdIds = [];
  const skipped = [];
  list.forEach(item => {
    const mov = buildMovFromGmailItem(item);
    if (mov) { db.movimientos.unshift(mov); createdIds.push(mov.id); }
    else skipped.push(item);
  });
  db.pendientesGmail = skipped;
  if (createdIds.length) lastUndoIds = createdIds;
  saveDB();
  render();
  toast(skipped.length ? `${createdIds.length} confirmados; revisa ${skipped.length} transferencia(s) con cuentas repetidas` : `${createdIds.length} movimiento(s) confirmado(s)`, skipped.length > 0, createdIds.length > 0);
}

function discardGmailPending(id) {
  db.pendientesGmail = (db.pendientesGmail || []).filter(x => x.id !== Number(id));
  saveDB();
  render();
  toast('Notificación descartada');
}

function discardAllGmailPending() {
  if (!db.pendientesGmail || !db.pendientesGmail.length) return;
  openConfirmModal('Descartar bandeja de Gmail', `¿Descartar las ${db.pendientesGmail.length} notificaciones pendientes sin afectar tu saldo?`, () => {
    db.pendientesGmail = [];
    saveDB();
    render();
    toast('Bandeja de Gmail vaciada');
  });
}

function confirmCleanGmailImports() {
  const gmailMovs = db.movimientos.filter(m => String(m.nota || '').toLowerCase().startsWith('gmail'));
  const pendCount = (db.pendientesGmail || []).length;
  openConfirmModal(
    'Limpiar movimientos importados de Gmail',
    `Se borrarán ${gmailMovs.length} movimiento(s) etiquetados como Gmail y ${pendCount} pendiente(s), se recalcularán tus saldos y el lector solo leerá correos nuevos a partir de AHORA. ¿Continuar?`,
    async () => {
      trackDeletedMovIds(db, gmailMovs.map(m => m.id));
      db.movimientos = db.movimientos.filter(m => !String(m.nota || '').toLowerCase().startsWith('gmail'));
      db.pendientesGmail = [];
      db.config.gmailDesdeTs = Date.now();
      logChange(db, 'Limpieza Gmail', `Eliminados ${gmailMovs.length} movimientos de Gmail y corte fijado a hoy`);
      saveDB(true);
      await flushOfflineQueue(false);
      try { await apiCall('POST', { action: 'reset_gmail_cutoff', sinceTs: db.config.gmailDesdeTs }); } catch {}
      render();
      toast(`Listo: ${gmailMovs.length} mov(s) de Gmail borrados y saldos recalculados`);
    }
  );
}

// ==================== EVENTOS GLOBALES Y ARRANQUE ====================
window.addEventListener('click', resetIdleTimer);
window.addEventListener('keydown', (e) => {
  resetIdleTimer();
  if (e.key === 'Escape') { closeMovModal(); closeConfirmModal(false); closeWizardModal(); closeMobileMenu(); }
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
