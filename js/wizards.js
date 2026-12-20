// ==================== FINANZAS PRO 6.3 — ENTREVISTA PROFUNDA Y RITUAL DE QUINCENA ====================

// ==================== WIZARD 1: ENTREVISTA PROFUNDA DEL CONTADOR (7 PASOS + RADIOGRAFÍA IA) ====================
function renderOnboardingWizardHtml(w) {
  const step = w.step;
  const totalSteps = 6; // Pasos 1-6 preguntas, Paso 7 Radiografía Editable
  const pct = Math.round((Math.min(step, 7) / 7) * 100);
  const stepTitles = [
    '',
    '1. Perfil e Ingresos Reales',
    '2. Tu Cartera: Cuentas, Tarjetas y Tasas',
    '3. Calendario de Pagos Fijos y Suscripciones',
    '4. Deudas, Préstamos y Meses sin Intereses',
    '5. Estilo de Vida, Fugas y Accesos Rápidos',
    '6. Metas, Fondo de Emergencia y Estilo IA',
    '7. Tu Radiografía Financiera y Plan Editable'
  ];
  const shortLabels = ['', 'Ingresos', 'Tarjetas', 'Fijos', 'Deudas', 'Hábitos', 'Metas', 'Plan IA'];

  // Live financial preview numbers across steps
  const d = w.data;
  const freq = d.frecuenciaPago || 'quincenal';
  const basePay = toCents(d.montoPago || 0);
  const ingMesLive = (freq === 'mensual' ? basePay : freq === 'semanal' ? basePay * 4 : basePay * 2) + toCents(d.ingresoExtraMensual || 0);
  const fijosMesLive = d.recurrentes.filter(r => r.checked && Number(r.monto) > 0).reduce((a, r) => a + monthlyCentsFromFreq(toCents(r.monto), r.frecuencia || 'mensual'), 0);
  const deudasMinLive = d.deudas.reduce((a, x) => a + monthlyCentsFromFreq(toCents(x.pagoMinimo || 0), x.frecuenciaPago === 'unico' ? 'mensual' : (x.frecuenciaPago || 'mensual')), 0);
  const activosLive = d.cuentas.filter(c => c.checked && c.tipo !== 'credito').reduce((a, c) => a + toCents(c.saldo || 0), 0);
  const tcDeudaLive = d.cuentas.filter(c => c.checked && c.tipo === 'credito').reduce((a, c) => a + toCents(c.saldo || 0), 0);

  const header = `
    <div class="flex justify-between items-start gap-2 mb-3">
      <div>
        <span class="text-[10px] uppercase font-extrabold text-vio tracking-wider"><i class="fa-solid fa-user-tie mr-1"></i>Entrevista del Contador • Paso ${Math.min(step, 7)} de 7</span>
        <h3 class="text-base sm:text-lg font-extrabold mt-0.5">${stepTitles[step] || ''}</h3>
      </div>
      <button onclick="closeWizardModal()" class="tap w-8 h-8 rounded-full fp-soft text-muted shrink-0">✕</button>
    </div>
    <div class="w-full h-1.5 rounded-full fp-soft overflow-hidden mb-3"><div class="bg-vio h-1.5 rounded-full transition-all" style="width:${pct}%"></div></div>
    <div class="flex gap-1 overflow-x-auto no-scrollbar pb-2 mb-3 text-[10px]">
      ${[1, 2, 3, 4, 5, 6].map(n => `
        <button type="button" onclick="wizardState.step=${n};renderWizard()" class="tap shrink-0 px-2.5 py-1 rounded-full font-bold ${step === n ? 'bg-vio text-white' : step > n ? 'bg-pos-soft text-pos' : 'fp-soft text-muted'}">${n}. ${shortLabels[n]}</button>
      `).join('')}
      <span class="shrink-0 px-2.5 py-1 rounded-full font-bold ${step === 7 ? 'bg-vio text-white' : 'fp-soft text-muted'}">7. Plan IA</span>
    </div>
  `;

  let body = '';
  if (step === 1) {
    body = `
      <div class="space-y-3.5 text-xs">
        <p class="text-muted">Empecemos por tus datos base y cuánto dinero entra realmente a tu bolsillo cada mes. Tu nombre también ayuda al lector de Gmail a distinguir traspasos entre tus propias cuentas.</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">Tu nombre (para reportes y Gmail)</label><input type="text" value="${esc(d.titularNombre || '')}" oninput="wizardState.data.titularNombre=this.value" placeholder="Ej. Jorge Martínez" class="fp-input w-full px-3 py-2"></div>
          <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">Correo para reportes (opcional)</label><input type="email" value="${esc(d.emailReporte || '')}" oninput="wizardState.data.emailReporte=this.value" placeholder="tu@gmail.com" class="fp-input w-full px-3 py-2"></div>
        </div>

        <div>
          <label class="text-[10px] font-bold uppercase text-muted block mb-1">¿Cada cuándo cobras?</label>
          <div class="grid grid-cols-3 gap-2">
            ${[['quincenal', 'Quincenal', '2 veces/mes'], ['mensual', 'Mensual', '1 vez/mes'], ['semanal', 'Semanal', '4 veces/mes']].map(([k, lb, sub]) => `
              <button type="button" onclick="wizardState.data.frecuenciaPago='${k}';if('${k}'==='mensual'&&wizardState.data.fechasPago==='15,30')wizardState.data.fechasPago='1';if('${k}'==='quincenal'&&wizardState.data.fechasPago==='1')wizardState.data.fechasPago='15,30';renderWizard()" class="tap py-2.5 px-2 rounded-xl text-center border ${d.frecuenciaPago === k ? 'bg-vio-soft border-[#6366F1] text-vio' : 'fp-soft text-muted'}">
                <strong class="block">${lb}</strong><span class="text-[10px] opacity-80">${sub}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">Monto neto por pago ($)</label><input id="obMonto" type="number" step="0.01" value="${d.montoPago}" oninput="wizardState.data.montoPago=this.value;updateOnboardingLiveIncome()" class="fp-input w-full px-3 py-2.5 font-black tabular-nums"></div>
          <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">Día(s) de cobro</label><input id="obDias" type="text" value="${esc(d.fechasPago)}" oninput="wizardState.data.fechasPago=this.value" placeholder="15,30" class="fp-input w-full px-3 py-2.5"></div>
          <div><label class="text-[10px] font-bold uppercase text-muted block mb-1">Ingresos extra / mes (opc.)</label><input type="number" step="0.01" value="${d.ingresoExtraMensual || 0}" oninput="wizardState.data.ingresoExtraMensual=this.value;updateOnboardingLiveIncome()" placeholder="Ventas, bonos..." class="fp-input w-full px-3 py-2.5 font-bold tabular-nums"></div>
        </div>

        <div class="p-3 rounded-xl bg-pos-soft flex flex-wrap justify-between items-center gap-2">
          <span class="text-muted">Ingreso mensual total estimado:</span>
          <strong id="obLiveInc" class="text-base font-black text-pos tabular-nums">${fmtCents(ingMesLive)} / mes <span class="text-[11px] font-semibold text-muted">(${fmtCents(Math.round(ingMesLive / 2), false)} / qna)</span></strong>
        </div>
      </div>
    `;
  } else if (step === 2) {
    body = `
      <div class="space-y-3 text-xs">
        <p class="text-muted">Activa tus cuentas y tarjetas reales con su saldo actual. Si usas cuentas con rendimiento (como Cajita Nu o Mercado Pago) pon su tasa %; en tarjetas de crédito anota lo que debes hoy y tus días de corte/pago.</p>

        <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
          ${d.cuentas.map((c, idx) => {
            const isTC = c.tipo === 'credito';
            const isSav = c.tipo === 'ahorro';
            return `
              <div class="fp-soft p-3 space-y-2 ${c.checked ? 'border border-[#6366F1]/40' : 'opacity-65'}">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <label class="flex items-center gap-2 font-bold cursor-pointer min-w-0">
                    <input type="checkbox" ${c.checked ? 'checked' : ''} onchange="wizardState.data.cuentas[${idx}].checked=this.checked;renderWizard()" class="accent-[#6366F1]">
                    <span class="truncate">${esc(c.nombre)}</span>
                    <span class="px-1.5 py-0.5 rounded fp-card text-[9px] uppercase text-muted">${esc((ACCOUNT_TYPES[c.tipo] || ACCOUNT_TYPES.debito).label)}</span>
                  </label>
                  <div class="flex items-center gap-1.5">
                    <span class="text-[10px] text-muted">${isTC ? 'Deuda:' : 'Saldo:'}</span>
                    <input type="number" step="0.01" value="${c.saldo}" ${c.checked ? '' : 'disabled'} oninput="wizardState.data.cuentas[${idx}].saldo=this.value" placeholder="0" class="fp-input w-28 px-2.5 py-1 font-bold tabular-nums text-right">
                  </div>
                </div>
                ${c.checked && isSav ? `
                  <div class="grid grid-cols-2 gap-2 pt-1 text-[10px]">
                    <div class="flex items-center gap-1.5"><span class="text-muted">Tasa anual %:</span><input type="number" step="0.1" value="${c.tasaAnual || 0}" oninput="wizardState.data.cuentas[${idx}].tasaAnual=Number(this.value)||0" class="fp-input w-20 px-2 py-1 font-bold tabular-nums"></div>
                    <div class="flex items-center gap-1.5"><span class="text-muted">Tope $ (0=libre):</span><input type="number" step="500" value="${c.tope || 0}" oninput="wizardState.data.cuentas[${idx}].tope=Number(this.value)||0" class="fp-input w-24 px-2 py-1 tabular-nums"></div>
                  </div>
                ` : ''}
                ${c.checked && isTC ? `
                  <div class="grid grid-cols-3 gap-2 pt-1 text-[10px]">
                    <div><span class="text-muted block">Límite $</span><input type="number" step="500" value="${c.limite || 0}" oninput="wizardState.data.cuentas[${idx}].limite=Number(this.value)||0" class="fp-input w-full px-2 py-1 tabular-nums"></div>
                    <div><span class="text-muted block">Día corte</span><input type="number" min="1" max="31" value="${c.diaCorte || 15}" oninput="wizardState.data.cuentas[${idx}].diaCorte=Number(this.value)||15" class="fp-input w-full px-2 py-1 tabular-nums"></div>
                    <div><span class="text-muted block">Día pago</span><input type="number" min="1" max="31" value="${c.diaPago || 5}" oninput="wizardState.data.cuentas[${idx}].diaPago=Number(this.value)||5" class="fp-input w-full px-2 py-1 tabular-nums"></div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>

        <!-- Agregar cuenta/tarjeta personalizada -->
        <div class="fp-card p-3 space-y-2">
          <span class="text-[10px] uppercase font-bold text-muted block">+ Agregar otra tarjeta o cuenta</span>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <input id="obNewAcctNom" type="text" placeholder="Ej. Banamex, Klar" class="fp-input px-2.5 py-1.5">
            <select id="obNewAcctTip" class="fp-input px-2 py-1.5">${Object.entries(ACCOUNT_TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select>
            <input id="obNewAcctSal" type="number" step="0.01" placeholder="$ Saldo" class="fp-input px-2.5 py-1.5">
            <button type="button" onclick="addOnboardingAccount()" class="tap fp-btn-pos py-1.5">+ Agregar</button>
          </div>
        </div>

        <div class="p-2.5 rounded-xl fp-soft flex justify-between text-[11px] tabular-nums">
          <span>Activos propios: <strong class="text-pos">${fmtCents(activosLive)}</strong></span>
          <span>Deuda TC: <strong class="text-neg">${fmtCents(tcDeudaLive)}</strong></span>
        </div>
      </div>
    `;
  } else if (step === 3) {
    body = `
      <div class="space-y-3 text-xs">
        <p class="text-muted">Marca tus servicios y suscripciones con su <strong>día aproximado de cobro</strong>. Esto llena automáticamente tu Calendario de Pagos y calcula cuánto reservar cada quincena.</p>

        <div class="space-y-2 max-h-60 overflow-y-auto pr-1">
          ${d.recurrentes.map((r, idx) => `
            <div class="fp-soft p-2.5 flex flex-wrap items-center justify-between gap-2 ${r.checked ? '' : 'opacity-55'}">
              <label class="flex items-center gap-2 font-bold cursor-pointer min-w-[130px] flex-1">
                <input type="checkbox" ${r.checked ? 'checked' : ''} onchange="wizardState.data.recurrentes[${idx}].checked=this.checked;renderWizard()" class="accent-[#10B981]">
                <span class="truncate">${esc(r.nombre)}</span>
              </label>
              <div class="flex items-center gap-1.5">
                <input type="number" step="0.01" value="${r.monto}" ${r.checked ? '' : 'disabled'} oninput="wizardState.data.recurrentes[${idx}].monto=this.value" class="fp-input w-20 px-2 py-1 font-bold tabular-nums text-right" title="Importe ($)">
                <select ${r.checked ? '' : 'disabled'} onchange="wizardState.data.recurrentes[${idx}].frecuencia=this.value;renderWizard()" class="fp-input px-1.5 py-1 text-[10px]">
                  <option value="mensual" ${(r.frecuencia || 'mensual') === 'mensual' ? 'selected' : ''}>Mensual</option>
                  <option value="bimestral" ${r.frecuencia === 'bimestral' ? 'selected' : ''}>Bimestral</option>
                  <option value="quincenal" ${r.frecuencia === 'quincenal' ? 'selected' : ''}>Quincenal</option>
                  <option value="anual" ${r.frecuencia === 'anual' ? 'selected' : ''}>Anual</option>
                </select>
                <div class="flex items-center gap-1 text-[10px] text-muted"><span>Día</span><input type="number" min="1" max="31" value="${r.diaPago || 15}" ${r.checked ? '' : 'disabled'} oninput="wizardState.data.recurrentes[${idx}].diaPago=Math.min(31,Math.max(1,Number(this.value)||15))" class="fp-input w-12 px-1.5 py-1 text-center tabular-nums"></div>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="fp-card p-3 space-y-2">
          <span class="text-[10px] uppercase font-bold text-muted block">+ Agregar otro pago fijo o suscripción</span>
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            <input id="obRecNom" type="text" placeholder="Ej. Colegiatura, ViX" class="fp-input sm:col-span-2 px-2.5 py-1.5">
            <input id="obRecMon" type="number" step="0.01" placeholder="$ Monto" class="fp-input px-2.5 py-1.5">
            <input id="obRecDia" type="number" min="1" max="31" value="15" placeholder="Día" class="fp-input px-2 py-1.5 text-center">
            <button type="button" onclick="addOnboardingRecurring()" class="tap fp-btn-pos py-1.5">+ Agregar</button>
          </div>
        </div>

        <div class="p-2.5 rounded-xl fp-soft flex justify-between text-[11px] tabular-nums">
          <span>Compromiso fijo mensual estimado:</span>
          <strong class="text-vio">${fmtCents(fijosMesLive)}/mes <span class="text-muted font-normal">(${ingMesLive > 0 ? Math.round((fijosMesLive / ingMesLive) * 100) : 0}% de tu ingreso)</span></strong>
        </div>
      </div>
    `;
  } else if (step === 4) {
    const pctDeuda = ingMesLive > 0 ? Math.round((deudasMinLive / ingMesLive) * 100) : 0;
    const defaultLimOb = addDurationToDate(hoy(), 3, 'meses');
    const defaultProxOb = addDurationToDate(hoy(), 1, 'meses');
    body = `
      <div class="space-y-3 text-xs">
        <p class="text-muted">Opcional: registra deudas personales (a días, semanas o fecha exacta), préstamos o compras a MSI. Al elegir el plazo o la fecha límite se calcula tu cuota automáticamente y se agenda en tu Calendario.</p>
        <div class="fp-card p-3.5 space-y-2.5">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] uppercase font-bold text-muted mr-1">Plazo rápido:</span>
            ${[['Pago único', 1, 'unico', 'unico'], ['7 días', 7, 'dias', 'unico'], ['15 días', 15, 'dias', 'unico'], ['1 mes', 1, 'meses', 'unico'], ['3 meses', 3, 'meses', 'mensual'], ['6 meses', 6, 'meses', 'mensual'], ['12 meses', 12, 'meses', 'mensual']].map(([lb, q, u, f]) => `
              <button type="button" onclick="setObDebtPreset(${q},'${u}','${f}')" class="tap px-2 py-1 rounded-lg fp-soft text-[10px] font-bold hover:text-neg">${lb}</button>
            `).join('')}
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div><label class="text-[10px] text-muted block mb-1">Nombre / Acreedor</label><input id="obDeudaNom" type="text" placeholder="Ej. Préstamo ML, Amigo, MSI" class="fp-input w-full px-2.5 py-1.5"></div>
            <div><label class="text-[10px] text-muted block mb-1">Tipo</label><select id="obDeudaTip" class="fp-input w-full px-2 py-1.5">${Object.entries(DEBT_TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
            <div class="col-span-2 sm:col-span-1"><label class="text-[10px] text-muted block mb-1">Total pendiente ($)</label><input id="obDeudaSal" type="number" step="0.01" oninput="syncObDebtPreview('amount')" placeholder="3000" class="fp-input w-full px-2.5 py-1.5 font-bold tabular-nums"></div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div><label class="text-[10px] text-muted block mb-1">Plazo</label><div class="flex gap-1"><input id="obDeudaQty" type="number" min="1" max="120" value="3" oninput="syncObDebtPreview('plazo')" class="fp-input w-14 px-2 py-1.5 text-center font-bold"><select id="obDeudaUnit" onchange="syncObDebtPreview('plazo')" class="fp-input flex-1 px-1.5 py-1.5"><option value="dias">Días</option><option value="semanas">Sem.</option><option value="meses" selected>Meses</option><option value="unico">Único</option></select></div></div>
            <div><label class="text-[10px] text-muted block mb-1">Fecha límite</label><input id="obDeudaLim" type="date" value="${defaultLimOb}" onchange="syncObDebtPreview('fecha')" class="fp-input w-full px-2 py-1.5"></div>
            <div><label class="text-[10px] text-muted block mb-1">Frecuencia pago</label><select id="obDeudaFreq" onchange="syncObDebtPreview('freq')" class="fp-input w-full px-2 py-1.5"><option value="unico">Pago único</option><option value="semanal">Semanal</option><option value="quincenal">Quincenal</option><option value="mensual" selected>Mensual</option></select></div>
            <div><label class="text-[10px] text-muted block mb-1">Próximo pago</label><input id="obDeudaProx" type="date" value="${defaultProxOb}" onchange="syncObDebtPreview('prox')" class="fp-input w-full px-2 py-1.5"></div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div><label class="text-[10px] text-muted block mb-1">Tasa anual % (0 si MSI)</label><input id="obDeudaTas" type="number" step="0.1" value="0" oninput="syncObDebtPreview('rate')" class="fp-input w-full px-2.5 py-1.5"></div>
            <div><label class="text-[10px] text-muted block mb-1">Cuota por pago ($)</label><input id="obDeudaMin" type="number" step="0.01" placeholder="Auto-calculada" class="fp-input w-full px-2.5 py-1.5 font-bold tabular-nums"></div>
            <div class="col-span-2 sm:col-span-1 flex items-end"><button type="button" onclick="addOnboardingDebt()" class="tap fp-btn-pos w-full py-2 font-bold">+ Agregar deuda</button></div>
          </div>

          <div id="obDeudaPreview" class="fp-soft p-2 text-[10px] text-muted">Elige plazo (días, semanas, meses) o fecha límite para calcular cuánto pagar en cada fecha.</div>
        </div>

        <div class="fp-divider max-h-40 overflow-y-auto">
          ${d.deudas.length ? d.deudas.map((x, i) => `
            <div class="py-2 flex justify-between items-center gap-2">
              <div class="min-w-0">
                <strong class="truncate block">${esc(x.nombre)} <span class="text-[10px] text-muted font-normal">(${DEBT_TYPES[x.tipo] || x.tipo})</span></strong>
                <span class="text-[10px] text-muted">Total: ${fmt(x.saldo)} • Cuota: ${fmt(x.pagoMinimo)} (${esc(x.frecuenciaPago || 'mensual')}) • Próx: ${esc(x.proximoPago || '-')} ${x.fechaLimite ? '• Límite: ' + esc(x.fechaLimite) : ''}</span>
              </div>
              <button type="button" onclick="wizardState.data.deudas.splice(${i},1);renderWizard()" class="text-neg font-bold px-2">×</button>
            </div>
          `).join('') : '<p class="text-muted text-center py-3">Sin deudas agregadas (si no tienes deudas activas, pasa directo al siguiente paso).</p>'}
        </div>

        ${d.deudas.length ? `
          <div class="p-2.5 rounded-xl ${pctDeuda >= 25 ? 'bg-neg-soft text-neg' : 'fp-soft text-muted'} flex justify-between text-[11px] tabular-nums">
            <span>Carga mensual estimada de deudas: <strong>${fmtCents(deudasMinLive)}/mes</strong></span>
            <strong>${pctDeuda}% de tu ingreso</strong>
          </div>
        ` : ''}
      </div>
    `;
  } else if (step === 5) {
    const leaks = [
      ['delivery', 'Comida fuera / Delivery'],
      ['hormiga', 'Gastos hormiga diarios'],
      ['msi', 'Compras impulsivas / MSI'],
      ['corto', 'Me quedo corto antes de quincena'],
      ['ahorro', 'Me cuesta ahorrar constante'],
      ['tarjetas', 'Me desordeno entre varias tarjetas']
    ];
    const favOpts = [
      { id: 'fav_gas', nombre: 'Gasolina', monto: 150, categoria: 'Gasolina' },
      { id: 'fav_com', nombre: 'Comida', monto: 90, categoria: 'Alimentación' },
      { id: 'fav_caf', nombre: 'Café / OXXO', monto: 60, categoria: 'Gustos personales' },
      { id: 'fav_tra', nombre: 'Transporte / Uber', monto: 70, categoria: 'Transporte' },
      { id: 'fav_sup', nombre: 'Súper / Tienda', monto: 250, categoria: 'Alimentación' }
    ];
    body = `
      <div class="space-y-3.5 text-xs">
        <p class="text-muted">Cuéntame cuánto gastas normalmente al <strong>mes</strong> en gastos variables y dónde sientes que se te escapa el dinero. Así tu presupuesto será realista y no números genéricos.</p>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div><label class="text-[10px] text-muted block mb-1">Despensa y Comida / mes</label><input type="number" step="100" value="${d.habitos.alimentacionMes}" oninput="wizardState.data.habitos.alimentacionMes=Number(this.value)||0" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Gasolina / mes</label><input type="number" step="100" value="${d.habitos.gasolinaMes}" oninput="wizardState.data.habitos.gasolinaMes=Number(this.value)||0" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Transporte / Uber / mes</label><input type="number" step="100" value="${d.habitos.transporteMes}" oninput="wizardState.data.habitos.transporteMes=Number(this.value)||0" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Salidas, Delivery y Gustos / mes</label><input type="number" step="100" value="${d.habitos.gustosMes}" oninput="wizardState.data.habitos.gustosMes=Number(this.value)||0" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Compras varias / mes</label><input type="number" step="100" value="${d.habitos.comprasMes}" oninput="wizardState.data.habitos.comprasMes=Number(this.value)||0" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
          <div><label class="text-[10px] text-muted block mb-1">Salud / Farmacia / mes</label><input type="number" step="100" value="${d.habitos.saludMes}" oninput="wizardState.data.habitos.saludMes=Number(this.value)||0" class="fp-input w-full px-3 py-2 font-bold tabular-nums"></div>
        </div>

        <div>
          <label class="text-[10px] uppercase font-bold text-muted block mb-1.5">¿Cuáles son tus mayores fugas o retos hoy? (elige los que apliquen)</label>
          <div class="flex flex-wrap gap-1.5">
            ${leaks.map(([k, lb]) => {
              const on = d.fugasPrincipales.includes(k);
              return `<button type="button" onclick="toggleOnboardingLeak('${k}')" class="tap px-3 py-1.5 rounded-full font-bold border ${on ? 'bg-warn-soft border-[#F59E0B] text-warn' : 'fp-soft text-muted'}">${on ? '✓ ' : ''}${lb}</button>`;
            }).join('')}
          </div>
        </div>

        <div>
          <label class="text-[10px] uppercase font-bold text-muted block mb-1.5">Botones rápidos en Inicio (1 toque para tus gastos más frecuentes)</label>
          <div class="flex flex-wrap gap-1.5">
            ${favOpts.map(f => {
              const on = d.favoritosElegidos.includes(f.id);
              return `<button type="button" onclick="toggleOnboardingFav('${f.id}')" class="tap px-3 py-1.5 rounded-full font-bold border ${on ? 'bg-pos-soft border-[#10B981] text-pos' : 'fp-soft text-muted'}">${on ? '✓ ' : '+ '}${f.nombre} ($${f.monto})</button>`;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  } else if (step === 6) {
    const goals = [
      ['control', 'Llegar sobrado a la quincena', 'Evitar fugas y saber exactamente cuánto gastar al día.'],
      ['emergencia', 'Armar Fondo de Emergencia', 'Blindarte con 3 a 6 meses de tranquilidad.'],
      ['deudas', 'Salir de deudas más rápido', 'Liquidar préstamos y tarjetas con estrategia.'],
      ['meta', 'Ahorrar para metas concretas', 'Auto, viaje, equipo, emprendimiento o inversión.']
    ];
    const styles = [
      ['relajado', 'Relajado', 'Ahorro ~12%, menos recortes'],
      ['equilibrado', 'Equilibrado', 'Ahorro ~20%, balance sano'],
      ['estricto', 'Estricto', 'Ahorro ~28%+, recorta fugas']
    ];
    body = `
      <div class="space-y-3.5 text-xs">
        <div>
          <label class="text-[10px] uppercase font-bold text-muted block mb-1.5">Tu prioridad financiera #1</label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${goals.map(([k, tit, sub]) => `
              <button type="button" onclick="wizardState.data.objetivoPrincipal='${k}';renderWizard()" class="tap text-left p-3 rounded-xl border ${d.objetivoPrincipal === k ? 'bg-vio-soft border-[#6366F1]' : 'fp-soft'}">
                <strong class="block ${d.objetivoPrincipal === k ? 'text-vio' : ''}">${tit}</strong>
                <span class="text-[10px] text-muted">${sub}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="fp-soft p-3 space-y-1.5">
            <label class="text-[10px] uppercase font-bold text-muted block">Fondo de Emergencia</label>
            <div class="grid grid-cols-2 gap-2">
              <select onchange="wizardState.data.mesesEmergencia=Number(this.value)" class="fp-input px-2 py-1.5">
                ${[3, 4, 6].map(m => `<option value="${m}" ${(d.mesesEmergencia || 3) === m ? 'selected' : ''}>Meta: ${m} meses</option>`).join('')}
              </select>
              <input type="number" step="100" value="${d.fondoEmergenciaActual || 0}" oninput="wizardState.data.fondoEmergenciaActual=Number(this.value)||0" placeholder="$ Ya ahorrado" class="fp-input px-2.5 py-1.5 tabular-nums">
            </div>
          </div>

          <div class="fp-soft p-3 space-y-1.5">
            <label class="text-[10px] uppercase font-bold text-muted block">Estilo de tu Contador IA</label>
            <div class="grid grid-cols-3 gap-1">
              ${styles.map(([k, lb]) => `
                <button type="button" onclick="wizardState.data.estiloContador='${k}';renderWizard()" class="tap py-1.5 px-1 rounded-lg text-[10px] font-bold border ${d.estiloContador === k ? 'bg-vio text-white border-[#6366F1]' : 'fp-card text-muted'}">${lb}</button>
              `).join('')}
            </div>
            <span class="text-[10px] text-muted block">${styles.find(x => x[0] === d.estiloContador)?.[2] || ''}</span>
          </div>
        </div>

        <!-- Metas múltiples con ETA instantáneo -->
        <div class="fp-card p-3 space-y-2">
          <span class="text-[10px] uppercase font-bold text-muted block">+ Agregar meta(s) de ahorro con tiempo estimado (opcional)</span>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <input id="obMetaNom" type="text" placeholder="Ej. Moto, Viaje, PC" class="fp-input col-span-2 sm:col-span-1 px-2.5 py-1.5">
            <input id="obMetaObj" type="number" step="100" placeholder="$ Objetivo" class="fp-input px-2.5 py-1.5">
            <input id="obMetaApo" type="number" step="50" placeholder="$ Aporte / qna" class="fp-input px-2.5 py-1.5">
            <button type="button" onclick="addOnboardingGoal()" class="tap fp-btn-pos py-1.5">+ Meta</button>
          </div>
          ${d.metas.length ? `
            <div class="fp-divider pt-1">
              ${d.metas.map((g, idx) => {
                const sim = simulateGoalCompletion(0, toCents(g.objetivo), toCents(g.aportePlan || 500), 'quincenal', 0);
                return `
                  <div class="py-1.5 flex justify-between items-center gap-2">
                    <div>
                      <strong>${esc(g.nombre)}</strong> (${fmt(g.objetivo)})
                      <span class="block text-[10px] text-pos font-semibold">${esc(sim.resumenCorto)} aportando ${fmt(g.aportePlan || 500)}/qna</span>
                    </div>
                    <button type="button" onclick="wizardState.data.metas.splice(${idx},1);renderWizard()" class="text-neg font-bold px-2">×</button>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  } else {
    const plan = w.plan;
    body = `
      <div class="space-y-3.5 text-xs">
        ${w.loadingPlan ? '<div class="py-10 text-center space-y-2"><i class="fa-solid fa-spinner fa-spin text-2xl text-vio"></i><p class="text-vio font-bold">Tu contador IA está armando tu radiografía financiera y plan personalizado...</p></div>' : `
          <!-- Diagnóstico IA -->
          <div class="p-3.5 rounded-xl bg-vio-soft space-y-1">
            <div class="flex justify-between items-center">
              <strong class="text-vio"><i class="fa-solid fa-user-tie mr-1"></i>Diagnóstico de tu Contador</strong>
              <span class="text-[10px] text-muted font-semibold">${esc(plan.modelUsed || 'Cálculo local')}</span>
            </div>
            <p class="leading-relaxed" style="color:var(--text-main);">${esc(plan.consejo)}</p>
          </div>

          <!-- 4 Métricas de Radiografía -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
            <div class="fp-soft p-2.5"><span class="text-[10px] text-muted block">Ingreso Mensual</span><strong class="text-sm">${fmtCents(plan.ingresoMensualCents, false)}</strong></div>
            <div class="fp-soft p-2.5"><span class="text-[10px] text-muted block">Fijos + Deudas</span><strong class="text-sm text-warn">${plan.ratioFijosPct + plan.ratioDeudasPct}%</strong><span class="block text-[9px] text-muted">${fmtCents(plan.pagosFijosMesCents + plan.deudasMinMesCents, false)}</span></div>
            <div class="fp-soft p-2.5"><span class="text-[10px] text-muted block">Ahorro / Quincena</span><strong class="text-sm text-pos">${fmtCents(plan.ahorroQuincenalCents, false)}</strong><span class="block text-[9px] text-muted">${plan.ratioAhorroPct}% del ingreso</span></div>
            <div class="fp-soft p-2.5"><span class="text-[10px] text-muted block">Margen Diario</span><strong class="text-sm text-vio">${fmtCents(plan.margenDiarioCents, false)}/día</strong><span class="block text-[9px] text-muted">gastos variables</span></div>
          </div>

          <!-- Alertas detectadas -->
          ${Array.isArray(plan.alertasClave) && plan.alertasClave.length ? `
            <div class="p-3 rounded-xl bg-warn-soft space-y-1">
              <strong class="text-warn text-[11px] block"><i class="fa-solid fa-triangle-exclamation mr-1"></i>Puntos de atención detectados</strong>
              <ul class="list-disc pl-4 space-y-0.5 text-[11px]">${plan.alertasClave.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
            </div>
          ` : ''}

          <!-- Plan de acción inmediato -->
          ${Array.isArray(plan.accionesInmediatas) && plan.accionesInmediatas.length ? `
            <div class="fp-soft p-3 space-y-1.5">
              <strong class="text-[11px] uppercase text-pos block"><i class="fa-solid fa-list-check mr-1"></i>Tus 3 pasos para esta quincena</strong>
              <ol class="list-decimal pl-4 space-y-1 text-[11px]">${plan.accionesInmediatas.map(a => `<li>${esc(a)}</li>`).join('')}</ol>
            </div>
          ` : ''}

          <!-- Presupuestos EDITABLES antes de aplicar -->
          <div class="fp-card p-3.5 space-y-2">
            <div class="flex justify-between items-center">
              <span class="text-[10px] uppercase font-bold text-muted">Presupuestos Mensuales (puedes ajustarlos aquí)</span>
              <span class="text-[10px] text-muted tabular-nums">Ahorro qna: <input type="number" step="50" value="${fromCents(plan.ahorroQuincenalCents)}" oninput="wizardState.plan.ahorroQuincenalCents=toCents(this.value)" class="fp-input w-20 px-1.5 py-0.5 font-bold text-pos text-right"></span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              ${(plan.presupuestos || []).map((p, idx) => `
                <div class="fp-soft px-2.5 py-1.5 flex justify-between items-center gap-2">
                  <span class="truncate font-semibold">${esc(p.categoria)} <span class="text-[9px] text-muted">(${p.tipoGasto})</span></span>
                  <input type="number" step="50" value="${fromCents(p.limiteCents)}" oninput="updateOnboardingPlanBudget(${idx}, this.value)" class="fp-input w-24 px-2 py-0.5 font-bold tabular-nums text-right">
                </div>
              `).join('')}
            </div>
          </div>

          <label class="flex items-center gap-2 text-[11px] text-muted cursor-pointer">
            <input type="checkbox" ${d.reemplazarEstructura ? 'checked' : ''} onchange="wizardState.data.reemplazarEstructura=this.checked" class="accent-[#6366F1]">
            <span>Reemplazar cuentas y presupuestos anteriores con este plan nuevo (tus movimientos ya registrados nunca se borran).</span>
          </label>
        `}
      </div>
    `;
  }

  const footer = `
    <div class="flex justify-between items-center gap-2 mt-5 pt-3 border-t border-fp text-xs">
      ${step > 1 && !w.loadingPlan ? `<button type="button" onclick="wizardState.step--;renderWizard()" class="tap fp-btn-ghost px-4 py-2.5">← Atrás</button>` : `<button type="button" onclick="skipOnboarding()" class="tap text-muted font-bold px-2 py-2">Omitir por ahora</button>`}
      ${step < totalSteps ? `<button type="button" onclick="wizardState.step++;renderWizard()" class="tap fp-btn-primary px-5 py-2.5">Siguiente →</button>`
        : step === totalSteps ? `<button type="button" onclick="generateOnboardingPlan()" class="tap fp-btn-primary px-5 py-2.5"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i>Generar Radiografía IA</button>`
        : !w.loadingPlan ? `<button type="button" onclick="applyOnboardingPlan()" class="tap fp-btn-pos px-5 py-2.5"><i class="fa-solid fa-check mr-1"></i>Aplicar y Armar mi App</button>` : ''}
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

// ==================== WIZARDS: ONBOARDING Y RITUAL DE QUINCENA ====================
function renderWizard() {
  const modal = document.getElementById('wizardModal');
  const box = document.getElementById('wizardContent');
  if (!wizardState || !modal || !box) return;
  modal.classList.remove('hidden'); modal.classList.add('flex');
  if (wizardState.mode === 'onboarding') box.innerHTML = renderOnboardingWizardHtml(wizardState);
  else if (wizardState.mode === 'checkin') box.innerHTML = renderBalanceCheckinHtml(wizardState);
  else if (wizardState.mode === 'applepay') box.innerHTML = renderApplePayGuideHtml();
  else box.innerHTML = renderRitualWizardHtml(wizardState);
}

function closeWizardModal() {
  const modal = document.getElementById('wizardModal');
  if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
  wizardState = null;
}

function maybeAutoTriggerOnboarding() {
  if (!db.config.onboardingCompleted && db.movimientos.length === 0 && !wizardState) {
    openOnboardingWizard();
  }
}

function openOnboardingWizard() {
  const isM = db.config.frecuenciaPago === 'mensual';
  const defaultCuentas = [
    { nombre: 'Nómina / Débito', tipo: 'nomina', saldo: 0, tasaAnual: 0, tope: 0, limite: 0, diaCorte: 15, diaPago: 5, checked: true },
    { nombre: 'Efectivo', tipo: 'efectivo', saldo: 0, tasaAnual: 0, tope: 0, limite: 0, diaCorte: 15, diaPago: 5, checked: true },
    { nombre: 'Cajita Nu', tipo: 'ahorro', saldo: 0, tasaAnual: 12, tope: 0, limite: 0, diaCorte: 15, diaPago: 5, checked: false },
    { nombre: 'Mercado Pago', tipo: 'ahorro', saldo: 0, tasaAnual: 14, tope: 23000, limite: 0, diaCorte: 15, diaPago: 5, checked: false },
    { nombre: 'BBVA / Banco', tipo: 'banco', saldo: 0, tasaAnual: 0, tope: 0, limite: 0, diaCorte: 15, diaPago: 5, checked: false },
    { nombre: 'Tarjeta de Crédito', tipo: 'credito', saldo: 0, tasaAnual: 0, tope: 0, limite: 15000, diaCorte: 15, diaPago: 5, checked: false }
  ];

  // Si ya tiene cuentas configuradas, precargarlas para recalibrar sin perder datos
  const mergedCuentas = db.cuentas.length > 0 && (db.config.onboardingCompleted || db.movimientos.length > 0 || db.cuentas.some(c => c.saldoCents !== 0))
    ? db.cuentas.map(c => ({
        nombre: c.nombre, tipo: c.tipo, saldo: fromCents(c.saldoCents),
        tasaAnual: Number(c.tasaAnual || 0), tope: fromCents(c.topeRendimientoCents || 0),
        limite: fromCents(c.limiteCreditoCents || 0), diaCorte: c.diaCorte || 15, diaPago: c.diaPago || 5, checked: true
      }))
    : defaultCuentas;

  const defaultRecs = [
    { nombre: 'Luz (CFE)', categoria: 'Servicios', monto: 450, frecuencia: 'bimestral', diaPago: 15, checked: true },
    { nombre: 'Internet', categoria: 'Servicios', monto: 550, frecuencia: 'mensual', diaPago: 10, checked: true },
    { nombre: 'Plan Celular', categoria: 'Servicios', monto: 250, frecuencia: 'mensual', diaPago: 18, checked: true },
    { nombre: 'Renta / Vivienda', categoria: 'Servicios', monto: 4500, frecuencia: 'mensual', diaPago: 1, checked: false },
    { nombre: 'Netflix', categoria: 'Suscripciones', monto: 219, frecuencia: 'mensual', diaPago: 12, checked: false },
    { nombre: 'Spotify', categoria: 'Suscripciones', monto: 129, frecuencia: 'mensual', diaPago: 20, checked: false },
    { nombre: 'Crunchyroll', categoria: 'Suscripciones', monto: 149, frecuencia: 'mensual', diaPago: 22, checked: false },
    { nombre: 'PS Plus / Gaming', categoria: 'Suscripciones', monto: 220, frecuencia: 'mensual', diaPago: 25, checked: false },
    { nombre: 'Gimnasio', categoria: 'Salud', monto: 650, frecuencia: 'mensual', diaPago: 5, checked: false }
  ];

  // Combina recurrentes ya guardados con las plantillas que falten
  const mergedRecs = [...defaultRecs];
  db.recurrentes.filter(r => r.activo).forEach(r => {
    const idx = mergedRecs.findIndex(x => x.nombre.toLowerCase() === r.nombre.toLowerCase());
    const obj = { nombre: r.nombre, categoria: r.categoria || 'Servicios', monto: fromCents(r.montoCents), frecuencia: r.frecuencia || 'mensual', diaPago: r.diaPago || parseDiaNum(r.proximaFecha), checked: true };
    if (idx !== -1) mergedRecs[idx] = obj;
    else mergedRecs.unshift(obj);
  });

  const existingBudget = (cat, fallback) => {
    const b = db.presupuestos.find(p => p.categoria === cat);
    return b ? fromCents(b.limiteCents) : fallback;
  };

  wizardState = {
    mode: 'onboarding',
    step: 1,
    loadingPlan: false,
    plan: null,
    data: {
      titularNombre: db.config.titularNombre || '',
      emailReporte: db.config.emailReporte || '',
      frecuenciaPago: db.config.frecuenciaPago || 'quincenal',
      montoPago: fromCents(isM ? db.config.ingresoMensualCents : db.config.ingresoQuincenalCents) || 8000,
      fechasPago: db.config.fechasPago || '15,30',
      ingresoExtraMensual: fromCents(db.config.ingresoExtraMensualCents || 0),
      cuentas: mergedCuentas,
      recurrentes: mergedRecs,
      deudas: db.deudas.filter(x => x.saldoPendienteCents > 0).map(x => ({
        nombre: x.nombre, tipo: x.tipo || 'prestamo', saldo: fromCents(x.saldoPendienteCents),
        pagoMinimo: fromCents(x.pagoMinimoCents), tasaAnual: Number(x.tasaAnual || 0),
        diaLimite: x.diaLimite || 15, plazoCantidad: Number(x.plazoCantidad || 0),
        plazoUnidad: x.plazoUnidad || 'meses', frecuenciaPago: x.frecuenciaPago || 'mensual',
        proximoPago: x.proximoPago || nextDateForDay(x.diaLimite || 15), fechaLimite: x.fechaLimite || ''
      })),
      habitos: {
        alimentacionMes: existingBudget('Alimentación', 2800),
        gasolinaMes: existingBudget('Gasolina', 800),
        transporteMes: existingBudget('Transporte', 500),
        gustosMes: existingBudget('Gustos personales', 1600),
        comprasMes: existingBudget('Compras', 800),
        saludMes: existingBudget('Salud', 400)
      },
      fugasPrincipales: Array.isArray(db.config.fugasPrincipales) ? [...db.config.fugasPrincipales] : ['hormiga'],
      favoritosElegidos: ['fav_gas', 'fav_com'],
      objetivoPrincipal: db.config.objetivoPrincipal || 'control',
      estiloContador: db.config.estiloContador || 'equilibrado',
      mesesEmergencia: (db.fondoEmergencia && db.fondoEmergencia.mesesMeta) || 3,
      fondoEmergenciaActual: fromCents((db.fondoEmergencia && db.fondoEmergencia.saldoCents) || 0),
      metas: db.metas.map(g => ({
        nombre: g.nombre, objetivo: fromCents(g.objetivoCents),
        aportePlan: fromCents(g.aportePlanCents || toCents(500))
      })),
      reemplazarEstructura: db.movimientos.length === 0
    }
  };
  renderWizard();
}

function updateOnboardingLiveIncome() {
  if (!wizardState) return;
  const d = wizardState.data;
  const freq = d.frecuenciaPago || 'quincenal';
  const basePay = toCents(d.montoPago || 0);
  const ingMes = (freq === 'mensual' ? basePay : freq === 'semanal' ? basePay * 4 : basePay * 2) + toCents(d.ingresoExtraMensual || 0);
  const el = document.getElementById('obLiveInc');
  if (el) el.innerHTML = `${fmtCents(ingMes)} / mes <span class="text-[11px] font-semibold text-muted">(${fmtCents(Math.round(ingMes / 2), false)} / qna)</span>`;
}

function addOnboardingAccount() {
  const nom = (document.getElementById('obNewAcctNom')?.value || '').trim();
  const tipo = document.getElementById('obNewAcctTip')?.value || 'debito';
  const saldo = parseFloat(document.getElementById('obNewAcctSal')?.value) || 0;
  if (!nom) return toast('Escribe el nombre de la tarjeta o cuenta', true);
  wizardState.data.cuentas.push({
    nombre: nom, tipo, saldo,
    tasaAnual: tipo === 'ahorro' ? 11 : 0, tope: 0,
    limite: tipo === 'credito' ? 15000 : 0, diaCorte: 15, diaPago: 5, checked: true
  });
  renderWizard();
}

function addOnboardingRecurring() {
  const nom = (document.getElementById('obRecNom')?.value || '').trim();
  const monto = parseFloat(document.getElementById('obRecMon')?.value) || 0;
  const dia = Math.min(31, Math.max(1, parseInt(document.getElementById('obRecDia')?.value, 10) || 15));
  if (!nom || monto <= 0) return toast('Escribe nombre y monto mayor a 0', true);
  wizardState.data.recurrentes.unshift({
    nombre: nom, categoria: suggestCategoryForText(nom) || 'Servicios',
    monto, frecuencia: 'mensual', diaPago: dia, checked: true
  });
  renderWizard();
}

function setObDebtPreset(qty, unit, freq) {
  const qEl = document.getElementById('obDeudaQty');
  const uEl = document.getElementById('obDeudaUnit');
  const fEl = document.getElementById('obDeudaFreq');
  if (qEl) qEl.value = qty;
  if (uEl) uEl.value = unit;
  if (fEl) fEl.value = freq;
  syncObDebtPreview('plazo');
  document.getElementById('obDeudaSal')?.focus();
}

function syncObDebtPreview(source) {
  const totalCents = toCents(document.getElementById('obDeudaSal')?.value || 0);
  const qtyEl = document.getElementById('obDeudaQty');
  const unitEl = document.getElementById('obDeudaUnit');
  const limEl = document.getElementById('obDeudaLim');
  const freqEl = document.getElementById('obDeudaFreq');
  const proxEl = document.getElementById('obDeudaProx');
  const tasEl = document.getElementById('obDeudaTas');
  const minEl = document.getElementById('obDeudaMin');
  const box = document.getElementById('obDeudaPreview');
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
      if (unit === 'dias' && qty <= 30) {
        freq = 'unico'; freqEl.value = 'unico'; proxEl.value = calcLim;
      } else if (unit === 'semanas' && qty === 1) {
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
  if (minEl && totalCents > 0) minEl.value = fromCents(cuotaCents).toFixed(2);

  if (box) {
    if (totalCents <= 0) {
      box.innerHTML = `Límite: <strong>${esc(limEl.value || '-')}</strong> • ${numCuotas} pago(s) (${esc(freq)}). Escribe el total para ver la cuota.`;
    } else {
      box.innerHTML = numCuotas === 1
        ? `<strong>Pago único</strong> de <strong class="text-neg">${fmtCents(cuotaCents)}</strong> el <strong>${esc(limEl.value || proxEl.value)}</strong>.`
        : `<strong>${numCuotas} pago(s) ${esc(freq)}</strong> de <strong class="text-neg">${fmtCents(cuotaCents)}</strong> • Próximo: <strong>${esc(proxEl.value)}</strong> • Termina: <strong>${esc(limEl.value)}</strong>.`;
    }
  }
}

function addOnboardingDebt() {
  const nom = (document.getElementById('obDeudaNom')?.value || '').trim();
  const tipo = document.getElementById('obDeudaTip')?.value || 'prestamo';
  const sal = parseFloat(document.getElementById('obDeudaSal')?.value) || 0;
  const qty = Math.max(1, parseInt(document.getElementById('obDeudaQty')?.value, 10) || 1);
  const unit = document.getElementById('obDeudaUnit')?.value || 'meses';
  const freq = document.getElementById('obDeudaFreq')?.value || 'mensual';
  const lim = document.getElementById('obDeudaLim')?.value || addDurationToDate(hoy(), qty, unit === 'unico' ? 'dias' : unit);
  const prox = document.getElementById('obDeudaProx')?.value || (freq === 'unico' ? lim : advanceDateByFrequency(hoy(), freq));
  const tasa = parseFloat(document.getElementById('obDeudaTas')?.value) || 0;
  let min = parseFloat(document.getElementById('obDeudaMin')?.value) || 0;

  if (!nom || sal <= 0) return toast('Escribe nombre y saldo pendiente', true);
  if (min <= 0) {
    const n = estimateInstallmentCount(hoy(), lim, freq, qty, unit);
    min = fromCents(calculateDebtInstallment(toCents(sal), tasa, n, freq));
  }
  const dia = parseInt((prox || lim || '2026-01-15').slice(8, 10), 10) || 15;
  wizardState.data.deudas.push({
    nombre: nom, tipo, saldo: sal, pagoMinimo: min,
    tasaAnual: tasa, diaLimite: dia,
    plazoCantidad: qty, plazoUnidad: unit, frecuenciaPago: freq,
    proximoPago: prox, fechaLimite: lim
  });
  renderWizard();
}

function addOnboardingGoal() {
  const nom = (document.getElementById('obMetaNom')?.value || '').trim();
  const obj = parseFloat(document.getElementById('obMetaObj')?.value) || 0;
  const apo = parseFloat(document.getElementById('obMetaApo')?.value) || 500;
  if (!nom || obj <= 0) return toast('Escribe nombre y monto objetivo de la meta', true);
  wizardState.data.metas.push({ nombre: nom, objetivo: obj, aportePlan: apo });
  renderWizard();
}

function toggleOnboardingLeak(key) {
  if (!wizardState) return;
  const arr = wizardState.data.fugasPrincipales;
  const idx = arr.indexOf(key);
  if (idx === -1) arr.push(key);
  else arr.splice(idx, 1);
  renderWizard();
}

function toggleOnboardingFav(id) {
  if (!wizardState) return;
  const arr = wizardState.data.favoritosElegidos;
  const idx = arr.indexOf(id);
  if (idx === -1) arr.push(id);
  else arr.splice(idx, 1);
  renderWizard();
}

function updateOnboardingPlanBudget(idx, val) {
  if (!wizardState || !wizardState.plan || !wizardState.plan.presupuestos[idx]) return;
  wizardState.plan.presupuestos[idx].limiteCents = toCents(val);
}

function skipOnboarding() {
  db.config.onboardingCompleted = true;
  closeWizardModal();
  saveDB();
  render();
}

async function generateOnboardingPlan() {
  const d = wizardState.data;
  const payloadAns = {
    titularNombre: d.titularNombre || '',
    frecuenciaPago: d.frecuenciaPago,
    montoPago: Number(d.montoPago) || 8000,
    fechasPago: d.fechasPago || '15,30',
    ingresoExtraMensual: Number(d.ingresoExtraMensual) || 0,
    cuentas: d.cuentas.filter(c => c.checked).map(c => ({
      nombre: c.nombre, tipo: c.tipo, saldo: Number(c.saldo) || 0,
      tasaAnual: Number(c.tasaAnual) || 0, tope: Number(c.tope) || 0,
      limite: Number(c.limite) || 0, diaCorte: c.diaCorte || 15, diaPago: c.diaPago || 5
    })),
    recurrentes: d.recurrentes.filter(r => r.checked && Number(r.monto) > 0).map(r => ({
      nombre: r.nombre, categoria: r.categoria, monto: Number(r.monto),
      frecuencia: r.frecuencia || 'mensual', diaPago: r.diaPago || 15
    })),
    deudas: d.deudas,
    habitos: d.habitos,
    fugasPrincipales: d.fugasPrincipales,
    objetivoPrincipal: d.objetivoPrincipal,
    estiloContador: d.estiloContador,
    mesesEmergencia: d.mesesEmergencia || 3,
    fondoEmergenciaActual: Number(d.fondoEmergenciaActual) || 0,
    metas: d.metas
  };

  wizardState.step = 7;
  wizardState.loadingPlan = true;
  wizardState.plan = buildLocalOnboardingPlan(payloadAns);
  renderWizard();

  if (!API_URL.includes('TU_ID_AQUI') && navigator.onLine) {
    try {
      const res = await apiCall('POST', { action: 'ai_onboarding_plan', respuestas: JSON.stringify(payloadAns) });
      if (res.ok && res.plan) {
        const local = wizardState.plan;
        const aiP = res.plan;
        if (Array.isArray(aiP.presupuestos) && aiP.presupuestos.length) {
          local.presupuestos = aiP.presupuestos
            .map(p => ({ categoria: mapLegacyCategory(p.categoria), limiteCents: toCents(p.limiteMensual || p.limite), tipoGasto: p.tipoGasto === 'fijo' ? 'fijo' : 'variable' }))
            .filter(p => p.limiteCents > 0);
        }
        if (Number(aiP.ahorroQuincenal) > 0) local.ahorroQuincenalCents = toCents(aiP.ahorroQuincenal);
        if (aiP.consejo || aiP.diagnostico) local.consejo = aiP.diagnostico || aiP.consejo;
        if (Array.isArray(aiP.accionesInmediatas) && aiP.accionesInmediatas.length) local.accionesInmediatas = aiP.accionesInmediatas.slice(0, 3);
        if (Array.isArray(aiP.alertasClave) && aiP.alertasClave.length) local.alertasClave = aiP.alertasClave.slice(0, 4);
        if (Number(aiP.umbralHormiga) >= 40) local.umbralHormigaCents = toCents(aiP.umbralHormiga);
        if (res.modelUsed) local.modelUsed = res.modelUsed;
        wizardState.plan = local;
      }
    } catch {}
  }

  wizardState.loadingPlan = false;
  renderWizard();
}

function applyOnboardingPlan() {
  if (!wizardState || !wizardState.plan) return;
  const d = wizardState.data;
  const p = wizardState.plan;

  if (d.titularNombre) db.config.titularNombre = d.titularNombre.trim();
  if (d.emailReporte) db.config.emailReporte = d.emailReporte.trim();
  db.config.frecuenciaPago = d.frecuenciaPago;
  db.config.periodoPresupuesto = d.frecuenciaPago === 'mensual' ? 'mensual' : 'quincenal';
  ui.periodMode = db.config.periodoPresupuesto;
  db.config.ingresoMensualCents = p.ingresoMensualCents;
  db.config.ingresoQuincenalCents = p.ingresoQuincenalCents;
  db.config.ingresoExtraMensualCents = toCents(d.ingresoExtraMensual || 0);
  db.config.fechasPago = d.fechasPago || '15,30';
  db.config.ahorroObjetivoCents = p.ahorroQuincenalCents;
  db.config.objetivoPrincipal = d.objetivoPrincipal;
  db.config.estiloContador = d.estiloContador || 'equilibrado';
  db.config.fugasPrincipales = [...(d.fugasPrincipales || [])];
  db.config.umbralHormigaCents = p.umbralHormigaCents || toCents(150);
  db.config.onboardingCompleted = true;
  db.config.ultimoDiagnostico = { fecha: hoy(), consejo: p.consejo, acciones: p.accionesInmediatas || [] };

  // 1. Cuentas y tarjetas (con tasas, topes, límites TC y días de corte/pago)
  const selectedAccts = d.cuentas.filter(c => c.checked);
  const toAcctObj = (c, idVal) => ({
    id: idVal,
    nombre: c.nombre,
    tipo: c.tipo,
    saldoInicialCents: toCents(c.saldo),
    saldoCents: toCents(c.saldo),
    tasaAnual: c.tipo === 'credito' ? 0 : Number(c.tasaAnual || 0),
    capitalizacion: 'diaria',
    topeRendimientoCents: c.tipo === 'credito' ? 0 : toCents(c.tope || 0),
    aporteMensualPlanCents: 0,
    limiteCreditoCents: c.tipo === 'credito' ? toCents(c.limite || 0) : 0,
    diaCorte: Number(c.diaCorte || 15),
    diaPago: Number(c.diaPago || 5)
  });

  if (selectedAccts.length && (d.reemplazarEstructura && db.movimientos.length === 0)) {
    db.cuentas = selectedAccts.map((c, idx) => toAcctObj(c, idx + 1));
    db.config.cuentaPrincipalId = db.cuentas[0].id;
    db.config.ultimaCuentaId = db.cuentas[0].id;
  } else {
    selectedAccts.forEach(c => {
      const existing = db.cuentas.find(ex => ex.nombre.toLowerCase() === c.nombre.toLowerCase());
      if (existing) {
        existing.tipo = c.tipo;
        existing.tasaAnual = c.tipo === 'credito' ? 0 : Number(c.tasaAnual || 0);
        existing.topeRendimientoCents = c.tipo === 'credito' ? 0 : toCents(c.tope || 0);
        if (c.tipo === 'credito') {
          existing.limiteCreditoCents = toCents(c.limite || 0);
          existing.diaCorte = Number(c.diaCorte || 15);
          existing.diaPago = Number(c.diaPago || 5);
        }
        if (db.movimientos.length === 0) {
          existing.saldoInicialCents = toCents(c.saldo);
          existing.saldoCents = toCents(c.saldo);
        }
      } else {
        db.cuentas.push(toAcctObj(c, uid()));
      }
    });
  }

  // 2. Pagos recurrentes con día real en el Calendario
  d.recurrentes.filter(r => r.checked && Number(r.monto) > 0).forEach(r => {
    const ex = db.recurrentes.find(x => x.nombre.toLowerCase() === r.nombre.toLowerCase());
    const dia = Math.min(31, Math.max(1, Number(r.diaPago || 15)));
    if (ex) {
      ex.montoCents = toCents(r.monto);
      ex.frecuencia = r.frecuencia || 'mensual';
      ex.diaPago = dia;
      ex.proximaFecha = nextDateForDay(dia);
      ex.activo = true;
    } else {
      db.recurrentes.push({
        id: uid(), nombre: r.nombre, tipo: 'gasto', montoCents: toCents(r.monto),
        frecuencia: r.frecuencia || 'mensual', categoria: r.categoria || 'Servicios',
        diaPago: dia, proximaFecha: nextDateForDay(dia),
        cuentaId: db.cuentas[0].id, ultimoPagoMes: '', pagosMeses: [], activo: true
      });
    }
  });

  // 3. Deudas y MSI con plazo exacto, frecuencia, próximo pago y fecha límite
  d.deudas.forEach(x => {
    const dia = Math.min(31, Math.max(1, Number(x.diaLimite || 15)));
    const prox = x.proximoPago || nextDateForDay(dia);
    const lim = x.fechaLimite || '';
    const existing = db.deudas.find(ex => ex.nombre.toLowerCase() === x.nombre.toLowerCase());
    if (existing) {
      existing.tipo = x.tipo || existing.tipo;
      existing.tasaAnual = Number(x.tasaAnual || 0);
      existing.pagoMinimoCents = toCents(x.pagoMinimo);
      existing.plazoCantidad = Number(x.plazoCantidad || 0);
      existing.plazoUnidad = x.plazoUnidad || 'meses';
      existing.frecuenciaPago = x.frecuenciaPago || 'mensual';
      existing.proximoPago = prox;
      existing.fechaLimite = lim;
      existing.diaLimite = dia;
    } else {
      db.deudas.push({
        id: uid(), nombre: x.nombre, tipo: x.tipo || 'prestamo',
        originalCents: toCents(x.saldo), saldoBaseCents: toCents(x.saldo), saldoPendienteCents: toCents(x.saldo),
        tasaAnual: Number(x.tasaAnual || 0), pagoMinimoCents: toCents(x.pagoMinimo),
        modoPlazo: lim ? 'fecha' : 'plazo',
        plazoCantidad: Number(x.plazoCantidad || 0), plazoUnidad: x.plazoUnidad || 'meses',
        frecuenciaPago: x.frecuenciaPago || 'mensual',
        fechaInicio: hoy(), diaLimite: dia, proximoPago: prox, fechaLimite: lim, abonos: []
      });
    }
  });

  // 4. Presupuestos mensuales editados
  if (Array.isArray(p.presupuestos) && p.presupuestos.length) {
    db.presupuestos = p.presupuestos
      .filter(b => Number(b.limiteCents) > 0)
      .map((b, idx) => ({ id: uid() + idx, categoria: b.categoria, limiteCents: b.limiteCents, tipoGasto: b.tipoGasto || 'variable' }));
  }

  // 5. Fondo de emergencia y Metas con ETA + cuenta de rendimiento vinculada si existe
  db.fondoEmergencia.mesesMeta = Number(d.mesesEmergencia || 3);
  if (Number(d.fondoEmergenciaActual) > 0 && db.fondoEmergencia.saldoCents === 0) {
    db.fondoEmergencia.saldoInicialCents = toCents(d.fondoEmergenciaActual);
  }
  const bestSavAcct = db.cuentas.filter(c => c.tipo !== 'credito' && Number(c.tasaAnual || 0) > 0).sort((a, b) => b.tasaAnual - a.tasaAnual)[0];
  (d.metas || []).forEach(g => {
    if (!db.metas.some(ex => ex.nombre.toLowerCase() === g.nombre.toLowerCase())) {
      db.metas.push({
        id: uid(), nombre: g.nombre, descripcion: 'Creada en Entrevista del Contador',
        tipoObjetivo: 'Ahorro libre', objetivoCents: toCents(g.objetivo),
        aportePlanCents: toCents(g.aportePlan || fromCents(p.ahorroQuincenalCents) || 500),
        frecuenciaPlan: 'quincenal', tasaAnual: bestSavAcct ? Number(bestSavAcct.tasaAnual) : 0,
        cuentaId: bestSavAcct ? bestSavAcct.id : null,
        saldoInicialCents: 0, acumuladoCents: 0, fechaCreacion: hoy(), fechaLimite: '', aportaciones: []
      });
    }
  });

  // 6. Favoritos rápidos en Inicio
  const favCatalog = {
    fav_gas: { nombre: 'Gasolina', montoCents: toCents(150), categoria: 'Gasolina', descripcion: 'Gasolina' },
    fav_com: { nombre: 'Comida', montoCents: toCents(90), categoria: 'Alimentación', descripcion: 'Comida del día' },
    fav_caf: { nombre: 'Café / OXXO', montoCents: toCents(60), categoria: 'Gustos personales', descripcion: 'Café / Snack' },
    fav_tra: { nombre: 'Transporte', montoCents: toCents(70), categoria: 'Transporte', descripcion: 'Transporte' },
    fav_sup: { nombre: 'Súper', montoCents: toCents(250), categoria: 'Alimentación', descripcion: 'Compras súper' }
  };
  if (Array.isArray(d.favoritosElegidos) && d.favoritosElegidos.length) {
    const defaultCash = db.cuentas.find(c => c.tipo === 'efectivo') || db.cuentas[0];
    db.favoritos = d.favoritosElegidos.map((k, idx) => {
      const f = favCatalog[k];
      return f ? { id: idx + 1, tipo: 'gasto', subcategoria: '', cuentaId: defaultCash.id, ...f } : null;
    }).filter(Boolean);
  }

  db.aiCache.briefing = { text: p.consejo, model: p.modelUsed || 'Entrevista del Contador', updatedAt: Date.now() };
  logChange(db, 'Perfil', `Entrevista profunda aplicada (estilo ${db.config.estiloContador})`);
  closeWizardModal();
  saveDB(true);
  render();
  toast('Tu contador personal quedó armado con tu radiografía');
}

function openRitualQuincena() {
  const isM = db.config.frecuenciaPago === 'mensual';
  wizardState = {
    mode: 'ritual',
    step: 1,
    data: {
      nomina: fromCents(isM ? db.config.ingresoMensualCents : db.config.ingresoQuincenalCents),
      cuentaId: Number(db.config.cuentaPrincipalId || db.cuentas[0].id),
      saldos: db.cuentas.map(c => ({ id: c.id, nombre: c.nombre, actualCents: c.saldoCents, nuevo: fromCents(c.saldoCents) })),
      ahorro: fromCents(db.config.ahorroObjetivoCents || toCents(1000)),
      ahorroDestino: db.metas.length ? 'meta_' + db.metas[0].id : 'emergencia'
    }
  };
  renderWizard();
}

function finishRitualQuincena() {
  if (!wizardState) return;
  const d = wizardState.data;
  const nomCents = toCents(d.nomina);
  if (nomCents > 0) {
    db.movimientos.unshift({
      id: uid(), fecha: hoy(), tipo: 'ingreso', montoCents: nomCents,
      categoria: 'Nómina / Ingresos', subcategoria: 'Quincena',
      descripcion: 'Pago Quincenal (Ritual)', cuentaId: d.cuentaId, cuentaDestinoId: null, nota: 'ritual-quincena'
    });
  }

  // Cuadre de cuentas si el usuario ajustó algún saldo
  recalculateAll(db);
  d.saldos.forEach(s => {
    const c = db.cuentas.find(x => x.id === s.id);
    if (!c) return;
    const expectedBeforeNomina = s.actualCents;
    const typedCents = toCents(s.nuevo);
    // Solo ajustar si el usuario cambió manualmente el número respecto al saldo que tenía antes del ritual
    if (typedCents !== expectedBeforeNomina) {
      const diff = typedCents - c.saldoCents;
      if (diff !== 0) {
        c.saldoInicialCents = Number(c.saldoInicialCents || 0) + diff;
      }
    }
  });

  // Ahorro automático (asignación interna)
  const ahoCents = toCents(d.ahorro);
  if (ahoCents > 0) {
    if (d.ahorroDestino.startsWith('meta_')) {
      const mid = Number(d.ahorroDestino.replace('meta_', ''));
      const g = db.metas.find(x => x.id === mid);
      if (g) g.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents: ahoCents });
    } else {
      db.fondoEmergencia.aportaciones.unshift({ id: uid(), fecha: hoy(), montoCents: ahoCents });
    }
  }

  logChange(db, 'Ritual Quincena', `Nómina ${fmtCents(nomCents)} • Ahorro ${fmtCents(ahoCents)}`);
  closeWizardModal();
  saveDB(true);
  render();
  toast('Ritual de quincena completado');
  refreshAIBriefing(false);
}



// ==================== WIZARD 3: CHEQUEO RÁPIDO DE SALDOS (30 SEG — MODO CERO TEDIO) ====================
function openBalanceCheckin() {
  recalculateAll(db);
  wizardState = {
    mode: 'checkin',
    data: {
      cuentas: db.cuentas.map(c => ({
        id: c.id,
        nombre: c.nombre,
        tipo: c.tipo,
        actualCents: Number(c.saldoCents || 0),
        nuevo: fromCents(c.saldoCents).toFixed(2)
      })),
      contarDiferenciaComoGasto: true,
      categoriaGasto: 'Otros',
      notaCorte: 'Gastos de la semana (Chequeo rápido)'
    }
  };
  renderWizard();
}

function getCheckinSummaryData(d) {
  let gastoImplicitoCents = 0;
  let entradaImplicitaCents = 0;
  let cambios = [];
  (d.cuentas || []).forEach(x => {
    const target = toCents(x.nuevo);
    const diff = target - x.actualCents;
    if (diff === 0) return;
    const isTC = x.tipo === 'credito';
    const spentDelta = isTC ? diff : -diff;
    if (spentDelta > 0) gastoImplicitoCents += spentDelta;
    else entradaImplicitaCents += Math.abs(spentDelta);
    cambios.push({ ...x, targetCents: target, diffCents: diff, spentDelta });
  });
  return { cambios, gastoImplicitoCents, entradaImplicitaCents };
}

function updateCheckinLiveBox() {
  if (!wizardState || wizardState.mode !== 'checkin') return;
  const box = document.getElementById('ckSummaryBox');
  if (!box) return;
  const { cambios, gastoImplicitoCents, entradaImplicitaCents } = getCheckinSummaryData(wizardState.data);
  if (!cambios.length) {
    box.innerHTML = '<span class="text-muted">Tus saldos coinciden al 100% con lo registrado. Cambia cualquier monto para cuadrarlo.</span>';
    return;
  }
  const lines = [];
  if (gastoImplicitoCents > 0) {
    lines.push(`<div class="flex justify-between"><span>Gasto real detectado sin anotar:</span><strong class="text-neg tabular-nums">-${fmtCents(gastoImplicitoCents)}</strong></div>`);
  }
  if (entradaImplicitaCents > 0) {
    lines.push(`<div class="flex justify-between"><span>Saldo adicional / ingreso detectado:</span><strong class="text-pos tabular-nums">+${fmtCents(entradaImplicitaCents)}</strong></div>`);
  }
  lines.push(`<p class="text-[10px] text-muted pt-1">${wizardState.data.contarDiferenciaComoGasto ? 'Se registrará 1 solo resumen por cuenta con gasto para mantener vivas tus gráficas y presupuesto.' : 'Solo se cuadrarán los saldos exactos de tus tarjetas sin crear movimientos de gasto.'}</p>`);
  box.innerHTML = lines.join('');
}

function renderBalanceCheckinHtml(w) {
  const d = w.data;
  const lastStr = db.config.ultimoCheckinFecha ? `Último chequeo: ${db.config.ultimoCheckinFecha}` : 'Primer chequeo rápido';
  return `
    <div class="flex justify-between items-start gap-2 mb-3">
      <div>
        <span class="text-[10px] uppercase font-extrabold text-pos tracking-wider"><i class="fa-solid fa-bolt mr-1"></i>Modo Cero Tedio • 30 segundos</span>
        <h3 class="text-base sm:text-lg font-extrabold mt-0.5">Actualizar mis Saldos Reales</h3>
        <p class="text-[11px] text-muted">${esc(lastStr)} • Pon cuánto tienes hoy en cada banco y la app calcula sola tus gastos sin capturar ticket por ticket.</p>
      </div>
      <button onclick="closeWizardModal()" class="tap w-8 h-8 rounded-full fp-soft text-muted shrink-0">✕</button>
    </div>

    <form onsubmit="event.preventDefault();applyBalanceCheckin()" class="space-y-3 text-xs">
      <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
        ${d.cuentas.map((x, idx) => {
          const isTC = x.tipo === 'credito';
          return `
            <div class="fp-soft p-3 flex items-center justify-between gap-2.5 border-l-4" style="border-left-color:${isTC ? 'var(--red)' : 'var(--green)'};">
              <div class="min-w-0 flex-1">
                <strong class="block text-sm truncate">${esc(x.nombre)}</strong>
                <span class="text-[10px] text-muted">${isTC ? 'Deuda en app:' : 'En app:'} <strong class="tabular-nums">${fmtCents(x.actualCents)}</strong></span>
              </div>
              <div class="text-right shrink-0">
                <label class="text-[9px] uppercase text-muted block mb-0.5">${isTC ? 'Deuda real hoy' : 'Saldo real hoy'}</label>
                <input type="number" step="0.01" inputmode="decimal" value="${x.nuevo}"
                  oninput="wizardState.data.cuentas[${idx}].nuevo=this.value;updateCheckinLiveBox()"
                  class="fp-input w-32 px-3 py-2 font-black text-sm tabular-nums text-right">
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="fp-card p-3 space-y-2.5">
        <label class="flex items-start gap-2 cursor-pointer">
          <input type="checkbox" ${d.contarDiferenciaComoGasto ? 'checked' : ''} onchange="wizardState.data.contarDiferenciaComoGasto=this.checked;updateCheckinLiveBox();renderWizard()" class="accent-[#10B981] mt-0.5">
          <span>
            <strong class="block">Contar lo que bajó como gasto del periodo</strong>
            <span class="text-[10px] text-muted">Ideal si no anotaste gastos chicos esta semana: mantiene precisas tus gráficas y presupuesto en 1 clic.</span>
          </span>
        </label>
        ${d.contarDiferenciaComoGasto ? `
          <div class="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label class="text-[10px] text-muted block mb-1">Categoría del resumen</label>
              <select onchange="wizardState.data.categoriaGasto=this.value" class="fp-input w-full px-2.5 py-1.5">
                ${db.categorias.filter(c => c.tipo !== 'ingreso').map(c => `<option value="${esc(c.nombre)}" ${d.categoriaGasto === c.nombre ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="text-[10px] text-muted block mb-1">Etiqueta</label>
              <input type="text" value="${esc(d.notaCorte)}" oninput="wizardState.data.notaCorte=this.value" class="fp-input w-full px-2.5 py-1.5">
            </div>
          </div>
        ` : ''}
      </div>

      <div id="ckSummaryBox" class="p-3 rounded-xl bg-vio-soft text-xs space-y-1">
        <span class="text-muted">Escribe el saldo que ves hoy en tu banco para ver la diferencia exacta.</span>
      </div>

      <div class="flex justify-between items-center gap-2 pt-2 border-t border-fp">
        <button type="button" onclick="closeWizardModal()" class="tap fp-btn-ghost px-4 py-2.5">Cancelar</button>
        <button type="submit" class="tap fp-btn-pos px-5 py-2.5"><i class="fa-solid fa-check mr-1"></i>Guardar y Cuadrar Saldos</button>
      </div>
    </form>
  `;
}

function applyBalanceCheckin() {
  if (!wizardState || wizardState.mode !== 'checkin') return;
  const d = wizardState.data;
  const { cambios, gastoImplicitoCents } = getCheckinSummaryData(d);
  if (!cambios.length) {
    db.config.ultimoCheckinFecha = hoy();
    closeWizardModal();
    saveDB(true);
    render();
    return toast('Todos tus saldos están cuadrados al centavo');
  }

  const createdIds = [];
  cambios.forEach(ch => {
    const c = db.cuentas.find(a => a.id === ch.id);
    if (!c) return;
    if (d.contarDiferenciaComoGasto && ch.spentDelta > 0) {
      const movId = uid();
      db.movimientos.unshift({
        id: movId,
        fecha: hoy(),
        tipo: 'gasto',
        montoCents: ch.spentDelta,
        categoria: d.categoriaGasto || 'Otros',
        subcategoria: '',
        descripcion: (d.notaCorte || 'Gastos sin desglosar').trim() + ` (${c.nombre})`,
        cuentaId: c.id,
        cuentaDestinoId: null,
        nota: 'checkin-saldos'
      });
      createdIds.push(movId);
    } else {
      const movId = uid();
      db.movimientos.unshift({
        id: movId, fecha: hoy(), tipo: 'ajuste',
        direccion: ch.diffCents > 0 ? 'positivo' : 'negativo',
        montoCents: Math.abs(ch.diffCents), categoria: 'Otros', subcategoria: 'Conciliación',
        descripcion: `Conciliación rápida (${c.nombre})`, cuentaId: c.id, cuentaDestinoId: null, nota: 'checkin-conciliacion'
      });
      createdIds.push(movId);
    }
    c.ultimaConciliacion = hoy();
  });

  db.config.ultimoCheckinFecha = hoy();
  if (!Array.isArray(db.cortesSaldo)) db.cortesSaldo = [];
  db.cortesSaldo.unshift({
    id: uid(),
    fecha: hoy(),
    gastoImplicitoCents,
    cuentasActualizadas: cambios.length
  });
  if (db.cortesSaldo.length > 30) db.cortesSaldo.length = 30;
  if (createdIds.length) lastUndoIds = createdIds;

  logChange(db, 'Chequeo de saldos', `${cambios.length} cuenta(s) cuadrada(s)` + (gastoImplicitoCents > 0 ? ` • gasto detectado ${fmtCents(gastoImplicitoCents)}` : ''));
  closeWizardModal();
  saveDB(true);
  render();
  toast(`${cambios.length} cuenta(s) actualizada(s) exactamente como tu banco`, false, createdIds.length > 0);
}

// ==================== WIZARD 4: GUÍA APPLE PAY AUTOMÁTICO (IPHONE SHORTCUTS) ====================
async function openApplePayGuide() {
  if (!shortcutKey && navigator.onLine) {
    try { await fetchOrRotateShortcutKey(false); } catch {}
  }
  wizardState = { mode: 'applepay' };
  renderWizard();
}

function renderApplePayGuideHtml() {
  const keyVal = shortcutKey || '(Pulsa Generar llave abajo)';
  return `
    <div class="flex justify-between items-start gap-2 mb-3">
      <div>
        <span class="text-[10px] uppercase font-extrabold text-vio tracking-wider"><i class="fa-brands fa-apple mr-1"></i>Automatización iPhone • 0 esfuerzo</span>
        <h3 class="text-base sm:text-lg font-extrabold mt-0.5">Apple Pay Automático (iOS Shortcuts)</h3>
        <p class="text-[11px] text-muted">Cada vez que pagues acercando tu iPhone, tu gasto se registra solo en Google Sheets sin abrir nada.</p>
      </div>
      <button onclick="closeWizardModal()" class="tap w-8 h-8 rounded-full fp-soft text-muted shrink-0">✕</button>
    </div>

    <div class="space-y-3 text-xs">
      <div class="fp-soft p-3 space-y-2">
        <div class="flex justify-between items-center gap-2">
          <span class="truncate"><strong>1. URL:</strong> ${esc(API_URL)}</span>
          <button onclick="copyText(API_URL,'URL copiada')" class="tap px-2.5 py-1 rounded-lg bg-pos-soft text-pos font-bold shrink-0">Copiar</button>
        </div>
        <div class="flex justify-between items-center gap-2">
          <span class="truncate"><strong>2. Tu Llave:</strong> ${esc(keyVal)}</span>
          ${shortcutKey
            ? `<button onclick="copyText(shortcutKey,'Llave copiada')" class="tap px-2.5 py-1 rounded-lg bg-pos-soft text-pos font-bold shrink-0">Copiar</button>`
            : `<button onclick="fetchOrRotateShortcutKey(false).then(()=>renderWizard())" class="tap px-2.5 py-1 rounded-lg bg-vio-soft text-vio font-bold shrink-0">Generar llave</button>`}
        </div>
      </div>

      <ol class="list-decimal pl-5 space-y-2 leading-relaxed">
        <li>Abre la app <strong>Atajos</strong> en tu iPhone → pestaña <strong>Automatización</strong> → <strong>+</strong> → elige <strong>Transacción</strong> (Wallet / Apple Pay) → marca tus tarjetas y elige <strong>Ejecutar de inmediato</strong>.</li>
        <li>Toca <strong>Nueva automatización vacía</strong> → agrega la acción <strong>Obtener contenido de URL</strong> y pega tu <strong>URL</strong> de arriba.</li>
        <li>Despliega la flecha de la acción: cambia Método a <strong>POST</strong>, Cuerpo de la solicitud en <strong>JSON</strong> y agrega estos 4 campos de texto:
          <div class="fp-card p-2.5 mt-1.5 font-mono text-[11px] space-y-1">
            <div><strong>action</strong> = <span class="text-pos">quick_add</span></div>
            <div><strong>key</strong> = <span class="text-vio">${esc(shortcutKey || 'tu_llave')}</span></div>
            <div><strong>monto</strong> = <span class="text-warn">[Importe]</span> <span class="text-muted">(variable de Transacción)</span></div>
            <div><strong>descripcion</strong> = <span class="text-warn">[Comercio]</span> <span class="text-muted">(variable de Transacción)</span></div>
          </div>
        </li>
        <li>Guarda en <strong>OK</strong>. Listo: cada pago con Apple Pay se descuenta solo y te aparece en tu app.</li>
      </ol>

      <div class="flex justify-end pt-2 border-t border-fp">
        <button onclick="closeWizardModal()" class="tap fp-btn-primary px-5 py-2">Entendido</button>
      </div>
    </div>
  `;
}
