// ==================== FINANZAS PRO 6.2 — VISTAS PRINCIPALES (INICIO, TARJETAS, MOVS, CALENDARIO) ====================

const NAV_GROUPS = [
  {
    titulo: 'Día a día',
    items: [
      { id: 'inicio', label: 'Inicio', icon: 'fa-house' },
      { id: 'tarjetas', label: 'Mis Tarjetas', icon: 'fa-wallet', badgeFn: () => `${db.cuentas.length}` },
      { id: 'movimientos', label: 'Movimientos', icon: 'fa-right-left' },
      { id: 'calendario', label: 'Calendario Pagos', icon: 'fa-calendar-days', badgeFn: () => {
        const c = getCalendarEvents(db).filter(e => !e.realizado && e.tipo !== 'nomina' && e.tipo !== 'corte_tc' && e.fecha >= hoy()).length;
        return c > 0 ? String(c) : '';
      }}
    ]
  },
  {
    titulo: 'Control y Ahorro',
    items: [
      { id: 'presupuesto', label: 'Presupuesto', icon: 'fa-sliders' },
      { id: 'ahorro', label: 'Ahorro y Metas', icon: 'fa-piggy-bank' },
      { id: 'rendimiento', label: 'Rendimientos', icon: 'fa-seedling' },
      { id: 'deudas', label: 'Deudas y MSI', icon: 'fa-file-invoice-dollar', badgeFn: () => {
        const c = db.deudas.filter(d => d.saldoPendienteCents > 0).length;
        return c > 0 ? String(c) : '';
      }}
    ]
  },
  {
    titulo: 'Inteligencia',
    items: [
      { id: 'ia', label: 'Contador IA', icon: 'fa-wand-magic-sparkles' },
      { id: 'analisis', label: 'Análisis y Reportes', icon: 'fa-chart-pie' }
    ]
  }
];

const MAIN_NAV = NAV_GROUPS.reduce((acc, g) => acc.concat(g.items), []);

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
  const ys = getSavingsAccountsSummary(db);
  const ultimos = db.movimientos.slice(0, 6);
  const radarPagos = getUpcomingPaymentsRadar(db, 14);
  const proximos = radarPagos.slice(0, 5);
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

  const activeDebts = db.deudas.filter(d => d.saldoPendienteCents > 0).length;

  return `
    <!-- 1. BARRA UNIVERSAL INTELIGENTE -->
    <div class="space-y-2">
      <form onsubmit="event.preventDefault();submitQuickLine()" class="fp-card p-2 flex items-center gap-1.5">
        <input id="quickLineInput" type="text" autocomplete="off"
          placeholder='Escribe un gasto ("120 tacos") o orden IA ("aparta 500 y pagué 400 de luz")...'
          class="flex-1 bg-transparent border-0 px-2.5 py-2 focus:outline-none text-sm min-w-0" style="color: var(--text-main);">
        <button type="button" onclick="toggleVoiceInput()" class="tap w-9 h-9 rounded-xl fp-soft ${ui.isListening ? 'bg-neg text-white mic-pulse' : 'text-muted'} flex items-center justify-center shrink-0" title="Dictar por voz">
          <i class="fa-solid fa-microphone"></i>
        </button>
        <button type="button" onclick="runUniversalAI()" class="tap px-3 h-9 rounded-xl bg-vio-soft text-vio font-extrabold text-xs flex items-center gap-1 shrink-0" title="Ejecutar o consultar con IA">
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

    <!-- 2. HERO EJECUTIVO + SEMÁFORO FINANCIERO -->
    <div class="fp-hero p-5 sm:p-6 space-y-5">
      <div class="flex flex-wrap justify-between items-start gap-4">
        <div class="space-y-1.5 min-w-[210px] flex-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[11px] uppercase tracking-wider font-bold text-muted">Dinero Real en tus Cuentas</span>
            <div class="inline-flex rounded-lg fp-soft p-0.5 text-[10px]">
              <button onclick="setPeriodMode('semanal')" class="px-2 py-0.5 rounded-md font-bold ${ui.periodMode === 'semanal' ? 'bg-vio text-white' : 'text-muted'}">Semana</button>
              <button onclick="setPeriodMode('quincenal')" class="px-2 py-0.5 rounded-md font-bold ${ui.periodMode === 'quincenal' ? 'bg-vio text-white' : 'text-muted'}">Quincena</button>
              <button onclick="setPeriodMode('mensual')" class="px-2 py-0.5 rounded-md font-bold ${ui.periodMode === 'mensual' ? 'bg-vio text-white' : 'text-muted'}">Mes</button>
            </div>
          </div>
          <p class="text-3xl sm:text-4xl font-black tracking-tight tabular-nums ${s.activosCents < 0 ? 'text-neg' : ''}">${fmtCents(s.activosCents)}</p>
          <div class="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted tabular-nums">
            <span>Cuentas: <strong style="color:var(--text-main);">${fmtCents(s.bancosCents, false)}</strong></span>
            <span>Efectivo: <strong style="color:var(--text-main);">${fmtCents(s.efectivoCents, false)}</strong></span>
            ${s.ahorroAcumuladoCents > 0 ? `<span>Libre: <strong class="${isNegDisp ? 'text-neg' : 'text-pos'}">${fmtCents(s.dineroDisponibleCents, false)}</strong></span>` : ''}
            ${s.pasivosTCCents > 0 ? `<span>Deuda TC: <strong class="text-neg">${fmtCents(s.pasivosTCCents, false)}</strong></span>` : ''}
            ${s.creditoDisponibleTotalCents > 0 ? `<span>Créd. disp.: <strong class="text-vio">${fmtCents(s.creditoDisponibleTotalCents, false)}</strong></span>` : ''}
          </div>
          <p class="text-xs text-muted">
            Margen seguro: <strong class="text-pos tabular-nums">${fmtCents(s.gastoDiarioPermitidoCents)}/día</strong> por ${s.diasHastaPago} día(s) hasta el ${s.proxPagoTexto}
          </p>
        </div>

        <div onclick="navigate('analisis')" class="fp-card px-3.5 py-2.5 flex items-center gap-3 cursor-pointer tap shrink-0">
          ${renderSvgRing(hs.score, 52, 5, hs.color, String(hs.score))}
          <div class="text-xs">
            <span class="text-[10px] uppercase font-bold text-muted block">Salud Financiera</span>
            <span class="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${hs.badgeClass}">${hs.estado}</span>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div onclick="navigate('movimientos')" class="fp-soft p-3 cursor-pointer tap">
          <span class="text-[10px] uppercase font-bold text-muted block">Ingresos (${s.mode === 'semanal' ? 'Semana' : s.mode === 'quincenal' ? 'Quincena' : 'Mes'})</span>
          <strong class="text-base font-black text-pos tabular-nums">${fmtCents(s.ingresosPeriodoCents)}</strong>
        </div>
        <div onclick="navigate('movimientos')" class="fp-soft p-3 cursor-pointer tap">
          <span class="text-[10px] uppercase font-bold text-muted block">Gastos (${s.mode === 'semanal' ? 'Semana' : s.mode === 'quincenal' ? 'Quincena' : 'Mes'})</span>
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

      <div class="flex flex-wrap gap-2 text-xs">
        <button onclick="openBalanceCheckin()" class="tap fp-btn-pos px-4 py-2.5 flex items-center gap-1.5" title="Pon cuánto tienes hoy en tus bancos y olvídate de anotar cada café">
          <i class="fa-solid fa-bolt"></i><span>Actualizar saldos (30 seg)</span>
        </button>
        <button onclick="openMovModal('gasto')" class="tap fp-btn-primary px-4 py-2.5 flex items-center gap-1.5">
          <i class="fa-solid fa-plus"></i><span>Gasto rápido</span>
        </button>
        <button onclick="openQuickTransferFromAcct(null)" class="tap fp-btn-ghost px-4 py-2.5 text-vio flex items-center gap-1.5">
          <i class="fa-solid fa-right-left"></i><span>Transferir</span>
        </button>
        <button onclick="openRitualQuincena()" class="tap fp-btn-ghost px-3.5 py-2.5 flex items-center gap-1.5">
          <i class="fa-solid fa-calendar-check text-pos"></i><span>Ritual Quincena</span>
        </button>
        ${!db.config.onboardingCompleted ? `
          <button onclick="openOnboardingWizard()" class="tap fp-btn-ghost px-3.5 py-2.5 text-vio flex items-center gap-1.5">
            <i class="fa-solid fa-clipboard-question"></i><span>Entrevista IA</span>
          </button>
        ` : ''}
      </div>
    </div>

    <!-- 3. TIRA VISUAL: MIS TARJETAS Y CUENTAS (CUÁNTO TENGO EN CADA UNA) -->
    <div class="space-y-2 text-xs">
      <div class="flex justify-between items-center px-0.5">
        <button onclick="navigate('tarjetas')" class="font-extrabold uppercase text-[11px] tracking-wide text-muted hover:text-vio flex items-center gap-1.5">
          <i class="fa-solid fa-wallet text-pos"></i><span>Mis Tarjetas y Cuentas (${db.cuentas.length})</span>
        </button>
        <div class="flex gap-2.5">
          <button onclick="openQuickTransferFromAcct(null)" class="text-vio font-bold">⇄ Transferir</button>
          <button onclick="navigate('tarjetas')" class="text-pos font-bold">Ver cartera →</button>
        </div>
      </div>
      <div class="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
        ${db.cuentas.map(c => {
          const isTC = c.tipo === 'credito';
          const tasa = Number(c.tasaAnual || 0);
          const ym = tasa > 0 ? getAccountYieldMetrics(c) : null;
          const cardCls = isTC ? 'fp-credit-card' : tasa > 0 ? 'fp-yield-card' : 'fp-bank-card';
          return `
            <div onclick="navigate('tarjetas')" class="${cardCls} p-3.5 min-w-[185px] shrink-0 cursor-pointer tap">
              <div class="flex justify-between items-center gap-1">
                <span class="text-[10px] font-bold uppercase text-muted truncate">${esc((ACCOUNT_TYPES[c.tipo] || ACCOUNT_TYPES.debito).label)}</span>
                ${tasa > 0 ? `<span class="px-1.5 py-0.5 rounded bg-pos-soft text-pos text-[9px] font-extrabold">${tasa}%</span>` : isTC ? `<span class="px-1.5 py-0.5 rounded bg-neg-soft text-neg text-[9px] font-extrabold">TC</span>` : ''}
              </div>
              <p class="font-extrabold text-sm truncate mt-0.5">${esc(c.nombre)}</p>
              <p class="text-lg font-black tabular-nums mt-1 ${isTC && c.saldoCents > 0 ? 'text-neg' : ''}">${fmtCents(c.saldoCents)}</p>
              ${ym && ym.mensualCents > 0 ? `<span class="text-[10px] text-pos font-semibold">+${fmtCents(ym.mensualCents)}/mes est.</span>`
                : isTC && c.limiteCreditoCents > 0 ? `<span class="text-[10px] text-muted">Disp: ${fmtCents(Math.max(0, c.limiteCreditoCents - c.saldoCents), false)}</span>`
                : `<span class="text-[10px] text-muted">${isTC ? 'Deuda actual' : 'Saldo disponible'}</span>`}
            </div>
          `;
        }).join('')}
        <button onclick="openNewCardForm()" class="tap fp-tile p-3.5 min-w-[130px] shrink-0 flex flex-col items-center justify-center gap-1.5 text-muted hover:text-pos">
          <div class="w-8 h-8 rounded-full bg-pos-soft text-pos flex items-center justify-center"><i class="fa-solid fa-plus"></i></div>
          <span class="font-bold text-[11px]">Agregar tarjeta</span>
        </button>
      </div>
    </div>

    <!-- 3.5 RADAR DE PAGOS (PRÓXIMOS 14 DÍAS — PROTAGONISMO AL CALENDARIO) -->
    <div class="space-y-2 text-xs">
      <div class="flex justify-between items-center px-0.5">
        <button onclick="navigate('calendario')" class="font-extrabold uppercase text-[11px] tracking-wide text-muted hover:text-vio flex items-center gap-1.5">
          <i class="fa-regular fa-calendar-days text-vio"></i><span>Radar de Pagos — Próximos 14 días (${radarPagos.length})</span>
        </button>
        <div class="flex gap-2.5">
          <button onclick="ui.route='calendario';ui.openForm='cal';render()" class="text-pos font-bold">+ Agendar</button>
          <button onclick="navigate('calendario')" class="text-vio font-bold">Abrir calendario →</button>
        </div>
      </div>
      ${radarPagos.length ? `
        <div class="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          ${radarPagos.slice(0, 8).map(ev => {
            const diffD = daysBetweenDates(hoy(), ev.fecha);
            const isOverdue = diffD < 0;
            const isUrgent = diffD >= 0 && diffD <= 2;
            const badge = isOverdue ? `<span class="px-1.5 py-0.5 rounded bg-neg-soft text-neg text-[9px] font-extrabold">Vencido ${Math.abs(diffD)}d</span>`
              : diffD === 0 ? `<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[9px] font-extrabold">HOY</span>`
              : diffD === 1 ? `<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[9px] font-extrabold">Mañana</span>`
              : `<span class="px-1.5 py-0.5 rounded fp-soft text-muted text-[9px] font-bold">En ${diffD}d</span>`;
            const borderCol = isOverdue ? 'var(--red)' : isUrgent ? 'var(--amber)' : ev.tipo === 'deuda' ? 'var(--red)' : ev.tipo === 'suscripcion' ? 'var(--accent)' : 'var(--green)';
            let quickBtn = '';
            if (ev.id.startsWith('rec_')) quickBtn = `<button onclick="event.stopPropagation();payRecurring(${ev.refId})" class="tap px-2 py-1 rounded-lg fp-btn-pos text-[10px]">Pagar</button>`;
            else if (ev.id.startsWith('deuda_')) quickBtn = `<button onclick="event.stopPropagation();payDebtFromCalendar(${ev.refId}, ${ev.montoCents})" class="tap px-2 py-1 rounded-lg bg-neg-soft text-neg font-bold text-[10px]">Abonar</button>`;
            else if (ev.id.startsWith('tc_') && !ev.id.startsWith('tc_corte_')) quickBtn = `<button onclick="event.stopPropagation();openQuickTransferFromAcct(${ev.refId})" class="tap px-2 py-1 rounded-lg bg-vio-soft text-vio font-bold text-[10px]">Pagar TC</button>`;
            return `
              <div onclick="navigate('calendario')" class="fp-card p-3 min-w-[185px] max-w-[215px] shrink-0 cursor-pointer tap space-y-2 border-l-4" style="border-left-color:${borderCol};">
                <div class="flex justify-between items-center gap-1">
                  <span class="text-[10px] text-muted font-bold">${esc(ev.fecha)}</span>
                  ${badge}
                </div>
                <p class="font-extrabold text-xs truncate">${esc(ev.titulo)}</p>
                <div class="flex justify-between items-center gap-2 pt-0.5">
                  <strong class="text-sm font-black tabular-nums">${ev.montoCents > 0 ? fmtCents(ev.montoCents) : 'Aviso'}</strong>
                  ${quickBtn}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="fp-card p-3.5 flex justify-between items-center gap-2 text-muted">
          <span>Sin cobros ni vencimientos en los próximos 14 días.</span>
          <button onclick="ui.route='calendario';ui.openForm='cal';render()" class="tap px-3 py-1 rounded-lg bg-vio-soft text-vio font-bold text-[11px]">+ Agendar Netflix / pago</button>
        </div>
      `}
    </div>

    <!-- 4. ACCESOS DIRECTOS (NADA ESCONDIDO — TODO A 1 CLIC) -->
    <div class="space-y-2 text-xs">
      <span class="font-extrabold uppercase text-[11px] tracking-wide text-muted px-0.5 block">Accesos Rápidos</span>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button onclick="navigate('tarjetas')" class="tap fp-tile p-3 text-left flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-pos-soft text-pos flex items-center justify-center shrink-0"><i class="fa-solid fa-wallet"></i></div>
          <div class="min-w-0"><strong class="block truncate">Mis Tarjetas</strong><span class="text-[10px] text-muted tabular-nums">${fmtCents(s.activosCents, false)}</span></div>
        </button>
        <button onclick="navigate('calendario')" class="tap fp-tile p-3 text-left flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-vio-soft text-vio flex items-center justify-center shrink-0"><i class="fa-regular fa-calendar-days"></i></div>
          <div class="min-w-0"><strong class="block truncate">Calendario</strong><span class="text-[10px] text-muted">${proximos.length} próximo(s)</span></div>
        </button>
        <button onclick="navigate('rendimiento')" class="tap fp-tile p-3 text-left flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-pos-soft text-pos flex items-center justify-center shrink-0"><i class="fa-solid fa-seedling"></i></div>
          <div class="min-w-0"><strong class="block truncate">Rendimientos</strong><span class="text-[10px] text-pos font-bold tabular-nums">+${fmtCents(ys.mensualTotalCents, false)}/m</span></div>
        </button>
        <button onclick="navigate('ahorro')" class="tap fp-tile p-3 text-left flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-vio-soft text-vio flex items-center justify-center shrink-0"><i class="fa-solid fa-piggy-bank"></i></div>
          <div class="min-w-0"><strong class="block truncate">Ahorro / Metas</strong><span class="text-[10px] text-muted">${db.metas.length} meta(s)</span></div>
        </button>
        <button onclick="navigate('presupuesto')" class="tap fp-tile p-3 text-left flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-warn-soft text-warn flex items-center justify-center shrink-0"><i class="fa-solid fa-sliders"></i></div>
          <div class="min-w-0"><strong class="block truncate">Presupuesto</strong><span class="text-[10px] text-muted tabular-nums">${fmtCents(s.presupuestoRestanteCents, false)}</span></div>
        </button>
        <button onclick="navigate('deudas')" class="tap fp-tile p-3 text-left flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-neg-soft text-neg flex items-center justify-center shrink-0"><i class="fa-solid fa-file-invoice-dollar"></i></div>
          <div class="min-w-0"><strong class="block truncate">Deudas y MSI</strong><span class="text-[10px] text-muted">${activeDebts ? fmtCents(s.pasivosDeudasCents, false) : 'Sin deudas'}</span></div>
        </button>
        <button onclick="navigate('ia')" class="tap fp-tile p-3 text-left flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl bg-vio-soft text-vio flex items-center justify-center shrink-0"><i class="fa-solid fa-wand-magic-sparkles"></i></div>
          <div class="min-w-0"><strong class="block truncate">Contador IA</strong><span class="text-[10px] text-muted">Preguntar</span></div>
        </button>
        <button onclick="navigate('analisis')" class="tap fp-tile p-3 text-left flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-xl fp-soft text-muted flex items-center justify-center shrink-0"><i class="fa-solid fa-chart-pie"></i></div>
          <div class="min-w-0"><strong class="block truncate">Análisis / PDF</strong><span class="text-[10px] text-muted">Gráficas</span></div>
        </button>
      </div>
    </div>

    <!-- 5. CORTE DEL CONTADOR -->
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

    <!-- 6. RESUMEN OPERATIVO EN 3 COLUMNAS -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
      <div class="fp-card p-4 space-y-3">
        <div class="flex justify-between items-center">
          <h3 class="font-extrabold uppercase text-[11px] tracking-wide text-muted">Próximos Pagos</h3>
          <button onclick="navigate('calendario')" class="text-vio font-bold">Ver calendario</button>
        </div>
        <div class="fp-divider">
          ${proximos.length ? proximos.map(ev => {
            const diffD = Math.round((new Date(ev.fecha + 'T12:00:00') - new Date(hoy() + 'T12:00:00')) / 86400000);
            const badge = diffD < 0 ? `<span class="px-1.5 py-0.5 rounded bg-neg-soft text-neg text-[9px] font-extrabold">Hace ${Math.abs(diffD)}d</span>`
              : diffD === 0 ? `<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[9px] font-extrabold">Hoy</span>`
              : diffD === 1 ? `<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[9px] font-extrabold">Mañana</span>`
              : `<span class="px-1.5 py-0.5 rounded fp-soft text-muted text-[9px] font-bold">En ${diffD}d</span>`;
            return `
              <div class="py-2.5 flex justify-between items-center gap-2">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <p class="font-bold truncate">${esc(ev.titulo)}</p>
                    ${badge}
                  </div>
                  <span class="text-[10px] text-muted">${esc(ev.fecha)} • ${ev.tipo === 'suscripcion' ? 'Suscripción' : ev.tipo === 'corte_tc' ? 'Corte TC' : ev.tipo}</span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  ${ev.montoCents > 0 ? `<strong class="tabular-nums">${fmtCents(ev.montoCents)}</strong>` : ''}
                  ${ev.id.startsWith('rec_') ? `<button onclick="payRecurring(${ev.refId})" class="tap px-2.5 py-1 rounded-lg bg-vio-soft text-vio font-bold text-[10px]">Pagar</button>` : ''}
                </div>
              </div>
            `;
          }).join('') : '<p class="text-muted py-5 text-center">Sin pagos próximos pendientes.</p>'}
        </div>
      </div>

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
                  <p class="text-[10px] text-vio font-semibold truncate">${esc(gm.simPlan ? gm.simPlan.resumenCorto : gm.proyeccionTexto)}</p>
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
          <span class="px-2 py-0.5 rounded-full bg-pos-soft text-pos text-[10px] font-bold">Revisa antes de aplicar</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button onclick="scanGmailNow(2)" class="tap px-2.5 py-1 rounded-lg fp-soft text-muted font-bold text-[11px]" title="Buscar correos nuevos"><i class="fa-solid fa-arrows-rotate"></i></button>
          <button onclick="discardAllGmailPending()" class="tap px-2.5 py-1 rounded-lg bg-neg-soft text-neg font-bold text-[11px]">Descartar todos</button>
          <button onclick="confirmAllGmailPending()" class="tap px-3 py-1 rounded-lg fp-btn-pos text-[11px]">Confirmar todos</button>
        </div>
      </div>
      <div class="fp-divider max-h-80 overflow-y-auto">
        ${list.map(item => {
          const isTr = item.tipo === 'transferencia' || item.tipo === 'pago_tarjeta';
          const isIn = item.tipo === 'ingreso';
          const col = isIn ? 'text-pos' : isTr ? 'text-vio' : 'text-neg';
          const sign = isIn ? '+' : isTr ? '⇄ ' : '-';
          return `
            <div class="py-3 space-y-2">
              <div class="flex flex-wrap justify-between items-center gap-2">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <strong class="truncate">${esc(item.descripcion)}</strong>
                    ${item.banco ? `<span class="px-1.5 py-0.5 rounded bg-vio-soft text-vio text-[10px] font-bold">${esc(item.banco)}</span>` : ''}
                    ${isTr ? `<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[10px] font-bold">No cuenta como gasto</span>` : ''}
                  </div>
                  <span class="text-[10px] text-muted">${esc(item.fecha)} • ${esc(item.categoria || 'Otros')}</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <strong class="tabular-nums text-sm mr-1 ${col}">${sign}${fmtCents(item.montoCents)}</strong>
                  <button onclick="confirmGmailPending(${item.id})" class="tap w-8 h-8 rounded-lg bg-pos-soft text-pos font-black" title="Confirmar y registrar"><i class="fa-solid fa-check"></i></button>
                  <button onclick="discardGmailPending(${item.id})" class="tap w-8 h-8 rounded-lg bg-neg-soft text-neg font-black" title="Descartar"><i class="fa-solid fa-xmark"></i></button>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 text-[10px]">
                <select id="gmTipo-${item.id}" onchange="updateGmailPendingField(${item.id},'tipo',this.value)" class="fp-input px-2 py-1 text-[10px] font-bold">
                  <option value="gasto" ${item.tipo === 'gasto' ? 'selected' : ''}>Gasto</option>
                  <option value="ingreso" ${item.tipo === 'ingreso' ? 'selected' : ''}>Ingreso</option>
                  <option value="transferencia" ${item.tipo === 'transferencia' ? 'selected' : ''}>Transferencia (entre tus cuentas)</option>
                  <option value="pago_tarjeta" ${item.tipo === 'pago_tarjeta' ? 'selected' : ''}>Pago de Tarjeta</option>
                </select>
                <select id="gmAcct-${item.id}" onchange="updateGmailPendingField(${item.id},'cuentaSugeridaId',Number(this.value))" class="fp-input px-2 py-1 text-[10px]">
                  ${db.cuentas.map(c => `<option value="${c.id}" ${Number(item.cuentaSugeridaId || db.config.cuentaPrincipalId) === c.id ? 'selected' : ''}>${isTr ? 'De: ' : ''}${esc(c.nombre)}</option>`).join('')}
                </select>
                ${isTr ? `
                  <select id="gmDest-${item.id}" onchange="updateGmailPendingField(${item.id},'cuentaDestinoId',Number(this.value))" class="fp-input px-2 py-1 text-[10px]">
                    ${db.cuentas.map(c => `<option value="${c.id}" ${Number(item.cuentaDestinoId || (db.cuentas.find(x => x.id !== Number(item.cuentaSugeridaId || db.cuentas[0].id)) || db.cuentas[0]).id) === c.id ? 'selected' : ''}>A: ${esc(c.nombre)}</option>`).join('')}
                  </select>
                ` : ''}
              </div>
            </div>
          `;
        }).join('')}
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


// ==================== 2. MIS TARJETAS Y CUENTAS (CARTERA VISUAL DEDICADA) ====================
function renderTarjetas() {
  const s = getFinancialSummary(db, ui.periodMode);
  const ys = getSavingsAccountsSummary(db);
  const editAcct = ui.editAcctId ? db.cuentas.find(c => c.id === Number(ui.editAcctId)) : null;

  const ownAccounts = db.cuentas.filter(c => c.tipo !== 'credito');
  const creditCards = db.cuentas.filter(c => c.tipo === 'credito');
  const filter = ui.cardFilter || 'all';

  const matchesFilter = (c) => {
    if (filter === 'all') return true;
    if (filter === 'debito') return c.tipo === 'debito' || c.tipo === 'nomina' || c.tipo === 'banco';
    if (filter === 'ahorro') return c.tipo === 'ahorro' || Number(c.tasaAnual || 0) > 0;
    if (filter === 'efectivo') return c.tipo === 'efectivo';
    if (filter === 'credito') return c.tipo === 'credito';
    return true;
  };

  const visibleOwn = ownAccounts.filter(matchesFilter);
  const visibleTC = creditCards.filter(matchesFilter);

  // Distribución visual de dónde está tu dinero propio
  const positiveOwn = ownAccounts.filter(c => Number(c.saldoCents || 0) > 0);
  const totalPosOwn = positiveOwn.reduce((a, c) => a + Number(c.saldoCents || 0), 0);
  const palette = ['#10B981', '#6366F1', '#06B6D4', '#F59E0B', '#EC4899', '#8B5CF6'];

  // Defaults para panel de transferencia
  const trFromId = Number(ui.trFromId || (ownAccounts[0] ? ownAccounts[0].id : db.cuentas[0].id));
  const defaultTo = db.cuentas.find(c => c.id !== trFromId) || db.cuentas[0];
  const trToId = Number(ui.trToId || defaultTo.id);
  const srcObj = db.cuentas.find(c => c.id === trFromId) || db.cuentas[0];
  const dstObj = db.cuentas.find(c => c.id === trToId) || defaultTo;
  const isPagoTC = dstObj && dstObj.tipo === 'credito';

  const bankPresets = [
    ['BBVA Débito', 'nomina', 0],
    ['Nu Débito', 'debito', 0],
    ['Cajita Nu', 'ahorro', 12],
    ['Mercado Pago', 'ahorro', 14],
    ['Banamex', 'banco', 0],
    ['Efectivo', 'efectivo', 0],
    ['TC Nu', 'credito', 0],
    ['TC BBVA', 'credito', 0]
  ];

  const renderCardTile = (c) => {
    const meta = ACCOUNT_TYPES[c.tipo] || ACCOUNT_TYPES.debito;
    const isTC = c.tipo === 'credito';
    const deudaTC = isTC ? Math.max(0, Number(c.saldoCents || 0)) : 0;
    const favorTC = isTC ? Math.max(0, -Number(c.saldoCents || 0)) : 0;
    const dispTC = isTC && c.limiteCreditoCents > 0 ? Math.max(0, Number(c.limiteCreditoCents || 0) - Number(c.saldoCents || 0)) : 0;
    const usoTC = isTC && c.limiteCreditoCents > 0 ? Math.min(100, Math.round((deudaTC / c.limiteCreditoCents) * 100)) : 0;
    const lastMov = (db.movimientos || []).find(m => Number(m.cuentaId) === Number(c.id) || Number(m.cuentaDestinoId) === Number(c.id));
    const ym = getAccountYieldMetrics(c);
    const pctOwn = (!isTC && totalPosOwn > 0 && c.saldoCents > 0) ? Math.round((c.saldoCents / totalPosOwn) * 100) : 0;
    const cardClass = isTC ? 'fp-credit-card' : ym.activa ? 'fp-yield-card' : 'fp-bank-card';

    return `
      <div class="${cardClass} p-4 sm:p-5 space-y-3.5 text-xs">
        <div class="flex justify-between items-start gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="px-2 py-0.5 rounded-full fp-soft text-[10px] uppercase font-bold text-muted"><i class="fa-solid ${meta.icon} mr-1"></i>${meta.label}</span>
              ${ym.activa ? `<span class="px-2 py-0.5 rounded-full bg-pos-soft text-pos text-[10px] font-extrabold">${ym.tasa}% anual</span>` : ''}
              ${pctOwn > 0 ? `<span class="text-[10px] text-muted font-bold">${pctOwn}% de tu liquidez</span>` : ''}
            </div>
            <h4 class="font-extrabold text-base mt-1.5 truncate">${esc(c.nombre)}</h4>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="openEditAccount(${c.id})" class="tap w-8 h-8 rounded-lg fp-soft text-muted hover:text-vio" title="Editar tarjeta o tasa"><i class="fa-solid fa-pen text-[11px]"></i></button>
            ${db.cuentas.length > 1 ? `<button onclick="confirmDeleteAccount(${c.id})" class="tap w-8 h-8 rounded-lg fp-soft text-muted hover:text-neg" title="Eliminar">×</button>` : ''}
          </div>
        </div>

        <div>
          <span class="text-[10px] uppercase font-bold text-muted block">${isTC ? (favorTC > 0 ? 'Saldo a favor en tarjeta' : 'Deuda actual en tarjeta') : 'Dinero disponible en esta cuenta'}</span>
          <p class="text-3xl font-black mt-0.5 tabular-nums ${isTC ? (favorTC > 0 ? 'text-pos' : deudaTC > 0 ? 'text-neg' : '') : ''}">${isTC ? (favorTC > 0 ? '+' + fmtCents(favorTC) : fmtCents(deudaTC)) : fmtCents(c.saldoCents)}</p>
          ${isTC ? `<p class="text-[11px] text-muted mt-1">Crédito disponible: <strong style="color:var(--text-main);">${fmtCents(dispTC)}</strong> • Corte día ${c.diaCorte || 15} / Pago día ${c.diaPago || 5}</p>`
            : ym.activa ? `<p class="text-[11px] text-pos font-semibold mt-1">Genera aprox. +${fmtCents(ym.mensualCents)}/mes (+${fmtCents(ym.anualSoloSaldoCents)}/año)</p>`
            : `<p class="text-[11px] text-muted mt-1">Tasa 0%${lastMov ? ' • Últ. mov: ' + esc(lastMov.fecha) : ''}</p>`}
          ${c.ultimaConciliacion ? `<p class="text-[10px] text-muted mt-0.5"><i class="fa-solid fa-check-double text-pos mr-1"></i>Conciliada el ${esc(c.ultimaConciliacion)}</p>` : ''}
        </div>

        ${isTC && c.limiteCreditoCents > 0 ? `
          <div class="space-y-1">
            <div class="flex justify-between text-[10px] text-muted"><span>Uso de línea (${usoTC}%)</span><span>Límite: ${fmtCents(c.limiteCreditoCents, false)}</span></div>
            <div class="w-full h-2 rounded-full fp-soft overflow-hidden"><div class="${usoTC >= 70 ? 'bg-neg' : usoTC >= 40 ? 'bg-warn' : 'bg-pos'} h-2 rounded-full" style="width:${usoTC}%"></div></div>
          </div>
        ` : ''}

        <div class="flex flex-wrap gap-1.5 pt-1">
          <button onclick="openQuickTransferFromAcct(${c.id})" class="tap px-3 py-1.5 rounded-lg bg-vio-soft text-vio font-extrabold"><i class="fa-solid fa-right-left mr-1"></i>${isTC ? 'Pagar TC' : 'Transferir'}</button>
          <button onclick="openMovForAccount(${c.id}, 'gasto')" class="tap px-3 py-1.5 rounded-lg fp-soft font-bold"><i class="fa-solid fa-minus text-neg mr-1"></i>${isTC ? 'Cargo' : 'Gasto'}</button>
          <button onclick="ui.cuadreAcctId=(ui.cuadreAcctId===${c.id}?null:${c.id});render()" class="tap px-3 py-1.5 rounded-lg bg-pos-soft text-pos font-bold">Cuadrar</button>
          ${ym.activa ? `<button onclick="registerAccountYield(${c.id})" class="tap px-3 py-1.5 rounded-lg fp-soft text-pos font-bold">+ Interés</button>` : ''}
          <button onclick="ui.fAcct='${c.id}';ui.movTab='historial';navigate('movimientos')" class="tap px-3 py-1.5 rounded-lg fp-soft text-muted font-bold">Historial</button>
        </div>

        ${ui.cuadreAcctId === c.id ? `
          <form onsubmit="event.preventDefault();adjustAccountBalance(${c.id})" class="pt-3 border-t border-fp flex gap-2">
            <input id="cuadreVal-${c.id}" type="number" step="0.01" value="${fromCents(c.saldoCents)}" required class="fp-input flex-1 px-3 py-2 font-bold tabular-nums">
            <button type="submit" class="tap fp-btn-pos px-4 py-2">Guardar saldo</button>
          </form>
        ` : ''}
      </div>
    `;
  };

  return `
    <!-- 1. RESUMEN GENERAL DE TU CARTERA -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
      <div class="fp-card p-4">
        <span class="text-[10px] uppercase text-muted font-bold block">Total en mis Cuentas</span>
        <strong class="text-xl font-black text-pos tabular-nums">${fmtCents(s.activosCents)}</strong>
        <span class="block text-[10px] text-muted">${ownAccounts.length} cuenta(s) propias</span>
      </div>
      <div class="fp-card p-4">
        <span class="text-[10px] uppercase text-muted font-bold block">Deuda Tarjetas Crédito</span>
        <strong class="text-xl font-black text-neg tabular-nums">${fmtCents(s.pasivosTCCents)}</strong>
        <span class="block text-[10px] text-muted">${creditCards.length} tarjeta(s) TC</span>
      </div>
      <div class="fp-card p-4">
        <span class="text-[10px] uppercase text-muted font-bold block">Patrimonio Neto</span>
        <strong class="text-xl font-black tabular-nums ${s.patrimonioNetoCents < 0 ? 'text-neg' : 'text-vio'}">${fmtCents(s.patrimonioNetoCents)}</strong>
        <span class="block text-[10px] text-muted">Activos menos pasivos</span>
      </div>
      <div onclick="navigate('rendimiento')" class="fp-card p-4 cursor-pointer tap">
        <span class="text-[10px] uppercase text-muted font-bold block">Rindiendo Interés</span>
        <strong class="text-xl font-black text-pos tabular-nums">+${fmtCents(ys.mensualTotalCents)}/m</strong>
        <span class="block text-[10px] text-muted">${ys.tasaPromedio}% prom. → ver</span>
      </div>
    </div>

    <!-- 2. COMPARADOR VISUAL: ¿DÓNDE ESTÁ TU DINERO? -->
    ${positiveOwn.length > 0 ? `
      <div class="fp-card p-4 space-y-3 text-xs">
        <div class="flex justify-between items-center">
          <strong class="font-extrabold text-sm">¿Cuánto dinero tienes en cada cuenta?</strong>
          <span class="text-muted tabular-nums font-bold">Total: ${fmtCents(totalPosOwn)}</span>
        </div>
        <div class="w-full h-3 rounded-full overflow-hidden flex gap-0.5 fp-soft">
          ${positiveOwn.map((c, idx) => {
            const pct = Math.max(3, Math.round((c.saldoCents / totalPosOwn) * 100));
            return `<div style="width:${pct}%;background:${palette[idx % palette.length]};" title="${esc(c.nombre)}: ${fmtCents(c.saldoCents)} (${pct}%)"></div>`;
          }).join('')}
        </div>
        <div class="flex flex-wrap gap-2">
          ${positiveOwn.map((c, idx) => {
            const pct = Math.round((c.saldoCents / totalPosOwn) * 100);
            return `
              <div class="fp-soft px-2.5 py-1.5 flex items-center gap-2 text-[11px]">
                <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${palette[idx % palette.length]};"></span>
                <span class="font-bold">${esc(c.nombre)}:</span>
                <strong class="tabular-nums">${fmtCents(c.saldoCents)}</strong>
                <span class="text-muted">(${pct}%)</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}

    <!-- 3. BARRA DE ACCIONES Y FILTROS -->
    <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
      <div class="flex flex-wrap gap-1.5">
        ${[['all', 'Todas'], ['debito', 'Débito / Nómina'], ['ahorro', 'Ahorro'], ['efectivo', 'Efectivo'], ['credito', 'Crédito']].map(([k, lb]) => `
          <button onclick="ui.cardFilter='${k}';render()" class="fp-pill tap ${filter === k ? 'active' : ''}">${lb}</button>
        `).join('')}
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button onclick="openBalanceCheckin()" class="tap fp-btn-pos px-3.5 py-2"><i class="fa-solid fa-bolt mr-1"></i>Actualizar saldos</button>
        <button onclick="toggleForm('transfer')" class="tap px-3.5 py-2 rounded-xl bg-vio-soft text-vio font-extrabold"><i class="fa-solid fa-right-left mr-1"></i>${ui.openForm === 'transfer' ? 'Cerrar' : 'Transferir'}</button>
        <button onclick="ui.editAcctId=null;toggleForm('acct')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'acct' ? 'Cerrar' : '+ Nueva Tarjeta'}</button>
      </div>
    </div>

    <!-- PANEL DIRECTO: TRANSFERIR ENTRE TARJETAS / PAGAR TC -->
    ${ui.openForm === 'transfer' ? `
      <form onsubmit="event.preventDefault();executeCardTransfer()" class="fp-card p-4 space-y-3 text-xs border-l-4 sheet-in" style="border-left-color: var(--accent);">
        <div class="flex justify-between items-center">
          <div>
            <h4 class="font-extrabold text-sm text-vio"><i class="fa-solid fa-right-left mr-1.5"></i>${isPagoTC ? 'Pago a Tarjeta de Crédito' : 'Mover dinero de una tarjeta a otra'}</h4>
            <p class="text-[11px] text-muted">${isPagoTC ? 'Descuenta del origen y baja la deuda de tu tarjeta de crédito (no duplica gastos).' : 'Resta de la tarjeta origen y suma a la tarjeta destino sin contarlo como gasto ni ingreso.'}</p>
          </div>
          <button type="button" onclick="ui.openForm=null;render()" class="text-muted">✕</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <div>
            <label class="text-[10px] text-muted block mb-1">Sale de (Origen)</label>
            <select id="qtFrom" onchange="ui.trFromId=Number(this.value);render()" class="fp-input w-full px-2.5 py-2">
              ${ownAccounts.map(c => `<option value="${c.id}" ${c.id === trFromId ? 'selected' : ''}>${esc(c.nombre)} (${fmtCents(c.saldoCents, false)})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Entra a (Destino)</label>
            <select id="qtTo" onchange="ui.trToId=Number(this.value);render()" class="fp-input w-full px-2.5 py-2">
              ${db.cuentas.map(c => `<option value="${c.id}" ${c.id === trToId ? 'selected' : ''}>${esc(c.nombre)} ${c.tipo === 'credito' ? '(Deuda: ' + fmtCents(c.saldoCents, false) + ')' : '(' + fmtCents(c.saldoCents, false) + ')'}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Importe ($)</label>
            <input id="qtAmt" type="number" step="0.01" inputmode="decimal" oninput="updateTransferPreview()" placeholder="0.00" required class="fp-input w-full px-3 py-2 font-black tabular-nums">
          </div>
          <div>
            <label class="text-[10px] text-muted block mb-1">Concepto opcional</label>
            <input id="qtDesc" type="text" placeholder="${isPagoTC ? 'Pago tarjeta' : 'Traspaso propio'}" class="fp-input w-full px-3 py-2">
          </div>
        </div>
        <div id="qtPreview" class="fp-soft p-2.5 text-[11px] text-muted">
          ${srcObj && dstObj && srcObj.id !== dstObj.id ? `<strong>${esc(srcObj.nombre)}</strong> (${fmtCents(srcObj.saldoCents)}) → <strong>${esc(dstObj.nombre)}</strong> (${fmtCents(dstObj.saldoCents)}). Escribe un monto para ver el saldo final de ambas.` : 'Selecciona dos cuentas distintas para transferir.'}
        </div>
        <div class="flex justify-end gap-2">
          <button type="button" onclick="ui.openForm=null;render()" class="tap fp-btn-ghost px-3.5 py-2">Cancelar</button>
          <button type="submit" class="tap fp-btn-pos px-5 py-2">${isPagoTC ? 'Aplicar Pago a Tarjeta' : 'Transferir Ahora'}</button>
        </div>
      </form>
    ` : ''}

    <!-- PANEL CREAR / EDITAR TARJETA O CUENTA -->
    ${ui.openForm === 'acct' ? `
      <form onsubmit="event.preventDefault();saveAccountForm()" class="fp-card p-4 space-y-3 text-xs sheet-in border-l-4" style="border-left-color: var(--green);">
        <div class="flex justify-between items-center">
          <h4 class="font-extrabold text-sm">${editAcct ? 'Editar: ' + esc(editAcct.nombre) : 'Agregar Tarjeta o Cuenta'}</h4>
          <button type="button" onclick="ui.editAcctId=null;ui.openForm=null;render()" class="text-muted">✕</button>
        </div>
        ${!editAcct ? `
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] uppercase font-bold text-muted mr-1">Rápido:</span>
            ${bankPresets.map(([nm, tp, rt]) => `<button type="button" onclick="fillBankAcctPreset('${nm}','${tp}',${rt})" class="tap px-2.5 py-1 rounded-lg fp-soft text-[11px] font-bold hover:text-pos">${nm}</button>`).join('')}
          </div>
        ` : ''}
        <input type="hidden" id="acEditId" value="${editAcct ? editAcct.id : ''}">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div><label class="text-[10px] text-muted block mb-1">Nombre</label><input id="acNom" type="text" value="${editAcct ? esc(editAcct.nombre) : ''}" placeholder="Ej. BBVA, Cajita Nu, TC Oro" required class="fp-input w-full px-3 py-2"></div>
          <div><label class="text-[10px] text-muted block mb-1">Tipo</label><select id="acTip" onchange="onAcctTypeChanged(this.value)" class="fp-input w-full px-2.5 py-2">${Object.entries(ACCOUNT_TYPES).map(([k, v]) => `<option value="${k}" ${(editAcct ? editAcct.tipo : 'debito') === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
          <div><label class="text-[10px] text-muted block mb-1">Saldo actual hoy ($)</label><input id="acSal" type="number" step="0.01" value="${editAcct ? fromCents(editAcct.saldoCents) : ''}" placeholder="0.00" required class="fp-input w-full px-3 py-2 tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Tasa anual rendimiento (%)</label><input id="acTasa" type="number" step="0.01" min="0" max="100" value="${editAcct ? Number(editAcct.tasaAnual || 0) : 0}" placeholder="Ej. 12.0" class="fp-input w-full px-3 py-2 tabular-nums"></div>
        </div>
        <div id="acYieldFields" class="grid grid-cols-2 sm:grid-cols-3 gap-2 ${(editAcct && editAcct.tipo === 'credito') ? 'hidden' : ''}">
          <div><label class="text-[10px] text-muted block mb-1">Capitalización</label><select id="acCap" class="fp-input w-full px-2.5 py-2"><option value="diaria" ${(editAcct?.capitalizacion || 'diaria') === 'diaria' ? 'selected' : ''}>Diaria (Nu / MP / Stori)</option><option value="mensual" ${editAcct?.capitalizacion === 'mensual' ? 'selected' : ''}>Mensual (CETES / Pagaré)</option><option value="anual" ${editAcct?.capitalizacion === 'anual' ? 'selected' : ''}>Anual</option></select></div>
          <div><label class="text-[10px] text-muted block mb-1">Tope con rendimiento (0 = sin tope)</label><input id="acTope" type="number" step="100" value="${editAcct ? fromCents(editAcct.topeRendimientoCents || 0) : 0}" placeholder="Ej. 25000" class="fp-input w-full px-3 py-2 tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Depósito mensual est. ($)</label><input id="acAporte" type="number" step="50" value="${editAcct ? fromCents(editAcct.aporteMensualPlanCents || 0) : 0}" placeholder="Para proyectar" class="fp-input w-full px-3 py-2 tabular-nums"></div>
        </div>
        <div id="acCredExtra" class="grid grid-cols-3 gap-2 ${(editAcct && editAcct.tipo === 'credito') ? '' : 'hidden'}">
          <div><label class="text-[10px] text-muted block mb-1">Límite de crédito ($)</label><input id="acLim" type="number" step="0.01" value="${editAcct ? fromCents(editAcct.limiteCreditoCents || 0) : ''}" placeholder="Ej. 20000" class="fp-input w-full px-3 py-2"></div>
          <div><label class="text-[10px] text-muted block mb-1">Día de corte</label><input id="acCorte" type="number" min="1" max="31" value="${editAcct ? (editAcct.diaCorte || 15) : 15}" class="fp-input w-full px-3 py-2"></div>
          <div><label class="text-[10px] text-muted block mb-1">Día límite pago</label><input id="acPago" type="number" min="1" max="31" value="${editAcct ? (editAcct.diaPago || 5) : 5}" class="fp-input w-full px-3 py-2"></div>
        </div>
        <div class="flex justify-end gap-2">
          <button type="button" onclick="ui.editAcctId=null;ui.openForm=null;render()" class="tap fp-btn-ghost px-3.5 py-2">Cancelar</button>
          <button type="submit" class="tap fp-btn-pos px-5 py-2">${editAcct ? 'Guardar Cambios' : 'Guardar Tarjeta'}</button>
        </div>
      </form>
    ` : ''}

    <!-- 4. SECCIÓN A: DINERO PROPIO (DÉBITO, NÓMINA, AHORRO, EFECTIVO) -->
    ${visibleOwn.length ? `
      <div class="space-y-2.5">
        <h3 class="text-xs font-extrabold uppercase tracking-wide text-muted px-0.5"><i class="fa-solid fa-money-check-dollar text-pos mr-1.5"></i>Tus Cuentas y Tarjetas de Débito / Ahorro (${visibleOwn.length})</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${visibleOwn.map(renderCardTile).join('')}
        </div>
      </div>
    ` : ''}

    <!-- 5. SECCIÓN B: TARJETAS DE CRÉDITO -->
    ${visibleTC.length ? `
      <div class="space-y-2.5">
        <h3 class="text-xs font-extrabold uppercase tracking-wide text-muted px-0.5"><i class="fa-solid fa-credit-card text-neg mr-1.5"></i>Tus Tarjetas de Crédito (${visibleTC.length})</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          ${visibleTC.map(renderCardTile).join('')}
        </div>
      </div>
    ` : ''}

    ${!visibleOwn.length && !visibleTC.length ? `
      <div class="fp-card p-8 text-center text-xs text-muted space-y-2">
        <p>No hay tarjetas en este filtro.</p>
        <button onclick="ui.cardFilter='all';render()" class="tap px-3 py-1.5 rounded-lg bg-vio-soft text-vio font-bold">Ver todas</button>
      </div>
    ` : ''}
  `;
}

// ==================== 3. MOVIMIENTOS (HISTORIAL Y RECURRENTES) ====================
function renderMovimientos() {
  let body = '';
  if (ui.movTab === 'recurrentes') {
    const mes = mesActualStr();
    const totalMensual = getAnalytics(db).recMensualCents;
    body = `
      <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
        <span class="text-muted">Compromiso: <strong class="text-vio tabular-nums">${fmtCents(totalMensual)}/mes</strong> (<strong class="tabular-nums">${fmtCents(totalMensual * 12)}/año</strong>)</span>
        <div class="flex gap-1.5">
          <button onclick="runAuditRecurringAI()" class="tap px-3 py-2 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Auditar fijos IA</button>
          <button onclick="toggleForm('rec')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'rec' ? 'Cerrar' : '+ Nuevo Recurrente'}</button>
        </div>
      </div>
      ${ui.auditRecurringResult ? `
        <div class="fp-card p-4 space-y-2 text-xs border-l-4" style="border-left-color: var(--accent);">
          <div class="flex justify-between items-center">
            <strong class="text-vio"><i class="fa-solid fa-magnifying-glass-chart mr-1.5"></i>Auditoría de Gastos Fijos ${ui.auditRecurringResult.modelUsed ? '(' + esc(ui.auditRecurringResult.modelUsed) + ')' : ''}</strong>
            <button onclick="ui.auditRecurringResult=null;render()" class="text-muted">✕</button>
          </div>
          <p class="leading-relaxed">${esc(ui.auditRecurringResult.resumen || '')}</p>
          ${Array.isArray(ui.auditRecurringResult.acciones) && ui.auditRecurringResult.acciones.length ? `<ul class="list-disc pl-4 space-y-1 text-muted">${ui.auditRecurringResult.acciones.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
        </div>
      ` : ''}

      ${ui.openForm === 'rec' ? `
        <form onsubmit="event.preventDefault();addRecurringInline()" class="fp-card p-4 space-y-2.5 text-xs sheet-in">
          <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
            <input id="rcNom" type="text" placeholder="Ej. Internet, Spotify, PS Plus" required class="fp-input sm:col-span-2 px-3 py-2">
            <input id="rcMon" type="number" step="0.01" placeholder="$ Importe" required class="fp-input px-3 py-2 font-bold">
            <select id="rcFreq" class="fp-input px-2 py-2"><option value="mensual">Mensual</option><option value="bimestral">Bimestral</option><option value="quincenal">Quincenal</option><option value="semanal">Semanal</option><option value="anual">Anual</option></select>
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
    const filtered = getFilteredMovements();
    const sumIn = filtered.filter(m => m.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
    const sumOut = filtered.filter(m => m.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);
    const sumTr = filtered.filter(m => m.tipo === 'transferencia' || m.tipo === 'pago_tarjeta').reduce((a, b) => a + b.montoCents, 0);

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
            ${filtered.length} movs • <strong class="text-pos">+${fmtCents(sumIn)}</strong> / <strong class="text-neg">-${fmtCents(sumOut)}</strong>${sumTr > 0 ? ` • <strong class="text-vio">⇄ ${fmtCents(sumTr)}</strong>` : ''}
          </div>
        </div>

        ${ui.fDatePreset === 'custom' ? `
          <div class="grid grid-cols-2 gap-2">
            <input type="date" value="${esc(ui.fDateFrom)}" onchange="ui.fDateFrom=this.value;render()" class="fp-input px-3 py-1.5">
            <input type="date" value="${esc(ui.fDateTo)}" onchange="ui.fDateTo=this.value;render()" class="fp-input px-3 py-1.5">
          </div>
        ` : ''}

        ${(() => {
          const dups = findDuplicateMovements(db);
          return dups.length ? `
            <div class="p-2.5 rounded-xl bg-warn-soft flex flex-wrap justify-between items-center gap-2 text-[11px]">
              <span class="text-warn font-bold"><i class="fa-solid fa-clone mr-1"></i>Detectamos ${dups.length} posible(s) movimiento(s) duplicado(s)</span>
              <button onclick="cleanDuplicateMovements()" class="tap px-3 py-1 rounded-lg fp-btn-primary text-[11px]">Limpiar duplicados</button>
            </div>
          ` : '';
        })()}
        <div id="movListBox" class="fp-divider">${renderDetailedMovRows(filtered)}</div>
      </div>
    `;
  }

  return `
    <div class="flex flex-wrap justify-between items-center gap-2">
      <div class="flex gap-1.5">
        <button onclick="ui.movTab='historial';render()" class="fp-pill tap ${ui.movTab !== 'recurrentes' ? 'active' : ''}">Historial</button>
        <button onclick="ui.movTab='recurrentes';render()" class="fp-pill tap ${ui.movTab === 'recurrentes' ? 'active' : ''}">Recurrentes (${db.recurrentes.length})</button>
        <button onclick="navigate('calendario')" class="fp-pill tap"><i class="fa-regular fa-calendar-days mr-1 text-pos"></i>Calendario</button>
      </div>
      <div class="flex gap-1.5">
        <button onclick="openQuickTransferFromAcct(null)" class="tap fp-btn-ghost px-3 py-2 text-xs text-vio">⇄ Transferir</button>
        <button onclick="openMovModal('gasto')" class="tap fp-btn-primary px-3.5 py-2 text-xs">+ Registrar</button>
      </div>
    </div>
    ${body}
  `;
}

function renderDetailedMovRows(list) {
  if (!list.length) return '<p class="text-muted text-center py-8">No se encontraron movimientos con estos filtros.</p>';
  const typeBadges = {
    gasto: { lb: 'Gasto', cls: 'bg-neg-soft text-neg' },
    ingreso: { lb: 'Ingreso', cls: 'bg-pos-soft text-pos' },
    reembolso: { lb: 'Reembolso', cls: 'bg-pos-soft text-pos' },
    transferencia: { lb: 'Transferencia', cls: 'bg-vio-soft text-vio' },
    pago_tarjeta: { lb: 'Pago TC', cls: 'bg-vio-soft text-vio' },
    pago_deuda: { lb: 'Abono deuda', cls: 'bg-warn-soft text-warn' },
    ajuste: { lb: 'Conciliación', cls: 'fp-soft text-muted' }
  };

  const todayStr = hoy();
  const yest = new Date(); yest.setDate(yest.getDate() - 1);
  const yestStr = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;

  const groups = [];
  const byDate = new Map();
  list.forEach(m => {
    const f = m.fecha || todayStr;
    if (!byDate.has(f)) { const arr = []; byDate.set(f, arr); groups.push([f, arr]); }
    byDate.get(f).push(m);
  });

  return groups.map(([f, items]) => {
    const dayLabel = f === todayStr ? 'Hoy' : f === yestStr ? 'Ayer' : new Date(f + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
    const dayGas = items.filter(x => x.tipo === 'gasto').reduce((a, b) => a + Number(b.montoCents || 0), 0);
    const dayIng = items.filter(x => x.tipo === 'ingreso').reduce((a, b) => a + Number(b.montoCents || 0), 0);
    return `
      <div class="pt-3 first:pt-1">
        <div class="flex justify-between items-center pb-1.5 mb-1 border-b border-fp text-[10px] uppercase tracking-wider font-extrabold text-muted">
          <span>${esc(dayLabel)} <span class="font-normal">(${items.length})</span></span>
          <span class="tabular-nums">${dayIng > 0 ? `<span class="text-pos mr-2">+${fmtCents(dayIng, false)}</span>` : ''}${dayGas > 0 ? `<span class="text-neg">-${fmtCents(dayGas, false)}</span>` : ''}</span>
        </div>
        <div class="fp-divider">
          ${items.map(m => {
            const b = typeBadges[m.tipo] || typeBadges.gasto;
            const isIn = m.tipo === 'ingreso' || m.tipo === 'reembolso' || (m.tipo === 'ajuste' && m.direccion !== 'negativo');
            const isOut = m.tipo === 'gasto' || m.tipo === 'pago_deuda' || (m.tipo === 'ajuste' && m.direccion === 'negativo');
            const col = isIn ? 'text-pos' : isOut ? 'text-neg' : 'text-vio';
            const sign = isIn ? '+' : isOut ? '-' : '⇄ ';
            const destTxt = m.cuentaDestinoId ? ` → ${esc(getAccountName(m.cuentaDestinoId))}` : '';
            const isOpen = ui.detailMovId === m.id;
            return `
              <div class="py-2.5 space-y-2">
                <div class="flex justify-between items-center gap-2">
                  <div onclick="ui.detailMovId=(ui.detailMovId===${m.id}?null:${m.id});render()" class="flex items-center gap-3 min-w-0 cursor-pointer flex-1">
                    <div class="w-9 h-9 rounded-xl fp-soft flex items-center justify-center text-muted shrink-0"><i class="fa-solid ${getCatIcon(m.categoria)}"></i></div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <strong class="truncate">${esc(m.descripcion)}</strong>
                        <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${b.cls}">${b.lb}</span>
                      </div>
                      <p class="text-[11px] text-muted truncate">${esc(m.categoria)}${m.subcategoria ? ' / ' + esc(m.subcategoria) : ''} • ${esc(getAccountName(m.cuentaId))}${destTxt}</p>
                    </div>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <strong class="tabular-nums ${col} text-sm mr-1">${sign}${fmtCents(m.montoCents)}</strong>
                    <button onclick="openMovModal('${m.tipo}', ${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-vio" title="Editar"><i class="fa-solid fa-pen text-[11px]"></i></button>
                    <button onclick="duplicateMovement(${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-pos" title="Duplicar"><i class="fa-regular fa-copy text-[11px]"></i></button>
                    <button onclick="confirmDeleteMovement(${m.id})" class="tap w-7 h-7 rounded-lg fp-soft text-muted hover:text-neg" title="Eliminar"><i class="fa-solid fa-trash text-[11px]"></i></button>
                  </div>
                </div>
                ${isOpen ? `<div class="fp-soft p-3 text-[11px] flex flex-wrap justify-between gap-2 text-muted"><span><strong>Fecha:</strong> ${esc(m.fecha)} • <strong>Cuenta:</strong> ${esc(getAccountName(m.cuentaId))}${destTxt}</span><span><strong>Nota:</strong> ${esc(m.nota || 'Sin notas')}</span></div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }).join('');
}

// ==================== 4. CALENDARIO DE PAGOS (VISTA DIRECTA) ====================
function renderCalendario() {
  const now = new Date();
  const y = Number.isInteger(ui.calYear) ? ui.calYear : now.getFullYear();
  const m = Number.isInteger(ui.calMonth) ? ui.calMonth : now.getMonth();
  const viewDate = new Date(y, m, 1);
  const firstDow = viewDate.getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
  const todayStr = hoy();

  const allEvents = getCalendarEvents(db, y, m);
  const sum = getCalendarMonthSummary(allEvents, db);

  const events = allEvents.filter(e => {
    if (ui.calFilter === 'pendientes') return !e.realizado && e.tipo !== 'nomina' && e.tipo !== 'corte_tc';
    if (ui.calFilter === 'deudas') return e.tipo === 'deuda' || e.tipo === 'tarjeta' || e.tipo === 'corte_tc';
    if (ui.calFilter === 'subs') return e.tipo === 'suscripcion';
    if (ui.calFilter === 'servicios') return e.tipo === 'servicio';
    return true;
  });

  const byDay = {};
  events.forEach(e => {
    const dayNum = parseInt((e.fecha || '').slice(8, 10), 10);
    if (!dayNum) return;
    if (!byDay[dayNum]) byDay[dayNum] = [];
    byDay[dayNum].push(e);
  });

  const pillClassForType = (e) => {
    if (e.realizado) return 'bg-pos-soft text-pos line-through opacity-75';
    if (e.tipo === 'nomina') return 'bg-pos-soft text-pos';
    if (e.tipo === 'suscripcion') return 'bg-vio-soft text-vio';
    if (e.tipo === 'deuda' || e.tipo === 'tarjeta') return 'bg-neg-soft text-neg';
    if (e.tipo === 'corte_tc') return 'bg-warn-soft text-warn';
    return 'bg-warn-soft text-warn';
  };

  let cells = '';
  for (let i = 0; i < firstDow; i++) cells += '<div class="min-h-[72px] sm:min-h-[86px]"></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${ym}-${String(d).padStart(2, '0')}`;
    const evs = byDay[d] || [];
    const isToday = dateStr === todayStr;
    const isSel = ui.calSelectedDate === dateStr;
    const hasOverdue = evs.some(e => !e.realizado && e.tipo !== 'nomina' && e.tipo !== 'corte_tc' && dateStr < todayStr);
    const dayPayCents = evs.filter(e => e.tipo !== 'nomina' && e.tipo !== 'corte_tc').reduce((a, b) => a + Number(b.montoCents || 0), 0);
    cells += `
      <button type="button" onclick="selectCalendarDay('${dateStr}')" class="tap text-left p-1.5 rounded-xl fp-soft min-h-[72px] sm:min-h-[88px] flex flex-col justify-between transition-all ${isSel ? 'ring-2 ring-[#10B981] bg-pos-soft' : isToday ? 'ring-2 ring-[#6366F1]' : hasOverdue ? 'ring-1 ring-[#F43F5E]' : 'hover:border-[#6366F1]'}">
        <div class="w-full flex justify-between items-center gap-0.5">
          <span class="text-[11px] font-extrabold ${isSel ? 'text-pos' : isToday ? 'text-vio' : hasOverdue ? 'text-neg' : 'text-muted'}">${d}</span>
          ${dayPayCents > 0 ? `<span class="hidden sm:inline text-[9px] font-bold tabular-nums text-neg">-${fmtCents(dayPayCents, false)}</span>` : ''}
        </div>
        <div class="w-full space-y-0.5 mt-1 overflow-hidden">
          ${evs.slice(0, 2).map(e => `
            <div class="truncate px-1 py-0.5 rounded text-[9px] font-bold leading-tight ${pillClassForType(e)}" title="${esc(e.titulo)}${e.montoCents ? ' — ' + fmtCents(e.montoCents) : ''}">
              ${esc(e.etiquetaCorta || e.titulo)}
            </div>
          `).join('')}
          ${evs.length > 2 ? `<div class="text-[9px] font-bold text-muted pl-0.5">+${evs.length - 2} más</div>` : ''}
        </div>
      </button>
    `;
  }

  const selDate = (ui.calSelectedDate && ui.calSelectedDate.startsWith(ym)) ? ui.calSelectedDate : null;
  const listEvents = selDate ? events.filter(e => e.fecha === selDate) : events;
  const selLabel = selDate
    ? new Date(selDate + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'short' })
    : `Agenda de ${viewDate.toLocaleDateString('es-MX', { month: 'long' })}`;

  const renderEventRow = (e) => {
    const diffD = daysBetweenDates(todayStr, e.fecha);
    let statusPill = '';
    if (e.realizado) statusPill = '<span class="px-1.5 py-0.5 rounded bg-pos-soft text-pos text-[9px] font-extrabold">Pagado ✔</span>';
    else if (e.tipo === 'nomina') statusPill = '<span class="px-1.5 py-0.5 rounded bg-pos-soft text-pos text-[9px] font-extrabold">Ingreso</span>';
    else if (e.tipo === 'corte_tc') statusPill = '<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[9px] font-extrabold">Corte</span>';
    else if (diffD === 0) statusPill = '<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[9px] font-extrabold">Hoy</span>';
    else if (diffD === 1) statusPill = '<span class="px-1.5 py-0.5 rounded bg-warn-soft text-warn text-[9px] font-extrabold">Mañana</span>';
    else if (diffD < 0) statusPill = `<span class="px-1.5 py-0.5 rounded bg-neg-soft text-neg text-[9px] font-extrabold">Vencido (${Math.abs(diffD)}d)</span>`;
    else statusPill = `<span class="px-1.5 py-0.5 rounded fp-soft text-muted text-[9px] font-bold">En ${diffD}d</span>`;

    const icon = e.tipo === 'nomina' ? 'fa-money-bill-wave text-pos'
      : e.tipo === 'suscripcion' ? 'fa-tv text-vio'
      : e.tipo === 'tarjeta' || e.tipo === 'corte_tc' ? 'fa-credit-card text-neg'
      : e.tipo === 'deuda' ? 'fa-hand-holding-dollar text-neg'
      : e.tipo === 'ahorro' ? 'fa-piggy-bank text-pos'
      : 'fa-bolt text-warn';

    let actionBtn = '';
    if (e.id.startsWith('rec_')) {
      actionBtn = `<button onclick="payRecurring(${e.refId})" class="tap px-2.5 py-1 rounded-lg ${e.realizado ? 'fp-soft text-pos' : 'fp-btn-pos'} text-[10px] font-bold">${e.realizado ? 'Pagado' : 'Pagar'}</button>`;
    } else if (e.id.startsWith('tc_') && !e.id.startsWith('tc_corte_')) {
      actionBtn = `<button onclick="openQuickTransferFromAcct(${e.refId})" class="tap px-2.5 py-1 rounded-lg bg-vio-soft text-vio text-[10px] font-bold">Pagar TC</button>`;
    } else if (e.id.startsWith('deuda_')) {
      actionBtn = e.realizado
        ? `<span class="px-2 py-1 rounded-lg fp-soft text-pos text-[10px] font-bold">Abonado</span>`
        : `<button onclick="payDebtFromCalendar(${e.refId}, ${e.montoCents})" class="tap px-2.5 py-1 rounded-lg bg-neg-soft text-neg text-[10px] font-extrabold">Abonar</button>`;
    } else if (e.id.startsWith('cal_')) {
      actionBtn = `
        <button onclick="toggleManualCalEventPaid(${e.refId})" class="tap px-2 py-1 rounded-lg ${e.realizado ? 'bg-pos-soft text-pos' : 'fp-soft text-muted'} text-[10px] font-bold" title="Marcar pagado">${e.realizado ? '✔' : 'Pagar'}</button>
        <button onclick="deleteCalendarEvent(${e.refId})" class="tap text-muted hover:text-neg px-1">×</button>
      `;
    }

    return `
      <div class="py-2.5 flex justify-between items-center gap-2 ${e.realizado ? 'opacity-65' : ''}">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-8 h-8 rounded-lg fp-soft flex items-center justify-center shrink-0"><i class="fa-solid ${icon}"></i></div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <strong class="truncate">${esc(e.titulo)}</strong>
              ${statusPill}
            </div>
            <span class="text-[10px] text-muted">${esc(e.fecha)}${e.frecuencia ? ' • ' + esc(e.frecuencia) : ''}${e.cuentaId ? ' • ' + esc(getAccountName(e.cuentaId)) : ''}</span>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${e.montoCents > 0 ? `<strong class="tabular-nums ${e.tipo === 'nomina' ? 'text-pos' : ''}">${e.tipo === 'nomina' ? '+' : ''}${fmtCents(e.montoCents)}</strong>` : ''}
          ${actionBtn}
        </div>
      </div>
    `;
  };

  const presets = [
    ['Netflix', 219, 'Suscripciones', 'mensual'],
    ['Spotify', 129, 'Suscripciones', 'mensual'],
    ['YouTube', 159, 'Suscripciones', 'mensual'],
    ['Crunchyroll', 149, 'Suscripciones', 'mensual'],
    ['Disney+ / Max', 199, 'Suscripciones', 'mensual'],
    ['PS Plus', 220, 'Suscripciones', 'mensual'],
    ['Internet', 550, 'Servicios', 'mensual'],
    ['Luz (CFE)', 450, 'Servicios', 'bimestral'],
    ['Plan Celular', 250, 'Servicios', 'mensual'],
    ['Gimnasio', 650, 'Salud', 'mensual']
  ];

  return `
    <!-- 1. FLUJO PROYECTADO DEL MES Y COBERTURA POR QUINCENA -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
      <div class="fp-card p-3.5">
        <span class="text-[10px] uppercase text-muted font-bold block">Flujo del Mes (Est.)</span>
        <strong class="text-lg font-black tabular-nums ${sum.balanceProyectadoCents < 0 ? 'text-neg' : 'text-pos'}">${sum.balanceProyectadoCents >= 0 ? '+' : ''}${fmtCents(sum.balanceProyectadoCents, false)}</strong>
        <span class="block text-[10px] text-muted">Ing: ${fmtCents(sum.ingresosMesCents, false)} • Pagos: ${fmtCents(sum.totalPagosCents, false)}</span>
      </div>
      <div class="fp-card p-3.5 border-l-4" style="border-left-color: ${sum.q1BalanceCents < 0 ? 'var(--red)' : 'var(--accent)'};">
        <span class="text-[10px] uppercase text-muted font-bold block">1ra Quincena (1–15)</span>
        <strong class="text-lg font-black text-vio tabular-nums">${fmtCents(sum.q1Cents)}</strong>
        <span class="block text-[10px] ${sum.q1BalanceCents < 0 ? 'text-neg font-bold' : 'text-muted'}">${sum.q1Count} pago(s) • Libre: ${fmtCents(sum.q1BalanceCents, false)}</span>
      </div>
      <div class="fp-card p-3.5 border-l-4" style="border-left-color: ${sum.q2BalanceCents < 0 ? 'var(--red)' : 'var(--amber)'};">
        <span class="text-[10px] uppercase text-muted font-bold block">2da Quincena (16–fin)</span>
        <strong class="text-lg font-black text-warn tabular-nums">${fmtCents(sum.q2Cents)}</strong>
        <span class="block text-[10px] ${sum.q2BalanceCents < 0 ? 'text-neg font-bold' : 'text-muted'}">${sum.q2Count} pago(s) • Libre: ${fmtCents(sum.q2BalanceCents, false)}</span>
      </div>
      <div class="fp-card p-3.5">
        <span class="text-[10px] uppercase text-muted font-bold block">Deudas + Suscripciones</span>
        <strong class="text-lg font-black text-neg tabular-nums">${fmtCents(sum.deudasCents + sum.subsCents, false)}</strong>
        <span class="block text-[10px] text-muted">${sum.vencidosCount > 0 ? `<strong class="text-neg">${sum.vencidosCount} vencido(s)</strong>` : sum.urgentesCount > 0 ? `<strong class="text-warn">${sum.urgentesCount} en 5 días</strong>` : `${sum.deudasCount} deuda(s) • ${sum.subsCount} sub(s)`}</span>
      </div>
    </div>

    <!-- 2. FILTROS Y ACCIONES DIRECTAS -->
    <div class="flex flex-wrap justify-between items-center gap-2 text-xs">
      <div class="flex flex-wrap gap-1.5">
        ${[['all', 'Todo'], ['pendientes', 'Por pagar'], ['deudas', 'Deudas y TC'], ['subs', 'Suscripciones'], ['servicios', 'Servicios']].map(([k, lb]) => `
          <button onclick="ui.calFilter='${k}';render()" class="fp-pill tap ${ui.calFilter === k ? 'active' : ''}">${lb}</button>
        `).join('')}
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button onclick="runCalendarAI()" class="tap px-3 py-2 rounded-xl bg-vio-soft text-vio font-bold"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Analizar Mes IA</button>
        <button onclick="openNewDebtFromCalendar()" class="tap px-3 py-2 rounded-xl bg-neg-soft text-neg font-bold">+ Deuda / Plazo</button>
        <button onclick="toggleForm('cal')" class="tap fp-btn-primary px-3.5 py-2">${ui.openForm === 'cal' ? 'Cerrar' : '+ Pago / Suscripción'}</button>
      </div>
    </div>

    ${ui.calAIResult ? `
      <div class="fp-card p-4 space-y-1.5 text-xs border-l-4" style="border-left-color: var(--accent);">
        <div class="flex justify-between items-center"><strong class="text-vio"><i class="fa-solid fa-wand-magic-sparkles mr-1.5"></i>Análisis del Calendario (${viewDate.toLocaleDateString('es-MX', { month: 'long' })})</strong><button onclick="ui.calAIResult=null;render()" class="text-muted">✕</button></div>
        <p class="leading-relaxed">${esc(ui.calAIResult).replace(/\n/g, '<br>')}</p>
      </div>
    ` : ''}

    ${ui.openForm === 'cal' ? `
      <form onsubmit="event.preventDefault();addCalendarItemUnified()" class="fp-card p-4 space-y-3 text-xs sheet-in border-l-4" style="border-left-color: var(--accent);">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[10px] uppercase font-bold text-muted mr-1">Plantillas 1 toque:</span>
          ${presets.map(([nm, mo, ct, fr]) => `
            <button type="button" onclick="fillCalPreset('${nm}',${mo},'${ct}','${fr}')" class="tap px-2.5 py-1 rounded-lg fp-soft text-[11px] font-bold hover:text-vio">${nm}</button>
          `).join('')}
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <div class="col-span-2"><label class="text-[10px] text-muted block mb-1">Nombre (ej. Netflix, Internet)</label><input id="evTit" type="text" placeholder="Netflix, Spotify, Luz..." required class="fp-input w-full px-3 py-2"></div>
          <div><label class="text-[10px] text-muted block mb-1">Importe ($)</label><input id="evMon" type="number" step="0.01" placeholder="219" required class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Día / Fecha cobro</label><input id="evFec" type="date" value="${selDate || todayStr}" required class="fp-input w-full px-2.5 py-2"></div>
          <div><label class="text-[10px] text-muted block mb-1">Repetición</label><select id="evFreq" class="fp-input w-full px-2 py-2"><option value="mensual">Cada mes</option><option value="bimestral">Cada 2 meses</option><option value="quincenal">Quincenal</option><option value="semanal">Semanal</option><option value="anual">Anual</option><option value="unico">Solo una vez</option></select></div>
          <div><label class="text-[10px] text-muted block mb-1">Categoría</label><select id="evCat" class="fp-input w-full px-2 py-2">${db.categorias.filter(c => c.tipo !== 'ingreso').map(c => `<option value="${esc(c.nombre)}" ${c.nombre === 'Suscripciones' ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
        </div>
        <div class="flex flex-wrap justify-between items-center gap-2">
          <div class="flex items-center gap-2">
            <span class="text-[11px] text-muted">Se carga en:</span>
            <select id="evCta" class="fp-input px-2.5 py-1.5">${db.cuentas.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select>
          </div>
          <button type="submit" class="tap fp-btn-pos px-5 py-2">Guardar en Calendario</button>
        </div>
      </form>
    ` : ''}

    <!-- 3. CUADRÍCULA INTERACTIVA + AGENDA DETALLADA -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
      <div class="fp-card p-4 space-y-3 lg:col-span-7">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="changeCalendarMonth(-1)" class="tap w-8 h-8 rounded-lg fp-soft text-muted hover:text-vio"><i class="fa-solid fa-chevron-left"></i></button>
            <h3 class="font-extrabold text-sm capitalize min-w-[140px] text-center">${viewDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}</h3>
            <button type="button" onclick="changeCalendarMonth(1)" class="tap w-8 h-8 rounded-lg fp-soft text-muted hover:text-vio"><i class="fa-solid fa-chevron-right"></i></button>
            <button type="button" onclick="jumpCalendarToday()" class="tap px-2.5 py-1 rounded-lg bg-vio-soft text-vio text-[10px] font-bold ml-1">Hoy</button>
          </div>
          <div class="flex flex-wrap gap-2 text-[10px] text-muted">
            <span><i class="fa-solid fa-circle text-pos mr-1"></i>Nómina</span>
            <span><i class="fa-solid fa-circle text-vio mr-1"></i>Subs</span>
            <span><i class="fa-solid fa-circle text-warn mr-1"></i>Servicios</span>
            <span><i class="fa-solid fa-circle text-neg mr-1"></i>Deuda/TC</span>
          </div>
        </div>
        <div class="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-muted"><span>Dom</span><span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span></div>
        <div class="grid grid-cols-7 gap-1">${cells}</div>
        <p class="text-[10px] text-muted">Toca cualquier día para ver sus vencimientos o agendar un cobro/deuda en esa fecha exacta.</p>
      </div>

      <div class="fp-card p-4 space-y-3 lg:col-span-5 flex flex-col">
        <div class="flex justify-between items-center gap-2">
          <h4 class="font-extrabold text-sm capitalize">${esc(selLabel)} <span class="text-xs font-normal text-muted">(${listEvents.length})</span></h4>
          ${selDate ? `<button onclick="ui.calSelectedDate=null;render()" class="tap px-2.5 py-1 rounded-lg fp-soft text-vio text-[10px] font-bold">Ver todo el mes</button>` : ''}
        </div>
        <div class="fp-divider max-h-[440px] overflow-y-auto flex-1">
          ${listEvents.length ? listEvents.map(renderEventRow).join('') : `
            <div class="py-10 text-center space-y-2">
              <p class="text-muted">${selDate ? 'No tienes pagos programados este día.' : 'No hay pagos agendados en este mes.'}</p>
              <button onclick="ui.openForm='cal';render()" class="tap px-3 py-1.5 rounded-lg bg-vio-soft text-vio font-bold">+ Agendar pago aquí</button>
            </div>
          `}
        </div>
      </div>
    </div>
  `;
}
