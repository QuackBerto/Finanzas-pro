// ==================== FINANZAS PRO 5.0 — INTERFAZ PROFESIONAL Y WIZARDS ====================

const MAIN_NAV = [
  { id: 'inicio', label: 'Inicio', icon: 'fa-house' },
  { id: 'movimientos', label: 'Movimientos', icon: 'fa-right-left' },
  { id: 'presupuesto', label: 'Presupuesto', icon: 'fa-sliders' },
  { id: 'ahorro', label: 'Ahorro', icon: 'fa-piggy-bank' },
  { id: 'analisis', label: 'Análisis', icon: 'fa-chart-pie' }
];

function getCatIcon(catName) {
  const c = db.categorias.find(x => x.nombre === catName);
  return c ? c.icono : 'fa-tag';
}

function getAccountName(id) {
  const c = db.cuentas.find(x => x.id === Number(id));
  return c ? c.nombre : 'Cuenta';
}

function renderSvgRing(pct, size = 56, stroke = 5, color = 'var(--green)', centerText = '') {
  const clamped = Math.min(100, Math.max(0, Number(pct) || 0));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  return `
    <div class="relative inline-flex items-center justify-center shrink-0" style="width:${size}px;height:${size}px;">
      <svg width="${size}" height="${size}" class="-rotate-90">
        <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--bg-soft)" stroke-width="${stroke}"></circle>
        <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
          stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"></circle>
      </svg>
      <span class="absolute text-xs font-black tabular-nums">${centerText || (clamped + '%')}</span>
    </div>
  `;
}

// ==================== 1. INICIO ====================
function renderInicio() {
  const s = getFinancialSummary(db, ui.periodMode);
  const hs = getFinancialHealthScore(db);
  const ultimos = db.movimientos.slice(0, 6);
  const proximos = getCalendarEvents(db).filter(e => !e.realizado).slice(0, 4);
  const topMetas = db.metas.slice(0, 3);
  const isNegDisp = s.dineroDisponibleCents < 0;

  const briefText = (db.aiCache && db.aiCache.briefing && db.aiCache.briefing.text) || buildLocalBriefing(db);
  const briefModel = (db.aiCache && db.aiCache.briefing && db.aiCache.briefing.model) || 'Análisis local';

  const importCard = ui.importedPreview ? renderImportedBatchCard() : '';
  const aiActionCard = ui.pendingAIResult ? renderPendingAIActionCard() : '';
  const gmailInboxCard = (db.pendientesGmail && db.pendientesGmail.length) ? renderGmailInboxCard() : '';

  const alertasHtml = s.alertas.length ? `
    <div class="fp-card p-3.5 space-y-2 border-l-4" style="border-left-color: var(--amber);">
      <div class="flex items-center justify-between text-xs">
        <span class="font-extrabold text-warn"><i class="fa-solid fa-bell mr-1.5"></i>Alertas (${s.alertas.length})</span>
        ${s.presupuestoItems.some(p => p.pct >= db.config.alertaPresupuestoPct) ? `<button onclick="ui.presTab='categorias';navigate('presupuesto')" class="text-[11px] text-vio font-bold">Ver rescate →</button>` : ''}
      </div>
      <div class="space-y-1.5 text-xs">
        ${s.alertas.slice(0, 3).map(a => `
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full shrink-0 ${a.nivel === 'critica' ? 'bg-neg' : a.nivel === 'aviso' ? 'bg-warn' : 'bg-vio'}"></span>
            <span>${esc(a.texto)}</span>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  return `
    <!-- 1. BARRA UNIVERSAL INTELIGENTE (TEXTO, VOZ, FOTO O COMANDO IA) -->
    <div class="space-y-2">
      <form onsubmit="event.preventDefault();submitQuickLine()" class="fp-card p-2 flex items-center gap-1.5">
        <input id="quickLineInput" type="text" autocomplete="off"
          placeholder='Escribe un gasto ("120 tacos") o orden IA ("aparta 500 y pagué 400 de luz")...'
          class="flex-1 bg-transparent border-0 px-2.5 py-2 focus:outline-none text-sm min-w-0" style="color: var(--text-main);">
        <button type="button" onclick="toggleVoiceInput()" class="tap w-9 h-9 rounded-xl fp-soft ${ui.isListening ? 'bg-neg text-white mic-pulse' : 'text-muted'} flex items-center justify-center shrink-0" title="Dictar por voz">
          <i class="fa-solid fa-microphone"></i>
        </button>
        <button type="button" onclick="runUniversalAI()" class="tap px-3 h-9 rounded-xl bg-vio-soft text-vio font-extrabold text-xs flex items-center gap-1 shrink-0" title="Ejecutar o consultar con IA multi-modelo">
          <i class="fa-solid fa-wand-magic-sparkles"></i><span class="hidden sm:inline">IA</span>
        </button>
        <button type="submit" class="tap fp-btn-primary px-3.5 h-9 text-xs shrink-0">OK</button>
      </form>

      ${db.favoritos.length ? `
        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-xs">
          ${db.favoritos.map(f => `
            <button onclick="runFavorite(${f.id})" class="tap shrink-0 px-3 py-1.5 rounded-full fp-card text-xs font-bold flex items-center gap-1.5">
              <i class="fa-solid ${getCatIcon(f.categoria)} text-vio text-[11px]"></i>
              <span>${esc(f.nombre)}</span>
              <span class="tabular-nums ${f.tipo === 'ingreso' ? 'text-pos' : 'text-neg'}">${fmtCents(f.montoCents, false)}</span>
            </button>
          `).join('')}
        </div>
      ` : ''}
    </div>

    ${aiActionCard}
    ${importCard}
    ${gmailInboxCard}

    <!-- 2. HERO EJECUTIVO + SEMÁFORO FINANCIERO (SCORE 0–100) -->
    <div class="fp-hero p-5 sm:p-6 space-y-5">
      <div class="flex flex-wrap justify-between items-start gap-4">
        <div class="space-y-1.5 min-w-[210px] flex-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[11px] uppercase tracking-wider font-bold text-muted">Dinero Disponible Real</span>
            <div class="inline-flex rounded-lg fp-soft p-0.5 text-[10px]">
              <button onclick="setPeriodMode('quincenal')" class="px-2.5 py-0.5 rounded-md font-bold ${ui.periodMode === 'quincenal' ? 'bg-vio text-white' : 'text-muted'}">Quincena</button>
              <button onclick="setPeriodMode('mensual')" class="px-2.5 py-0.5 rounded-md font-bold ${ui.periodMode === 'mensual' ? 'bg-vio text-white' : 'text-muted'}">Mes</button>
            </div>
          </div>
          <p class="text-3xl sm:text-4xl font-black tracking-tight tabular-nums ${isNegDisp ? 'text-neg' : ''}">${fmtCents(s.dineroDisponibleCents)}</p>
          <p class="text-xs text-muted">
            Margen seguro: <strong class="text-pos tabular-nums">${fmtCents(s.gastoDiarioPermitidoCents)}/día</strong> por ${s.diasHastaPago} día(s) hasta el ${s.proxPagoTexto}
          </p>
        </div>

        <!-- SEMÁFORO FINANCIERO -->
        <div onclick="navigate('analisis')" class="fp-card px-3.5 py-2.5 flex items-center gap-3 cursor-pointer tap shrink-0">
          ${renderSvgRing(hs.score, 52, 5, hs.color, String(hs.score))}
          <div class="text-xs">
            <span class="text-[10px] uppercase font-bold text-muted block">Salud Financiera</span>
            <span class="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${hs.badgeClass}">${hs.estado}</span>
          </div>
        </div>
      </div>

      <!-- 4 MÉTRICAS CLAVE DEL PERIODO -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div class="fp-soft p-3">
          <span class="text-[10px] uppercase font-bold text-muted block">Ingresos (${s.mode === 'quincenal' ? 'Quincena' : 'Mes'})</span>
          <strong class="text-base font-black text-pos tabular-nums">${fmtCents(s.ingresosPeriodoCents)}</strong>
        </div>
        <div class="fp-soft p-3">
          <span class="text-[10px] uppercase font-bold text-muted block">Gastos (${s.mode === 'quincenal' ? 'Quincena' : 'Mes'})</span>
          <strong class="text-base font-black text-neg tabular-nums">${fmtCents(s.gastosPeriodoCents)}</strong>
        </div>
        <div onclick="navigate('ahorro')" class="fp-soft p-3 cursor-pointer tap">
          <span class="text-[10px] uppercase font-bold text-muted block">Ahorro Acumulado</span>
          <strong class="text-base font-black text-vio tabular-nums">${fmtCents(s.ahorroAcumuladoCents)}</strong>
        </div>
        <div onclick="navigate('presupuesto')" class="fp-soft p-3 cursor-pointer tap">
          <span class="text-[10px] uppercase font-bold text-muted block">Presupuesto Restante</span>
          <strong class="text-base font-black tabular-nums ${s.presupuestoRestanteCents < 0 ? 'text-neg' : 'text-pos'}">${fmtCents(s.presupuestoRestanteCents)}</strong>
        </div>
      </div>

      <!-- ACCIONES PRINCIPALES -->
      <div class="flex flex-wrap gap-2 text-xs">
        <button onclick="openRitualQuincena()" class="tap fp-btn-pos px-4 py-2.5 flex items-center gap-1.5">
          <i class="fa-solid fa-calendar-check"></i><span>Ritual de Quincena</span>
        </button>
        <button onclick="openMovModal('gasto')" class="tap fp-btn-primary px-4 py-2.5 flex items-center gap-1.5">
          <i class="fa-solid fa-plus"></i><span>Registrar Movimiento</span>
        </button>
        ${!db.config.onboardingCompleted ? `
          <button onclick="openOnboardingWizard()" class="tap fp-btn-ghost px-4 py-2.5 text-vio flex items-center gap-1.5">
            <i class="fa-solid fa-wand-magic-sparkles"></i><span>Armar app con Asistente</span>
          </button>
        ` : ''}
      </div>
    </div>

    <!-- 3. CORTE DEL CONTADOR (BRIEFING IA PROACTIVO) -->
    <div class="fp-card p-4 space-y-2 border-l-4" style="border-left-color: var(--accent);">
      <div class="flex justify-between items-center gap-2 text-xs">
        <div class="flex items-center gap-2">
          <i class="fa-solid fa-user-tie text-vio"></i>
          <strong class="font-extrabold">Corte del Contador</strong>
          <span class="px-2 py-0.5 rounded-full fp-soft text-[10px] text-muted font-semibold">${esc(briefModel)}</span>
        </div>
        <button onclick="refreshAIBriefing(true)" class="tap text-[11px] font-bold text-vio flex items-center gap-1 ${ui.loadingBriefing ? 'opacity-50' : ''}">
          <i class="fa-solid fa-arrows-rotate ${ui.loadingBriefing ? 'fa-spin' : ''}"></i><span>${ui.loadingBriefing ? 'Analizando...' : 'Actualizar IA'}</span>
        </button>
      </div>
      <p class="text-xs leading-relaxed" style="color: var(--text-main);">${esc(briefText)}</p>
    </div>

    ${alertasHtml}

    <!-- 4. RESUMEN OPERATIVO EN 3 COLUMNAS -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
      <!-- Próximos pagos -->
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold uppercase text-[11px] tracking-wide text-muted">Próximos Pagos</h3>
          <button onclick="ui.movTab='calendario';navigate('movimientos')" class="text-vio font-bold">Calendario</button>
        </div>
        <div class="fp-divider">
          ${proximos.length ? proximos.map(ev => `
            <div class="py-2.5 flex justify-between items-center gap-2">
              <div class="min-w-0">
                <p class="font-bold truncate">${esc(ev.titulo)}</p>
                <span class="text-[10px] text-muted">${esc(ev.fecha)} • ${ev.tipo}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <strong class="tabular-nums">${fmtCents(ev.montoCents)}</strong>
                ${ev.id.startsWith('rec_') ? `<button onclick="payRecurring(${ev.refId})" class="tap px-2.5 py-1 rounded-lg bg-vio-soft text-vio font-bold text-[10px]">Pagar</button>` : ''}
              </div>
            </div>
          `).join('') : '<p class="text-muted py-5 text-center">Sin pagos próximos pendientes.</p>'}
        </div>
      </div>

      <!-- Objetivos de ahorro -->
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold uppercase text-[11px] tracking-wide text-muted">Objetivos de Ahorro</h3>
          <button onclick="navigate('ahorro')" class="text-vio font-bold">Ver metas</button>
        </div>
        <div class="space-y-3">
          ${topMetas.length ? topMetas.map(g => {
            const gm = getGoalMetrics(g);
            return `
              <div class="flex items-center gap-3">
                ${renderSvgRing(gm.pct, 42, 4, 'var(--green)')}
                <div class="min-w-0 flex-1">
                  <p class="font-bold truncate">${esc(g.nombre)}</p>
                  <p class="text-[11px] text-muted tabular-nums">${fmtCents(g.acumuladoCents, false)} / ${fmtCents(g.objetivoCents, false)}</p>
                </div>
              </div>
            `;
          }).join('') : `
            <div class="py-5 text-center space-y-2">
              <p class="text-muted">Sin metas activas aún.</p>
              <button onclick="navigate('ahorro')" class="tap px-3 py-1.5 rounded-lg bg-vio-soft text-vio font-bold">+ Crear meta</button>
            </div>
          `}
        </div>
      </div>

      <!-- Movimientos recientes -->
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold uppercase text-[11px] tracking-wide text-muted">Actividad Reciente</h3>
          <button onclick="ui.movTab='historial';navigate('movimientos')" class="text-vio font-bold">Ver todos</button>
        </div>
        <div class="fp-divider">
          ${ultimos.length ? ultimos.map(m => renderCompactMovRow(m)).join('') : '<p class="text-muted py-5 text-center">Sin movimientos aún.</p>'}
        </div>
      </div>
    </div>
  `;
}

function renderCompactMovRow(m) {
  const isOut = m.tipo === 'gasto' || m.tipo === 'pago_deuda';
  const isIn = m.tipo === 'ingreso';
  const col = isIn ? 'text-pos' : isOut ? 'text-neg' : 'text-vio';
  const sign = isIn ? '+' : isOut ? '-' : '⇄ ';
  return `
    <div onclick="openMovModal('${m.tipo}', ${m.id})" class="py-2.5 flex justify-between items-center gap-2 cursor-pointer hover:opacity-85">
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-8 h-8 rounded-lg fp-soft flex items-center justify-center text-xs text-muted shrink-0">
          <i class="fa-solid ${getCatIcon(m.categoria)}"></i>
        </div>
        <div class="min-w-0">
          <p class="font-bold truncate">${esc(m.descripcion)}</p>
          <span class="text-[10px] text-muted">${esc(m.fecha)} • ${esc(getAccountName(m.cuentaId))}</span>
        </div>
      </div>
      <strong class="tabular-nums ${col} shrink-0">${sign}${fmtCents(m.montoCents)}</strong>
    </div>
  `;
}

function renderPendingAIActionCard() {
  const r = ui.pendingAIResult;
  return `
    <div class="fp-card p-4 space-y-3 text-xs border-l-4" style="border-left-color: var(--accent);">
      <div class="flex justify-between items-center gap-2">
        <span class="font-extrabold text-vio"><i class="fa-solid fa-wand-magic-sparkles mr-1.5"></i>Asistente IA ${r.modelUsed ? '(' + esc(r.modelUsed) + ')' : ''}</span>
        <button onclick="ui.pendingAIResult=null;render()" class="text-muted">✕</button>
      </div>
      ${r.loading ? '<p class="text-vio font-bold py-2"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Interpretando tu instrucción con Gemini...</p>' : ''}
      ${r.error ? `<p class="text-neg">${esc(r.error)}</p>` : ''}
      ${r.respuesta ? `<p class="leading-relaxed">${esc(r.respuesta).replace(/\n/g, '<br>')}</p>` : ''}
      ${Array.isArray(r.acciones) && r.acciones.length ? `
        <div class="fp-soft p-3 space-y-2">
          <span class="text-[10px] uppercase font-bold text-muted block">Acciones detectadas para confirmar:</span>
          ${r.acciones.map(a => `
            <div class="flex justify-between items-center gap-2">
              <span><strong>${esc(a.accion.toUpperCase())}</strong>: ${esc(a.descripcion || a.metaNombre || a.categoria || '')} ${a.cuenta ? '(' + esc(a.cuenta) + ')' : ''}</span>
              <strong class="tabular-nums ${a.accion === 'ingreso' ? 'text-pos' : a.accion === 'gasto' ? 'text-neg' : 'text-vio'}">${fmt(a.monto || 0)}</strong>
            </div>
          `).join('')}
        </div>
        <div class="flex justify-end gap-2">
          <button onclick="ui.pendingAIResult=null;render()" class="tap fp-btn-ghost px-3.5 py-2">Cancelar</button>
          <button onclick="confirmPendingAIActions()" class="tap fp-btn-pos px-4 py-2">Confirmar y aplicar (${r.acciones.length})</button>
        </div>
      ` : ''}
    </div>
  `;
}


function renderGmailInboxCard() {
  const list = db.pendientesGmail || [];
  return `
    <div class="fp-card p-4 space-y-3 text-xs border-l-4" style="border-left-color: var(--green);">
      <div class="flex flex-wrap justify-between items-center gap-2">
        <div class="flex items-center gap-2">
          <i class="fa-solid fa-envelope-open-text text-pos"></i>
          <strong class="font-extrabold">Detectados en tu Gmail (${list.length})</strong>
          <span class="px-2 py-0.5 rounded-full bg-pos-soft text-pos text-[10px] font-bold">Por confirmar</span>
        </div>
        <div class="flex gap-1.5">
          <button onclick="scanGmailNow(3)" class="tap px-2.5 py-1 rounded-lg fp-soft text-muted font-bold text-[11px]" title="Buscar correos nuevos"><i class="fa-solid fa-arrows-rotate"></i></button>
          <button onclick="confirmAllGmailPending()" class="tap px-3 py-1 rounded-lg fp-btn-pos text-[11px]">Confirmar todos</button>
        </div>
      </div>
      <div class="fp-divider max-h-64 overflow-y-auto">
        ${list.map(item => `
          <div class="py-2.5 flex flex-wrap justify-between items-center gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <strong class="truncate">${esc(item.descripcion)}</strong>
                ${item.banco ? `<span class="px-1.5 py-0.5 rounded bg-vio-soft text-vio text-[10px] font-bold">${esc(item.banco)}</span>` : ''}
              </div>
              <div class="flex items-center gap-2 mt-1 text-[10px] text-muted flex-wrap">
                <span>${esc(item.fecha)} • ${esc(item.categoria)}</span>
                <select id="gmAcct-${item.id}" class="fp-input px-2 py-0.5 text-[10px]">
                  ${db.cuentas.map(c => `<option value="${c.id}" ${Number(item.cuentaSugeridaId || db.config.cuentaPrincipalId) === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <strong class="tabular-nums text-sm mr-1 ${item.tipo === 'ingreso' ? 'text-pos' : 'text-neg'}">${item.tipo === 'ingreso' ? '+' : '-'}${fmtCents(item.montoCents)}</strong>
              <button onclick="confirmGmailPending(${item.id})" class="tap w-8 h-8 rounded-lg bg-pos-soft text-pos font-black" title="Confirmar y registrar"><i class="fa-solid fa-check"></i></button>
              <button onclick="discardGmailPending(${item.id})" class="tap w-8 h-8 rounded-lg bg-neg-soft text-neg font-black" title="Descartar"><i class="fa-solid fa-xmark"></i></button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderImportedBatchCard() {
  const p = ui.importedPreview;
  return `
    <div class="fp-card p-4 space-y-3 text-xs border-l-4" style="border-left-color: var(--green);">
      <div class="flex justify-between items-center">
        <span class="font-extrabold text-pos"><i class="fa-solid fa-camera mr-1.5"></i>Escáner de Tickets / Capturas ${p.modelUsed ? '(' + esc(p.modelUsed) + ')' : ''}</span>
        <button onclick="ui.importedPreview=null;render()" class="text-muted">✕</button>
      </div>
      ${p.loading ? '<p class="text-vio font-bold py-3 text-center"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Leyendo imagen con cascada Gemini...</p>' : ''}
      ${p.error ? `<p class="text-neg font-semibold">${esc(p.error)}</p>` : ''}
      ${!p.loading && p.items.length ? `
        <div class="flex items-center justify-between gap-2">
          <span class="text-muted">Cuenta destino:</span>
          <select id="impAcctSel" class="fp-input px-2.5 py-1.5 text-xs">
            ${db.cuentas.map(c => `<option value="${c.id}" ${c.id === Number(p.accountId) ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}
          </select>
        </div>
        <div class="fp-divider max-h-60 overflow-y-auto">
          ${p.items.map(it => `
            <label class="py-2 flex justify-between items-center gap-2 cursor-pointer ${it.checked ? '' : 'opacity-45'}">
              <div class="flex items-center gap-2 min-w-0">
                <input type="checkbox" ${it.checked ? 'checked' : ''} onchange="toggleImportRow(${it.idx})" class="accent-[#10B981]">
                <div class="truncate">
                  <p class="font-bold truncate">${esc(it.descripcion)} ${it.dup ? '<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[10px]">Posible duplicado</span>' : ''}</p>
                  <span class="text-[10px] text-muted">${esc(it.fecha)} • ${esc(it.categoria)}</span>
                </div>
              </div>
              <strong class="tabular-nums ${it.tipo === 'ingreso' ? 'text-pos' : 'text-neg'} shrink-0">${it.tipo === 'ingreso' ? '+' : '-'}${fmtCents(it.montoCents)}</strong>
            </label>
          `).join('')}
        </div>
        <button onclick="confirmImportedBatch()" class="tap fp-btn-pos w-full py-2.5 text-xs">Importar ${p.items.filter(x => x.checked).length} seleccionados</button>
      ` : ''}
    </div>
  `;
}

// ==================== 2. MOVIMIENTOS (HISTORIAL, RECURRENTES, CALENDARIO) ====================
function renderMovimientos() {
  let body = '';
  if (ui.movTab === 'historial') {
    const filtered = getFilteredMovements();
    const sumIn = filtered.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
    const sumOut = filtered.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);

    body = `
      <div class="fp-card p-4 space-y-3 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-5 gap-2">
          <input type="text" id="fSearch" value="${esc(ui.fSearch)}" oninput="ui.fSearch=this.value;updateMovListOnly()" placeholder="Buscar descripción, nota o monto..." class="fp-input sm:col-span-2 px-3 py-2">
          <select onchange="ui.fType=this.value;render()" class="fp-input px-2.5 py-2">
            <option value="all" ${ui.fType === 'all' ? 'selected' : ''}>Todos los tipos</option>
            <option value="gasto" ${ui.fType === 'gasto' ? 'selected' : ''}>Gastos</option>
            <option value="ingreso" ${ui.fType === 'ingreso' ? 'selected' : ''}>Ingresos</option>
            <option value="transferencia" ${ui.fType === 'transferencia' ? 'selected' : ''}>Transferencias</option>
            <option value="pago_tarjeta" ${ui.fType === 'pago_tarjeta' ? 'selected' : ''}>Pagos de TC</option>
            <option value="pago_deuda" ${ui.fType === 'pago_deuda' ? 'selected' : ''}>Abonos a Deuda</option>
          </select>
          <select onchange="ui.fCat=this.value;render()" class="fp-input px-2.5 py-2">
            <option value="all">Todas las categorías</option>
            ${db.categorias.map(c => `<option value="${esc(c.nombre)}" ${ui.fCat === c.nombre ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}
          </select>
          <select onchange="ui.fAcct=this.value;render()" class="fp-input px-2.5 py-2">
            <option value="all">Todas las cuentas</option>
            ${db.cuentas.map(c => `<option value="${c.id}" ${String(ui.fAcct) === String(c.id) ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}
          </select>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            ${[['all', 'Todo'], ['hoy', 'Hoy'], ['quincena', 'Esta quincena'], ['mes', 'Este mes'], ['custom', 'Rango']].map(([k, lb]) => `
              <button onclick="ui.fDatePreset='${k}';render()" class="fp-pill tap ${ui.fDatePreset === k ? 'active' : ''}">${lb}</button>
            `).join('')}
          </div>
          <div class="text-[11px] text-muted tabular-nums">
            ${filtered.length} movs • <strong class="text-pos">+${fmtCents(sumIn)}</strong> / <strong class="text-neg">-${fmtCents(sumOut)}</strong>
          </div>
        </div>

        ${ui.fDatePreset === 'custom' ? `
          <div class="grid grid-cols-2 gap-2">
            <input type="date" value="${esc(ui.fDateFrom)}" onchange="ui.fDateFrom=this.value;render()" class="fp-input px-3 py-1.5">
            <input type="date" value="${esc(ui.fDateTo)}" onchange="ui.fDateTo=this.value;render()" class="fp-input px-3 py-1.5">
          </div>
        ` : ''}

        <div id="movListBox" class="fp-divider">${renderDetailedMovRows(filtered)}</div>
      </div>
    `;
  } else if (ui.movTab === 'recurrentes') {
    const mes = mesActualStr();
    const totalMensual = getAnalytics(db).recMensualCents;
    body = `
      <div class="flex justify-between items-center text-xs">
        <span class="text-muted">Compromiso mensual estimado: <strong class="text-vio tabular-nums">${fmtCents(totalMensual)}</strong></span>
        <button onclick="toggleForm('rec')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'rec' ? 'Cerrar' : '+ Nuevo Recurrente'}</button>
      </div>

      ${ui.openForm === 'rec' ? `
        <form onsubmit="event.preventDefault();addRecurringInline()" class="fp-card p-4 space-y-2.5 text-xs sheet-in">
          <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <input id="rcNom" type="text" placeholder="Ej. Internet, Spotify, PS Plus" required class="fp-input sm:col-span-2 px-3 py-2">
            <input id="rcMon" type="number" step="0.01" placeholder="$ Importe" required class="fp-input px-3 py-2 font-bold">
            <select id="rcFreq" class="fp-input px-2 py-2"><option value="mensual">Mensual</option><option value="quincenal">Quincenal</option><option value="semanal">Semanal</option><option value="anual">Anual</option></select>
            <select id="rcCat" class="fp-input px-2 py-2">${db.categorias.map(c => `<option value="${esc(c.nombre)}" ${c.nombre === 'Suscripciones' ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>
            <input id="rcFec" type="date" value="${nextDateForDay(15)}" class="fp-input px-2.5 py-2">
          </div>
          <div class="flex justify-between items-center gap-2">
            <select id="rcCta" class="fp-input px-2.5 py-1.5">${db.cuentas.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>
            <button type="submit" class="tap fp-btn-pos px-4 py-2">Programar</button>
          </div>
        </form>
      ` : ''}

      <div class="fp-card p-4 space-y-2 text-xs">
        <div class="fp-divider">
          ${db.recurrentes.length ? db.recurrentes.map(r => {
            const realizado = r.ultimoPagoMes === mes;
            return `
              <div class="py-3 flex flex-wrap justify-between items-center gap-2 ${r.activo ? '' : 'opacity-50'}">
                <div>
                  <div class="flex items-center gap-2">
                    <strong class="text-sm">${esc(r.nombre)}</strong>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${realizado ? 'bg-pos-soft text-pos' : 'bg-vio-soft text-vio'}">${realizado ? 'Pagado este mes' : 'Programado'}</span>
                  </div>
                  <span class="text-[10px] text-muted">${esc(r.frecuencia)} • ${esc(r.categoria)} • ${esc(getAccountName(r.cuentaId))} • Próx: ${esc(r.proximaFecha)}</span>
                </div>
                <div class="flex items-center gap-2">
                  <strong class="text-sm tabular-nums">${fmtCents(r.montoCents)}</strong>
                  <button onclick="payRecurring(${r.id})" class="tap px-3 py-1.5 rounded-lg ${realizado ? 'fp-soft text-pos' : 'fp-btn-pos'} text-xs font-bold">${realizado ? 'Otro pago' : 'Pagar ahora'}</button>
                  <button onclick="toggleRecurring(${r.id})" class="tap px-2 py-1.5 rounded-lg fp-soft text-muted font-bold">${r.activo ? 'Pausar' : 'Activar'}</button>
                  <button onclick="deleteRecurring(${r.id})" class="tap text-muted hover:text-neg px-1"><i class="fa-solid fa-trash"></i></button>
                </div>
              </div>
            `;
          }).join('') : '<p class="text-muted text-center py-8">Sin pagos recurrentes. Toca <strong>+ Nuevo Recurrente</strong> arriba.</p>'}
        </div>
      </div>
    `;
  } else {
    body = renderCalendarioTab();
  }

  return `
    <div class="flex flex-wrap justify-between items-center gap-2">
      <div class="flex gap-1.5">
        <button onclick="ui.movTab='historial';render()" class="fp-pill tap ${ui.movTab === 'historial' ? 'active' : ''}">Historial</button>
        <button onclick="ui.movTab='recurrentes';render()" class="fp-pill tap ${ui.movTab === 'recurrentes' ? 'active' : ''}">Recurrentes (${db.recurrentes.length})</button>
        <button onclick="ui.movTab='calendario';render()" class="fp-pill tap ${ui.movTab === 'calendario' ? 'active' : ''}">Calendario</button>
      </div>
      <button onclick="openMovModal('gasto')" class="tap fp-btn-primary px-3.5 py-2 text-xs">+ Registrar</button>
    </div>
    ${body}
  `;
}

function renderDetailedMovRows(list) {
  if (!list.length) return '<p class="text-muted text-center py-8">No se encontraron movimientos con estos filtros.</p>';
  const typeBadges = {
    gasto: { lb: 'Gasto', cls: 'bg-neg-soft text-neg' },
    ingreso: { lb: 'Ingreso', cls: 'bg-pos-soft text-pos' },
    transferencia: { lb: 'Transferencia', cls: 'bg-vio-soft text-vio' },
    pago_tarjeta: { lb: 'Pago TC', cls: 'bg-vio-soft text-vio' },
    pago_deuda: { lb: 'Abono deuda', cls: 'bg-warn-soft text-warn' },
    ajuste: { lb: 'Ajuste', cls: 'fp-soft text-muted' }
  };
  return list.map(m => {
    const b = typeBadges[m.tipo] || typeBadges.gasto;
    const isIn = m.tipo === 'ingreso', isOut = m.tipo === 'gasto' || m.tipo === 'pago_deuda';
    const col = isIn ? 'text-pos' : isOut ? 'text-neg' : 'text-vio';
    const sign = isIn ? '+' : isOut ? '-' : '⇄ ';
    const destTxt = m.cuentaDestinoId ? ` → ${esc(getAccountName(m.cuentaDestinoId))}` : '';
    const isOpen = ui.detailMovId === m.id;
    return `
      <div class="py-3 space-y-2">
        <div class="flex justify-between items-center gap-2">
          <div onclick="ui.detailMovId=(ui.detailMovId===${m.id}?null:${m.id});render()" class="flex items-center gap-3 min-w-0 cursor-pointer flex-1">
            <div class="w-9 h-9 rounded-xl fp-soft flex items-center justify-center text-muted shrink-0"><i class="fa-solid ${getCatIcon(m.categoria)}"></i></div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <strong class="truncate">${esc(m.descripcion)}</strong>
                <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${b.cls}">${b.lb}</span>
              </div>
              <p class="text-[11px] text-muted truncate">${esc(m.fecha)} • ${esc(m.categoria)}${m.subcategoria ? ' / ' + esc(m.subcategoria) : ''} • ${esc(getAccountName(m.cuentaId))}${destTxt}</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <strong class="tabular-nums ${col} text-sm mr-1">${sign}${fmtCents(m.montoCents)}</strong>
            <button onclick="openMovModal('${m.tipo}', ${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-vio" title="Editar"><i class="fa-solid fa-pen text-[11px]"></i></button>
            <button onclick="duplicateMovement(${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-pos" title="Duplicar"><i class="fa-regular fa-copy text-[11px]"></i></button>
            <button onclick="confirmDeleteMovement(${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-neg" title="Eliminar"><i class="fa-solid fa-trash text-[11px]"></i></button>
          </div>
        </div>
        ${isOpen ? `<div class="fp-soft p-3 text-[11px] flex flex-wrap justify-between gap-2 text-muted"><span><strong>Cuenta:</strong> ${esc(getAccountName(m.cuentaId))}${destTxt}</span><span><strong>Nota:</strong> ${esc(m.nota || 'Sin notas')}</span></div>` : ''}
      </div>
    `;
  }).join('');
}

function renderCalendarioTab() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const firstDow = new Date(y, m, 1).getDay(), daysInMonth = new Date(y, m + 1, 0).getDate();
  const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
  const events = getCalendarEvents(db);
  const byDay = {};
  events.filter(e => (e.fecha || '').startsWith(ym)).forEach(e => {
    const d = parseInt(e.fecha.slice(8, 10), 10);
    if (!byDay[d]) byDay[d] = [];
    byDay[d].push(e);
  });

  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const evs = byDay[d] || [], isToday = d === now.getDate();
    cells += `
      <div class="p-1.5 rounded-xl fp-soft min-h-[52px] flex flex-col justify-between ${isToday ? 'ring-2 ring-[#6366F1]' : ''}">
        <span class="text-[11px] font-bold ${isToday ? 'text-vio' : 'text-muted'}">${d}</span>
        <div class="flex flex-wrap gap-0.5">${evs.slice(0, 3).map(e => `<span class="w-2 h-2 rounded-full ${e.tipo === 'nomina' ? 'bg-pos' : e.tipo === 'deuda' || e.tipo === 'tarjeta' ? 'bg-neg' : 'bg-vio'}" title="${esc(e.titulo)}"></span>`).join('')}</div>
      </div>
    `;
  }

  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold text-sm capitalize">${now.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}</h3>
          <div class="flex gap-2 text-[10px] text-muted">
            <span><i class="fa-solid fa-circle text-pos mr-1"></i>Nómina</span>
            <span><i class="fa-solid fa-circle text-vio mr-1"></i>Pagos</span>
            <span><i class="fa-solid fa-circle text-neg mr-1"></i>Deuda/TC</span>
          </div>
        </div>
        <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-muted"><span>Dom</span><span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span></div>
        <div class="grid grid-cols-7 gap-1">${cells}</div>
      </div>

      <div class="space-y-3">
        <div class="flex justify-between items-center">
          <h4 class="font-extrabold uppercase text-[11px] text-muted">Agenda del Mes</h4>
          <button onclick="toggleForm('cal')" class="tap fp-btn-primary px-3 py-1.5">${ui.openForm === 'cal' ? 'Cerrar' : '+ Agendar'}</button>
        </div>
        ${ui.openForm === 'cal' ? `
          <form onsubmit="event.preventDefault();addCalendarEvent()" class="fp-card p-4 space-y-2 sheet-in">
            <div class="grid grid-cols-2 gap-2">
              <input id="evTit" type="text" placeholder="Concepto (ej. Ahorro, Colegiatura)" required class="fp-input col-span-2 px-3 py-2">
              <input id="evFec" type="date" value="${hoy()}" required class="fp-input px-2.5 py-2">
              <input id="evMon" type="number" step="0.01" placeholder="$ Importe" class="fp-input px-3 py-2">
            </div>
            <div class="flex justify-between items-center gap-2">
              <select id="evTip" class="fp-input px-2.5 py-1.5"><option value="programado">Gasto programado</option><option value="ahorro">Aportación ahorro</option><option value="servicio">Pago de servicio</option></select>
              <button type="submit" class="tap fp-btn-pos px-4 py-2">Guardar</button>
            </div>
          </form>
        ` : ''}
        <div class="fp-card p-4 fp-divider max-h-80 overflow-y-auto">
          ${events.length ? events.map(e => `
            <div class="py-2.5 flex justify-between items-center gap-2">
              <div><p class="font-bold">${esc(e.titulo)}</p><span class="text-[10px] text-muted">${esc(e.fecha)} • ${esc(e.tipo)}</span></div>
              <div class="flex items-center gap-2"><strong class="tabular-nums">${fmtCents(e.montoCents)}</strong>${e.id.startsWith('cal_') ? `<button onclick="deleteCalendarEvent(${e.refId})" class="text-muted hover:text-neg">×</button>` : ''}</div>
            </div>
          `).join('') : '<p class="text-muted text-center py-6">Sin eventos agendados.</p>'}
        </div>
      </div>
    </div>
  `;
}

// ==================== 3. PRESUPUESTO (PLAN, CATEGORÍAS, CUENTAS, DEUDAS) ====================
function renderPresupuesto() {
  const s = getFinancialSummary(db, ui.periodMode);
  let body = '';

  if (ui.presTab === 'plan') {
    const fijosCents = s.presupuestoItems.filter(p => p.tipoGasto === 'fijo').reduce((a, b) => a + b.limitePeriodoCents, 0);
    const varsCents = s.presupuestoItems.filter(p => p.tipoGasto !== 'fijo').reduce((a, b) => a + b.limitePeriodoCents, 0);
    const ahorroPlan = ui.periodMode === 'quincenal' ? db.config.ahorroObjetivoCents : db.config.ahorroObjetivoCents * 2;
    const librePlan = s.ingresoPlanCents - fijosCents - varsCents - ahorroPlan;

    body = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <form onsubmit="event.preventDefault();saveBudgetPlanConfig()" class="fp-card p-5 space-y-3">
          <div class="flex justify-between items-center">
            <h3 class="font-extrabold text-sm">Ingresos y Periodo</h3>
            <div class="inline-flex rounded-lg fp-soft p-0.5 text-[11px]">
              <button type="button" onclick="setPeriodMode('quincenal')" class="px-2.5 py-1 rounded-md font-bold ${ui.periodMode === 'quincenal' ? 'bg-vio text-white' : 'text-muted'}">Quincenal</button>
              <button type="button" onclick="setPeriodMode('mensual')" class="px-2.5 py-1 rounded-md font-bold ${ui.periodMode === 'mensual' ? 'bg-vio text-white' : 'text-muted'}">Mensual</button>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div><label class="text-[10px] text-muted block mb-1">Ingreso Quincenal</label><input id="bpIngQ" type="number" step="0.01" value="${fromCents(db.config.ingresoQuincenalCents)}" oninput="document.getElementById('bpIngM').value=(parseFloat(this.value||0)*2).toFixed(2)" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
            <div><label class="text-[10px] text-muted block mb-1">Ingreso Mensual</label><input id="bpIngM" type="number" step="0.01" value="${fromCents(db.config.ingresoMensualCents)}" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
            <div><label class="text-[10px] text-muted block mb-1">Días de pago</label><input id="bpDias" type="text" value="${esc(db.config.fechasPago)}" class="fp-input w-full px-3 py-2"></div>
            <div><label class="text-[10px] text-muted block mb-1">Ahorro meta / quincena</label><input id="bpAho" type="number" step="0.01" value="${fromCents(db.config.ahorroObjetivoCents)}" class="fp-input w-full px-3 py-2 tabular-nums"></div>
            <div><label class="text-[10px] text-muted block mb-1">Alerta al (%)</label><input id="bpAlertPct" type="number" min="50" max="100" value="${db.config.alertaPresupuestoPct}" class="fp-input w-full px-3 py-2"></div>
            <div><label class="text-[10px] text-muted block mb-1">Cuenta nómina</label><select id="bpCta" class="fp-input w-full px-2.5 py-2">${db.cuentas.filter(c => c.tipo !== 'credito').map(c => `<option value="${c.id}" ${Number(db.config.cuentaPrincipalId) === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
          </div>
          <button type="submit" class="tap fp-btn-primary w-full py-2.5">Guardar Plan</button>
        </form>

        <div class="fp-card p-5 space-y-3">
          <h3 class="font-extrabold text-sm">Distribución (${s.range.label})</h3>
          <div class="grid grid-cols-2 gap-2.5">
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Fijos Plan</span><strong class="text-sm tabular-nums">${fmtCents(fijosCents)}</strong></div>
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Variables Plan</span><strong class="text-sm tabular-nums">${fmtCents(varsCents)}</strong></div>
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Ahorro Meta</span><strong class="text-sm text-vio tabular-nums">${fmtCents(ahorroPlan)}</strong></div>
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Dinero Libre</span><strong class="text-sm tabular-nums ${librePlan < 0 ? 'text-neg' : 'text-pos'}">${fmtCents(librePlan)}</strong></div>
          </div>
          <div class="p-3.5 rounded-xl bg-pos-soft space-y-1.5">
            <div class="flex justify-between"><span>Gastado real:</span><strong class="text-neg tabular-nums">${fmtCents(s.gastosPeriodoCents)}</strong></div>
            <div class="flex justify-between"><span>Presupuesto restante:</span><strong class="text-pos tabular-nums">${fmtCents(s.presupuestoRestanteCents)}</strong></div>
            <div class="flex justify-between"><span>Margen diario (${s.diasHastaPago} días):</span><strong class="tabular-nums">${fmtCents(s.gastoDiarioPermitidoCents)}/día</strong></div>
          </div>
        </div>
      </div>
    `;
  } else if (ui.presTab === 'categorias') {
    const hasAlert = s.presupuestoItems.some(p => p.pct >= db.config.alertaPresupuestoPct);
    body = `
      <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
        <span class="text-muted">Periodo: <strong>${ui.periodMode === 'quincenal' ? 'Quincenal (50% del límite mensual)' : 'Mensual'}</strong></span>
        <div class="flex gap-2">
          ${hasAlert ? `<button onclick="runRescuePlanAI()" class="tap px-3.5 py-2 rounded-xl bg-warn-soft text-warn font-extrabold"><i class="fa-solid fa-life-ring mr-1"></i>Reajustar con IA</button>` : ''}
          <button onclick="toggleForm('budget')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'budget' ? 'Cerrar' : '+ Fijar Límite'}</button>
        </div>
      </div>

      ${ui.openForm === 'budget' ? `
        <form onsubmit="event.preventDefault();addOrUpdateBudget()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs sheet-in">
          <select id="bCat" class="fp-input px-2.5 py-2">${db.categorias.filter(c => c.tipo !== 'ingreso').map(c => `<option value="${esc(c.nombre)}">${esc(c.nombre)}</option>`).join('')}</select>
          <input id="bLim" type="number" step="0.01" placeholder="$ Límite MENSUAL" required class="fp-input px-3 py-2 font-bold">
          <select id="bTip" class="fp-input px-2.5 py-2"><option value="variable">Variable</option><option value="fijo">Fijo</option></select>
          <button type="submit" class="tap fp-btn-pos py-2">Guardar</button>
        </form>
      ` : ''}

      ${ui.rescuePlan ? `
        <div class="fp-card p-4 space-y-2 text-xs border-l-4" style="border-left-color: var(--amber);">
          <div class="flex justify-between items-center">
            <strong class="text-warn"><i class="fa-solid fa-life-ring mr-1.5"></i>${esc(ui.rescuePlan.titulo || 'Plan de Rescate')}</strong>
            <button onclick="ui.rescuePlan=null;render()" class="text-muted">✕</button>
          </div>
          <p>${esc(ui.rescuePlan.resumen || '')}</p>
          ${Array.isArray(ui.rescuePlan.ajustes) && ui.rescuePlan.ajustes.length ? `<ul class="list-disc pl-4 space-y-1 text-muted">${ui.rescuePlan.ajustes.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
        </div>
      ` : ''}

      <div class="fp-card p-4 space-y-3.5 text-xs">
        ${s.presupuestoItems.length ? s.presupuestoItems.map(p => {
          const barW = Math.min(100, p.pct);
          const barCol = p.pct >= 100 ? 'bg-neg' : p.pct >= db.config.alertaPresupuestoPct ? 'bg-warn' : 'bg-pos';
          return `
            <div class="space-y-1.5">
              <div class="flex justify-between items-center">
                <div class="flex items-center gap-2"><i class="fa-solid ${getCatIcon(p.categoria)} text-vio"></i><strong>${esc(p.categoria)}</strong><span class="text-[10px] px-1.5 py-0.5 rounded fp-soft text-muted">${p.tipoGasto}</span></div>
                <div class="flex items-center gap-2 tabular-nums"><span><strong>${fmtCents(p.gastadoCents)}</strong> / ${fmtCents(p.limitePeriodoCents)} (${p.pct}%)</span><button onclick="deleteBudget(${p.id})" class="text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button></div>
              </div>
              <div class="w-full h-2 rounded-full fp-soft overflow-hidden"><div class="${barCol} h-2 rounded-full" style="width:${barW}%"></div></div>
            </div>
          `;
        }).join('') : '<p class="text-muted text-center py-6">Sin límites fijados. Toca <strong>+ Fijar Límite</strong> arriba.</p>'}
      </div>
    `;
  } else if (ui.presTab === 'cuentas') {
    body = renderCuentasTab(s);
  } else {
    body = renderDeudasTab();
  }

  return `
    <div class="flex flex-wrap gap-1.5">
      <button onclick="ui.presTab='plan';render()" class="fp-pill tap ${ui.presTab === 'plan' ? 'active' : ''}">Plan</button>
      <button onclick="ui.presTab='categorias';render()" class="fp-pill tap ${ui.presTab === 'categorias' ? 'active' : ''}">Categorías</button>
      <button onclick="ui.presTab='cuentas';render()" class="fp-pill tap ${ui.presTab === 'cuentas' ? 'active' : ''}">Cuentas</button>
      <button onclick="ui.presTab='deudas';render()" class="fp-pill tap ${ui.presTab === 'deudas' ? 'active' : ''}">Deudas (${db.deudas.filter(d => d.saldoPendienteCents > 0).length})</button>
    </div>
    ${body}
  `;
}

function renderCuentasTab(s) {
  return `
    <div class="grid grid-cols-3 gap-2.5 text-xs">
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Activos</span><strong class="text-lg font-black text-pos tabular-nums">${fmtCents(s.activosCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Pasivos</span><strong class="text-lg font-black text-neg tabular-nums">${fmtCents(s.pasivosTotalesCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Patrimonio Neto</span><strong class="text-lg font-black tabular-nums ${s.patrimonioNetoCents < 0 ? 'text-neg' : 'text-vio'}">${fmtCents(s.patrimonioNetoCents)}</strong></div>
    </div>

    <div class="flex justify-end text-xs">
      <button onclick="toggleForm('acct')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'acct' ? 'Cerrar' : '+ Nueva Cuenta'}</button>
    </div>

    ${ui.openForm === 'acct' ? `
      <form onsubmit="event.preventDefault();addAccountForm()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs sheet-in">
        <input id="acNom" type="text" placeholder="Ej. Nu, BBVA, Efectivo" required class="fp-input px-3 py-2">
        <select id="acTip" onchange="document.getElementById('acCredExtra').classList.toggle('hidden', this.value!=='credito')" class="fp-input px-2.5 py-2">${Object.entries(ACCOUNT_TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select>
        <input id="acSal" type="number" step="0.01" placeholder="$ Saldo actual" required class="fp-input px-3 py-2">
        <div id="acCredExtra" class="hidden"><input id="acLim" type="number" step="0.01" placeholder="$ Límite TC" class="fp-input w-full px-3 py-2"></div>
        <button type="submit" class="tap fp-btn-pos py-2">Crear</button>
      </form>
    ` : ''}

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
      ${db.cuentas.map(c => {
        const meta = ACCOUNT_TYPES[c.tipo] || ACCOUNT_TYPES.debito;
        const isTC = c.tipo === 'credito';
        const dispTC = isTC && c.limiteCreditoCents > 0 ? Math.max(0, c.limiteCreditoCents - c.saldoCents) : 0;
        return `
          <div class="fp-card p-4 space-y-3 border-t-2" style="border-top-color: ${isTC ? 'var(--red)' : 'var(--green)'};">
            <div class="flex justify-between items-start gap-2">
              <div>
                <span class="text-[10px] uppercase font-bold text-muted"><i class="fa-solid ${meta.icon} mr-1"></i>${meta.label}</span>
                <h4 class="font-extrabold text-sm mt-0.5">${esc(c.nombre)}</h4>
                <p class="text-2xl font-black mt-1 tabular-nums ${isTC && c.saldoCents > 0 ? 'text-neg' : ''}">${fmtCents(c.saldoCents)}</p>
                ${isTC ? `<p class="text-[10px] text-muted mt-0.5">Deuda TC • Disp.: ${fmtCents(dispTC)} (no cuenta como activo)</p>` : ''}
              </div>
              <div class="flex gap-1">
                <button onclick="ui.cuadreAcctId=(ui.cuadreAcctId===${c.id}?null:${c.id});render()" class="tap px-2.5 py-1.5 rounded-lg bg-pos-soft text-pos font-bold">Cuadrar</button>
                <button onclick="ui.fAcct='${c.id}';ui.movTab='historial';navigate('movimientos')" class="tap px-2.5 py-1.5 rounded-lg fp-soft text-muted font-bold">Movs</button>
                ${db.cuentas.length > 1 ? `<button onclick="confirmDeleteAccount(${c.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-neg">×</button>` : ''}
              </div>
            </div>
            ${ui.cuadreAcctId === c.id ? `
              <form onsubmit="event.preventDefault();adjustAccountBalance(${c.id})" class="pt-2.5 border-t border-fp flex gap-2">
                <input id="cuadreVal-${c.id}" type="number" step="0.01" value="${fromCents(c.saldoCents)}" required class="fp-input flex-1 px-3 py-1.5 font-bold tabular-nums">
                <button type="submit" class="tap fp-btn-pos px-3.5 py-1.5">Ajustar</button>
              </form>
            ` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderDeudasTab() {
  const extraCents = toCents(ui.debtExtraMonthly || 0);
  const simAv = simulateDebtPlan(db.deudas, extraCents, 'avalancha');
  const simBn = simulateDebtPlan(db.deudas, extraCents, 'bola_nieve');
  const activePlan = ui.debtMethod === 'bola_nieve' ? simBn : simAv;

  return `
    <div class="flex justify-between items-center text-xs">
      <span class="text-muted">Estrategia y seguimiento de liquidación</span>
      <button onclick="toggleForm('debt')" class="tap fp-btn-neg px-3.5 py-2">${ui.openForm === 'debt' ? 'Cerrar' : '+ Nueva Deuda'}</button>
    </div>

    ${ui.openForm === 'debt' ? `
      <form onsubmit="event.preventDefault();addDebtForm()" class="fp-card p-4 space-y-2.5 text-xs sheet-in">
        <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <input id="dNom" type="text" placeholder="Nombre (ej. Préstamo, MSI)" required class="fp-input sm:col-span-2 px-3 py-2">
          <select id="dTip" class="fp-input px-2 py-2">${Object.entries(DEBT_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
          <input id="dOri" type="number" step="0.01" placeholder="$ Monto total" required class="fp-input px-3 py-2">
          <input id="dTas" type="number" step="0.1" placeholder="% Tasa anual" value="0" class="fp-input px-3 py-2">
          <input id="dMin" type="number" step="0.01" placeholder="$ Pago mínimo" required class="fp-input px-3 py-2">
        </div>
        <div class="flex justify-between items-center gap-2">
          <input id="dFec" type="date" value="${nextDateForDay(15)}" class="fp-input px-2.5 py-1.5">
          <button type="submit" class="tap fp-btn-neg px-4 py-2">Guardar Deuda</button>
        </div>
      </form>
    ` : ''}

    ${db.deudas.some(d => d.saldoPendienteCents > 0) ? `
      <div class="fp-card p-4 space-y-3 text-xs">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <h4 class="font-extrabold text-sm">Avalancha vs. Bola de Nieve</h4>
          <div class="flex items-center gap-1.5">
            <span class="text-muted">Extra/mes:</span>
            <input type="number" step="100" min="0" value="${ui.debtExtraMonthly}" oninput="ui.debtExtraMonthly=this.value;render()" class="fp-input w-24 px-2.5 py-1 font-bold tabular-nums">
            <button onclick="ui.debtMethod='avalancha';render()" class="fp-pill tap ${ui.debtMethod === 'avalancha' ? 'active' : ''}">Avalancha</button>
            <button onclick="ui.debtMethod='bola_nieve';render()" class="fp-pill tap ${ui.debtMethod === 'bola_nieve' ? 'active' : ''}">Bola nieve</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="fp-soft p-3 ${ui.debtMethod === 'avalancha' ? 'ring-2 ring-[#6366F1]' : ''}"><span class="text-[10px] uppercase font-bold text-vio">Avalancha (mayor tasa)</span><p class="text-sm font-black mt-1 tabular-nums">${simAv.meses} meses • Interés est.: ${fmtCents(simAv.totalInteresCents)}</p></div>
          <div class="fp-soft p-3 ${ui.debtMethod === 'bola_nieve' ? 'ring-2 ring-[#6366F1]' : ''}"><span class="text-[10px] uppercase font-bold text-pos">Bola de Nieve (menor saldo)</span><p class="text-sm font-black mt-1 tabular-nums">${simBn.meses} meses • Interés est.: ${fmtCents(simBn.totalInteresCents)}</p></div>
        </div>
        <p class="text-[11px] text-muted">${esc(activePlan.supuesto)}</p>
      </div>
    ` : ''}

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
      ${db.deudas.length ? db.deudas.map(d => {
        const paidPct = d.originalCents > 0 ? Math.min(100, Math.round(((d.originalCents - d.saldoPendienteCents) / d.originalCents) * 100)) : 0;
        return `
          <div class="fp-card p-4 space-y-2.5">
            <div class="flex justify-between items-start">
              <div><span class="text-[10px] uppercase font-bold text-neg">${DEBT_TYPES[d.tipo] || d.tipo} • ${d.tasaAnual}% anual</span><h4 class="font-extrabold text-sm">${esc(d.nombre)}</h4></div>
              <button onclick="confirmDeleteDebt(${d.id})" class="text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button>
            </div>
            <div class="flex justify-between items-baseline tabular-nums"><strong class="text-xl font-black">${fmtCents(d.saldoPendienteCents)}</strong><span class="text-muted">de ${fmtCents(d.originalCents)} (${paidPct}%)</span></div>
            <div class="w-full h-2 rounded-full fp-soft overflow-hidden"><div class="bg-pos h-2 rounded-full" style="width:${paidPct}%"></div></div>
            <div class="flex gap-2 pt-1">
              <input id="abonoAmt-${d.id}" type="number" step="0.01" value="${fromCents(d.pagoMinimoCents)}" class="fp-input w-24 px-2.5 py-1.5 font-bold tabular-nums">
              <select id="abonoCta-${d.id}" class="fp-input flex-1 px-2 py-1.5">${db.cuentas.filter(c => c.tipo !== 'credito').map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>
              <button onclick="payDebtAbono(${d.id})" class="tap fp-btn-pos px-3 py-1.5">Abonar</button>
            </div>
          </div>
        `;
      }).join('') : '<div class="fp-card p-8 text-center text-muted col-span-2">No tienes deudas registradas.</div>'}
    </div>
  `;
}

// ==================== 4. AHORRO ====================
function renderAhorro() {
  const s = getFinancialSummary(db);
  let body = '';

  if (ui.ahorroTab === 'metas') {
    body = `
      <div class="flex justify-end text-xs">
        <button onclick="toggleForm('goal')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'goal' ? 'Cerrar' : '+ Nueva Meta'}</button>
      </div>
      ${ui.openForm === 'goal' ? `
        <form onsubmit="event.preventDefault();addGoalForm()" class="fp-card p-4 space-y-2.5 text-xs sheet-in">
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <input id="gNom" type="text" placeholder="Nombre de la meta" required class="fp-input sm:col-span-2 px-3 py-2">
            <select id="gTip" class="fp-input px-2 py-2"><option>Automóvil</option><option>Fondo de emergencia</option><option>Educación</option><option>Emprendimiento</option><option>Viajes</option><option>Ahorro libre</option></select>
            <input id="gObj" type="number" step="0.01" placeholder="$ Objetivo" required class="fp-input px-3 py-2 font-bold">
            <input id="gLim" type="date" class="fp-input px-2.5 py-2">
          </div>
          <div class="flex gap-2"><input id="gDesc" type="text" placeholder="Descripción opcional..." class="fp-input flex-1 px-3 py-2"><button type="submit" class="tap fp-btn-pos px-4 py-2">Crear</button></div>
        </form>
      ` : ''}

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${db.metas.length ? db.metas.map(g => {
          const gm = getGoalMetrics(g);
          return `
            <div class="fp-card p-4 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  ${renderSvgRing(gm.pct, 52, 5, 'var(--green)')}
                  <div class="min-w-0">
                    <span class="text-[10px] uppercase font-bold text-vio">${esc(g.tipoObjetivo || 'Meta')}</span>
                    <h4 class="font-extrabold text-sm truncate">${esc(g.nombre)}</h4>
                    <p class="text-[11px] text-muted tabular-nums"><strong>${fmtCents(g.acumuladoCents)}</strong> / ${fmtCents(g.objetivoCents)}</p>
                  </div>
                </div>
                <button onclick="confirmDeleteGoal(${g.id})" class="text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button>
              </div>
              ${gm.diasRestantes ? `
                <div class="grid grid-cols-4 gap-1.5 text-center text-[10px] fp-soft p-2 tabular-nums">
                  <div><span class="text-muted block">Diario</span><strong>${fmtCents(gm.reqDiario, false)}</strong></div>
                  <div><span class="text-muted block">Semanal</span><strong>${fmtCents(gm.reqSemanal, false)}</strong></div>
                  <div><span class="text-muted block">Quincenal</span><strong class="text-vio">${fmtCents(gm.reqQuincenal, false)}</strong></div>
                  <div><span class="text-muted block">Mensual</span><strong>${fmtCents(gm.reqMensual, false)}</strong></div>
                </div>
              ` : ''}
              <p class="text-[11px] text-muted"><i class="fa-regular fa-clock mr-1"></i>${esc(gm.proyeccionTexto)}</p>
              <div class="flex gap-2">
                <input id="gAp-${g.id}" type="number" step="0.01" value="${fromCents(gm.reqQuincenal || toCents(500))}" class="fp-input flex-1 px-3 py-1.5 font-bold tabular-nums">
                <button onclick="addGoalContribution(${g.id}, 1)" class="tap fp-btn-pos px-3.5 py-1.5">+ Aportar</button>
                <button onclick="addGoalContribution(${g.id}, -1)" class="tap fp-btn-ghost px-3 py-1.5 text-neg">-</button>
              </div>
            </div>
          `;
        }).join('') : '<div class="fp-card p-8 text-center text-muted col-span-2">Sin metas creadas. Toca <strong>+ Nueva Meta</strong> arriba.</div>'}
      </div>
    `;
  } else if (ui.ahorroTab === 'apartados') {
    body = `
      <div class="flex justify-between items-center gap-2 text-xs">
        <span class="text-muted">Asignaciones internas (no se contabilizan como gasto).</span>
        <button onclick="toggleForm('ap')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'ap' ? 'Cerrar' : '+ Nuevo Apartado'}</button>
      </div>
      ${ui.openForm === 'ap' ? `
        <form onsubmit="event.preventDefault();addApartadoForm()" class="fp-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs sheet-in">
          <input id="apNom" type="text" placeholder="Nombre del apartado (ej. Seguro, Servicio)" required class="fp-input sm:col-span-2 px-3 py-2">
          <input id="apObj" type="number" step="0.01" placeholder="$ Objetivo opcional" class="fp-input px-3 py-2">
          <button type="submit" class="tap fp-btn-pos py-2">Crear</button>
        </form>
      ` : ''}
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        ${db.apartados.length ? db.apartados.map(a => `
          <div class="fp-card p-4 space-y-2.5">
            <div class="flex justify-between items-center"><strong class="text-sm">${esc(a.nombre)}</strong><button onclick="confirmDeleteApartado(${a.id})" class="text-muted hover:text-neg">×</button></div>
            <p class="text-2xl font-black text-vio tabular-nums">${fmtCents(a.saldoCents)}</p>
            <div class="flex gap-1.5">
              <input id="apVal-${a.id}" type="number" step="0.01" value="300" class="fp-input flex-1 px-2.5 py-1.5 tabular-nums">
              <button onclick="moveApartado(${a.id}, 1)" class="tap fp-btn-pos px-3 py-1.5">+</button>
              <button onclick="moveApartado(${a.id}, -1)" class="tap fp-btn-ghost px-3 py-1.5 text-neg">-</button>
            </div>
          </div>
        `).join('') : '<div class="fp-card p-8 text-center text-muted col-span-3">Sin apartados creados.</div>'}
      </div>
    `;
  } else {
    const feMeta = Math.max(toCents(10000), db.config.ingresoMensualCents * (db.fondoEmergencia.mesesMeta || 3));
    const fePct = Math.min(100, Math.round((db.fondoEmergencia.saldoCents / feMeta) * 100));
    body = `
      <div class="fp-card p-5 space-y-4 text-xs">
        <div class="flex flex-wrap justify-between items-center gap-4">
          <div class="flex items-center gap-4">
            ${renderSvgRing(fePct, 64, 6, 'var(--green)')}
            <div>
              <span class="text-[11px] uppercase font-bold text-pos">Fondo de Emergencia (${db.fondoEmergencia.mesesMeta} meses)</span>
              <p class="text-3xl font-black mt-0.5 tabular-nums">${fmtCents(db.fondoEmergencia.saldoCents)}</p>
              <p class="text-muted">Meta recomendada: ${fmtCents(feMeta)}</p>
            </div>
          </div>
          <select onchange="db.fondoEmergencia.mesesMeta=Number(this.value);saveDB();render()" class="fp-input px-3 py-2">
            ${[3, 4, 6, 9, 12].map(m => `<option value="${m}" ${db.fondoEmergencia.mesesMeta === m ? 'selected' : ''}>Meta: ${m} meses</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-wrap gap-2">
          <input id="feVal" type="number" step="0.01" value="500" class="fp-input w-40 px-3 py-2 font-bold tabular-nums">
          <button onclick="moveFondoEmergencia(1)" class="tap fp-btn-pos px-4 py-2">+ Aportar</button>
          <button onclick="moveFondoEmergencia(-1)" class="tap fp-btn-ghost px-4 py-2 text-neg">- Retirar</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="grid grid-cols-3 gap-2.5 text-xs">
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Total Ahorro</span><strong class="text-lg font-black text-pos tabular-nums">${fmtCents(s.ahorroAcumuladoCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">En Metas</span><strong class="text-lg font-black text-vio tabular-nums">${fmtCents(s.metasCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Emergencia</span><strong class="text-lg font-black tabular-nums">${fmtCents(s.fondoEmergenciaCents)}</strong></div>
    </div>
    <div class="flex gap-1.5">
      <button onclick="ui.ahorroTab='metas';render()" class="fp-pill tap ${ui.ahorroTab === 'metas' ? 'active' : ''}">Metas (${db.metas.length})</button>
      <button onclick="ui.ahorroTab='apartados';render()" class="fp-pill tap ${ui.ahorroTab === 'apartados' ? 'active' : ''}">Apartados (${db.apartados.length})</button>
      <button onclick="ui.ahorroTab='emergencia';render()" class="fp-pill tap ${ui.ahorroTab === 'emergencia' ? 'active' : ''}">Emergencia</button>
    </div>
    ${body}
  `;
}

// ==================== 5. ANÁLISIS ====================
function renderAnalisis() {
  const s = getFinancialSummary(db, ui.periodMode);
  const an = getAnalytics(db);
  const hs = getFinancialHealthScore(db);
  let body = '';

  if (ui.anTab === 'stats') {
    const diffGas = s.gastosPeriodoCents - s.gastosPrevCents;
    const diffPct = s.gastosPrevCents > 0 ? Math.round((diffGas / s.gastosPrevCents) * 100) : 0;

    body = `
      <!-- DESGLOSE DEL SEMÁFORO -->
      <div class="fp-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div class="flex items-center gap-3.5">
          ${renderSvgRing(hs.score, 62, 6, hs.color, String(hs.score))}
          <div>
            <div class="flex items-center gap-2"><strong class="text-sm">Salud Financiera</strong><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${hs.badgeClass}">${hs.estado}</span></div>
            <p class="text-muted mt-0.5 max-w-md">${esc(hs.accionPrioritaria)}</p>
          </div>
        </div>
        <div class="grid grid-cols-4 gap-2 text-center text-[10px] tabular-nums">
          <div class="fp-soft px-2.5 py-2"><span class="text-muted block">Liquidez</span><strong>${hs.pilares.pLiq}/25</strong></div>
          <div class="fp-soft px-2.5 py-2"><span class="text-muted block">Ahorro</span><strong>${hs.pilares.pAho}/25</strong></div>
          <div class="fp-soft px-2.5 py-2"><span class="text-muted block">Deuda</span><strong>${hs.pilares.pDeuda}/25</strong></div>
          <div class="fp-soft px-2.5 py-2"><span class="text-muted block">Presup.</span><strong>${hs.pilares.pPres}/25</strong></div>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div class="fp-card p-4"><span class="text-[10px] uppercase text-muted font-bold block">Patrimonio Neto</span><strong class="text-xl font-black tabular-nums ${s.patrimonioNetoCents < 0 ? 'text-neg' : 'text-pos'}">${fmtCents(s.patrimonioNetoCents)}</strong></div>
        <div class="fp-card p-4"><span class="text-[10px] uppercase text-muted font-bold block">Vs. Periodo Ant.</span><strong class="text-xl font-black tabular-nums ${diffGas > 0 ? 'text-neg' : 'text-pos'}">${diffGas > 0 ? '+' : ''}${diffPct}%</strong><span class="block text-[10px] text-muted">Antes: ${fmtCents(s.gastosPrevCents)}</span></div>
        <div class="fp-card p-4"><span class="text-[10px] uppercase text-muted font-bold block">Gastos Hormiga</span><strong class="text-xl font-black text-warn tabular-nums">${fmtCents(an.hormigaTotalCents)}</strong><span class="block text-[10px] text-muted">${an.hormigaCount} compras (${an.hormigaPct}%)</span></div>
        <div class="fp-card p-4"><span class="text-[10px] uppercase text-muted font-bold block">Recurrentes</span><strong class="text-xl font-black text-vio tabular-nums">${fmtCents(an.recMensualCents)}/mes</strong><span class="block text-[10px] text-muted">${fmtCents(an.recAnualCents)}/año</span></div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="fp-card p-4"><h4 class="text-xs font-extrabold uppercase text-muted mb-3">Ingresos vs. Gastos (6 meses)</h4><div class="h-60"><canvas id="chartMonthly"></canvas></div></div>
        <div class="fp-card p-4"><h4 class="text-xs font-extrabold uppercase text-muted mb-3">Gastos por Categoría (Mes actual)</h4><div class="h-60"><canvas id="chartCategory"></canvas></div></div>
      </div>
      <div class="fp-card p-4"><h4 class="text-xs font-extrabold uppercase text-muted mb-3">Evolución del Ahorro Mensual</h4><div class="h-52"><canvas id="chartSavings"></canvas></div></div>
    `;
  } else if (ui.anTab === 'ia') {
    const prompts = [
      '¿Cuánto he gastado este mes?',
      '¿Cuánto he gastado en alimentación?',
      '¿Cuánto puedo gastar hoy?',
      '¿Qué pasaría si ahorro $500 adicionales por quincena?',
      '¿Cuándo terminaré de pagar mis deudas?'
    ];
    body = `
      <div class="fp-card p-4 space-y-3 text-xs">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-vio-soft text-vio flex items-center justify-center"><i class="fa-solid fa-wand-magic-sparkles"></i></div>
            <div>
              <h3 class="font-extrabold text-sm">Contador IA Multi-Modelo</h3>
              <p class="text-[11px] text-muted">Cascada automática Gemini (3.5 Flash-Lite → 3.8 Flash → 4 Hydrogen → 2.5 Flash) sobre datos reales.</p>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">${prompts.map(p => `<button onclick="askFinancialAI('${esc(p)}')" class="tap px-2.5 py-1.5 rounded-lg fp-soft text-[11px] font-semibold hover:text-vio">${esc(p)}</button>`).join('')}</div>
        <div id="aiChatBox" class="space-y-2.5 max-h-80 overflow-y-auto fp-soft p-3.5">
          ${ui.aiMessages.length ? ui.aiMessages.map(m => `
            <div class="${m.role === 'user' ? 'text-right' : 'text-left'}">
              <div class="inline-block max-w-[90%] px-3.5 py-2 rounded-xl ${m.role === 'user' ? 'bg-vio text-white font-semibold' : 'fp-card'}">${m.html}</div>
            </div>
          `).join('') : '<p class="text-muted">Haz una pregunta sobre tus gastos, metas, quincena o deudas.</p>'}
        </div>
        <form onsubmit="event.preventDefault();askFinancialAI()" class="flex gap-2">
          <input id="aiInput" type="text" placeholder="Ej: ¿Puedo comprar algo de $3,500 a 6 MSI?" class="fp-input flex-1 px-3.5 py-2.5">
          <button type="submit" class="tap fp-btn-primary px-4 py-2.5">Consultar</button>
        </form>
      </div>
    `;
  } else {
    const reports = [
      { id: 'mensual', title: 'Resumen Mensual', desc: 'Activos, pasivos, patrimonio, ingresos y gastos del mes.' },
      { id: 'anual', title: 'Resumen Anual', desc: 'Comparativo mes por mes del año en curso.' },
      { id: 'ingresos', title: 'Historial de Ingresos', desc: 'Ingresos registrados con cuenta y categoría.' },
      { id: 'gastos', title: 'Historial de Gastos', desc: 'Gastos detallados por categoría y subcategoría.' },
      { id: 'deudas', title: 'Reporte de Deudas', desc: 'Saldos pendientes, tasas, mínimos y vencimientos.' },
      { id: 'ahorro', title: 'Reporte de Ahorro', desc: 'Metas, avances, apartados y fondo de emergencia.' }
    ];
    body = `
      <div class="fp-card p-4 flex flex-wrap justify-between items-center gap-3 text-xs">
        <div><h3 class="font-extrabold text-sm">Libro Completo en Excel</h3><p class="text-muted">Un solo archivo .xls con los 6 reportes en pestañas separadas.</p></div>
        <button onclick="exportReportExcel('completo')" class="tap fp-btn-pos px-4 py-2.5"><i class="fa-solid fa-file-excel mr-1.5"></i>Exportar Libro Completo</button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${reports.map(r => `
          <div class="fp-card p-4 space-y-3">
            <div><h4 class="font-extrabold text-sm">${r.title}</h4><p class="text-[11px] text-muted mt-0.5">${r.desc}</p></div>
            <div class="flex flex-wrap gap-2">
              <button onclick="exportReportCSV('${r.id}')" class="tap fp-btn-ghost px-3 py-1.5"><i class="fa-solid fa-file-csv mr-1 text-vio"></i>CSV</button>
              <button onclick="exportReportExcel('${r.id}')" class="tap fp-btn-ghost px-3 py-1.5"><i class="fa-solid fa-file-excel mr-1 text-pos"></i>Excel</button>
              <button onclick="exportReportPDF('${r.id}')" class="tap fp-btn-ghost px-3 py-1.5"><i class="fa-solid fa-file-pdf mr-1 text-neg"></i>PDF</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  return `
    <div class="flex gap-1.5">
      <button onclick="ui.anTab='stats';render()" class="fp-pill tap ${ui.anTab === 'stats' ? 'active' : ''}">Estadísticas</button>
      <button onclick="ui.anTab='ia';render()" class="fp-pill tap ${ui.anTab === 'ia' ? 'active' : ''}">Contador IA</button>
      <button onclick="ui.anTab='reportes';render()" class="fp-pill tap ${ui.anTab === 'reportes' ? 'active' : ''}">Reportes</button>
    </div>
    ${body}
  `;
}

// ==================== 6. CONFIGURACIÓN ====================
function renderConfig() {
  const hasBio = !!(localStorage.getItem('FP2_BIO_CRED') && localStorage.getItem('FP2_BIO_KEY'));
  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
      <!-- Asistente de Perfil y Preferencias -->
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold text-sm">Perfil y Preferencias</h3>
          <button onclick="openOnboardingWizard()" class="tap px-3 py-1.5 rounded-lg bg-vio-soft text-vio font-bold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Asistente de Perfil</button>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div><label class="text-[10px] text-muted block mb-1">Apariencia</label><button onclick="toggleTheme()" class="tap fp-btn-ghost w-full py-2">${db.config.tema === 'light' ? '☀️ Modo Claro' : '🌙 Modo Oscuro'}</button></div>
          <div><label class="text-[10px] text-muted block mb-1">Moneda</label><select onchange="db.config.moneda=this.value;saveDB();render()" class="fp-input w-full px-2.5 py-2">${Object.entries(CURRENCY_MAP).map(([k, v]) => `<option value="${k}" ${db.config.moneda === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
          <div><label class="text-[10px] text-muted block mb-1">Umbral Hormiga ($)</label><input type="number" value="${fromCents(db.config.umbralHormigaCents)}" onchange="db.config.umbralHormigaCents=toCents(this.value);saveDB();toast('Guardado')" class="fp-input w-full px-3 py-2"></div>
          <div><label class="text-[10px] text-muted block mb-1">Recordatorios (días)</label><input type="number" min="0" max="15" value="${db.config.diasRecordatorio}" onchange="db.config.diasRecordatorio=Number(this.value);saveDB();toast('Guardado')" class="fp-input w-full px-3 py-2"></div>
        </div>
      </div>

      <!-- Conexión Sheets, IA Multi-Modelo y Atajo iPhone -->
      <div class="fp-card p-4 space-y-2.5">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <h3 class="font-extrabold text-sm">Sheets, IA y Atajo iPhone</h3>
          <div class="flex flex-wrap gap-1.5">
            <button onclick="testCloudConnection()" class="tap px-2.5 py-1.5 rounded-lg bg-pos-soft text-pos font-bold">Probar Sheets</button>
            <button onclick="testAIConnection()" class="tap px-2.5 py-1.5 rounded-lg bg-vio-soft text-vio font-bold">Probar IA</button>
            <button onclick="fetchOrRotateShortcutKey(false)" class="tap px-2.5 py-1.5 rounded-lg fp-soft text-muted font-bold">${shortcutKey ? 'Llave iOS' : 'Generar llave'}</button>
          </div>
        </div>
        <div id="connDiagResult" class="hidden fp-soft p-2.5 text-[11px] font-semibold text-vio"></div>
        <div class="fp-soft p-2.5 space-y-1.5 text-[11px]">
          <div class="flex justify-between gap-2"><span class="truncate"><strong>URL:</strong> ${esc(API_URL)}</span><button onclick="copyText(API_URL,'URL copiada')" class="text-pos font-bold shrink-0">Copiar</button></div>
          <div class="flex justify-between gap-2"><span class="truncate"><strong>Key:</strong> ${shortcutKey ? esc(shortcutKey) : 'Genera tu llave'}</span>${shortcutKey ? `<button onclick="copyText(shortcutKey,'Llave copiada')" class="text-pos font-bold shrink-0">Copiar</button>` : ''}</div>
        </div>
      </div>

      <!-- Automatizaciones: Lector Bancario Gmail y Reportes por Correo -->
      <div class="fp-card p-4 space-y-3 lg:col-span-2 border-l-4" style="border-left-color: var(--green);">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 class="font-extrabold text-sm"><i class="fa-solid fa-robot text-pos mr-1.5"></i>Automatizaciones: Gmail Bancario y Reporte por Correo</h3>
            <p class="text-[11px] text-muted mt-0.5">Lee notificaciones de tus bancos (Nu, BBVA, Banamex, Mercado Pago, etc.) cada hora y te envía un resumen ejecutivo a tu correo.</p>
          </div>
          ${ui.triggersStatus ? `<span class="px-2.5 py-1 rounded-full bg-pos-soft text-pos text-[10px] font-bold">${esc(ui.triggersStatus)}</span>` : ''}
        </div>

        <form onsubmit="event.preventDefault();saveAutoConfig()" class="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div>
            <label class="text-[10px] text-muted block mb-1">Correo para reportes (vacío = tu Gmail)</label>
            <input id="autoEmail" type="email" value="${esc(db.config.emailReporte || '')}" placeholder="tu@gmail.com" class="fp-input w-full px-3 py-2">
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Cuándo enviar reporte</label>
            <select id="autoFreq" class="fp-input w-full px-2.5 py-2">
              <option value="ambos" ${(db.config.reporteFrecuencia || 'ambos') === 'ambos' ? 'selected' : ''}>Domingos + Días 14 y 29</option>
              <option value="semanal" ${db.config.reporteFrecuencia === 'semanal' ? 'selected' : ''}>Solo Domingos (8 PM)</option>
              <option value="prequincena" ${db.config.reporteFrecuencia === 'prequincena' ? 'selected' : ''}>Solo Días 14 y 29 (pre-quincena)</option>
              <option value="off" ${db.config.reporteFrecuencia === 'off' ? 'selected' : ''}>Desactivado</option>
            </select>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Modo lector bancario Gmail</label>
            <select id="autoGmailMode" class="fp-input w-full px-2.5 py-2">
              <option value="inbox" ${!db.config.gmailAutoConfirm ? 'selected' : ''}>Bandeja "Por confirmar" (Seguro)</option>
              <option value="auto" ${db.config.gmailAutoConfirm ? 'selected' : ''}>Registrar directo en movimientos</option>
            </select>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Bancos/tiendas extra (opcional)</label>
            <div class="flex gap-1.5">
              <input id="autoExtra" type="text" value="${esc(db.config.gmailBancosExtra || '')}" placeholder="ej. liverpool, amazon" class="fp-input flex-1 px-2.5 py-2 min-w-0">
              <button type="submit" class="tap fp-btn-primary px-3 py-2 shrink-0">Guardar</button>
            </div>
          </div>
        </form>

        <div class="flex flex-wrap gap-2 pt-1">
          <button onclick="setupBackendTriggers()" class="tap fp-btn-pos px-3.5 py-2"><i class="fa-solid fa-play mr-1"></i>Activar Automático</button>
          <button onclick="scanGmailNow(3)" class="tap px-3.5 py-2 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-envelope-open-text mr-1"></i>Revisar Gmail ahora</button>
          <button onclick="sendTestEmailReport()" class="tap fp-btn-ghost px-3.5 py-2"><i class="fa-solid fa-paper-plane mr-1 text-pos"></i>Enviar reporte de prueba</button>
          <button onclick="removeBackendTriggers()" class="tap px-3 py-2 rounded-xl bg-neg-soft text-neg font-bold"><i class="fa-solid fa-pause mr-1"></i>Pausar</button>
        </div>

        <div id="autoDiagResult" class="hidden fp-soft p-2.5 text-[11px] font-semibold text-vio"></div>
      </div>

      <!-- Seguridad -->
      <div class="fp-card p-4 space-y-3">
        <h3 class="font-extrabold text-sm">Seguridad (Sesión de 30 días)</h3>
        <div class="flex gap-2">
          <input id="cfgPinNew" type="password" inputmode="numeric" maxlength="6" placeholder="PIN 6 dígitos (vacío para quitar)" class="fp-input flex-1 px-3 py-2">
          <button onclick="setupPinFromConfig()" class="tap fp-btn-primary px-4 py-2">${hasPin ? 'Actualizar' : 'Activar PIN'}</button>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button onclick="${hasBio ? 'disableBiometrics()' : 'setupBiometrics()'}" class="tap px-3 py-2 rounded-xl bg-pos-soft text-pos font-bold"><i class="fa-solid fa-fingerprint mr-1"></i>${hasBio ? 'Quitar Face ID' : 'Activar Face ID'}</button>
          <select onchange="db.config.autoLockMode=this.value;saveDB();resetIdleTimer();toast('Guardado')" class="fp-input px-2.5 py-2">
            <option value="off" ${(db.config.autoLockMode||'off') === 'off' ? 'selected' : ''}>Solo al cerrar sesión (Recomendado)</option>
            <option value="30" ${db.config.autoLockMode === '30' ? 'selected' : ''}>Tras 30 min sin uso</option>
            <option value="15" ${db.config.autoLockMode === '15' ? 'selected' : ''}>Tras 15 min sin uso</option>
            <option value="hide" ${db.config.autoLockMode === 'hide' ? 'selected' : ''}>Al salir de la app</option>
          </select>
        </div>
      </div>

      <!-- Respaldos y Categorías -->
      <div class="fp-card p-4 space-y-3">
        <h3 class="font-extrabold text-sm">Respaldos y Categorías</h3>
        <div class="flex flex-wrap gap-2">
          <button onclick="exportBackupJSON()" class="tap fp-btn-ghost px-3 py-2"><i class="fa-solid fa-download mr-1"></i>Respaldo JSON</button>
          <label for="restoreJsonInput" class="tap cursor-pointer fp-btn-ghost px-3 py-2 inline-flex items-center"><i class="fa-solid fa-upload mr-1 text-vio"></i>Restaurar JSON</label>
          <button onclick="confirmFactoryReset()" class="tap px-3 py-2 rounded-xl bg-neg-soft text-neg font-bold"><i class="fa-solid fa-rotate-left mr-1"></i>Reiniciar de 0</button>
        </div>
        <form onsubmit="event.preventDefault();addCustomCategory()" class="grid grid-cols-3 gap-2 pt-2 border-t border-fp">
          <input id="ccNom" type="text" placeholder="Nueva categoría" required class="fp-input px-2.5 py-1.5">
          <input id="ccSub" type="text" placeholder="Subcategorías (,)" class="fp-input px-2.5 py-1.5">
          <button type="submit" class="tap fp-btn-primary py-1.5">+ Categoría</button>
        </form>
      </div>
    </div>

    <div class="fp-card p-4 space-y-2 text-xs">
      <h3 class="font-extrabold text-sm">Historial de Modificaciones</h3>
      <div class="fp-divider max-h-44 overflow-y-auto">
        ${db.historialCambios.length ? db.historialCambios.slice(0, 12).map(h => `<div class="py-2 flex justify-between gap-2"><span><strong>${esc(h.accion)}:</strong> ${esc(h.detalle)}</span><span class="text-muted text-[10px] shrink-0">${esc(h.fechaHora)}</span></div>`).join('') : '<p class="text-muted py-3">Sin registros.</p>'}
      </div>
    </div>
  `;
}

// ==================== WIZARD 1: ENTREVISTA INICIAL (ONBOARDING 5 PASOS) ====================
function renderOnboardingWizardHtml(w) {
  const step = w.step;
  const pct = Math.round((step / 6) * 100);
  const header = `
    <div class="flex justify-between items-center mb-3">
      <div>
        <span class="text-[10px] uppercase font-extrabold text-vio tracking-wider">Asistente de Contador • Paso ${Math.min(step, 5)} de 5</span>
        <h3 class="text-base font-extrabold mt-0.5">${['', '¿Cómo son tus ingresos?', '¿Dónde está tu dinero hoy?', 'Tus pagos fijos y suscripciones', '¿Tienes deudas o MSI?', 'Tu objetivo principal', 'Tu Plan Listo'][step]}</h3>
      </div>
      <button onclick="closeWizardModal()" class="tap w-8 h-8 rounded-full fp-soft text-muted">✕</button>
    </div>
    <div class="w-full h-1.5 rounded-full fp-soft overflow-hidden mb-4"><div class="bg-vio h-1.5 rounded-full transition-all" style="width:${pct}%"></div></div>
  `;

  let body = '';
  if (step === 1) {
    body = `
      <div class="space-y-3 text-xs">
        <p class="text-muted">Con esto calculo tu presupuesto real y cuánto puedes gastar al día.</p>
        <div>
          <label class="text-[11px] font-bold block mb-1">Frecuencia de cobro</label>
          <div class="grid grid-cols-3 gap-2">
            ${[['quincenal', 'Quincenal'], ['mensual', 'Mensual'], ['semanal', 'Semanal']].map(([k, lb]) => `
              <button type="button" onclick="wizardState.data.frecuenciaPago='${k}';renderWizard()" class="tap py-2.5 rounded-xl font-bold border ${w.data.frecuenciaPago === k ? 'bg-vio-soft border-[#6366F1] text-vio' : 'fp-soft text-muted'}">${lb}</button>
            `).join('')}
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div><label class="text-[11px] font-bold block mb-1">Monto neto por pago ($)</label><input id="obMonto" type="number" step="0.01" value="${w.data.montoPago}" oninput="wizardState.data.montoPago=this.value" class="fp-input w-full px-3 py-2.5 font-black tabular-nums"></div>
          <div><label class="text-[11px] font-bold block mb-1">Día(s) de cobro</label><input id="obDias" type="text" value="${esc(w.data.fechasPago)}" oninput="wizardState.data.fechasPago=this.value" placeholder="15,30" class="fp-input w-full px-3 py-2.5"></div>
        </div>
      </div>
    `;
  } else if (step === 2) {
    body = `
      <div class="space-y-2.5 text-xs">
        <p class="text-muted">Activa las cuentas que usas hoy y escribe su saldo actual (puedes dejar $0 si prefieres).</p>
        ${w.data.cuentas.map((c, idx) => `
          <div class="fp-soft p-3 flex items-center justify-between gap-2">
            <label class="flex items-center gap-2 font-bold cursor-pointer">
              <input type="checkbox" ${c.checked ? 'checked' : ''} onchange="wizardState.data.cuentas[${idx}].checked=this.checked;renderWizard()" class="accent-[#6366F1]">
              <span>${esc(c.nombre)}</span>
            </label>
            <input type="number" step="0.01" value="${c.saldo}" ${c.checked ? '' : 'disabled'} oninput="wizardState.data.cuentas[${idx}].saldo=this.value" placeholder="$ 0" class="fp-input w-28 px-2.5 py-1.5 font-bold tabular-nums text-right ${c.checked ? '' : 'opacity-40'}">
          </div>
        `).join('')}
      </div>
    `;
  } else if (step === 3) {
    body = `
      <div class="space-y-2.5 text-xs">
        <p class="text-muted">Marca los gastos fijos o suscripciones que pagas al mes para apartarlos automáticamente.</p>
        <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
          ${w.data.recurrentes.map((r, idx) => `
            <div class="fp-soft p-2.5 flex items-center justify-between gap-2">
              <label class="flex items-center gap-2 font-bold cursor-pointer">
                <input type="checkbox" ${r.checked ? 'checked' : ''} onchange="wizardState.data.recurrentes[${idx}].checked=this.checked;renderWizard()" class="accent-[#10B981]">
                <span>${esc(r.nombre)}</span>
              </label>
              <input type="number" step="0.01" value="${r.monto}" ${r.checked ? '' : 'disabled'} oninput="wizardState.data.recurrentes[${idx}].monto=this.value" class="fp-input w-24 px-2 py-1 font-bold tabular-nums text-right ${r.checked ? '' : 'opacity-40'}">
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (step === 4) {
    body = `
      <div class="space-y-3 text-xs">
        <p class="text-muted">Opcional: agrega si pagas algún préstamo o compras a meses sin intereses (MSI).</p>
        <div class="grid grid-cols-3 gap-2">
          <input id="obDeudaNom" type="text" placeholder="Ej. Mercado Libre" class="fp-input col-span-3 sm:col-span-1 px-3 py-2">
          <input id="obDeudaSal" type="number" step="0.01" placeholder="$ Total pendiente" class="fp-input px-3 py-2">
          <input id="obDeudaMin" type="number" step="0.01" placeholder="$ Pago mensual" class="fp-input px-3 py-2">
        </div>
        <button type="button" onclick="addOnboardingDebt()" class="tap fp-btn-ghost w-full py-2 text-vio">+ Agregar deuda a la lista</button>
        <div class="fp-divider">
          ${w.data.deudas.length ? w.data.deudas.map((d, i) => `
            <div class="py-2 flex justify-between items-center">
              <span><strong>${esc(d.nombre)}</strong> • Pend: ${fmt(d.saldo)} • Pago/mes: ${fmt(d.pagoMinimo)}</span>
              <button type="button" onclick="wizardState.data.deudas.splice(${i},1);renderWizard()" class="text-neg font-bold">×</button>
            </div>
          `).join('') : '<p class="text-muted text-center py-2">Sin deudas agregadas (puedes saltar este paso).</p>'}
        </div>
      </div>
    `;
  } else if (step === 5) {
    const goals = [
      ['control', 'Llegar sobrado a la quincena', 'Controlar fugas y saber cuánto gastar al día.'],
      ['emergencia', 'Armar Fondo de Emergencia', 'Construir un colchón de 3 meses de tranquilidad.'],
      ['deudas', 'Salir de deudas más rápido', 'Priorizar liquidación con Avalancha o Bola de Nieve.'],
      ['meta', 'Ahorrar para un objetivo', 'Ej. auto, viaje, equipo o emprendimiento.']
    ];
    body = `
      <div class="space-y-2.5 text-xs">
        ${goals.map(([k, tit, sub]) => `
          <button type="button" onclick="wizardState.data.objetivoPrincipal='${k}';renderWizard()" class="tap w-full text-left p-3 rounded-xl border ${w.data.objetivoPrincipal === k ? 'bg-vio-soft border-[#6366F1]' : 'fp-soft'}">
            <strong class="block ${w.data.objetivoPrincipal === k ? 'text-vio' : ''}">${tit}</strong>
            <span class="text-[11px] text-muted">${sub}</span>
          </button>
        `).join('')}
        ${w.data.objetivoPrincipal === 'meta' ? `
          <div class="grid grid-cols-2 gap-2 pt-1">
            <input type="text" value="${esc(w.data.metaNombre)}" oninput="wizardState.data.metaNombre=this.value" placeholder="¿Para qué ahorras?" class="fp-input px-3 py-2">
            <input type="number" value="${w.data.metaMonto}" oninput="wizardState.data.metaMonto=this.value" placeholder="$ Meta total" class="fp-input px-3 py-2">
          </div>
        ` : ''}
      </div>
    `;
  } else {
    const plan = w.plan;
    body = `
      <div class="space-y-3 text-xs">
        ${w.loadingPlan ? '<p class="text-vio font-bold py-6 text-center"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Tu contador IA está armando tu plan personalizado...</p>' : `
          <div class="p-3.5 rounded-xl bg-vio-soft text-vio font-semibold leading-relaxed">${esc(plan.consejo)} ${plan.modelUsed ? '<span class="block text-[10px] opacity-75 mt-1">Generado con ' + esc(plan.modelUsed) + '</span>' : ''}</div>
          <div class="grid grid-cols-2 gap-2 tabular-nums">
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Ingreso Mensual</span><strong>${fmtCents(plan.ingresoMensualCents)}</strong></div>
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Ahorro Sugerido / Quincena</span><strong class="text-pos">${fmtCents(plan.ahorroQuincenalCents)}</strong></div>
          </div>
          <div class="fp-soft p-3 space-y-1.5">
            <span class="text-[10px] uppercase font-bold text-muted block">Presupuestos Mensuales Propuestos</span>
            ${(plan.presupuestos || []).map(p => `<div class="flex justify-between"><span>${esc(p.categoria)}</span><strong class="tabular-nums">${fmtCents(p.limiteCents)}</strong></div>`).join('')}
          </div>
          <p class="text-[11px] text-muted">Al confirmar se configurarán tus cuentas, pagos fijos, límites y primera meta (tus movimientos anteriores se conservan).</p>
        `}
      </div>
    `;
  }

  const footer = `
    <div class="flex justify-between items-center gap-2 mt-5 pt-3 border-t border-fp text-xs">
      ${step > 1 && !w.loadingPlan ? `<button type="button" onclick="wizardState.step--;renderWizard()" class="tap fp-btn-ghost px-4 py-2.5">Atrás</button>` : `<button type="button" onclick="skipOnboarding()" class="tap text-muted font-bold px-2 py-2">Omitir por ahora</button>`}
      ${step < 5 ? `<button type="button" onclick="wizardState.step++;renderWizard()" class="tap fp-btn-primary px-5 py-2.5">Siguiente →</button>`
        : step === 5 ? `<button type="button" onclick="generateOnboardingPlan()" class="tap fp-btn-primary px-5 py-2.5"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Armar mi plan</button>`
        : !w.loadingPlan ? `<button type="button" onclick="applyOnboardingPlan()" class="tap fp-btn-pos px-5 py-2.5">Aplicar y Empezar</button>` : ''}
    </div>
  `;
  return header + body + footer;
}

// ==================== WIZARD 2: RITUAL DE CIERRE DE QUINCENA (60 SEG) ====================
function renderRitualWizardHtml(w) {
  const step = w.step;
  const s = getFinancialSummary(db, 'quincenal');
  return `
    <div class="flex justify-between items-center mb-3">
      <div>
        <span class="text-[10px] uppercase font-extrabold text-pos tracking-wider">Ritual de Quincena • Paso ${step} de 3</span>
        <h3 class="text-base font-extrabold mt-0.5">${['', '1. Confirma tu depósito', '2. Cuadra tus cuentas en 10 seg', '3. Reparto y Cierre'][step]}</h3>
      </div>
      <button onclick="closeWizardModal()" class="tap w-8 h-8 rounded-full fp-soft text-muted">✕</button>
    </div>

    <div class="space-y-3 text-xs">
      ${step === 1 ? `
        <p class="text-muted">Registra lo que cayó de nómina hoy (o déjalo en 0 si solo quieres cuadrar cuentas).</p>
        <div class="grid grid-cols-2 gap-2.5">
          <div><label class="text-[10px] text-muted block mb-1">Monto depositado ($)</label><input type="number" step="0.01" value="${w.data.nomina}" oninput="wizardState.data.nomina=this.value" class="fp-input w-full px-3 py-2.5 font-black tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Cuenta destino</label><select onchange="wizardState.data.cuentaId=Number(this.value)" class="fp-input w-full px-2.5 py-2.5">${db.cuentas.filter(c => c.tipo !== 'credito').map(c => `<option value="${c.id}" ${w.data.cuentaId === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
        </div>
      ` : step === 2 ? `
        <p class="text-muted">Abre tu app bancaria y pon cuánto tienes realmente hoy. Si hay diferencia por gastos olvidados, se cuadra sola.</p>
        ${w.data.saldos.map((x, idx) => `
          <div class="fp-soft p-3 flex justify-between items-center gap-2">
            <div><strong class="block">${esc(x.nombre)}</strong><span class="text-[10px] text-muted">En app: ${fmtCents(x.actualCents)}</span></div>
            <input type="number" step="0.01" value="${x.nuevo}" oninput="wizardState.data.saldos[${idx}].nuevo=this.value" class="fp-input w-32 px-2.5 py-1.5 font-bold tabular-nums text-right">
          </div>
        `).join('')}
      ` : `
        <p class="text-muted">Aparta automáticamente tu ahorro de esta quincena (asignación interna, no se cuenta como gasto).</p>
        <div class="fp-soft p-3.5 space-y-2.5">
          <div class="flex justify-between items-center">
            <label class="font-bold">Aportar a Ahorro ($):</label>
            <input type="number" step="0.01" value="${w.data.ahorro}" oninput="wizardState.data.ahorro=this.value" class="fp-input w-32 px-2.5 py-1.5 font-black tabular-nums text-right">
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Destino del ahorro</label>
            <select onchange="wizardState.data.ahorroDestino=this.value" class="fp-input w-full px-2.5 py-2">
              <option value="emergencia" ${w.data.ahorroDestino === 'emergencia' ? 'selected' : ''}>Fondo de Emergencia</option>
              ${db.metas.map(g => `<option value="meta_${g.id}" ${w.data.ahorroDestino === 'meta_' + g.id ? 'selected' : ''}>Meta: ${esc(g.nombre)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="p-3 rounded-xl bg-pos-soft text-[11px]">
          <strong>Resumen quincena actual:</strong> Ingresos ${fmtCents(s.ingresosPeriodoCents)} • Gastos ${fmtCents(s.gastosPeriodoCents)} • Pagos pendientes: ${fmtCents(s.recurrentesPendientesCents)}.
        </div>
      `}
    </div>

    <div class="flex justify-between items-center gap-2 mt-5 pt-3 border-t border-fp text-xs">
      ${step > 1 ? `<button type="button" onclick="wizardState.step--;renderWizard()" class="tap fp-btn-ghost px-4 py-2.5">Atrás</button>` : '<span></span>'}
      ${step < 3 ? `<button type="button" onclick="wizardState.step++;renderWizard()" class="tap fp-btn-primary px-5 py-2.5">Siguiente →</button>`
        : `<button type="button" onclick="finishRitualQuincena()" class="tap fp-btn-pos px-5 py-2.5">Completar Ritual</button>`}
    </div>
  `;
}
