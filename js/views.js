// ==================== FINANZAS PRO 4.0 — VISTAS E INTERFAZ ====================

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

// ==================== 1. INICIO ====================
function renderInicio() {
  const s = getFinancialSummary(db, ui.periodMode);
  const ultimos = db.movimientos.slice(0, 6);
  const proximos = getCalendarEvents(db).filter(e => !e.realizado).slice(0, 4);
  const topMetas = db.metas.slice(0, 3);
  const isNegDisp = s.dineroDisponibleCents < 0;

  const importCard = ui.importedPreview ? renderImportedBatchCard() : '';

  const alertasHtml = s.alertas.length ? `
    <div class="fp-card p-3.5 space-y-2 border-l-4" style="border-left-color: var(--amber);">
      <div class="flex items-center justify-between text-xs">
        <span class="font-extrabold text-warn"><i class="fa-solid fa-bell mr-1.5"></i>Alertas Financieras (${s.alertas.length})</span>
      </div>
      <div class="space-y-1.5 text-xs">
        ${s.alertas.slice(0, 4).map(a => `
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full shrink-0 ${a.nivel === 'critica' ? 'bg-neg' : a.nivel === 'aviso' ? 'bg-warn' : 'bg-vio'}"></span>
            <span>${esc(a.texto)}</span>
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  return `
    <!-- BARRA DE CAPTURA EN 1 LÍNEA + FAVORITOS -->
    <div class="space-y-2">
      <form onsubmit="event.preventDefault();submitQuickLine()" class="fp-card p-2 flex items-center gap-2">
        <input id="quickLineInput" type="text" autocomplete="off"
          placeholder='Captura rápida: "80 comida efectivo", "150 gasolina", "+8000 quincena"...'
          class="flex-1 bg-transparent border-0 px-2.5 py-2 focus:outline-none text-sm" style="color: var(--text-main);">
        <button type="button" onclick="toggleVoiceInput()" class="tap w-9 h-9 rounded-xl fp-soft ${ui.isListening ? 'bg-neg text-white mic-pulse' : 'text-muted'} flex items-center justify-center shrink-0" title="Dictar por voz">
          <i class="fa-solid fa-microphone"></i>
        </button>
        <button type="button" onclick="openMovModal('gasto')" class="tap px-3 h-9 rounded-xl fp-soft text-vio font-bold text-xs shrink-0" title="Formulario visual">
          <i class="fa-solid fa-sliders"></i>
        </button>
        <button type="submit" class="tap fp-btn-primary px-4 h-9 text-xs shrink-0">Guardar</button>
      </form>

      ${db.favoritos.length ? `
        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 text-xs">
          <span class="text-[10px] font-bold uppercase text-muted shrink-0 mr-1">Favoritos:</span>
          ${db.favoritos.map(f => `
            <button onclick="runFavorite(${f.id})" class="tap shrink-0 px-3 py-1.5 rounded-full fp-card text-xs font-bold flex items-center gap-1.5 hover:border-vio">
              <i class="fa-solid ${getCatIcon(f.categoria)} text-vio text-[11px]"></i>
              <span>${esc(f.nombre)}</span>
              <span class="${f.tipo === 'ingreso' ? 'text-pos' : 'text-neg'}">${fmtCents(f.montoCents, false)}</span>
            </button>
          `).join('')}
        </div>
      ` : ''}
    </div>

    ${importCard}
    ${alertasHtml}

    <!-- TARJETA PRINCIPAL DE CONTROL -->
    <div class="fp-card p-5 space-y-4">
      <div class="flex flex-wrap justify-between items-start gap-3">
        <div>
          <div class="flex items-center gap-2">
            <span class="text-[11px] uppercase font-bold text-muted">Dinero Disponible Real</span>
            <div class="inline-flex rounded-lg fp-soft p-0.5 text-[10px]">
              <button onclick="setPeriodMode('quincenal')" class="px-2 py-0.5 rounded-md font-bold ${ui.periodMode === 'quincenal' ? 'bg-vio text-white' : 'text-muted'}">Quincena</button>
              <button onclick="setPeriodMode('mensual')" class="px-2 py-0.5 rounded-md font-bold ${ui.periodMode === 'mensual' ? 'bg-vio text-white' : 'text-muted'}">Mes</button>
            </div>
          </div>
          <p class="text-3xl sm:text-4xl font-black mt-1 ${isNegDisp ? 'text-neg' : ''}">${fmtCents(s.dineroDisponibleCents)}</p>
          <p class="text-xs text-muted mt-1">
            Puedes gastar <strong class="text-pos">${fmtCents(s.gastoDiarioPermitidoCents)}/día</strong> por ${s.diasHastaPago} día(s) hasta tu próximo pago (${s.proxPagoTexto})
          </p>
        </div>
        <div class="flex flex-wrap gap-2 text-xs">
          <button onclick="cobrarQuincenaRapido()" class="tap fp-btn-pos px-3.5 py-2 flex items-center gap-1.5">
            <i class="fa-solid fa-money-bill-wave"></i><span>Cobrar ${db.config.frecuenciaPago === 'mensual' ? 'Mes' : 'Quincena'}</span>
          </button>
          <button onclick="openMovModal('gasto')" class="tap fp-btn-primary px-3.5 py-2 flex items-center gap-1.5">
            <i class="fa-solid fa-plus"></i><span>Registrar</span>
          </button>
        </div>
      </div>

      <!-- 4 KPIs DEL PERIODO -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-fp text-xs">
        <div class="fp-soft p-3">
          <span class="text-[10px] uppercase font-bold text-muted block">Ingresos (${s.mode === 'quincenal' ? 'Quincena' : 'Mes'})</span>
          <strong class="text-base font-black text-pos">${fmtCents(s.ingresosPeriodoCents)}</strong>
        </div>
        <div class="fp-soft p-3">
          <span class="text-[10px] uppercase font-bold text-muted block">Gastos (${s.mode === 'quincenal' ? 'Quincena' : 'Mes'})</span>
          <strong class="text-base font-black text-neg">${fmtCents(s.gastosPeriodoCents)}</strong>
        </div>
        <div onclick="navigate('ahorro')" class="fp-soft p-3 cursor-pointer tap">
          <span class="text-[10px] uppercase font-bold text-muted block">Ahorro Acumulado</span>
          <strong class="text-base font-black text-vio">${fmtCents(s.ahorroAcumuladoCents)}</strong>
        </div>
        <div onclick="navigate('presupuesto')" class="fp-soft p-3 cursor-pointer tap">
          <span class="text-[10px] uppercase font-bold text-muted block">Presupuesto Restante</span>
          <strong class="text-base font-black ${s.presupuestoRestanteCents < 0 ? 'text-neg' : 'text-pos'}">${fmtCents(s.presupuestoRestanteCents)}</strong>
        </div>
      </div>
    </div>

    <!-- BLOQUE DE 3 PANELES: PRÓXIMOS PAGOS, METAS, RECIENTES -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
      <!-- Próximos pagos -->
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold uppercase text-[11px] text-muted">Próximos Pagos</h3>
          <button onclick="ui.movTab='calendario';navigate('movimientos')" class="text-vio font-bold">Calendario</button>
        </div>
        <div class="divide-y border-fp">
          ${proximos.length ? proximos.map(ev => `
            <div class="py-2.5 flex justify-between items-center gap-2">
              <div class="min-w-0">
                <p class="font-bold truncate">${esc(ev.titulo)}</p>
                <span class="text-[10px] text-muted">${esc(ev.fecha)} • ${ev.tipo}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <strong>${fmtCents(ev.montoCents)}</strong>
                ${ev.id.startsWith('rec_') ? `<button onclick="payRecurring(${ev.refId})" class="tap px-2 py-1 rounded-lg bg-vio-soft text-vio font-bold text-[10px]">Pagar</button>` : ''}
              </div>
            </div>
          `).join('') : '<p class="text-muted py-4 text-center">Sin pagos próximos pendientes.</p>'}
        </div>
      </div>

      <!-- Objetivos de ahorro -->
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold uppercase text-[11px] text-muted">Objetivos de Ahorro</h3>
          <button onclick="navigate('ahorro')" class="text-vio font-bold">Ver metas</button>
        </div>
        <div class="space-y-3">
          ${topMetas.length ? topMetas.map(g => {
            const gm = getGoalMetrics(g);
            return `
              <div class="space-y-1">
                <div class="flex justify-between">
                  <strong class="truncate">${esc(g.nombre)}</strong>
                  <span class="text-pos font-bold">${gm.pct}%</span>
                </div>
                <div class="w-full h-2 rounded-full fp-soft overflow-hidden">
                  <div class="bg-pos h-2 rounded-full" style="width:${gm.pct}%"></div>
                </div>
                <div class="flex justify-between text-[10px] text-muted">
                  <span>${fmtCents(g.acumuladoCents)} / ${fmtCents(g.objetivoCents)}</span>
                  <span>${g.fechaLimite ? 'Límite: ' + g.fechaLimite : ''}</span>
                </div>
              </div>
            `;
          }).join('') : `
            <div class="py-4 text-center space-y-2">
              <p class="text-muted">Aún no tienes metas creadas.</p>
              <button onclick="navigate('ahorro')" class="tap px-3 py-1.5 rounded-lg bg-vio-soft text-vio font-bold">+ Crear meta</button>
            </div>
          `}
        </div>
      </div>

      <!-- Movimientos recientes -->
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold uppercase text-[11px] text-muted">Movimientos Recientes</h3>
          <button onclick="ui.movTab='historial';navigate('movimientos')" class="text-vio font-bold">Ver todos</button>
        </div>
        <div class="divide-y border-fp">
          ${ultimos.length ? ultimos.map(m => renderCompactMovRow(m)).join('') : '<p class="text-muted py-4 text-center">Sin movimientos aún.</p>'}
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
      <strong class="${col} shrink-0">${sign}${fmtCents(m.montoCents)}</strong>
    </div>
  `;
}

function renderImportedBatchCard() {
  const p = ui.importedPreview;
  return `
    <div class="fp-card p-4 space-y-3 text-xs border-l-4" style="border-left-color: var(--green);">
      <div class="flex justify-between items-center">
        <span class="font-extrabold text-pos"><i class="fa-solid fa-camera mr-1.5"></i>Movimientos Escaneados</span>
        <button onclick="ui.importedPreview=null;render()" class="text-muted">✕</button>
      </div>
      ${p.loading ? '<p class="text-vio font-bold py-3 text-center"><i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Analizando imagen con Gemini Vision...</p>' : ''}
      ${p.error ? `<p class="text-neg">${esc(p.error)}</p>` : ''}
      ${!p.loading && p.items.length ? `
        <div class="flex items-center justify-between gap-2">
          <span class="text-muted">Cuenta:</span>
          <select id="impAcctSel" class="fp-input px-2.5 py-1.5 text-xs">
            ${db.cuentas.map(c => `<option value="${c.id}" ${c.id === Number(p.accountId) ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}
          </select>
        </div>
        <div class="divide-y border-fp max-h-60 overflow-y-auto">
          ${p.items.map(it => `
            <label class="py-2 flex justify-between items-center gap-2 cursor-pointer ${it.checked ? '' : 'opacity-45'}">
              <div class="flex items-center gap-2 min-w-0">
                <input type="checkbox" ${it.checked ? 'checked' : ''} onchange="toggleImportRow(${it.idx})" class="accent-[#10B981]">
                <div class="truncate">
                  <p class="font-bold truncate">${esc(it.descripcion)} ${it.dup ? '<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[10px]">Posible duplicado</span>' : ''}</p>
                  <span class="text-[10px] text-muted">${esc(it.fecha)} • ${esc(it.categoria)}</span>
                </div>
              </div>
              <strong class="${it.tipo === 'ingreso' ? 'text-pos' : 'text-neg'} shrink-0">${it.tipo === 'ingreso' ? '+' : '-'}${fmtCents(it.montoCents)}</strong>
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
          <div class="text-[11px] text-muted">
            ${filtered.length} movs • <strong class="text-pos">+${fmtCents(sumIn)}</strong> / <strong class="text-neg">-${fmtCents(sumOut)}</strong>
          </div>
        </div>

        ${ui.fDatePreset === 'custom' ? `
          <div class="grid grid-cols-2 gap-2">
            <input type="date" value="${esc(ui.fDateFrom)}" onchange="ui.fDateFrom=this.value;render()" class="fp-input px-3 py-1.5">
            <input type="date" value="${esc(ui.fDateTo)}" onchange="ui.fDateTo=this.value;render()" class="fp-input px-3 py-1.5">
          </div>
        ` : ''}

        <div id="movListBox" class="divide-y border-fp">
          ${renderDetailedMovRows(filtered)}
        </div>
      </div>
    `;
  } else if (ui.movTab === 'recurrentes') {
    const mes = mesActualStr();
    const totalMensual = getAnalytics(db).recMensualCents;
    body = `
      <form onsubmit="event.preventDefault();addRecurringInline()" class="fp-card p-4 space-y-2.5 text-xs">
        <div class="flex justify-between items-center">
          <span class="font-extrabold text-sm">Nuevo Gasto o Ingreso Recurrente</span>
          <span class="text-vio font-bold">Total mensual aprox: ${fmtCents(totalMensual)}</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <input id="rcNom" type="text" placeholder="Ej. Internet, Spotify, PS Plus" required class="fp-input sm:col-span-2 px-3 py-2">
          <input id="rcMon" type="number" step="0.01" placeholder="$ Importe" required class="fp-input px-3 py-2 font-bold">
          <select id="rcFreq" class="fp-input px-2 py-2">
            <option value="mensual">Mensual</option><option value="quincenal">Quincenal</option>
            <option value="semanal">Semanal</option><option value="anual">Anual</option>
          </select>
          <select id="rcCat" class="fp-input px-2 py-2">${db.categorias.map(c => `<option value="${esc(c.nombre)}" ${c.nombre === 'Suscripciones' ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>
          <input id="rcFec" type="date" value="${nextDateForDay(15)}" class="fp-input px-2.5 py-2">
        </div>
        <div class="flex flex-wrap justify-between items-center gap-2">
          <select id="rcCta" class="fp-input px-2.5 py-1.5">${db.cuentas.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>
          <button type="submit" class="tap fp-btn-primary px-4 py-2">+ Programar Recurrente</button>
        </div>
      </form>

      <div class="fp-card p-4 space-y-2 text-xs">
        <p class="text-[11px] text-muted">Los pagos <strong>Programados</strong> no afectan tu saldo hasta que confirmes el pago real.</p>
        <div class="divide-y border-fp">
          ${db.recurrentes.length ? db.recurrentes.map(r => {
            const realizado = r.ultimoPagoMes === mes;
            return `
              <div class="py-3 flex flex-wrap justify-between items-center gap-2 ${r.activo ? '' : 'opacity-50'}">
                <div>
                  <div class="flex items-center gap-2">
                    <strong class="text-sm">${esc(r.nombre)}</strong>
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${realizado ? 'bg-pos-soft text-pos' : 'bg-vio-soft text-vio'}">${realizado ? 'Realizado este mes' : 'Programado'}</span>
                  </div>
                  <span class="text-[10px] text-muted">${esc(r.frecuencia)} • ${esc(r.categoria)} • ${esc(getAccountName(r.cuentaId))} • Próx: ${esc(r.proximaFecha)}</span>
                </div>
                <div class="flex items-center gap-2">
                  <strong class="text-sm">${fmtCents(r.montoCents)}</strong>
                  <button onclick="payRecurring(${r.id})" class="tap px-3 py-1.5 rounded-lg ${realizado ? 'fp-soft text-pos' : 'fp-btn-pos'} text-xs font-bold">${realizado ? 'Registrar otro' : 'Registrar pago real'}</button>
                  <button onclick="toggleRecurring(${r.id})" class="tap px-2 py-1.5 rounded-lg fp-soft text-muted font-bold">${r.activo ? 'Pausar' : 'Activar'}</button>
                  <button onclick="deleteRecurring(${r.id})" class="tap text-muted hover:text-neg px-1"><i class="fa-solid fa-trash"></i></button>
                </div>
              </div>
            `;
          }).join('') : '<p class="text-muted text-center py-6">Sin pagos recurrentes configurados.</p>'}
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
    const isIn = m.tipo === 'ingreso';
    const isOut = m.tipo === 'gasto' || m.tipo === 'pago_deuda';
    const col = isIn ? 'text-pos' : isOut ? 'text-neg' : 'text-vio';
    const sign = isIn ? '+' : isOut ? '-' : '⇄ ';
    const destTxt = m.cuentaDestinoId ? ` → ${esc(getAccountName(m.cuentaDestinoId))}` : '';
    const isOpen = ui.detailMovId === m.id;
    return `
      <div class="py-3 space-y-2">
        <div class="flex justify-between items-center gap-2">
          <div onclick="ui.detailMovId=(ui.detailMovId===${m.id}?null:${m.id});render()" class="flex items-center gap-3 min-w-0 cursor-pointer flex-1">
            <div class="w-9 h-9 rounded-xl fp-soft flex items-center justify-center text-muted shrink-0">
              <i class="fa-solid ${getCatIcon(m.categoria)}"></i>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <strong class="truncate">${esc(m.descripcion)}</strong>
                <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${b.cls}">${b.lb}</span>
              </div>
              <p class="text-[11px] text-muted truncate">${esc(m.fecha)} • ${esc(m.categoria)}${m.subcategoria ? ' / ' + esc(m.subcategoria) : ''} • ${esc(getAccountName(m.cuentaId))}${destTxt}</p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <strong class="${col} text-sm">${sign}${fmtCents(m.montoCents)}</strong>
            <button onclick="openMovModal('${m.tipo}', ${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-vio" title="Editar"><i class="fa-solid fa-pen text-[11px]"></i></button>
            <button onclick="duplicateMovement(${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-pos" title="Duplicar"><i class="fa-regular fa-copy text-[11px]"></i></button>
            <button onclick="confirmDeleteMovement(${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-neg" title="Eliminar"><i class="fa-solid fa-trash text-[11px]"></i></button>
          </div>
        </div>
        ${isOpen ? `
          <div class="fp-soft p-3 text-[11px] flex flex-wrap justify-between gap-2 text-muted">
            <span><strong>ID:</strong> #${m.id}</span>
            <span><strong>Cuenta:</strong> ${esc(getAccountName(m.cuentaId))}${destTxt}</span>
            <span><strong>Nota:</strong> ${esc(m.nota || 'Sin notas')}</span>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function renderCalendarioTab() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const firstDow = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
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
    const evs = byDay[d] || [];
    const isToday = d === now.getDate();
    cells += `
      <div class="p-1.5 rounded-xl fp-soft min-h-[54px] flex flex-col justify-between ${isToday ? 'ring-2 ring-[#6366F1]' : ''}">
        <span class="text-[11px] font-bold ${isToday ? 'text-vio' : 'text-muted'}">${d}</span>
        <div class="flex flex-wrap gap-0.5">
          ${evs.slice(0, 3).map(e => `<span class="w-2 h-2 rounded-full ${e.tipo === 'nomina' ? 'bg-pos' : e.tipo === 'deuda' || e.tipo === 'tarjeta' ? 'bg-neg' : 'bg-vio'}" title="${esc(e.titulo)}"></span>`).join('')}
        </div>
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
        <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-muted">
          <span>Dom</span><span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span>
        </div>
        <div class="grid grid-cols-7 gap-1">${cells}</div>
      </div>

      <div class="space-y-4">
        <form onsubmit="event.preventDefault();addCalendarEvent()" class="fp-card p-4 space-y-2">
          <h4 class="font-extrabold text-sm">Programar Recordatorio / Aportación</h4>
          <div class="grid grid-cols-2 gap-2">
            <input id="evTit" type="text" placeholder="Concepto (ej. Ahorro, Colegiatura)" required class="fp-input col-span-2 px-3 py-2">
            <input id="evFec" type="date" value="${hoy()}" required class="fp-input px-2.5 py-2">
            <input id="evMon" type="number" step="0.01" placeholder="$ Importe" class="fp-input px-3 py-2">
          </div>
          <div class="flex justify-between items-center gap-2">
            <select id="evTip" class="fp-input px-2.5 py-1.5">
              <option value="programado">Gasto programado</option>
              <option value="ahorro">Aportación ahorro</option>
              <option value="servicio">Pago de servicio</option>
            </select>
            <button type="submit" class="tap fp-btn-primary px-4 py-2">+ Agendar</button>
          </div>
        </form>

        <div class="fp-card p-4 space-y-2">
          <h4 class="font-extrabold uppercase text-[11px] text-muted">Agenda del Mes</h4>
          <div class="divide-y border-fp max-h-72 overflow-y-auto">
            ${events.length ? events.map(e => `
              <div class="py-2.5 flex justify-between items-center gap-2">
                <div>
                  <p class="font-bold">${esc(e.titulo)}</p>
                  <span class="text-[10px] text-muted">${esc(e.fecha)} • ${esc(e.tipo)}</span>
                </div>
                <div class="flex items-center gap-2">
                  <strong>${fmtCents(e.montoCents)}</strong>
                  ${e.id.startsWith('cal_') ? `<button onclick="deleteCalendarEvent(${e.refId})" class="text-muted hover:text-neg">×</button>` : ''}
                </div>
              </div>
            `).join('') : '<p class="text-muted text-center py-4">Sin eventos agendados.</p>'}
          </div>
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
        <form onsubmit="event.preventDefault();saveBudgetPlanConfig()" class="fp-card p-4 space-y-3">
          <div class="flex justify-between items-center">
            <h3 class="font-extrabold text-sm">Configuración de Ingresos y Periodo</h3>
            <div class="inline-flex rounded-lg fp-soft p-0.5 text-[11px]">
              <button type="button" onclick="setPeriodMode('quincenal')" class="px-2.5 py-1 rounded-md font-bold ${ui.periodMode === 'quincenal' ? 'bg-vio text-white' : 'text-muted'}">Quincenal</button>
              <button type="button" onclick="setPeriodMode('mensual')" class="px-2.5 py-1 rounded-md font-bold ${ui.periodMode === 'mensual' ? 'bg-vio text-white' : 'text-muted'}">Mensual</button>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="text-[10px] text-muted block mb-1">Ingreso Quincenal (${getCurrencyCode()})</label>
              <input id="bpIngQ" type="number" step="0.01" value="${fromCents(db.config.ingresoQuincenalCents)}" oninput="document.getElementById('bpIngM').value=(parseFloat(this.value||0)*2).toFixed(2)" class="fp-input w-full px-3 py-2 font-bold">
            </div>
            <div>
              <label class="text-[10px] text-muted block mb-1">Ingreso Mensual (${getCurrencyCode()})</label>
              <input id="bpIngM" type="number" step="0.01" value="${fromCents(db.config.ingresoMensualCents)}" class="fp-input w-full px-3 py-2 font-bold">
            </div>
            <div>
              <label class="text-[10px] text-muted block mb-1">Días de pago (ej. 15,30)</label>
              <input id="bpDias" type="text" value="${esc(db.config.fechasPago)}" class="fp-input w-full px-3 py-2">
            </div>
            <div>
              <label class="text-[10px] text-muted block mb-1">Ahorro meta por quincena</label>
              <input id="bpAho" type="number" step="0.01" value="${fromCents(db.config.ahorroObjetivoCents)}" class="fp-input w-full px-3 py-2">
            </div>
            <div>
              <label class="text-[10px] text-muted block mb-1">Alerta al alcanzar (%)</label>
              <input id="bpAlertPct" type="number" min="50" max="100" value="${db.config.alertaPresupuestoPct}" class="fp-input w-full px-3 py-2">
            </div>
            <div>
              <label class="text-[10px] text-muted block mb-1">Cuenta principal de nómina</label>
              <select id="bpCta" class="fp-input w-full px-2.5 py-2">${db.cuentas.filter(c => c.tipo !== 'credito').map(c => `<option value="${c.id}" ${Number(db.config.cuentaPrincipalId) === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>
            </div>
          </div>
          <button type="submit" class="tap fp-btn-primary w-full py-2.5">Guardar Plan</button>
        </form>

        <div class="fp-card p-4 space-y-3">
          <h3 class="font-extrabold text-sm">Distribución (${s.range.label})</h3>
          <div class="grid grid-cols-2 gap-2.5">
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Gastos Fijos Plan</span><strong class="text-sm">${fmtCents(fijosCents)}</strong></div>
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Gastos Variables Plan</span><strong class="text-sm">${fmtCents(varsCents)}</strong></div>
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Destinado a Ahorro</span><strong class="text-sm text-vio">${fmtCents(ahorroPlan)}</strong></div>
            <div class="fp-soft p-3"><span class="text-[10px] text-muted block">Dinero Libre Plan</span><strong class="text-sm ${librePlan < 0 ? 'text-neg' : 'text-pos'}">${fmtCents(librePlan)}</strong></div>
          </div>
          <div class="p-3 rounded-xl bg-pos-soft space-y-1">
            <div class="flex justify-between"><span>Gastado real en este periodo:</span><strong class="text-neg">${fmtCents(s.gastosPeriodoCents)}</strong></div>
            <div class="flex justify-between"><span>Presupuesto disponible:</span><strong class="text-pos">${fmtCents(s.presupuestoRestanteCents)}</strong></div>
            <div class="flex justify-between"><span>Disponible por día (${s.diasHastaPago} días al pago):</span><strong>${fmtCents(s.gastoDiarioPermitidoCents)}/día</strong></div>
          </div>
          <p class="text-[11px] text-muted">Regla contable: el dinero asignado a presupuesto se compara contra gastos reales; las transferencias, pagos de tarjeta y apartados de ahorro no se cuentan como gasto.</p>
        </div>
      </div>
    `;
  } else if (ui.presTab === 'categorias') {
    body = `
      <form onsubmit="event.preventDefault();addOrUpdateBudget()" class="fp-card p-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <select id="bCat" class="fp-input px-2.5 py-2">${db.categorias.filter(c => c.tipo !== 'ingreso').map(c => `<option value="${esc(c.nombre)}">${esc(c.nombre)}</option>`).join('')}</select>
        <input id="bLim" type="number" step="0.01" placeholder="$ Límite MENSUAL" required class="fp-input px-3 py-2 font-bold">
        <select id="bTip" class="fp-input px-2.5 py-2"><option value="variable">Gasto variable</option><option value="fijo">Gasto fijo</option></select>
        <button type="submit" class="tap fp-btn-primary py-2">+ Fijar Límite</button>
      </form>

      <div class="fp-card p-4 space-y-3 text-xs">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold text-sm">Presupuesto vs. Gasto Real (${ui.periodMode === 'quincenal' ? 'Quincenal = 50% del mes' : 'Mensual'})</h3>
          <span class="text-muted">Alerta al ${db.config.alertaPresupuestoPct}%</span>
        </div>
        <div class="space-y-3">
          ${s.presupuestoItems.length ? s.presupuestoItems.map(p => {
            const barW = Math.min(100, p.pct);
            const barCol = p.pct >= 100 ? 'bg-neg' : p.pct >= db.config.alertaPresupuestoPct ? 'bg-warn' : 'bg-pos';
            return `
              <div class="space-y-1.5">
                <div class="flex justify-between items-center">
                  <div class="flex items-center gap-2">
                    <i class="fa-solid ${getCatIcon(p.categoria)} text-vio"></i>
                    <strong>${esc(p.categoria)}</strong>
                    <span class="text-[10px] px-1.5 py-0.5 rounded fp-soft text-muted">${p.tipoGasto}</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span><strong>${fmtCents(p.gastadoCents)}</strong> / ${fmtCents(p.limitePeriodoCents)} (${p.pct}%)</span>
                    <button onclick="deleteBudget(${p.id})" class="text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button>
                  </div>
                </div>
                <div class="w-full h-2.5 rounded-full fp-soft overflow-hidden">
                  <div class="${barCol} h-2.5 rounded-full" style="width:${barW}%"></div>
                </div>
              </div>
            `;
          }).join('') : '<p class="text-muted text-center py-5">Aún no defines límites por categoría.</p>'}
        </div>
      </div>
    `;
  } else if (ui.presTab === 'cuentas') {
    body = renderCuentasTab(s);
  } else {
    body = renderDeudasTab();
  }

  return `
    <div class="flex flex-wrap gap-1.5">
      <button onclick="ui.presTab='plan';render()" class="fp-pill tap ${ui.presTab === 'plan' ? 'active' : ''}">Plan Quincenal/Mensual</button>
      <button onclick="ui.presTab='categorias';render()" class="fp-pill tap ${ui.presTab === 'categorias' ? 'active' : ''}">Por Categoría</button>
      <button onclick="ui.presTab='cuentas';render()" class="fp-pill tap ${ui.presTab === 'cuentas' ? 'active' : ''}">Cuentas y Patrimonio</button>
      <button onclick="ui.presTab='deudas';render()" class="fp-pill tap ${ui.presTab === 'deudas' ? 'active' : ''}">Deudas (${db.deudas.filter(d => d.saldoPendienteCents > 0).length})</button>
    </div>
    ${body}
  `;
}

function renderCuentasTab(s) {
  return `
    <div class="grid grid-cols-3 gap-2.5 text-xs">
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Activos Propios</span><strong class="text-lg font-black text-pos">${fmtCents(s.activosCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Pasivos (TC + Deudas)</span><strong class="text-lg font-black text-neg">${fmtCents(s.pasivosTotalesCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Patrimonio Neto</span><strong class="text-lg font-black ${s.patrimonioNetoCents < 0 ? 'text-neg' : 'text-vio'}">${fmtCents(s.patrimonioNetoCents)}</strong></div>
    </div>

    <form onsubmit="event.preventDefault();addAccountForm()" class="fp-card p-4 space-y-2.5 text-xs">
      <h4 class="font-extrabold text-sm">Agregar Cuenta o Tarjeta</h4>
      <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <input id="acNom" type="text" placeholder="Ej. Nu, BBVA, Efectivo" required class="fp-input px-3 py-2">
        <select id="acTip" onchange="document.getElementById('acCredExtra').classList.toggle('hidden', this.value!=='credito')" class="fp-input px-2.5 py-2">
          ${Object.entries(ACCOUNT_TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
        </select>
        <input id="acSal" type="number" step="0.01" placeholder="$ Saldo inicial" required class="fp-input px-3 py-2">
        <div id="acCredExtra" class="hidden"><input id="acLim" type="number" step="0.01" placeholder="$ Límite crédito" class="fp-input w-full px-3 py-2"></div>
        <button type="submit" class="tap fp-btn-primary py-2">+ Crear</button>
      </div>
    </form>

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
                <p class="text-2xl font-black mt-1 ${isTC && c.saldoCents > 0 ? 'text-neg' : ''}">${fmtCents(c.saldoCents)}</p>
                ${isTC ? `<p class="text-[10px] text-muted mt-0.5">Deuda usada • Crédito disp.: ${fmtCents(dispTC)} (no es dinero propio)</p>` : `<p class="text-[10px] text-muted mt-0.5">Saldo inicial: ${fmtCents(c.saldoInicialCents)}</p>`}
              </div>
              <div class="flex gap-1">
                <button onclick="ui.cuadreAcctId=(ui.cuadreAcctId===${c.id}?null:${c.id});render()" class="tap px-2.5 py-1.5 rounded-lg bg-pos-soft text-pos font-bold">Cuadrar</button>
                <button onclick="ui.fAcct='${c.id}';ui.movTab='historial';navigate('movimientos')" class="tap px-2.5 py-1.5 rounded-lg fp-soft text-muted font-bold" title="Ver movimientos">Movs</button>
                ${db.cuentas.length > 1 ? `<button onclick="confirmDeleteAccount(${c.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-neg">×</button>` : ''}
              </div>
            </div>
            ${ui.cuadreAcctId === c.id ? `
              <form onsubmit="event.preventDefault();adjustAccountBalance(${c.id})" class="pt-2.5 border-t border-fp flex gap-2">
                <input id="cuadreVal-${c.id}" type="number" step="0.01" value="${fromCents(c.saldoCents)}" required class="fp-input flex-1 px-3 py-1.5 font-bold" placeholder="Saldo real actual">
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
    <form onsubmit="event.preventDefault();addDebtForm()" class="fp-card p-4 space-y-2.5 text-xs">
      <h4 class="font-extrabold text-sm">Registrar Nueva Deuda / MSI</h4>
      <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
        <input id="dNom" type="text" placeholder="Nombre (ej. Préstamo, MSI)" required class="fp-input sm:col-span-2 px-3 py-2">
        <select id="dTip" class="fp-input px-2 py-2">${Object.entries(DEBT_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        <input id="dOri" type="number" step="0.01" placeholder="$ Monto total" required class="fp-input px-3 py-2">
        <input id="dTas" type="number" step="0.1" placeholder="% Tasa anual (0 MSI)" value="0" class="fp-input px-3 py-2">
        <input id="dMin" type="number" step="0.01" placeholder="$ Pago mínimo" required class="fp-input px-3 py-2">
      </div>
      <div class="flex flex-wrap justify-between items-center gap-2">
        <div class="flex items-center gap-2">
          <span class="text-muted">Próximo pago:</span>
          <input id="dFec" type="date" value="${nextDateForDay(15)}" class="fp-input px-2.5 py-1.5">
        </div>
        <button type="submit" class="tap fp-btn-neg px-4 py-2">+ Guardar Deuda</button>
      </div>
    </form>

    <!-- PLANIFICADOR AVALANCHA VS BOLA DE NIEVE -->
    <div class="fp-card p-4 space-y-3 text-xs">
      <div class="flex flex-wrap justify-between items-center gap-2">
        <div>
          <h4 class="font-extrabold text-sm">Planificador de Liquidación</h4>
          <p class="text-[11px] text-muted">Compara Avalancha (menos intereses) vs. Bola de Nieve (victorias rápidas).</p>
        </div>
        <div class="flex items-center gap-2">
          <label class="text-muted">Extra/mes:</label>
          <input type="number" step="100" min="0" value="${ui.debtExtraMonthly}" oninput="ui.debtExtraMonthly=this.value;render()" class="fp-input w-24 px-2.5 py-1.5 font-bold">
          <button onclick="ui.debtMethod='avalancha';render()" class="fp-pill tap ${ui.debtMethod === 'avalancha' ? 'active' : ''}">Avalancha</button>
          <button onclick="ui.debtMethod='bola_nieve';render()" class="fp-pill tap ${ui.debtMethod === 'bola_nieve' ? 'active' : ''}">Bola de nieve</button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div class="fp-soft p-3 ${ui.debtMethod === 'avalancha' ? 'ring-2 ring-[#6366F1]' : ''}">
          <span class="text-[10px] uppercase font-bold text-vio">Método Avalancha (mayor tasa primero)</span>
          <p class="text-base font-black mt-1">${simAv.meses} meses • Interés est.: ${fmtCents(simAv.totalInteresCents)}</p>
        </div>
        <div class="fp-soft p-3 ${ui.debtMethod === 'bola_nieve' ? 'ring-2 ring-[#6366F1]' : ''}">
          <span class="text-[10px] uppercase font-bold text-pos">Método Bola de Nieve (menor saldo primero)</span>
          <p class="text-base font-black mt-1">${simBn.meses} meses • Interés est.: ${fmtCents(simBn.totalInteresCents)}</p>
        </div>
      </div>
      <p class="text-[11px] text-muted">${esc(activePlan.supuesto)}</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
      ${db.deudas.length ? db.deudas.map(d => {
        const paidPct = d.originalCents > 0 ? Math.min(100, Math.round(((d.originalCents - d.saldoPendienteCents) / d.originalCents) * 100)) : 0;
        return `
          <div class="fp-card p-4 space-y-2.5">
            <div class="flex justify-between items-start">
              <div>
                <span class="text-[10px] uppercase font-bold text-neg">${DEBT_TYPES[d.tipo] || d.tipo} • ${d.tasaAnual}% anual</span>
                <h4 class="font-extrabold text-sm">${esc(d.nombre)}</h4>
              </div>
              <button onclick="confirmDeleteDebt(${d.id})" class="text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button>
            </div>
            <div class="flex justify-between items-baseline">
              <strong class="text-xl font-black">${fmtCents(d.saldoPendienteCents)}</strong>
              <span class="text-muted">de ${fmtCents(d.originalCents)} (${paidPct}% pagado)</span>
            </div>
            <div class="w-full h-2 rounded-full fp-soft overflow-hidden"><div class="bg-pos h-2 rounded-full" style="width:${paidPct}%"></div></div>
            <div class="flex justify-between text-[11px] text-muted">
              <span>Mínimo: ${fmtCents(d.pagoMinimoCents)}</span>
              <span>Próx. pago: ${esc(d.proximoPago || 'Sin fecha')}</span>
            </div>
            <div class="flex gap-2 pt-1">
              <input id="abonoAmt-${d.id}" type="number" step="0.01" value="${fromCents(d.pagoMinimoCents)}" class="fp-input w-28 px-2.5 py-1.5 font-bold">
              <select id="abonoCta-${d.id}" class="fp-input flex-1 px-2 py-1.5">${db.cuentas.filter(c => c.tipo !== 'credito').map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>
              <button onclick="payDebtAbono(${d.id})" class="tap fp-btn-pos px-3 py-1.5">Abonar</button>
            </div>
            ${d.abonos && d.abonos.length ? `<p class="text-[10px] text-muted">Último abono: ${d.abonos[0].fecha} (${fmtCents(d.abonos[0].montoCents)}) • Total abonos: ${d.abonos.length}</p>` : ''}
          </div>
        `;
      }).join('') : '<div class="fp-card p-8 text-center text-muted col-span-2">No tienes deudas registradas.</div>'}
    </div>
  `;
}

// ==================== 4. AHORRO (METAS, APARTADOS, FONDO DE EMERGENCIA) ====================
function renderAhorro() {
  const s = getFinancialSummary(db);
  let body = '';

  if (ui.ahorroTab === 'metas') {
    body = `
      <form onsubmit="event.preventDefault();addGoalForm()" class="fp-card p-4 space-y-2.5 text-xs">
        <h4 class="font-extrabold text-sm">Crear Objetivo de Ahorro</h4>
        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input id="gNom" type="text" placeholder="Nombre de la meta" required class="fp-input sm:col-span-2 px-3 py-2">
          <select id="gTip" class="fp-input px-2 py-2">
            <option>Automóvil</option><option>Fondo de emergencia</option><option>Educación</option>
            <option>Emprendimiento</option><option>Viajes</option><option>Ahorro libre</option>
          </select>
          <input id="gObj" type="number" step="0.01" placeholder="$ Objetivo" required class="fp-input px-3 py-2 font-bold">
          <input id="gLim" type="date" class="fp-input px-2.5 py-2" title="Fecha límite">
        </div>
        <div class="flex gap-2">
          <input id="gDesc" type="text" placeholder="Descripción opcional..." class="fp-input flex-1 px-3 py-2">
          <button type="submit" class="tap fp-btn-primary px-4 py-2">+ Crear Meta</button>
        </div>
      </form>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${db.metas.length ? db.metas.map(g => {
          const gm = getGoalMetrics(g);
          return `
            <div class="fp-card p-4 space-y-3">
              <div class="flex justify-between items-start gap-2">
                <div>
                  <span class="text-[10px] uppercase font-bold text-vio">${esc(g.tipoObjetivo || 'Meta')} • Creada ${esc(g.fechaCreacion)}</span>
                  <h4 class="font-extrabold text-sm mt-0.5">${esc(g.nombre)}</h4>
                  ${g.descripcion ? `<p class="text-[11px] text-muted">${esc(g.descripcion)}</p>` : ''}
                </div>
                <div class="flex items-center gap-2">
                  <strong class="text-pos text-sm">${gm.pct}%</strong>
                  <button onclick="confirmDeleteGoal(${g.id})" class="text-muted hover:text-neg"><i class="fa-solid fa-trash"></i></button>
                </div>
              </div>

              <div class="w-full h-2.5 rounded-full fp-soft overflow-hidden"><div class="bg-pos h-2.5 rounded-full" style="width:${gm.pct}%"></div></div>
              <div class="flex justify-between">
                <strong>${fmtCents(g.acumuladoCents)}</strong>
                <span class="text-muted">Objetivo: ${fmtCents(g.objetivoCents)} (Falta ${fmtCents(gm.faltante)})</span>
              </div>

              ${gm.diasRestantes ? `
                <div class="grid grid-cols-4 gap-1.5 text-center text-[10px] fp-soft p-2">
                  <div><span class="text-muted block">Diario</span><strong>${fmtCents(gm.reqDiario, false)}</strong></div>
                  <div><span class="text-muted block">Semanal</span><strong>${fmtCents(gm.reqSemanal, false)}</strong></div>
                  <div><span class="text-muted block">Quincenal</span><strong class="text-vio">${fmtCents(gm.reqQuincenal, false)}</strong></div>
                  <div><span class="text-muted block">Mensual</span><strong>${fmtCents(gm.reqMensual, false)}</strong></div>
                </div>
              ` : ''}

              <p class="text-[11px] text-muted"><i class="fa-regular fa-clock mr-1"></i>${esc(gm.proyeccionTexto)}</p>

              <div class="flex gap-2">
                <input id="gAp-${g.id}" type="number" step="0.01" placeholder="$ Aportar / retirar" value="${fromCents(gm.reqQuincenal || toCents(500))}" class="fp-input flex-1 px-3 py-1.5 font-bold">
                <button onclick="addGoalContribution(${g.id}, 1)" class="tap fp-btn-pos px-3.5 py-1.5">+ Aportar</button>
                <button onclick="addGoalContribution(${g.id}, -1)" class="tap fp-btn-ghost px-3 py-1.5 text-neg">-</button>
              </div>
            </div>
          `;
        }).join('') : '<div class="fp-card p-8 text-center text-muted col-span-2">Aún no tienes metas de ahorro. Crea tu primera meta arriba.</div>'}
      </div>
    `;
  } else if (ui.ahorroTab === 'apartados') {
    body = `
      <div class="fp-card p-3.5 text-xs bg-vio-soft text-vio font-semibold">
        <i class="fa-solid fa-circle-info mr-1.5"></i>Los apartados son asignaciones internas de tu dinero propio: reservan saldo para que no lo gastes por accidente, <strong>sin contabilizarse como gasto ni duplicar tu saldo</strong>.
      </div>
      <form onsubmit="event.preventDefault();addApartadoForm()" class="fp-card p-4 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
        <input id="apNom" type="text" placeholder="Nombre del apartado (ej. Seguro, Servicio moto)" required class="fp-input sm:col-span-2 px-3 py-2">
        <input id="apObj" type="number" step="0.01" placeholder="$ Objetivo opcional" class="fp-input px-3 py-2">
        <button type="submit" class="tap fp-btn-primary py-2">+ Crear Apartado</button>
      </form>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        ${db.apartados.length ? db.apartados.map(a => `
          <div class="fp-card p-4 space-y-2.5">
            <div class="flex justify-between items-center">
              <strong class="text-sm">${esc(a.nombre)}</strong>
              <button onclick="confirmDeleteApartado(${a.id})" class="text-muted hover:text-neg">×</button>
            </div>
            <p class="text-2xl font-black text-vio">${fmtCents(a.saldoCents)}</p>
            ${a.objetivoCents > 0 ? `<span class="text-[10px] text-muted">Meta: ${fmtCents(a.objetivoCents)}</span>` : ''}
            <div class="flex gap-1.5">
              <input id="apVal-${a.id}" type="number" step="0.01" value="300" class="fp-input flex-1 px-2.5 py-1.5">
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
        <div class="flex flex-wrap justify-between items-start gap-3">
          <div>
            <span class="text-[11px] uppercase font-bold text-pos">Fondo de Emergencia (${db.fondoEmergencia.mesesMeta} meses de ingreso)</span>
            <p class="text-3xl font-black mt-1">${fmtCents(db.fondoEmergencia.saldoCents)}</p>
            <p class="text-muted mt-0.5">Meta recomendada: ${fmtCents(feMeta)} (${fePct}% completado)</p>
          </div>
          <div class="flex items-center gap-2">
            <label class="text-muted">Meses objetivo:</label>
            <select onchange="db.fondoEmergencia.mesesMeta=Number(this.value);saveDB();render()" class="fp-input px-2.5 py-1.5">
              ${[3, 4, 6, 9, 12].map(m => `<option value="${m}" ${db.fondoEmergencia.mesesMeta === m ? 'selected' : ''}>${m} meses</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="w-full h-3 rounded-full fp-soft overflow-hidden"><div class="bg-pos h-3 rounded-full" style="width:${fePct}%"></div></div>
        <div class="flex flex-wrap gap-2">
          <input id="feVal" type="number" step="0.01" value="500" placeholder="$ Importe" class="fp-input w-40 px-3 py-2 font-bold">
          <button onclick="moveFondoEmergencia(1)" class="tap fp-btn-pos px-4 py-2">+ Aportar al Fondo</button>
          <button onclick="moveFondoEmergencia(-1)" class="tap fp-btn-ghost px-4 py-2 text-neg">- Retirar</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="grid grid-cols-3 gap-2.5 text-xs">
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Total Ahorro</span><strong class="text-lg font-black text-pos">${fmtCents(s.ahorroAcumuladoCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">En Metas</span><strong class="text-lg font-black text-vio">${fmtCents(s.metasCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Fondo Emergencia</span><strong class="text-lg font-black">${fmtCents(s.fondoEmergenciaCents)}</strong></div>
    </div>

    <div class="flex gap-1.5">
      <button onclick="ui.ahorroTab='metas';render()" class="fp-pill tap ${ui.ahorroTab === 'metas' ? 'active' : ''}">Metas (${db.metas.length})</button>
      <button onclick="ui.ahorroTab='apartados';render()" class="fp-pill tap ${ui.ahorroTab === 'apartados' ? 'active' : ''}">Apartados (${db.apartados.length})</button>
      <button onclick="ui.ahorroTab='emergencia';render()" class="fp-pill tap ${ui.ahorroTab === 'emergencia' ? 'active' : ''}">Fondo de Emergencia</button>
    </div>
    ${body}
  `;
}

// ==================== 5. ANÁLISIS (ESTADÍSTICAS, ASISTENTE IA, REPORTES) ====================
function renderAnalisis() {
  const s = getFinancialSummary(db, ui.periodMode);
  const an = getAnalytics(db);
  let body = '';

  if (ui.anTab === 'stats') {
    const diffGas = s.gastosPeriodoCents - s.gastosPrevCents;
    const diffPct = s.gastosPrevCents > 0 ? Math.round((diffGas / s.gastosPrevCents) * 100) : 0;

    body = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div class="fp-card p-4">
          <span class="text-[10px] uppercase text-muted font-bold block">Patrimonio Neto</span>
          <strong class="text-xl font-black ${s.patrimonioNetoCents < 0 ? 'text-neg' : 'text-pos'}">${fmtCents(s.patrimonioNetoCents)}</strong>
          <span class="block text-[10px] text-muted mt-0.5">Activos − Pasivos</span>
        </div>
        <div class="fp-card p-4">
          <span class="text-[10px] uppercase text-muted font-bold block">Vs. Periodo Anterior</span>
          <strong class="text-xl font-black ${diffGas > 0 ? 'text-neg' : 'text-pos'}">${diffGas > 0 ? '+' : ''}${diffPct}%</strong>
          <span class="block text-[10px] text-muted mt-0.5">Antes: ${fmtCents(s.gastosPrevCents)}</span>
        </div>
        <div class="fp-card p-4">
          <span class="text-[10px] uppercase text-muted font-bold block">Gastos Hormiga (≤${fmtCents(an.umbralHormigaCents, false)})</span>
          <strong class="text-xl font-black text-warn">${fmtCents(an.hormigaTotalCents)}</strong>
          <span class="block text-[10px] text-muted mt-0.5">${an.hormigaCount} compras (${an.hormigaPct}% del mes)</span>
        </div>
        <div class="fp-card p-4">
          <span class="text-[10px] uppercase text-muted font-bold block">Gastos Recurrentes</span>
          <strong class="text-xl font-black text-vio">${fmtCents(an.recMensualCents)}/mes</strong>
          <span class="block text-[10px] text-muted mt-0.5">${fmtCents(an.recAnualCents)} al año</span>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="fp-card p-4"><h4 class="text-xs font-extrabold uppercase text-muted mb-3">Ingresos vs. Gastos (Últimos 6 meses)</h4><div class="h-60"><canvas id="chartMonthly"></canvas></div></div>
        <div class="fp-card p-4"><h4 class="text-xs font-extrabold uppercase text-muted mb-3">Gastos por Categoría (Mes actual)</h4><div class="h-60"><canvas id="chartCategory"></canvas></div></div>
      </div>

      <div class="fp-card p-4"><h4 class="text-xs font-extrabold uppercase text-muted mb-3">Evolución del Ahorro Mensual (Ingresos − Gastos)</h4><div class="h-52"><canvas id="chartSavings"></canvas></div></div>
    `;
  } else if (ui.anTab === 'ia') {
    const prompts = [
      '¿Cuánto he gastado este mes?',
      '¿Cuánto he gastado en alimentación?',
      '¿Cuánto puedo gastar hoy?',
      '¿Cómo voy con mis ahorros?',
      '¿Qué categoría consume más dinero?',
      '¿Qué pasaría si ahorro $500 adicionales por quincena?',
      '¿Cuándo terminaré de pagar mis deudas?'
    ];
    body = `
      <div class="fp-card p-4 space-y-3 text-xs">
        <div class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-vio-soft text-vio flex items-center justify-center"><i class="fa-solid fa-wand-magic-sparkles"></i></div>
          <div>
            <h3 class="font-extrabold text-sm">Asistente de Inteligencia Financiera</h3>
            <p class="text-[11px] text-muted">Analiza exclusivamente tus datos reales y distingue cifras confirmadas de proyecciones.</p>
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5">
          ${prompts.map(p => `<button onclick="askFinancialAI('${esc(p)}')" class="tap px-2.5 py-1.5 rounded-lg fp-soft text-[11px] font-semibold hover:text-vio">${esc(p)}</button>`).join('')}
        </div>

        <div id="aiChatBox" class="space-y-2.5 max-h-80 overflow-y-auto fp-soft p-3.5">
          ${ui.aiMessages.length ? ui.aiMessages.map(m => `
            <div class="${m.role === 'user' ? 'text-right' : 'text-left'}">
              <div class="inline-block max-w-[90%] px-3.5 py-2 rounded-xl ${m.role === 'user' ? 'bg-vio text-white font-semibold' : 'fp-card'}">${m.html}</div>
            </div>
          `).join('') : '<p class="text-muted">Toca una pregunta rápida arriba o escribe tu consulta financiera abajo.</p>'}
        </div>

        <form onsubmit="event.preventDefault();askFinancialAI()" class="flex gap-2">
          <input id="aiInput" type="text" placeholder="Pregunta sobre tus gastos, ahorro o deudas..." class="fp-input flex-1 px-3.5 py-2.5">
          <button type="submit" class="tap fp-btn-primary px-4 py-2.5">Consultar</button>
        </form>
      </div>
    `;
  } else {
    const reports = [
      { id: 'mensual', title: 'Resumen Mensual', desc: 'Activos, pasivos, patrimonio, ingresos y gastos del mes actual.' },
      { id: 'anual', title: 'Resumen Anual', desc: 'Comparativo mes por mes del año en curso.' },
      { id: 'ingresos', title: 'Historial de Ingresos', desc: 'Todos los ingresos registrados con cuenta y categoría.' },
      { id: 'gastos', title: 'Historial de Gastos', desc: 'Todos los gastos detallados por categoría y subcategoría.' },
      { id: 'deudas', title: 'Reporte de Deudas', desc: 'Saldos pendientes, tasas anuales, pagos mínimos y vencimientos.' },
      { id: 'ahorro', title: 'Reporte de Objetivos de Ahorro', desc: 'Metas, avances, apartados y fondo de emergencia.' }
    ];
    body = `
      <div class="fp-card p-4 flex flex-wrap justify-between items-center gap-3 text-xs">
        <div>
          <h3 class="font-extrabold text-sm">Libro Completo en Excel</h3>
          <p class="text-muted">Descarga un solo archivo Excel (.xls) con las 6 hojas de reporte listas para abrir.</p>
        </div>
        <button onclick="exportReportExcel('completo')" class="tap fp-btn-pos px-4 py-2.5"><i class="fa-solid fa-file-excel mr-1.5"></i>Exportar Libro Completo (.xls)</button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${reports.map(r => `
          <div class="fp-card p-4 space-y-3">
            <div>
              <h4 class="font-extrabold text-sm">${r.title}</h4>
              <p class="text-[11px] text-muted mt-0.5">${r.desc}</p>
            </div>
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
      <button onclick="ui.anTab='ia';render()" class="fp-pill tap ${ui.anTab === 'ia' ? 'active' : ''}">Asistente IA</button>
      <button onclick="ui.anTab='reportes';render()" class="fp-pill tap ${ui.anTab === 'reportes' ? 'active' : ''}">Reportes y Exportar</button>
    </div>
    ${body}
  `;
}

// ==================== 6. CONFIGURACIÓN (SECCIÓN SECUNDARIA) ====================
function renderConfig() {
  const hasBio = !!(localStorage.getItem('FP2_BIO_CRED') && localStorage.getItem('FP2_BIO_KEY'));
  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
      <!-- Preferencias generales -->
      <div class="fp-card p-4 space-y-3">
        <h3 class="font-extrabold text-sm">Preferencias Generales</h3>
        <div class="grid grid-cols-2 gap-2.5">
          <div>
            <label class="text-[10px] text-muted block mb-1">Apariencia</label>
            <button onclick="toggleTheme()" class="tap fp-btn-ghost w-full py-2">${db.config.tema === 'light' ? '☀️ Modo Claro' : '🌙 Modo Oscuro'}</button>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Moneda</label>
            <select onchange="db.config.moneda=this.value;saveDB();render()" class="fp-input w-full px-2.5 py-2">
              ${Object.entries(CURRENCY_MAP).map(([k, v]) => `<option value="${k}" ${db.config.moneda === k ? 'selected' : ''}>${v.label}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Umbral Gasto Hormiga ($)</label>
            <input type="number" value="${fromCents(db.config.umbralHormigaCents)}" onchange="db.config.umbralHormigaCents=toCents(this.value);saveDB();toast('Umbral actualizado')" class="fp-input w-full px-3 py-2">
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Recordatorios (días antes)</label>
            <input type="number" min="0" max="15" value="${db.config.diasRecordatorio}" onchange="db.config.diasRecordatorio=Number(this.value);saveDB();toast('Guardado')" class="fp-input w-full px-3 py-2">
          </div>
        </div>
      </div>

      <!-- Seguridad y Sesiones -->
      <div class="fp-card p-4 space-y-3">
        <h3 class="font-extrabold text-sm">Seguridad, PIN y Face ID</h3>
        <p class="text-[11px] text-muted">El PIN se valida con hash SHA-256 en Apps Script como control de acceso de sesión (no sustituye el cifrado de tu cuenta de Google Drive).</p>
        <div class="flex gap-2">
          <input id="cfgPinNew" type="password" inputmode="numeric" maxlength="6" placeholder="Nuevo PIN (6 dígitos o vacío para quitar)" class="fp-input flex-1 px-3 py-2">
          <button onclick="setupPinFromConfig()" class="tap fp-btn-primary px-4 py-2">${hasPin ? 'Actualizar PIN' : 'Activar PIN'}</button>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button onclick="${hasBio ? 'disableBiometrics()' : 'setupBiometrics()'}" class="tap px-3.5 py-2 rounded-xl bg-pos-soft text-pos font-bold">
            <i class="fa-solid fa-fingerprint mr-1"></i>${hasBio ? 'Desactivar Face ID' : 'Activar Face ID / Huella'}
          </button>
          <select onchange="db.config.autoLockMode=this.value;saveDB();resetIdleTimer();toast('Bloqueo actualizado')" class="fp-input px-2.5 py-2">
            <option value="30" ${db.config.autoLockMode === '30' ? 'selected' : ''}>Bloquear tras 30 min</option>
            <option value="15" ${db.config.autoLockMode === '15' ? 'selected' : ''}>Bloquear tras 15 min</option>
            <option value="off" ${db.config.autoLockMode === 'off' ? 'selected' : ''}>Solo al cerrar sesión</option>
            <option value="hide" ${db.config.autoLockMode === 'hide' ? 'selected' : ''}>Al salir de la app</option>
          </select>
        </div>
      </div>

      <!-- Categorías Personalizadas -->
      <div class="fp-card p-4 space-y-3">
        <h3 class="font-extrabold text-sm">Categorías y Subcategorías Personalizadas</h3>
        <form onsubmit="event.preventDefault();addCustomCategory()" class="grid grid-cols-3 gap-2">
          <input id="ccNom" type="text" placeholder="Categoría" required class="fp-input px-3 py-2">
          <input id="ccSub" type="text" placeholder="Subcategorías (coma)" class="fp-input px-3 py-2">
          <button type="submit" class="tap fp-btn-primary py-2">+ Agregar</button>
        </form>
        <div class="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
          ${db.categorias.map(c => `<span class="px-2.5 py-1 rounded-lg fp-soft flex items-center gap-1.5"><i class="fa-solid ${c.icono} text-vio"></i>${esc(c.nombre)}</span>`).join('')}
        </div>
      </div>

      <!-- Favoritos / Plantillas -->
      <div class="fp-card p-4 space-y-3">
        <h3 class="font-extrabold text-sm">Plantillas y Favoritos</h3>
        <div class="divide-y border-fp max-h-40 overflow-y-auto">
          ${db.favoritos.length ? db.favoritos.map(f => `
            <div class="py-2 flex justify-between items-center">
              <span><strong>${esc(f.nombre)}</strong> • ${fmtCents(f.montoCents)} • ${esc(getAccountName(f.cuentaId))}</span>
              <button onclick="deleteFavorite(${f.id})" class="text-muted hover:text-neg">×</button>
            </div>
          `).join('') : '<p class="text-muted py-2">Marca "Guardar como favorito" al registrar un movimiento.</p>'}
        </div>
      </div>

      <!-- Conexión Sheets y Atajo iPhone -->
      <div class="fp-card p-4 space-y-2.5">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <h3 class="font-extrabold text-sm"><i class="fa-brands fa-apple mr-1"></i>Conexión Sheets y Atajo iPhone</h3>
          <div class="flex gap-1.5">
            <button onclick="testCloudConnection()" class="tap px-3 py-1.5 rounded-lg bg-pos-soft text-pos font-bold">Probar Sheets</button>
            <button onclick="fetchOrRotateShortcutKey(false)" class="tap px-3 py-1.5 rounded-lg bg-vio-soft text-vio font-bold">${shortcutKey ? 'Recargar llave' : 'Generar llave'}</button>
          </div>
        </div>
        <div id="connDiagResult" class="hidden fp-soft p-2.5 text-[11px] font-semibold text-vio"></div>
        <div class="fp-soft p-2.5 space-y-1.5 text-[11px]">
          <div class="flex justify-between gap-2"><span class="truncate"><strong>URL:</strong> ${esc(API_URL)}</span><button onclick="copyText(API_URL,'URL copiada')" class="text-pos font-bold shrink-0">Copiar</button></div>
          <div class="flex justify-between gap-2"><span class="truncate"><strong>Key:</strong> ${shortcutKey ? esc(shortcutKey) : 'Genera tu llave'}</span>${shortcutKey ? `<button onclick="copyText(shortcutKey,'Llave copiada')" class="text-pos font-bold shrink-0">Copiar</button>` : ''}</div>
        </div>
      </div>

      <!-- Respaldos, Restauración y Reinicio -->
      <div class="fp-card p-4 space-y-3">
        <h3 class="font-extrabold text-sm">Respaldos y Restauración</h3>
        <div class="flex flex-wrap gap-2">
          <button onclick="exportBackupJSON()" class="tap fp-btn-ghost px-3.5 py-2"><i class="fa-solid fa-download mr-1"></i>Respaldo JSON</button>
          <button onclick="triggerRestoreBackup()" class="tap fp-btn-ghost px-3.5 py-2"><i class="fa-solid fa-upload mr-1 text-vio"></i>Restaurar JSON</button>
          <button onclick="confirmFactoryReset()" class="tap px-3.5 py-2 rounded-xl bg-neg-soft text-neg font-bold"><i class="fa-solid fa-rotate-left mr-1"></i>Reiniciar de 0</button>
        </div>
      </div>
    </div>

    <!-- Historial de modificaciones -->
    <div class="fp-card p-4 space-y-2 text-xs">
      <h3 class="font-extrabold text-sm">Historial de Modificaciones</h3>
      <div class="divide-y border-fp max-h-48 overflow-y-auto">
        ${db.historialCambios.length ? db.historialCambios.slice(0, 15).map(h => `
          <div class="py-2 flex justify-between gap-2">
            <span><strong>${esc(h.accion)}:</strong> ${esc(h.detalle)}</span>
            <span class="text-muted shrink-0 text-[10px]">${esc(h.fechaHora)}</span>
          </div>
        `).join('') : '<p class="text-muted py-3">Sin modificaciones registradas aún.</p>'}
      </div>
    </div>
  `;
}
