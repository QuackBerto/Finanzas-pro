// ==================== FINANZAS PRO 6.2 — VISTAS COMPLEMENTARIAS Y WIZARDS ====================

// ==================== 5. PRESUPUESTO (PLAN Y CATEGORÍAS) ====================
function renderPresupuesto() {
  const s = getFinancialSummary(db, ui.periodMode);
  let body = '';

  if (ui.presTab === 'categorias') {

const hasAlert = s.presupuestoItems.some(p => p.pct >= db.config.alertaPresupuestoPct);
    body = `
      <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
        <span class="text-muted">Periodo: <strong>${ui.periodMode === 'quincenal' ? 'Quincenal (50% del límite mensual)' : 'Mensual'}</strong></span>
        <div class="flex flex-wrap gap-1.5">
          <button onclick="runSuggestBudgetsAI()" class="tap px-3 py-2 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Sugerir con IA</button>
          ${hasAlert ? `<button onclick="runRescuePlanAI()" class="tap px-3 py-2 rounded-xl bg-warn-soft text-warn font-extrabold"><i class="fa-solid fa-life-ring mr-1"></i>Reajustar IA</button>` : ''}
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

      ${ui.budgetSuggestions ? `
        <div class="fp-card p-4 space-y-2.5 text-xs border-l-4" style="border-left-color: var(--accent);">
          <div class="flex justify-between items-center">
            <strong class="text-vio"><i class="fa-solid fa-wand-magic-sparkles mr-1.5"></i>Presupuestos Sugeridos ${ui.budgetSuggestions.modelUsed ? '(' + esc(ui.budgetSuggestions.modelUsed) + ')' : ''}</strong>
            <button onclick="ui.budgetSuggestions=null;render()" class="text-muted">✕</button>
          </div>
          <p class="text-muted">${esc(ui.budgetSuggestions.resumen || '')}</p>
          ${Array.isArray(ui.budgetSuggestions.sugerencias) && ui.budgetSuggestions.sugerencias.length ? `
            <div class="fp-soft p-3 space-y-1.5">
              ${ui.budgetSuggestions.sugerencias.map(b => `<div class="flex justify-between"><span>${esc(b.categoria)} <span class="text-[10px] text-muted">(${esc(b.tipoGasto || 'variable')})</span></span><strong class="tabular-nums">${fmtCents(b.limiteMensualCents)}/mes</strong></div>`).join('')}
            </div>
            <button onclick="applyBudgetSuggestions()" class="tap fp-btn-pos px-4 py-2">Aplicar límites sugeridos</button>
          ` : ''}
        </div>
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
  } else {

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
  }

  return `
    <div class="flex flex-wrap justify-between items-center gap-2">
      <div class="flex flex-wrap gap-1.5">
        <button onclick="ui.presTab='plan';render()" class="fp-pill tap ${ui.presTab !== 'categorias' ? 'active' : ''}">Plan Quincenal / Mensual</button>
        <button onclick="ui.presTab='categorias';render()" class="fp-pill tap ${ui.presTab === 'categorias' ? 'active' : ''}">Límites por Categoría</button>
      </div>
      <div class="flex flex-wrap gap-1.5 text-xs">
        <button onclick="openOnboardingWizard()" class="tap px-3 py-1.5 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-clipboard-question mr-1"></i>Entrevista IA</button>
        <button onclick="navigate('tarjetas')" class="tap fp-btn-ghost px-3 py-1.5 text-pos"><i class="fa-solid fa-wallet mr-1"></i>Mis Tarjetas</button>
        <button onclick="navigate('deudas')" class="tap fp-btn-ghost px-3 py-1.5 text-neg"><i class="fa-solid fa-file-invoice-dollar mr-1"></i>Deudas</button>
      </div>
    </div>
    ${body}
  `;
}

// ==================== 6. DEUDAS Y MSI (VISTA DIRECTA) ====================
function renderDeudas() {
  const extraCents = toCents(ui.debtExtraMonthly || 0);
  const simAv = simulateDebtPlan(db.deudas, extraCents, 'avalancha');
  const simBn = simulateDebtPlan(db.deudas, extraCents, 'bola_nieve');
  const activePlan = ui.debtMethod === 'bola_nieve' ? simBn : simAv;
  const editDebt = ui.editDebtId ? db.deudas.find(x => x.id === Number(ui.editDebtId)) : null;

  const activeDebts = db.deudas.filter(d => d.saldoPendienteCents > 0);
  const totalPendCents = activeDebts.reduce((a, d) => a + Number(d.saldoPendienteCents || 0), 0);
  const totalMesEquivCents = activeDebts.reduce((a, d) => a + getDebtMetrics(d).equivalenteMensualCents, 0);
  const proxVence = activeDebts
    .map(d => ({ d, dm: getDebtMetrics(d) }))
    .filter(x => x.dm.diasProxPago !== null)
    .sort((a, b) => a.dm.diasProxPago - b.dm.diasProxPago)[0];

  const defaultProx = editDebt ? (editDebt.proximoPago || hoy()) : (ui.calSelectedDate || addDurationToDate(hoy(), 1, 'meses'));
  const defaultLim = editDebt ? (editDebt.fechaLimite || '') : addDurationToDate(hoy(), 3, 'meses');
  const defaultUnit = editDebt ? (editDebt.plazoUnidad || 'meses') : 'meses';
  const defaultQty = editDebt ? (editDebt.plazoCantidad || 3) : 3;
  const defaultFreq = editDebt ? (editDebt.frecuenciaPago || 'mensual') : 'mensual';

  return `
    <!-- KPIs DE DEUDAS -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Total Pendiente</span><strong class="text-lg font-black text-neg tabular-nums">${fmtCents(totalPendCents)}</strong><span class="block text-[10px] text-muted">${activeDebts.length} activa(s)</span></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Carga Mensual Est.</span><strong class="text-lg font-black tabular-nums">${fmtCents(totalMesEquivCents)}</strong><span class="block text-[10px] text-muted">cuotas combinadas</span></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Liquidación Estimada</span><strong class="text-lg font-black text-vio">${esc(activePlan.textoPlazo || '0 días')}</strong><span class="block text-[10px] text-muted">${ui.debtMethod === 'bola_nieve' ? 'Bola de Nieve' : 'Avalancha'}</span></div>
      <div onclick="navigate('calendario')" class="fp-card p-3.5 cursor-pointer tap"><span class="text-[10px] uppercase text-muted font-bold block">Próximo Vencimiento</span><strong class="text-sm font-black ${proxVence && proxVence.dm.diasProxPago <= 3 ? 'text-neg' : 'text-pos'} truncate block mt-0.5">${proxVence ? esc(proxVence.d.nombre) : 'Al día'}</strong><span class="block text-[10px] text-muted">${proxVence ? (proxVence.dm.diasProxPago <= 0 ? 'HOY / Vencida' : 'En ' + proxVence.dm.diasProxPago + ' día(s)') : 'Sin fechas próximas'}</span></div>
    </div>

    <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
      <span class="text-muted">Registra deudas a días, semanas, meses, MSI o fecha límite exacta; se agendan solas en tu Calendario.</span>
      <div class="flex flex-wrap gap-1.5">
        ${activeDebts.length ? `<button onclick="runDebtStrategyAI()" class="tap px-3 py-2 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Plan IA</button>` : ''}
        <button onclick="ui.editDebtId=null;toggleForm('debt')" class="tap fp-btn-neg px-3.5 py-2">${ui.openForm === 'debt' ? 'Cerrar' : '+ Nueva Deuda'}</button>
      </div>
    </div>

    ${ui.debtAIResult ? `
      <div class="fp-card p-4 space-y-1.5 text-xs border-l-4" style="border-left-color: var(--accent);">
        <div class="flex justify-between items-center"><strong class="text-vio"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Estrategia de Liquidación IA</strong><button onclick="ui.debtAIResult=null;render()" class="text-muted">✕</button></div>
        <p class="leading-relaxed">${esc(ui.debtAIResult).replace(/\n/g, '<br>')}</p>
      </div>
    ` : ''}

    ${ui.openForm === 'debt' ? `
      <form onsubmit="event.preventDefault();saveDebtForm()" class="fp-card p-4 space-y-3 text-xs sheet-in border-l-4" style="border-left-color: var(--red);">
        <div class="flex justify-between items-center">
          <h4 class="font-extrabold text-sm">${editDebt ? 'Editar Deuda: ' + esc(editDebt.nombre) : 'Registrar Deuda con Plazo o Fecha Límite'}</h4>
          <button type="button" onclick="ui.editDebtId=null;ui.openForm=null;render()" class="text-muted">✕</button>
        </div>
        <input type="hidden" id="dEditId" value="${editDebt ? editDebt.id : ''}">

        <!-- PRESETS RÁPIDOS DE PLAZO -->
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[10px] uppercase font-bold text-muted mr-1">Plazo rápido:</span>
          ${[['Pago único', 1, 'unico', 'unico'], ['7 días', 7, 'dias', 'unico'], ['15 días', 15, 'dias', 'unico'], ['1 mes', 1, 'meses', 'unico'], ['3 meses', 3, 'meses', 'mensual'], ['6 meses', 6, 'meses', 'mensual'], ['12 meses', 12, 'meses', 'mensual']].map(([lb, q, u, f]) => `
            <button type="button" onclick="setDebtPreset(${q},'${u}','${f}')" class="tap px-2.5 py-1 rounded-lg fp-soft text-[11px] font-bold hover:text-neg">${lb}</button>
          `).join('')}
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div class="col-span-2"><label class="text-[10px] text-muted block mb-1">Nombre / Acreedor</label><input id="dNom" type="text" value="${editDebt ? esc(editDebt.nombre) : ''}" placeholder="Ej. Préstamo amigo, Mercado Libre, MSI Tenis" required class="fp-input w-full px-3 py-2"></div>
          <div><label class="text-[10px] text-muted block mb-1">Tipo</label><select id="dTip" class="fp-input w-full px-2 py-2">${Object.entries(DEBT_TYPES).map(([k, v]) => `<option value="${k}" ${(editDebt?.tipo || 'prestamo') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
          <div><label class="text-[10px] text-muted block mb-1">Monto total ($)</label><input id="dOri" type="number" step="0.01" value="${editDebt ? fromCents(editDebt.originalCents) : ''}" oninput="syncDebtFormPreview('amount')" placeholder="3000" required class="fp-input w-full px-3 py-2 font-black tabular-nums"></div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <div>
            <label class="text-[10px] text-muted block mb-1">Plazo (cantidad)</label>
            <input id="dPlazoQty" type="number" min="1" max="120" value="${defaultQty}" oninput="syncDebtFormPreview('plazo')" class="fp-input w-full px-2.5 py-2 font-bold tabular-nums">
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Unidad plazo</label>
            <select id="dPlazoUnit" onchange="syncDebtFormPreview('plazo')" class="fp-input w-full px-2 py-2">
              <option value="dias" ${defaultUnit === 'dias' ? 'selected' : ''}>Días</option>
              <option value="semanas" ${defaultUnit === 'semanas' ? 'selected' : ''}>Semanas</option>
              <option value="meses" ${defaultUnit === 'meses' ? 'selected' : ''}>Meses</option>
              <option value="unico" ${defaultUnit === 'unico' ? 'selected' : ''}>Pago único</option>
            </select>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Fecha límite final</label>
            <input id="dLim" type="date" value="${esc(defaultLim)}" onchange="syncDebtFormPreview('fecha')" class="fp-input w-full px-2 py-2">
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Frecuencia de pago</label>
            <select id="dFreq" onchange="syncDebtFormPreview('freq')" class="fp-input w-full px-2 py-2">
              <option value="unico" ${defaultFreq === 'unico' ? 'selected' : ''}>Pago único</option>
              <option value="semanal" ${defaultFreq === 'semanal' ? 'selected' : ''}>Semanal</option>
              <option value="quincenal" ${defaultFreq === 'quincenal' ? 'selected' : ''}>Quincenal</option>
              <option value="mensual" ${defaultFreq === 'mensual' ? 'selected' : ''}>Mensual</option>
            </select>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Próximo pago</label>
            <input id="dFec" type="date" value="${esc(defaultProx)}" onchange="syncDebtFormPreview('prox')" class="fp-input w-full px-2 py-2">
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div><label class="text-[10px] text-muted block mb-1">Tasa anual % (0 si MSI o sin interés)</label><input id="dTas" type="number" step="0.1" value="${editDebt ? Number(editDebt.tasaAnual || 0) : 0}" oninput="syncDebtFormPreview('rate')" class="fp-input w-full px-3 py-2 tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Cuota por pago ($) — auto-calculada</label><input id="dMin" type="number" step="0.01" value="${editDebt ? fromCents(editDebt.pagoMinimoCents) : ''}" placeholder="Auto" required class="fp-input w-full px-3 py-2 font-black tabular-nums"></div>
          <div class="col-span-2 sm:col-span-1 flex items-end">
            <button type="submit" class="tap fp-btn-neg w-full py-2.5">${editDebt ? 'Guardar Cambios' : 'Guardar Deuda'}</button>
          </div>
        </div>

        <div id="dCalcPreview" class="fp-soft p-2.5 text-[11px] text-muted">
          Escribe el monto y elige plazo (días, semanas, meses) o fecha límite para calcular tu cuota y agendarla en el Calendario.
        </div>
      </form>
    ` : ''}

    ${activeDebts.length ? `
      <div class="fp-card p-4 space-y-3 text-xs">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <h4 class="font-extrabold text-sm">Simulador: Avalancha vs. Bola de Nieve</h4>
          <div class="flex items-center gap-1.5">
            <span class="text-muted">Extra/mes:</span>
            <input type="number" step="100" min="0" value="${ui.debtExtraMonthly}" oninput="ui.debtExtraMonthly=this.value;render()" class="fp-input w-24 px-2.5 py-1 font-bold tabular-nums">
            <button onclick="ui.debtMethod='avalancha';render()" class="fp-pill tap ${ui.debtMethod === 'avalancha' ? 'active' : ''}">Avalancha</button>
            <button onclick="ui.debtMethod='bola_nieve';render()" class="fp-pill tap ${ui.debtMethod === 'bola_nieve' ? 'active' : ''}">Bola nieve</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="fp-soft p-3 ${ui.debtMethod === 'avalancha' ? 'ring-2 ring-[#6366F1]' : ''}"><span class="text-[10px] uppercase font-bold text-vio">Avalancha (mayor tasa)</span><p class="text-sm font-black mt-1 tabular-nums">${esc(simAv.textoPlazo)} • Interés est.: ${fmtCents(simAv.totalInteresCents)}</p></div>
          <div class="fp-soft p-3 ${ui.debtMethod === 'bola_nieve' ? 'ring-2 ring-[#6366F1]' : ''}"><span class="text-[10px] uppercase font-bold text-pos">Bola de Nieve (menor saldo)</span><p class="text-sm font-black mt-1 tabular-nums">${esc(simBn.textoPlazo)} • Interés est.: ${fmtCents(simBn.totalInteresCents)}</p></div>
        </div>
        <p class="text-[11px] text-muted">${esc(activePlan.supuesto)}</p>
      </div>
    ` : ''}

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
      ${db.deudas.length ? db.deudas.map(d => {
        const dm = getDebtMetrics(d);
        const paidPct = d.originalCents > 0 ? Math.min(100, Math.round(((d.originalCents - d.saldoPendienteCents) / d.originalCents) * 100)) : 0;
        const isDone = d.saldoPendienteCents <= 0;
        const badgeCol = isDone ? 'bg-pos-soft text-pos'
          : (dm.diasParaVencer !== null && dm.diasParaVencer <= 3) ? 'bg-neg-soft text-neg'
          : (dm.diasParaVencer !== null && dm.diasParaVencer <= 14) ? 'bg-warn-soft text-warn'
          : 'bg-vio-soft text-vio';
        return `
          <div class="fp-card p-4 space-y-2.5 ${isDone ? 'opacity-65' : ''}">
            <div class="flex justify-between items-start gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[10px] uppercase font-bold text-neg">${DEBT_TYPES[d.tipo] || d.tipo}${Number(d.tasaAnual) > 0 ? ' • ' + d.tasaAnual + '%' : ' • 0%'}</span>
                  <span class="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${badgeCol}">${esc(dm.tiempoRestanteCorto)}</span>
                </div>
                <h4 class="font-extrabold text-sm mt-0.5 truncate">${esc(d.nombre)}</h4>
              </div>
              <div class="flex gap-1 shrink-0">
                <button onclick="openEditDebt(${d.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-vio" title="Editar plazo o fechas"><i class="fa-solid fa-pen text-[11px]"></i></button>
                <button onclick="confirmDeleteDebt(${d.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-neg" title="Eliminar"><i class="fa-solid fa-trash text-[11px]"></i></button>
              </div>
            </div>

            <div class="flex justify-between items-baseline tabular-nums">
              <strong class="text-xl font-black">${fmtCents(d.saldoPendienteCents)}</strong>
              <span class="text-muted">de ${fmtCents(d.originalCents)} (${paidPct}%)</span>
            </div>
            <div class="w-full h-2 rounded-full fp-soft overflow-hidden"><div class="bg-pos h-2 rounded-full" style="width:${paidPct}%"></div></div>

            <div class="fp-soft p-2.5 space-y-1 text-[11px]">
              <div class="flex justify-between items-center gap-2">
                <span class="font-bold text-vio">${esc(dm.etiquetaPlazo)}</span>
                ${d.fechaLimite ? `<span class="text-muted">Límite: <strong style="color:var(--text-main);">${esc(d.fechaLimite)}</strong></span>` : ''}
              </div>
              ${!isDone ? `<div class="text-[10px] text-muted">Próximo pago: <strong>${esc(d.proximoPago || d.fechaLimite || 'Por definir')}</strong> • Cuota: <strong>${fmtCents(dm.cuotaBase)}</strong></div>` : ''}
            </div>

            ${!isDone ? `
              <div class="flex flex-wrap gap-1.5 pt-1">
                <input id="abonoAmt-${d.id}" type="number" step="0.01" value="${fromCents(dm.cuotaBase)}" class="fp-input w-24 px-2.5 py-1.5 font-bold tabular-nums">
                <select id="abonoCta-${d.id}" class="fp-input flex-1 px-2 py-1.5 min-w-[110px]">${db.cuentas.filter(c => c.tipo !== 'credito').map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>
                <button onclick="payDebtAbono(${d.id})" class="tap fp-btn-pos px-3 py-1.5">Abonar</button>
                <button onclick="liquidateDebtFull(${d.id})" class="tap fp-btn-ghost px-2.5 py-1.5 text-pos font-bold" title="Liquidar saldo total">Liquidar</button>
              </div>
            ` : ''}
          </div>
        `;
      }).join('') : '<div class="fp-card p-8 text-center text-muted col-span-2">No tienes deudas registradas. Toca <strong>+ Nueva Deuda</strong> arriba para agendar pagos a días, semanas, meses o MSI.</div>'}
    </div>
  `;
}

// ==================== 7. AHORRO Y METAS (METAS, APARTADOS, EMERGENCIA) ====================
function renderAhorro() {
  const s = getFinancialSummary(db);
  const ys = getSavingsAccountsSummary(db);
  let body = '';

  if (ui.ahorroTab === 'apartados') {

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
  } else if (ui.ahorroTab === 'emergencia') {

const feMeta = Math.max(toCents(10000), db.config.ingresoMensualCents * (db.fondoEmergencia.mesesMeta || 3));
    const fePct = Math.min(100, Math.round((db.fondoEmergencia.saldoCents / feMeta) * 100));
    const gastoMensualRef = Math.max(s.gastosMesCents, db.config.ingresoMensualCents * 0.6, toCents(1000));
    const mesesCubiertos = +(db.fondoEmergencia.saldoCents / gastoMensualRef).toFixed(1);
    body = `
      <div class="fp-card p-5 space-y-4 text-xs">
        <div class="flex flex-wrap justify-between items-center gap-4">
          <div class="flex items-center gap-4">
            ${renderSvgRing(fePct, 64, 6, 'var(--green)')}
            <div>
              <span class="text-[11px] uppercase font-bold text-pos">Fondo de Emergencia (${db.fondoEmergencia.mesesMeta} meses)</span>
              <p class="text-3xl font-black mt-0.5 tabular-nums">${fmtCents(db.fondoEmergencia.saldoCents)}</p>
              <p class="text-muted">Meta: ${fmtCents(feMeta)} • Cobertura est.: <strong style="color:var(--text-main);">${mesesCubiertos} meses</strong> de gasto</p>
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
  } else {

const editGoal = ui.editGoalId ? db.metas.find(g => g.id === Number(ui.editGoalId)) : null;
    body = `
      <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
        <span class="text-muted">Define tu depósito periódico para ver exactamente cuándo terminas cada meta.</span>
        <div class="flex gap-1.5">
          ${db.metas.length ? `<button onclick="runOptimizeGoalsAI()" class="tap px-3 py-2 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Optimizar con IA</button>` : ''}
          <button onclick="ui.editGoalId=null;toggleForm('goal')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'goal' ? 'Cerrar' : '+ Nueva Meta'}</button>
        </div>
      </div>

      ${ui.goalAIResult ? `
        <div class="fp-card p-4 space-y-2 text-xs border-l-4" style="border-left-color: var(--accent);">
          <div class="flex justify-between items-center">
            <strong class="text-vio"><i class="fa-solid fa-wand-magic-sparkles mr-1.5"></i>${esc(ui.goalAIResult.titulo || 'Optimización de Metas')} ${ui.goalAIResult.modelUsed ? '(' + esc(ui.goalAIResult.modelUsed) + ')' : ''}</strong>
            <button onclick="ui.goalAIResult=null;render()" class="text-muted">✕</button>
          </div>
          <p class="text-muted">${esc(ui.goalAIResult.resumen || '')}</p>
          ${Array.isArray(ui.goalAIResult.recomendaciones) && ui.goalAIResult.recomendaciones.length ? `<ul class="list-disc pl-4 space-y-1">${ui.goalAIResult.recomendaciones.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
        </div>
      ` : ''}

      ${ui.openForm === 'goal' ? `
        <form onsubmit="event.preventDefault();saveGoalForm()" class="fp-card p-4 space-y-3 text-xs sheet-in border-l-4" style="border-left-color: var(--green);">
          <div class="flex justify-between items-center">
            <h4 class="font-extrabold text-sm">${editGoal ? 'Editar Meta: ' + esc(editGoal.nombre) : 'Crear Meta con Estimación de Tiempo'}</h4>
            <button type="button" onclick="ui.editGoalId=null;ui.openForm=null;render()" class="text-muted">✕</button>
          </div>
          <input type="hidden" id="gEditId" value="${editGoal ? editGoal.id : ''}">
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div class="col-span-2"><label class="text-[10px] text-muted block mb-1">Nombre de la meta</label><input id="gNom" type="text" value="${editGoal ? esc(editGoal.nombre) : ''}" placeholder="Ej. Moto, Fondo, Viaje, PC" required class="fp-input w-full px-3 py-2"></div>
            <div><label class="text-[10px] text-muted block mb-1">Categoría</label><select id="gTip" class="fp-input w-full px-2 py-2">${['Automóvil', 'Fondo de emergencia', 'Educación', 'Emprendimiento', 'Viajes', 'Tecnología', 'Ahorro libre'].map(t => `<option ${(editGoal?.tipoObjetivo || 'Ahorro libre') === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
            <div><label class="text-[10px] text-muted block mb-1">Importe objetivo ($)</label><input id="gObj" type="number" step="0.01" value="${editGoal ? fromCents(editGoal.objetivoCents) : ''}" placeholder="15000" required class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div><label class="text-[10px] text-muted block mb-1">Depósito planeado ($)</label><input id="gApo" type="number" step="0.01" value="${editGoal ? fromCents(editGoal.aportePlanCents || 0) : 500}" placeholder="Ej. 500" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
            <div><label class="text-[10px] text-muted block mb-1">Frecuencia depósito</label><select id="gFreq" class="fp-input w-full px-2 py-2"><option value="quincenal" ${(editGoal?.frecuenciaPlan || 'quincenal') === 'quincenal' ? 'selected' : ''}>Cada quincena</option><option value="semanal" ${editGoal?.frecuenciaPlan === 'semanal' ? 'selected' : ''}>Cada semana</option><option value="mensual" ${editGoal?.frecuenciaPlan === 'mensual' ? 'selected' : ''}>Cada mes</option></select></div>
            <div><label class="text-[10px] text-muted block mb-1">Tasa anual % (si rinde)</label><input id="gTasa" type="number" step="0.1" min="0" max="100" value="${editGoal ? Number(editGoal.tasaAnual || 0) : 0}" placeholder="Ej. 12.0" class="fp-input w-full px-3 py-2 tabular-nums"></div>
            <div><label class="text-[10px] text-muted block mb-1">Cuenta donde ahorras (opc.)</label><select id="gCta" class="fp-input w-full px-2 py-2"><option value="">Sin vincular</option>${db.cuentas.filter(c => c.tipo !== 'credito').map(c => `<option value="${c.id}" ${Number(editGoal?.cuentaId) === c.id ? 'selected' : ''}>${esc(c.nombre)}${Number(c.tasaAnual) > 0 ? ' (' + c.tasaAnual + '%)' : ''}</option>`).join('')}</select></div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input id="gDesc" type="text" value="${editGoal ? esc(editGoal.descripcion || '') : ''}" placeholder="Descripción opcional..." class="fp-input sm:col-span-2 px-3 py-2">
            <input id="gLim" type="date" value="${editGoal ? esc(editGoal.fechaLimite || '') : ''}" class="fp-input px-2.5 py-2" title="Fecha límite opcional">
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" onclick="ui.editGoalId=null;ui.openForm=null;render()" class="tap fp-btn-ghost px-3.5 py-2">Cancelar</button>
            <button type="submit" class="tap fp-btn-pos px-5 py-2">${editGoal ? 'Guardar Cambios' : 'Crear Meta'}</button>
          </div>
        </form>
      ` : ''}

      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${db.metas.length ? db.metas.map(g => {
          const gm = getGoalMetrics(g);
          const showHist = ui.goalHistId === g.id;
          const freqTxt = g.frecuenciaPlan === 'semanal' ? 'sem' : g.frecuenciaPlan === 'mensual' ? 'mes' : 'qna';
          const linkedName = g.cuentaId ? getAccountName(g.cuentaId) : '';
          return `
            <div class="fp-card p-4 space-y-3">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-3 min-w-0">
                  ${renderSvgRing(gm.pct, 54, 5, 'var(--green)')}
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-[10px] uppercase font-bold text-vio">${esc(g.tipoObjetivo || 'Meta')}</span>
                      ${gm.tasaEfectiva > 0 ? `<span class="px-1.5 py-0.5 rounded bg-pos-soft text-pos text-[9px] font-extrabold">${gm.tasaEfectiva}% anual</span>` : ''}
                    </div>
                    <h4 class="font-extrabold text-sm truncate">${esc(g.nombre)}</h4>
                    <p class="text-[11px] text-muted tabular-nums"><strong>${fmtCents(g.acumuladoCents)}</strong> / ${fmtCents(g.objetivoCents)} <span class="text-[10px]">(Falta ${fmtCents(gm.faltante, false)})</span></p>
                  </div>
                </div>
                <div class="flex gap-1 shrink-0">
                  <button onclick="openEditGoal(${g.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-vio" title="Editar plan y tasa"><i class="fa-solid fa-pen text-[11px]"></i></button>
                  <button onclick="confirmDeleteGoal(${g.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-neg" title="Eliminar"><i class="fa-solid fa-trash text-[11px]"></i></button>
                </div>
              </div>

              <!-- CAJA DE TIEMPO ESTIMADO SEGÚN DEPÓSITO -->
              <div class="fp-soft p-3 space-y-1.5">
                <div class="flex justify-between items-center gap-2">
                  <span class="text-[10px] uppercase font-bold text-muted"><i class="fa-regular fa-clock mr-1 text-vio"></i>Tiempo estimado</span>
                  ${linkedName ? `<span class="text-[10px] text-muted">En: <strong>${esc(linkedName)}</strong></span>` : ''}
                </div>
                ${gm.simPlan ? `
                  <p class="font-extrabold text-xs text-pos">${esc(gm.simPlan.resumenCorto)}</p>
                  <p class="text-[10px] text-muted">Depositando <strong>${fmtCents(g.aportePlanCents, false)}/${freqTxt}</strong>${gm.simPlan.interesesGanadosCents > 0 ? ` • Ganarías aprox. <strong class="text-pos">+${fmtCents(gm.simPlan.interesesGanadosCents)}</strong> en intereses` : ''}</p>
                  ${gm.aceleradorTexto ? `<p class="text-[10px] text-vio font-semibold"><i class="fa-solid fa-bolt mr-1"></i>${esc(gm.aceleradorTexto)}</p>` : ''}
                ` : `<p class="text-[11px] text-muted">${esc(gm.proyeccionTexto)} <button onclick="openEditGoal(${g.id})" class="text-vio font-bold ml-1">Configurar depósito</button></p>`}
              </div>

              ${gm.diasRestantes ? `
                <div class="grid grid-cols-4 gap-1.5 text-center text-[10px] fp-soft p-2 tabular-nums">
                  <div><span class="text-muted block">Diario</span><strong>${fmtCents(gm.reqDiario, false)}</strong></div>
                  <div><span class="text-muted block">Semanal</span><strong>${fmtCents(gm.reqSemanal, false)}</strong></div>
                  <div><span class="text-muted block">Quincenal</span><strong class="text-vio">${fmtCents(gm.reqQuincenal, false)}</strong></div>
                  <div><span class="text-muted block">Mensual</span><strong>${fmtCents(gm.reqMensual, false)}</strong></div>
                </div>
              ` : ''}

              <div class="flex gap-2">
                <input id="gAp-${g.id}" type="number" step="0.01" value="${fromCents(g.aportePlanCents || gm.reqQuincenal || toCents(500))}" class="fp-input flex-1 px-3 py-1.5 font-bold tabular-nums">
                <button onclick="addGoalContribution(${g.id}, 1)" class="tap fp-btn-pos px-3.5 py-1.5">+ Depositar</button>
                <button onclick="addGoalContribution(${g.id}, -1)" class="tap fp-btn-ghost px-3 py-1.5 text-neg">-</button>
                <button onclick="ui.goalHistId=(ui.goalHistId===${g.id}?null:${g.id});render()" class="tap fp-btn-ghost px-2.5 py-1.5 text-muted" title="Ver historial"><i class="fa-solid fa-clock-rotate-left"></i></button>
              </div>

              ${showHist ? `
                <div class="fp-soft p-2.5 max-h-36 overflow-y-auto fp-divider text-[11px]">
                  ${(g.aportaciones && g.aportaciones.length) ? g.aportaciones.slice(0, 10).map(ap => `
                    <div class="py-1 flex justify-between">
                      <span class="text-muted">${esc(ap.fecha)}</span>
                      <strong class="tabular-nums ${ap.montoCents >= 0 ? 'text-pos' : 'text-neg'}">${ap.montoCents >= 0 ? '+' : ''}${fmtCents(ap.montoCents)}</strong>
                    </div>
                  `).join('') : '<p class="text-muted text-center py-1">Sin depósitos registrados aún.</p>'}
                </div>
              ` : ''}
            </div>
          `;
        }).join('') : '<div class="fp-card p-8 text-center text-muted col-span-2">Sin metas creadas. Toca <strong>+ Nueva Meta</strong> arriba para ver cuánto tiempo tardarías según tus depósitos.</div>'}
      </div>
    `;
  }

  return `
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Total Ahorro</span><strong class="text-lg font-black text-pos tabular-nums">${fmtCents(s.ahorroAcumuladoCents)}</strong></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">En Metas</span><strong class="text-lg font-black text-vio tabular-nums">${fmtCents(s.metasCents)}</strong></div>
      <div onclick="navigate('rendimiento')" class="fp-card p-3.5 cursor-pointer tap"><span class="text-[10px] uppercase text-muted font-bold block">Rindiendo Interés</span><strong class="text-lg font-black text-pos tabular-nums">${fmtCents(ys.capitalRendCents)}</strong><span class="text-[10px] text-pos font-bold">+${fmtCents(ys.mensualTotalCents)}/m →</span></div>
      <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Emergencia</span><strong class="text-lg font-black tabular-nums">${fmtCents(s.fondoEmergenciaCents)}</strong></div>
    </div>
    <div class="flex flex-wrap justify-between items-center gap-2">
      <div class="flex flex-wrap gap-1.5">
        <button onclick="ui.ahorroTab='metas';render()" class="fp-pill tap ${ui.ahorroTab !== 'apartados' && ui.ahorroTab !== 'emergencia' ? 'active' : ''}">Metas (${db.metas.length})</button>
        <button onclick="ui.ahorroTab='apartados';render()" class="fp-pill tap ${ui.ahorroTab === 'apartados' ? 'active' : ''}">Apartados (${db.apartados.length})</button>
        <button onclick="ui.ahorroTab='emergencia';render()" class="fp-pill tap ${ui.ahorroTab === 'emergencia' ? 'active' : ''}">Emergencia</button>
      </div>
      <button onclick="navigate('rendimiento')" class="tap px-3 py-1.5 rounded-xl bg-pos-soft text-pos text-xs font-extrabold"><i class="fa-solid fa-seedling mr-1"></i>Ver Rendimientos (${ys.cuentasRend.length})</button>
    </div>
    ${body}
  `;
}

// ==================== 8. RENDIMIENTOS (CUENTAS CON INTERÉS — VISTA DIRECTA) ====================
function renderRendimiento() {
  const ys = getSavingsAccountsSummary(db);
  let body = '';

const simOut = simulateCompoundGrowth(toCents(ui.simInit), toCents(ui.simMonthly), Number(ui.simRate), Number(ui.simYears) * 12, 0);
    body = `
      <!-- KPIs DE CUENTAS CON INTERÉS -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Capital Productivo</span><strong class="text-lg font-black tabular-nums">${fmtCents(ys.capitalRendCents)}</strong><span class="text-[10px] text-pos font-bold">${ys.tasaPromedio}% anual prom.</span></div>
        <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Ganancia Diaria Est.</span><strong class="text-lg font-black text-pos tabular-nums">+${fmtCents(ys.diarioTotalCents)}</strong><span class="text-[10px] text-muted">por día</span></div>
        <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Ganancia Mensual Est.</span><strong class="text-lg font-black text-pos tabular-nums">+${fmtCents(ys.mensualTotalCents)}</strong><span class="text-[10px] text-muted">interés compuesto</span></div>
        <div class="fp-card p-3.5"><span class="text-[10px] uppercase text-muted font-bold block">Proyección 1 Año</span><strong class="text-lg font-black text-vio tabular-nums">+${fmtCents(ys.anualTotalCents)}</strong><span class="text-[10px] text-muted">solo por intereses</span></div>
      </div>

      ${ys.dineroOciosoCents > toCents(500) ? `
        <div class="fp-card p-3.5 flex flex-wrap justify-between items-center gap-2 text-xs border-l-4" style="border-left-color: var(--amber);">
          <div>
            <strong class="text-warn"><i class="fa-solid fa-lightbulb mr-1.5"></i>Dinero ocioso detectado: ${fmtCents(ys.dineroOciosoCents)} al 0%</strong>
            <p class="text-[11px] text-muted mt-0.5">Si lo pasas a una cuenta al ${ys.tasaRef}% anual${ys.mejorCuentaNombre ? ' (' + esc(ys.mejorCuentaNombre) + ')' : ''}, generarías aprox. <strong class="text-pos">+${fmtCents(ys.costoOportunidadAnualCents)}/año</strong> extra manteniendo tus pagos cubiertos.</p>
          </div>
          <button onclick="openQuickTransferFromAcct(null)" class="tap px-3 py-1.5 rounded-lg bg-vio-soft text-vio font-bold">⇄ Mover dinero</button>
        </div>
      ` : ''}

      <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
        <span class="text-muted">Registra tus Cajitas, SOFIPOs, CETES o pagarés con su tasa anual real (editable).</span>
        <div class="flex flex-wrap gap-1.5">
          <button onclick="runYieldStrategyAI()" class="tap px-3 py-2 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Estrategia IA</button>
          <button onclick="toggleForm('yieldAcct')" class="tap fp-btn-pos px-3.5 py-2">${ui.openForm === 'yieldAcct' ? 'Cerrar' : '+ Cuenta de Ahorro'}</button>
        </div>
      </div>

      ${ui.yieldAIResult ? `
        <div class="fp-card p-4 space-y-2 text-xs border-l-4" style="border-left-color: var(--accent);">
          <div class="flex justify-between items-center">
            <strong class="text-vio"><i class="fa-solid fa-seedling mr-1.5"></i>${esc(ui.yieldAIResult.titulo || 'Estrategia de Rendimiento')} ${ui.yieldAIResult.modelUsed ? '(' + esc(ui.yieldAIResult.modelUsed) + ')' : ''}</strong>
            <button onclick="ui.yieldAIResult=null;render()" class="text-muted">✕</button>
          </div>
          <p class="text-muted">${esc(ui.yieldAIResult.resumen || '')}</p>
          ${Array.isArray(ui.yieldAIResult.consejos) && ui.yieldAIResult.consejos.length ? `<ul class="list-disc pl-4 space-y-1">${ui.yieldAIResult.consejos.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
        </div>
      ` : ''}

      ${ui.openForm === 'yieldAcct' ? `
        <form onsubmit="event.preventDefault();addYieldAccountQuick()" class="fp-card p-4 space-y-3 text-xs sheet-in border-l-4" style="border-left-color: var(--green);">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] font-bold uppercase text-muted mr-1">Plantillas (tasas editables):</span>
            ${[['Cajita Nu', 12, 'diaria', 0], ['Nu Turbo', 15, 'diaria', 25000], ['Mercado Pago', 14, 'diaria', 23000], ['CETES Directo', 10, 'mensual', 0], ['Stori Cuenta+', 12.5, 'diaria', 0], ['Klar', 11.5, 'diaria', 0]].map(([nm, rt, cp, tp]) => `
              <button type="button" onclick="fillYieldPreset('${nm}',${rt},'${cp}',${tp})" class="tap px-2.5 py-1 rounded-lg fp-soft text-[11px] font-bold hover:text-pos">${nm}</button>
            `).join('')}
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div><label class="text-[10px] text-muted block mb-1">Nombre cuenta</label><input id="yaNom" type="text" placeholder="Ej. Cajita Nu" required class="fp-input w-full px-3 py-2"></div>
            <div><label class="text-[10px] text-muted block mb-1">Saldo actual ($)</label><input id="yaSal" type="number" step="0.01" placeholder="5000" required class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
            <div><label class="text-[10px] text-muted block mb-1">Tasa anual GAT (%)</label><input id="yaTasa" type="number" step="0.1" value="12" required class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
            <div><label class="text-[10px] text-muted block mb-1">Capitalización</label><select id="yaCap" class="fp-input w-full px-2.5 py-2"><option value="diaria">Diaria</option><option value="mensual">Mensual</option><option value="anual">Anual</option></select></div>
            <div><label class="text-[10px] text-muted block mb-1">Tope con rendimiento (0=sin tope)</label><input id="yaTope" type="number" step="100" value="0" class="fp-input w-full px-3 py-2 tabular-nums"></div>
            <div><label class="text-[10px] text-muted block mb-1">Aporte mensual planeado ($)</label><input id="yaApo" type="number" step="50" value="1000" class="fp-input w-full px-3 py-2 tabular-nums"></div>
          </div>
          <div class="flex justify-end gap-2">
            <button type="button" onclick="ui.openForm=null;render()" class="tap fp-btn-ghost px-3.5 py-2">Cancelar</button>
            <button type="submit" class="tap fp-btn-pos px-4 py-2">Guardar Cuenta de Ahorro</button>
          </div>
        </form>
      ` : ''}

      <!-- LISTA DE CUENTAS CON RENDIMIENTO Y PROYECCIONES -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${ys.cuentasRend.length ? ys.cuentasRend.map(c => {
          const ym = getAccountYieldMetrics(c);
          return `
            <div class="fp-card p-4 space-y-3 border-t-2" style="border-top-color: var(--green);">
              <div class="flex justify-between items-start gap-2">
                <div>
                  <div class="flex items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-full bg-pos-soft text-pos text-[10px] font-extrabold">${ym.tasa}% anual</span>
                    <span class="text-[10px] text-muted capitalize">Cap. ${esc(c.capitalizacion || 'diaria')}</span>
                  </div>
                  <h4 class="font-extrabold text-sm mt-1">${esc(c.nombre)}</h4>
                  <p class="text-2xl font-black tabular-nums mt-0.5">${fmtCents(c.saldoCents)}</p>
                  ${c.topeRendimientoCents > 0 ? `<span class="text-[10px] text-muted">Tope: ${fmtCents(c.topeRendimientoCents, false)}${ym.excedenteSinTasaCents > 0 ? ' • <strong class="text-warn">Excedente sin tasa: ' + fmtCents(ym.excedenteSinTasaCents, false) + '</strong>' : ''}</span>` : ''}
                </div>
                <button onclick="openEditAccount(${c.id})" class="tap w-8 h-8 rounded-lg fp-soft text-muted hover:text-vio" title="Editar tasa o tope"><i class="fa-solid fa-pen text-[11px]"></i></button>
              </div>

              <div class="grid grid-cols-3 gap-1.5 text-center fp-soft p-2.5 tabular-nums">
                <div><span class="text-[10px] text-muted block">Diario</span><strong class="text-pos">+${fmtCents(ym.diarioCents)}</strong></div>
                <div><span class="text-[10px] text-muted block">Mensual</span><strong class="text-pos">+${fmtCents(ym.mensualCents)}</strong></div>
                <div><span class="text-[10px] text-muted block">Anual</span><strong class="text-vio">+${fmtCents(ym.anualSoloSaldoCents)}</strong></div>
              </div>

              <!-- PROYECCIONES A 3M, 6M, 1A, 3A -->
              <div class="space-y-1 text-[11px]">
                <span class="text-[10px] uppercase font-bold text-muted block">Estimación de crecimiento ${Number(c.aporteMensualPlanCents) > 0 ? '(con +' + fmtCents(c.aporteMensualPlanCents, false) + '/mes)' : '(solo saldo actual)'}</span>
                <div class="grid grid-cols-4 gap-1.5 text-center tabular-nums">
                  <div class="fp-soft p-1.5"><span class="text-[9px] text-muted block">3 meses</span><strong>${fmtCents(ym.p3m.saldoFinalCents, false)}</strong></div>
                  <div class="fp-soft p-1.5"><span class="text-[9px] text-muted block">6 meses</span><strong>${fmtCents(ym.p6m.saldoFinalCents, false)}</strong></div>
                  <div class="fp-soft p-1.5"><span class="text-[9px] text-muted block">1 año</span><strong class="text-pos">${fmtCents(ym.p12m.saldoFinalCents, false)}</strong></div>
                  <div class="fp-soft p-1.5"><span class="text-[9px] text-muted block">3 años</span><strong class="text-vio">${fmtCents(ym.p36m.saldoFinalCents, false)}</strong></div>
                </div>
              </div>

              <div class="flex flex-wrap gap-1.5 pt-1">
                <button onclick="registerAccountYield(${c.id})" class="tap fp-btn-pos px-3 py-1.5"><i class="fa-solid fa-seedling mr-1"></i>Registrar intereses</button>
                <button onclick="openQuickTransferFromAcct(${c.id})" class="tap fp-btn-ghost px-3 py-1.5 text-vio">⇄ Mover dinero</button>
              </div>
            </div>
          `;
        }).join('') : '<div class="fp-card p-8 text-center text-muted col-span-2">Aún no tienes cuentas con tasa de interés configurada. Toca <strong>+ Cuenta de Ahorro</strong> o edita alguna cuenta existente para ponerle su tasa anual %.</div>'}
      </div>

      <!-- SIMULADOR INTERACTIVO DE INTERÉS COMPUESTO -->
      <div class="fp-card p-4 space-y-3 text-xs">
        <div>
          <h4 class="font-extrabold text-sm"><i class="fa-solid fa-calculator text-vio mr-1.5"></i>Simulador de Crecimiento (Interés Compuesto)</h4>
          <p class="text-[11px] text-muted">Calcula cuánto crecería tu dinero combinando saldo inicial, depósito mensual y tasa anual constante (estimación antes de impuestos).</p>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div><label class="text-[10px] text-muted block mb-1">Saldo inicial ($)</label><input type="number" step="500" value="${ui.simInit}" oninput="ui.simInit=Number(this.value)||0;render()" class="fp-input w-full px-3 py-1.5 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Depósito mensual ($)</label><input type="number" step="100" value="${ui.simMonthly}" oninput="ui.simMonthly=Number(this.value)||0;render()" class="fp-input w-full px-3 py-1.5 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Tasa anual (%)</label><input type="number" step="0.5" min="0" max="50" value="${ui.simRate}" oninput="ui.simRate=Number(this.value)||0;render()" class="fp-input w-full px-3 py-1.5 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Plazo (años)</label><input type="number" min="1" max="30" value="${ui.simYears}" oninput="ui.simYears=Math.min(30,Math.max(1,Number(this.value)||1));render()" class="fp-input w-full px-3 py-1.5 font-bold tabular-nums"></div>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center fp-soft p-3 tabular-nums">
          <div><span class="text-[10px] text-muted block">Total Aportado</span><strong class="text-sm">${fmtCents(toCents(ui.simInit) + simOut.aportadoCents, false)}</strong></div>
          <div><span class="text-[10px] text-muted block">Intereses Ganados</span><strong class="text-sm text-pos">+${fmtCents(simOut.interesesCents, false)}</strong></div>
          <div><span class="text-[10px] text-muted block">Monto Final (${ui.simYears}a)</span><strong class="text-base text-vio">${fmtCents(simOut.saldoFinalCents, false)}</strong></div>
        </div>
      </div>
    `;
  return body;
}

// ==================== 9. CONTADOR IA (VISTA DIRECTA) ====================
function renderIA() {
  let body = '';

const prompts = [
      '¿Cuánto he gastado este mes?',
      '¿Cuánto he gastado en alimentación?',
      '¿Cuánto puedo gastar hoy?',
      '¿Qué pasaría si ahorro $500 adicionales por quincena?',
      '¿Cuándo terminaré de pagar mis deudas?',
      '¿Cuánto rendimiento generan mis cuentas de ahorro?',
      '¿En cuánto tiempo terminaré mis metas actuales?'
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
  return body;
}

// ==================== 10. ANÁLISIS Y REPORTES ====================
function renderAnalisis() {
  const s = getFinancialSummary(db, ui.periodMode);
  const an = getAnalytics(db);
  const hs = getFinancialHealthScore(db);
  let body = '';

  if (ui.anTab === 'reportes') {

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
  } else {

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
      ${(() => {
        const nw = getNetWorthProjection12M(db);
        return `
          <div class="fp-card p-4 space-y-2 text-xs border-l-4" style="border-left-color: var(--green);">
            <div class="flex flex-wrap justify-between items-center gap-2">
              <div>
                <span class="text-[10px] uppercase font-bold text-pos">Proyección de Patrimonio a 12 Meses</span>
                <p class="text-2xl font-black tabular-nums mt-0.5">${fmtCents(nw.projected12MCents)}</p>
              </div>
              <div class="text-right tabular-nums text-[11px]">
                <span class="block text-muted">Actual: <strong>${fmtCents(nw.actualCents)}</strong></span>
                <span class="block text-pos">Intereses est. 12m: <strong>+${fmtCents(nw.intereses12MCents)}</strong></span>
              </div>
            </div>
            <p class="text-[11px] text-muted">${esc(nw.supuesto)}</p>
          </div>
        `;
      })()}
    `;
  }

  return `
    <div class="flex flex-wrap justify-between items-center gap-2">
      <div class="flex gap-1.5">
        <button onclick="ui.anTab='stats';render()" class="fp-pill tap ${ui.anTab !== 'reportes' ? 'active' : ''}">Estadísticas y Gráficas</button>
        <button onclick="ui.anTab='reportes';render()" class="fp-pill tap ${ui.anTab === 'reportes' ? 'active' : ''}">Reportes (CSV / Excel / PDF)</button>
      </div>
      <button onclick="navigate('ia')" class="tap px-3 py-1.5 rounded-xl bg-vio-soft text-vio text-xs font-extrabold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Abrir Contador IA</button>
    </div>
    ${body}
  `;
}

// ==================== CAJÓN DE MENÚ MÓVIL (TODAS LAS SECCIONES A 1 TOQUE) ====================
function renderMobileMenuHtml() {
  const s = getFinancialSummary(db, ui.periodMode);
  const ys = getSavingsAccountsSummary(db);
  const proxCount = getCalendarEvents(db).filter(e => !e.realizado && e.tipo !== 'nomina' && e.tipo !== 'corte_tc' && e.fecha >= hoy()).length;
  const debtCount = db.deudas.filter(d => d.saldoPendienteCents > 0).length;

  const tiles = [
    { id: 'tarjetas', label: 'Mis Tarjetas', sub: fmtCents(s.activosCents, false) + ' (' + db.cuentas.length + ')', icon: 'fa-wallet', cls: 'bg-pos-soft text-pos' },
    { id: 'calendario', label: 'Calendario Pagos', sub: proxCount + ' próximo(s)', icon: 'fa-calendar-days', cls: 'bg-vio-soft text-vio' },
    { id: 'movimientos', label: 'Movimientos', sub: db.movimientos.length + ' registros', icon: 'fa-right-left', cls: 'fp-soft text-muted' },
    { id: 'presupuesto', label: 'Presupuesto', sub: fmtCents(s.presupuestoRestanteCents, false) + ' libre', icon: 'fa-sliders', cls: 'bg-warn-soft text-warn' },
    { id: 'ahorro', label: 'Ahorro y Metas', sub: fmtCents(s.ahorroAcumuladoCents, false), icon: 'fa-piggy-bank', cls: 'bg-vio-soft text-vio' },
    { id: 'rendimiento', label: 'Rendimientos', sub: '+' + fmtCents(ys.mensualTotalCents, false) + '/mes', icon: 'fa-seedling', cls: 'bg-pos-soft text-pos' },
    { id: 'deudas', label: 'Deudas y MSI', sub: debtCount ? fmtCents(s.pasivosDeudasCents, false) : 'Sin deudas', icon: 'fa-file-invoice-dollar', cls: 'bg-neg-soft text-neg' },
    { id: 'ia', label: 'Contador IA', sub: 'Consultar ahora', icon: 'fa-wand-magic-sparkles', cls: 'bg-vio-soft text-vio' },
    { id: 'analisis', label: 'Análisis / PDF', sub: 'Gráficas y Excel', icon: 'fa-chart-pie', cls: 'fp-soft text-muted' },
    { id: 'config', label: 'Configuración', sub: 'Gmail, PIN, Sheets', icon: 'fa-gear', cls: 'fp-soft text-muted' }
  ];

  return `
    <div class="flex justify-between items-center mb-4">
      <div>
        <span class="text-[10px] uppercase font-extrabold text-vio tracking-wider">Finanzas Pro 7.0</span>
        <h3 class="text-base font-extrabold">Todas las Secciones</h3>
      </div>
      <button onclick="closeMobileMenu()" class="tap w-8 h-8 rounded-full fp-soft text-muted">✕</button>
    </div>

    <div class="grid grid-cols-2 gap-2.5 text-xs mb-4">
      ${tiles.map(t => `
        <button onclick="closeMobileMenu();navigate('${t.id}')" class="tap fp-tile p-3 text-left flex items-center gap-2.5 ${ui.route === t.id ? 'ring-2 ring-[#6366F1]' : ''}">
          <div class="w-9 h-9 rounded-xl ${t.cls} flex items-center justify-center shrink-0"><i class="fa-solid ${t.icon}"></i></div>
          <div class="min-w-0">
            <strong class="block truncate">${t.label}</strong>
            <span class="text-[10px] text-muted truncate block tabular-nums">${esc(t.sub)}</span>
          </div>
        </button>
      `).join('')}
    </div>

    <div class="grid grid-cols-2 gap-2 pt-3 border-t border-fp text-xs">
      <button onclick="closeMobileMenu();openQuickTransferFromAcct(null)" class="tap fp-btn-primary py-2.5 flex items-center justify-center gap-1.5"><i class="fa-solid fa-right-left"></i><span>Transferir tarjetas</span></button>
      <button onclick="closeMobileMenu();openRitualQuincena()" class="tap fp-btn-pos py-2.5 flex items-center justify-center gap-1.5"><i class="fa-solid fa-calendar-check"></i><span>Ritual Quincena</span></button>
    </div>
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
            <button onclick="loadCloudDB(true)" class="tap px-2.5 py-1.5 rounded-lg bg-pos-soft text-pos font-bold"><i class="fa-solid fa-arrows-rotate mr-1"></i>Sincronizar</button>
            <button onclick="openApplePayGuide()" class="tap px-2.5 py-1.5 rounded-lg bg-vio-soft text-vio font-bold"><i class="fa-brands fa-apple mr-1"></i>Apple Pay</button>
            <button onclick="testAIConnection()" class="tap px-2.5 py-1.5 rounded-lg fp-soft text-muted font-bold">Probar IA</button>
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

        <form onsubmit="event.preventDefault();saveAutoConfig()" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label class="text-[10px] text-muted block mb-1">Correo para reportes (vacío = tu Gmail)</label>
            <input id="autoEmail" type="email" value="${esc(db.config.emailReporte || '')}" placeholder="tu@gmail.com" class="fp-input w-full px-3 py-2">
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Tu nombre (para detectar traspasos propios)</label>
            <input id="autoTitular" type="text" value="${esc(db.config.titularNombre || '')}" placeholder="Ej. Jorge Martínez" class="fp-input w-full px-3 py-2">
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
              <option value="inbox" ${!db.config.gmailAutoConfirm ? 'selected' : ''}>Bandeja "Por confirmar" (Recomendado)</option>
              <option value="auto" ${db.config.gmailAutoConfirm ? 'selected' : ''}>Directo (traspasos igual piden confirmar)</option>
            </select>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Bancos extra (opc.)</label>
            <div class="flex gap-1.5">
              <input id="autoExtra" type="text" value="${esc(db.config.gmailBancosExtra || '')}" placeholder="liverpool, amazon" class="fp-input flex-1 px-2.5 py-2 min-w-0">
              <button type="submit" class="tap fp-btn-primary px-3 py-2 shrink-0">Guardar</button>
            </div>
          </div>
        </form>

        <div class="fp-soft p-2.5 flex flex-wrap justify-between items-center gap-2 text-[11px]">
          <span class="text-muted"><i class="fa-regular fa-clock mr-1 text-vio"></i>Leyendo Gmail solo desde: <strong style="color:var(--text-main);">${db.config.gmailDesdeTs ? new Date(db.config.gmailDesdeTs).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : 'Ahora'}</strong></span>
          <div class="flex flex-wrap gap-1.5">
            <button onclick="resetGmailCutoffNow()" class="tap px-2.5 py-1 rounded-lg bg-vio-soft text-vio font-bold">Fijar corte a AHORA</button>
            <button onclick="confirmCleanGmailImports()" class="tap px-2.5 py-1 rounded-lg bg-neg-soft text-neg font-bold">Limpiar errores de Gmail</button>
          </div>
        </div>

        <div class="flex flex-wrap gap-2 pt-1">
          <button onclick="setupBackendTriggers()" class="tap fp-btn-pos px-3.5 py-2"><i class="fa-solid fa-play mr-1"></i>Activar Automático</button>
          <button onclick="scanGmailNow(2)" class="tap px-3.5 py-2 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-envelope-open-text mr-1"></i>Revisar Gmail ahora</button>
          <button onclick="sendTestEmailReport()" class="tap fp-btn-ghost px-3.5 py-2"><i class="fa-solid fa-paper-plane mr-1 text-pos"></i>Enviar reporte de prueba</button>
          <button onclick="removeBackendTriggers()" class="tap px-3 py-2 rounded-xl bg-neg-soft text-neg font-bold"><i class="fa-solid fa-pause mr-1"></i>Pausar</button>
        </div>

        <div id="autoDiagResult" class="hidden fp-soft p-2.5 text-[11px] font-semibold text-vio"></div>
      </div>

      <!-- Notificaciones Push y Bot Interactivo de Telegram -->
      <div class="fp-card p-4 space-y-3 lg:col-span-2 border-l-4" style="border-left-color: var(--accent);">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 class="font-extrabold text-sm"><i class="fa-brands fa-telegram text-vio mr-1.5"></i>Notificaciones y Bot de Telegram (Contador 24/7)</h3>
            <p class="text-[11px] text-muted mt-0.5">Botones de 1 toque (Confirmar Gmail, Pagar recibos, Deshacer), <strong>notas de voz</strong>, <strong>fotos de tickets</strong>, cuadre rápido (<code>saldo bbva 4500</code>) y alertas push 9 AM.</p>
          </div>
          ${ui.telegramStatus && ui.telegramStatus.configured
            ? `<span class="px-2.5 py-1 rounded-full bg-pos-soft text-pos text-[10px] font-extrabold"><i class="fa-solid fa-circle-check mr-1"></i>Conectado${ui.telegramStatus.chatIdMasked ? ' (' + esc(ui.telegramStatus.chatIdMasked) + ')' : ''}</span>`
            : `<span class="px-2.5 py-1 rounded-full fp-soft text-muted text-[10px] font-bold">Sin vincular</span>`}
        </div>

        <form onsubmit="event.preventDefault();saveAndConnectTelegram()" class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label class="text-[10px] text-muted block mb-1">1. Token del Bot (de @BotFather)</label>
              <input id="tgToken" type="password" autocomplete="off" placeholder="${ui.telegramStatus && ui.telegramStatus.configured ? 'Guardado en servidor (vacío para conservar)' : '123456:ABC-DEF...'}" class="fp-input w-full px-3 py-2">
            </div>
            <div>
              <label class="text-[10px] text-muted block mb-1">2. Tu Chat ID privado</label>
              <div class="flex gap-1.5">
                <input id="tgChatId" type="text" inputmode="numeric" placeholder="${ui.telegramStatus && ui.telegramStatus.chatIdMasked ? esc(ui.telegramStatus.chatIdMasked) : 'Pulsa Detectar tras enviar /start'}" class="fp-input flex-1 px-3 py-2 min-w-0 tabular-nums">
                <button type="button" onclick="detectTelegramChatId()" class="tap px-3 py-2 rounded-xl bg-vio-soft text-vio font-bold shrink-0" title="Envía /start a tu bot y pulsa aquí">Detectar</button>
              </div>
            </div>
            <div class="flex items-end">
              <button type="submit" class="tap fp-btn-primary w-full py-2.5"><i class="fa-solid fa-plug mr-1"></i>Guardar y Conectar Bot</button>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <label class="fp-soft p-2.5 flex items-center gap-2 cursor-pointer">
              <input id="tgAlDue" type="checkbox" ${db.config.telegramAlertDue !== false ? 'checked' : ''} class="accent-[#6366F1]">
              <span>Pagos y deudas (9 AM)</span>
            </label>
            <label class="fp-soft p-2.5 flex items-center gap-2 cursor-pointer">
              <input id="tgAlGmail" type="checkbox" ${db.config.telegramAlertGmail !== false ? 'checked' : ''} class="accent-[#10B981]">
              <span>Cargos de Gmail</span>
            </label>
            <label class="fp-soft p-2.5 flex items-center gap-2 cursor-pointer">
              <input id="tgAlBudget" type="checkbox" ${db.config.telegramAlertBudget !== false ? 'checked' : ''} class="accent-[#F59E0B]">
              <span>Topes presupuesto</span>
            </label>
            <label class="fp-soft p-2.5 flex items-center gap-2 cursor-pointer">
              <input id="tgAlQuincena" type="checkbox" ${db.config.telegramAlertQuincena !== false ? 'checked' : ''} class="accent-[#6366F1]">
              <span>Ritual Quincena</span>
            </label>
          </div>
        </form>

        <div class="flex flex-wrap justify-between items-center gap-2 pt-1">
          <div class="flex flex-wrap gap-1.5">
            <button onclick="sendTelegramTest('ping')" class="tap fp-btn-ghost px-3 py-1.5"><i class="fa-solid fa-paper-plane mr-1 text-vio"></i>Enviar prueba</button>
            <button onclick="sendTelegramTest('daily')" class="tap fp-btn-ghost px-3 py-1.5"><i class="fa-solid fa-bell mr-1 text-pos"></i>Probar alerta 9 AM</button>
            ${ui.telegramStatus && ui.telegramStatus.configured ? `<button onclick="disconnectTelegram()" class="tap px-3 py-1.5 rounded-xl bg-neg-soft text-neg font-bold">Desconectar</button>` : ''}
          </div>
          <span class="text-[10px] text-muted">Comandos en el chat: <strong>/resumen</strong> · <strong>/tarjetas</strong> · <strong>/pagos</strong> · <em>"120 tacos"</em> · preguntas IA</span>
        </div>

        <div id="tgDiagResult" class="hidden fp-soft p-2.5 text-[11px] font-semibold text-vio"></div>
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
