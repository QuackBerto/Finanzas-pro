// ==================== FINANZAS PRO 5.0 — SINCRONIZACIÓN, SEGURIDAD, IA Y REPORTES ====================
// URL /exec conectada a tu Google Apps Script
const API_URL = "https://script.google.com/macros/s/AKfycbzUHKQxZ0L_jKZSTMDchuGf94U6Zl20eFX0o8G2qNJLqRAcnX-v38ha8N4XmrJK8qs5/exec";

const CACHE_KEY = 'FP2_CACHE'; // Conserva datos existentes v2/v3/v4/v5
const QUEUE_KEY = 'FP2_SYNC_QUEUE';

let sessionToken = localStorage.getItem('FP2_TOKEN') || '';
let shortcutKey = localStorage.getItem('FP3_SHORTCUT_KEY') || '';
let hasPin = false;
let syncTimer = null;
let isFlushing = false;
let idleTimer = null;

function getSyncQueue() {
  try { return JSON.parse(localStorage.getItem(QUEUE_KEY)) || []; }
  catch { return []; }
}
function setSyncQueue(q) { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); }

function updateSyncBadge(mode, extra = '') {
  const dot = document.getElementById('syncDot');
  const txt = document.getElementById('syncText');
  if (!dot || !txt) return;
  const pending = getSyncQueue().length;
  if (mode === 'saving') {
    dot.className = 'w-2 h-2 rounded-full bg-warn animate-pulse';
    txt.innerText = extra || 'Sincronizando Sheets...';
  } else if (mode === 'queued') {
    dot.className = 'w-2 h-2 rounded-full bg-warn';
    txt.innerText = 'Guardando cambios...';
  } else if (mode === 'offline') {
    dot.className = 'w-2 h-2 rounded-full bg-vio';
    txt.innerText = pending > 0 ? `Offline (${pending} pendiente${pending > 1 ? 's' : ''})` : 'Modo local';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-pos';
    txt.innerText = extra || 'Sheets conectado';
  }
}

async function apiCall(method, paramsOrBody) {
  if (!API_URL || API_URL.includes('TU_ID_AQUI')) return { ok: false, offline: true };
  let r;
  if (method === 'GET') {
    const qs = new URLSearchParams({ ...paramsOrBody, token: sessionToken }).toString();
    r = await fetch(`${API_URL}?${qs}`, { redirect: 'follow', cache: 'no-store' });
  } else {
    r = await fetch(API_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...paramsOrBody, token: sessionToken })
    });
  }
  const txt = await r.text();
  try {
    return JSON.parse(txt);
  } catch {
    console.error('Respuesta no JSON de Apps Script:', txt.slice(0, 300));
    return {
      ok: false,
      htmlError: true,
      error: 'Apps Script devolvió HTML en lugar de JSON. Revisa que "Quién tiene acceso" esté en "Cualquier persona" y publica una Versión nueva.'
    };
  }
}

async function testCloudConnection() {
  const out = document.getElementById('connDiagResult');
  if (out) { out.classList.remove('hidden'); out.innerText = 'Probando conexión con Google Apps Script...'; }
  try {
    const ping = await apiCall('GET', { action: 'status' });
    if (ping.htmlError) {
      if (out) out.innerText = 'Error de permisos: ' + ping.error;
      return toast('Error de permisos en Apps Script', true);
    }
    const loaded = await apiCall('GET', { action: 'load' });
    if (loaded.locked) {
      if (out) out.innerText = 'Servidor activo, requiere desbloquear con tu PIN.';
      return showLock();
    }
    if (loaded.ok) {
      setSheetLink(loaded.sheetUrl);
      updateSyncBadge('ok', 'Sheets conectado');
      if (out) out.innerText = `Conexión exitosa (${ping.status || 'API activa'}). Google Sheets enlazado correctamente.`;
      toast('Conectado con Google Sheets');
    } else {
      if (out) out.innerText = 'Error de Apps Script: ' + (loaded.error || 'Respuesta inválida');
      toast(loaded.error || 'Error conectando con Sheets', true);
    }
  } catch (err) {
    if (out) out.innerText = 'Sin respuesta de red: ' + err.message;
    toast('No se pudo contactar con Apps Script', true);
  }
}

async function testAIConnection() {
  const out = document.getElementById('connDiagResult');
  if (out) { out.classList.remove('hidden'); out.innerText = 'Probando cascada de modelos Gemini...'; }
  try {
    const res = await apiCall('POST', { action: 'test_ai' });
    if (res.locked) return showLock();
    if (res.ok) {
      if (out) out.innerText = `IA activa correctamente con modelo: ${res.modelUsed}. Cascada lista: ${(res.models || []).join(' → ')}`;
      toast(`IA conectada (${res.modelUsed})`);
    } else if (res.sinKey) {
      if (out) out.innerText = 'Falta configurar GEMINI_API_KEY en Propiedades de secuencia de comandos de Google Apps Script.';
      toast('Falta GEMINI_API_KEY en Apps Script', true);
    } else {
      if (out) out.innerText = 'Error IA: ' + (res.error || 'Publica la versión nueva de Codigo.gs v5.0 primero.');
      toast('Error probando IA', true);
    }
  } catch (err) {
    if (out) out.innerText = 'Error de red probando IA: ' + err.message;
    toast('Error de conexión con IA', true);
  }
}

let syncRetryCount = 0;

function saveDB(immediate = false) {
  recalculateAll(db);
  db.dbVersion = Number(db.dbVersion || 1) + 1;
  db._updatedAt = Date.now();
  localStorage.setItem(CACHE_KEY, JSON.stringify(db));

  const q = getSyncQueue();
  const opId = 'op_' + db._updatedAt + '_' + Math.random().toString(36).slice(2, 7);
  q.push({ opId, ts: db._updatedAt });
  setSyncQueue(q);

  if (!navigator.onLine || API_URL.includes('TU_ID_AQUI')) {
    updateSyncBadge('offline');
    return;
  }
  updateSyncBadge(immediate ? 'saving' : 'queued');
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => flushOfflineQueue(false), immediate ? 80 : 1800);
}

async function flushOfflineQueue(showNotice = false) {
  const qSnapshot = getSyncQueue();
  if (!qSnapshot.length || isFlushing) return true;
  if (!navigator.onLine || API_URL.includes('TU_ID_AQUI') || (hasPin && !sessionToken)) {
    updateSyncBadge('offline');
    return false;
  }
  const sentOpIds = new Set(qSnapshot.map(item => item.opId || String(item.ts)));
  isFlushing = true;
  updateSyncBadge('saving');
  try {
    const res = await apiCall('POST', { action: 'save', payload: JSON.stringify(db), dbVersion: Number(db.dbVersion || 1) });
    if (res.locked) { isFlushing = false; showLock(); return false; }
    if (res.ok) {
      syncRetryCount = 0;
      const remaining = getSyncQueue().filter(item => !sentOpIds.has(item.opId || String(item.ts)));
      setSyncQueue(remaining);
      setSheetLink(res.sheetUrl);
      if (res.merged && res.data) {
        try {
          db = mergeDatabases(db, JSON.parse(res.data));
          localStorage.setItem(CACHE_KEY, JSON.stringify(db));
          render();
        } catch {}
      } else if (res.dbVersion) {
        db.dbVersion = Math.max(Number(db.dbVersion || 1), Number(res.dbVersion));
        localStorage.setItem(CACHE_KEY, JSON.stringify(db));
      }
      isFlushing = false;
      if (remaining.length > 0) {
        updateSyncBadge('queued');
        clearTimeout(syncTimer);
        syncTimer = setTimeout(() => flushOfflineQueue(false), 300);
        return true;
      }
      updateSyncBadge('ok', 'Sheets OK ' + (res.timestamp || ''));
      if (showNotice) toast(res.merged ? 'Sincronizado y fusionado sin pérdidas' : 'Cambios sincronizados en Google Sheets');
      return true;
    }
    updateSyncBadge('offline');
  } catch {
    updateSyncBadge('offline');
    if (syncRetryCount < 3 && navigator.onLine) {
      syncRetryCount++;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => flushOfflineQueue(false), syncRetryCount * 4000);
    }
  }
  isFlushing = false;
  return false;
}

function setSheetLink(url) {
  if (!url) return;
  const el = document.getElementById('topSheetLink');
  if (el) { el.href = url; el.classList.remove('hidden'); }
  window._sheetUrl = url;
}

async function loadCloudDB(manualNotice = false) {
  if (!navigator.onLine || API_URL.includes('TU_ID_AQUI')) {
    updateSyncBadge('offline');
    render();
    maybeAutoTriggerOnboarding();
    return;
  }
  const hadOfflinePending = getSyncQueue().length > 0;
  try {
    updateSyncBadge('saving');
    const res = await apiCall('GET', { action: 'load' });
    if (res.locked) return showLock();
    if (res.ok) {
      setSheetLink(res.sheetUrl);
      if (res.data) {
        const cloudRaw = JSON.parse(res.data);
        const beforeCount = (db.movimientos || []).length;
        // SIEMPRE fusiona en lugar de pisar a ciegas (protege movimientos de Telegram, iPhone y Gmail)
        db = mergeDatabases(db, cloudRaw);
        localStorage.setItem(CACHE_KEY, JSON.stringify(db));
        applyTheme(db.config.tema || 'dark');
        if (hadOfflinePending || (db.movimientos || []).length !== (cloudRaw.movimientos || []).length) {
          await flushOfflineQueue(false);
        }
        if (manualNotice) {
          const diff = (db.movimientos || []).length - beforeCount;
          toast(diff > 0 ? `Sincronizado: +${diff} movimiento(s) nuevos traídos de la nube` : 'Todo sincronizado al día con Sheets y Telegram');
        }
      } else {
        saveDB(true);
      }
      updateSyncBadge('ok', 'Sheets conectado');
      render();
      maybeAutoTriggerOnboarding();
      maybeRefreshBriefingSilent();
    } else {
      if (hadOfflinePending) await flushOfflineQueue(false);
      updateSyncBadge('offline');
      render();
    }
  } catch {
    updateSyncBadge('offline');
    render();
  }
}

// ==================== SEGURIDAD: PIN, FACE ID Y SESIÓN 30 DÍAS ====================
function showLock() {
  sessionToken = '';
  localStorage.removeItem('FP2_TOKEN');
  const el = document.getElementById('lockScreen');
  if (!el) return;
  el.classList.remove('hidden'); el.classList.add('flex');
  const inp = document.getElementById('pinUnlockInput');
  if (inp) inp.value = '';
  const hasBio = !!(localStorage.getItem('FP2_BIO_CRED') && localStorage.getItem('FP2_BIO_KEY'));
  const btnBio = document.getElementById('btnBioUnlock');
  if (btnBio) btnBio.classList.toggle('hidden', !hasBio);
  if (!hasBio && inp) setTimeout(() => inp.focus(), 120);
}

function lockNow() {
  if (!hasPin) return toast('Activa primero un PIN en Configuración', true);
  sessionToken = '';
  localStorage.removeItem('FP2_TOKEN');
  showLock();
}

async function unlockWithPin() {
  const pin = (document.getElementById('pinUnlockInput')?.value || '').trim();
  const errEl = document.getElementById('pinError');
  const res = await apiCall('POST', { action: 'verify_pin', pin });
  if (res.ok && res.token) {
    sessionToken = res.token;
    localStorage.setItem('FP2_TOKEN', res.token);
    if (errEl) errEl.classList.add('hidden');
    document.getElementById('lockScreen').classList.add('hidden');
    document.getElementById('lockScreen').classList.remove('flex');
    loadCloudDB();
  } else if (errEl) {
    errEl.innerText = res.error || 'PIN incorrecto';
    errEl.classList.remove('hidden');
  }
}

async function setupPinFromConfig() {
  const pin = (document.getElementById('cfgPinNew')?.value || '').trim();
  if (pin && !/^\d{6}$/.test(pin)) return toast('El PIN debe ser de 6 dígitos numéricos', true);
  const res = await apiCall('POST', { action: 'set_pin', pin });
  if (res.ok) {
    hasPin = !!res.hasPin;
    if (res.token) { sessionToken = res.token; localStorage.setItem('FP2_TOKEN', res.token); }
    document.getElementById('btnQuickLock')?.classList.toggle('hidden', !hasPin);
    logChange(db, 'Seguridad', hasPin ? 'PIN de 6 dígitos actualizado' : 'PIN desactivado');
    saveDB(); render();
    toast(hasPin ? 'PIN de 6 dígitos activado (sesión de 30 días)' : 'PIN desactivado');
  } else {
    toast(res.error || 'No se pudo configurar el PIN', true);
  }
}

function bufToB64(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))); }
function b64ToBuf(b64) { return Uint8Array.from(atob(b64), c => c.charCodeAt(0)); }

async function setupBiometrics() {
  if (!hasPin) return toast('Primero activa un PIN de 6 dígitos como respaldo', true);
  if (!window.PublicKeyCredential) return toast('Tu navegador no soporta WebAuthn', true);
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'Finanzas Pro', id: window.location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'finanzas-pro', displayName: 'Usuario Finanzas Pro' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    });
    const res = await apiCall('POST', { action: 'register_bio' });
    if (!res.ok || !res.bioKey) return toast('Error registrando biometría en Apps Script', true);
    localStorage.setItem('FP2_BIO_CRED', bufToB64(cred.rawId));
    localStorage.setItem('FP2_BIO_KEY', res.bioKey);
    logChange(db, 'Seguridad', 'Face ID / Biometría activada');
    saveDB(); render();
    toast('Face ID activado');
  } catch {
    toast('Cancelado o no disponible', true);
  }
}

async function disableBiometrics() {
  localStorage.removeItem('FP2_BIO_CRED');
  localStorage.removeItem('FP2_BIO_KEY');
  await apiCall('POST', { action: 'disable_bio' });
  logChange(db, 'Seguridad', 'Face ID desactivada');
  saveDB(); render();
  toast('Face ID desactivado');
}

async function unlockWithBiometrics() {
  const credB64 = localStorage.getItem('FP2_BIO_CRED');
  const bioKey = localStorage.getItem('FP2_BIO_KEY');
  const errEl = document.getElementById('pinError');
  if (!credB64 || !bioKey) return;
  try {
    await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: window.location.hostname,
        allowCredentials: [{ id: b64ToBuf(credB64), type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    const res = await apiCall('POST', { action: 'verify_bio', bioKey });
    if (res.ok && res.token) {
      sessionToken = res.token;
      localStorage.setItem('FP2_TOKEN', res.token);
      if (errEl) errEl.classList.add('hidden');
      document.getElementById('lockScreen').classList.add('hidden');
      document.getElementById('lockScreen').classList.remove('flex');
      loadCloudDB();
    } else if (errEl) {
      errEl.innerText = res.error || 'Usa tu PIN.';
      errEl.classList.remove('hidden');
    }
  } catch {
    if (errEl) { errEl.innerText = 'Face ID cancelado.'; errEl.classList.remove('hidden'); }
  }
}

function resetIdleTimer() {
  clearTimeout(idleTimer);
  const mode = (db.config && db.config.autoLockMode) || 'off';
  if (!hasPin || mode === 'off' || mode === 'hide') return;
  const mins = parseInt(mode, 10) || 30;
  idleTimer = setTimeout(() => lockNow(), mins * 60000);
}

async function fetchOrRotateShortcutKey(rotate = false) {
  try {
    const res = await apiCall('POST', { action: rotate ? 'rotate_shortcut_key' : 'get_shortcut_key' });
    if (res.ok && res.key) {
      shortcutKey = res.key;
      localStorage.setItem('FP3_SHORTCUT_KEY', res.key);
      render();
      toast('Llave de Atajo iPhone lista');
    } else {
      toast(res.error || 'Publica la versión nueva de Codigo.gs primero', true);
    }
  } catch {
    toast('Sin conexión con Google Apps Script', true);
  }
}

// ==================== RESPALDOS Y EXPORTACIONES (JSON, CSV, EXCEL, PDF) ====================
function exportBackupJSON() {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `finanzas_pro_5_respaldo_${hoy()}.json`);
  logChange(db, 'Respaldo', 'Respaldo JSON descargado');
  saveDB();
  toast('Respaldo JSON descargado');
}

function handleRestoreBackupFile(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.cuentas) && !Array.isArray(parsed.movimientos))) {
        return toast('Archivo JSON inválido para Finanzas Pro', true);
      }
      openConfirmModal(
        'Restaurar respaldo',
        `Se restaurarán los datos de "${file.name}" y se sincronizarán con Google Sheets. ¿Continuar?`,
        () => {
          db = normalizeDB(parsed);
          logChange(db, 'Restauración', `Respaldo restaurado desde ${file.name}`);
          applyTheme(db.config.tema || 'dark');
          saveDB(true);
          render();
          toast('Respaldo restaurado correctamente');
        }
      );
    } catch {
      toast('Error leyendo el archivo JSON', true);
    }
  };
  reader.readAsText(file);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildReportData(reportType) {
  const mes = mesActualStr();
  const anio = hoy().slice(0, 4);
  const acctName = (id) => (db.cuentas.find(c => c.id === id) || {}).nombre || 'Cuenta';

  if (reportType === 'ingresos') {
    return {
      title: 'Historial de Ingresos',
      headers: ['Fecha', 'Categoría', 'Descripción', 'Cuenta', 'Importe (' + getCurrencyCode() + ')'],
      rows: db.movimientos.filter(m => m.tipo === 'ingreso').map(m => [m.fecha, m.categoria, m.descripcion, acctName(m.cuentaId), fromCents(m.montoCents)])
    };
  }
  if (reportType === 'gastos') {
    return {
      title: 'Historial de Gastos',
      headers: ['Fecha', 'Categoría', 'Subcategoría', 'Descripción', 'Cuenta', 'Importe (' + getCurrencyCode() + ')'],
      rows: db.movimientos.filter(m => m.tipo === 'gasto').map(m => [m.fecha, m.categoria, m.subcategoria || '', m.descripcion, acctName(m.cuentaId), fromCents(m.montoCents)])
    };
  }
  if (reportType === 'deudas') {
    return {
      title: 'Reporte de Deudas',
      headers: ['Deuda', 'Tipo', 'Original', 'Saldo Pendiente', 'Tasa Anual %', 'Pago Mínimo', 'Próximo Pago'],
      rows: db.deudas.map(x => [x.nombre, DEBT_TYPES[x.tipo] || x.tipo, fromCents(x.originalCents), fromCents(x.saldoPendienteCents), x.tasaAnual, fromCents(x.pagoMinimoCents), x.proximoPago || ''])
    };
  }
  if (reportType === 'ahorro') {
    return {
      title: 'Reporte de Objetivos de Ahorro',
      headers: ['Tipo', 'Nombre', 'Acumulado', 'Objetivo', 'Avance %', 'Fecha Límite'],
      rows: [
        ...db.metas.map(g => { const gm = getGoalMetrics(g); return ['Meta', g.nombre, fromCents(g.acumuladoCents), fromCents(g.objetivoCents), gm.pct + '%', g.fechaLimite || 'Sin fecha']; }),
        ...db.apartados.map(a => ['Apartado', a.nombre, fromCents(a.saldoCents), fromCents(a.objetivoCents), a.objetivoCents ? Math.round(a.saldoCents / a.objetivoCents * 100) + '%' : '-', '-']),
        ['Fondo Emergencia', 'Fondo de Emergencia', fromCents(db.fondoEmergencia.saldoCents), fromCents(db.config.ingresoMensualCents * db.fondoEmergencia.mesesMeta), '-', '-']
      ]
    };
  }
  if (reportType === 'anual') {
    const rows = [];
    for (let m = 1; m <= 12; m++) {
      const ym = `${anio}-${String(m).padStart(2, '0')}`;
      const movs = db.movimientos.filter(x => (x.fecha || '').startsWith(ym));
      const ing = movs.filter(x => x.tipo === 'ingreso').reduce((a, b) => a + b.montoCents, 0);
      const gas = movs.filter(x => x.tipo === 'gasto').reduce((a, b) => a + b.montoCents, 0);
      rows.push([ym, fromCents(ing), fromCents(gas), fromCents(ing - gas)]);
    }
    return { title: `Resumen Anual ${anio}`, headers: ['Mes', 'Ingresos', 'Gastos', 'Balance Neto'], rows };
  }
  const s = getFinancialSummary(db, 'mensual');
  return {
    title: `Resumen Mensual (${mes})`,
    headers: ['Concepto', 'Importe (' + getCurrencyCode() + ')'],
    rows: [
      ['Activos Totales', fromCents(s.activosCents)],
      ['Pasivos Totales (TC + Deudas)', fromCents(s.pasivosTotalesCents)],
      ['Patrimonio Neto', fromCents(s.patrimonioNetoCents)],
      ['Dinero Disponible Real', fromCents(s.dineroDisponibleCents)],
      ['Ahorro Acumulado', fromCents(s.ahorroAcumuladoCents)],
      ['Ingresos del Mes', fromCents(s.ingresosMesCents)],
      ['Gastos del Mes', fromCents(s.gastosMesCents)],
      ['Excedente del Mes', fromCents(s.ingresosMesCents - s.gastosMesCents)]
    ]
  };
}

function exportReportCSV(reportType) {
  const rep = buildReportData(reportType);
  const csvEsc = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const lines = [rep.headers.map(csvEsc).join(','), ...rep.rows.map(r => r.map(csvEsc).join(','))];
  downloadBlob(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), `finanzas_pro_${reportType}_${hoy()}.csv`);
  toast(`CSV descargado: ${rep.title}`);
}

function exportReportExcel(reportType) {
  const xmlEsc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const buildSheetXml = (name, headers, rows) => {
    const safeName = name.slice(0, 31).replace(/[\[\]\*\?\/\\:]/g, '');
    const hCells = headers.map(h => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${xmlEsc(h)}</Data></Cell>`).join('');
    const rXml = rows.map(r => '<Row>' + r.map(v => `<Cell><Data ss:Type="${typeof v === 'number' && Number.isFinite(v) ? 'Number' : 'String'}">${xmlEsc(v)}</Data></Cell>`).join('') + '</Row>').join('');
    return `<Worksheet ss:Name="${xmlEsc(safeName)}"><Table><Row>${hCells}</Row>${rXml}</Table></Worksheet>`;
  };
  let sheets = '';
  if (reportType === 'completo') {
    ['mensual', 'anual', 'ingresos', 'gastos', 'deudas', 'ahorro'].forEach(t => { const r = buildReportData(t); sheets += buildSheetXml(r.title, r.headers, r.rows); });
  } else {
    const r = buildReportData(reportType); sheets += buildSheetXml(r.title, r.headers, r.rows);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#4F46E5" ss:Pattern="Solid"/></Style></Styles>${sheets}</Workbook>`;
  downloadBlob(new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }), `finanzas_pro_${reportType}_${hoy()}.xls`);
  toast('Archivo Excel (.xls) descargado');
}

function exportReportPDF(reportType) {
  const rep = buildReportData(reportType);
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) { window.print(); return; }
  const rowsHtml = rep.rows.map(r => '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('');
  win.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${esc(rep.title)} — Finanzas Pro</title><style>body{font-family:-apple-system,Inter,sans-serif;padding:28px;color:#0F172A;background:#fff}h1{font-size:20px;margin:0 0 4px}.sub{font-size:12px;color:#64748B;margin-bottom:18px}table{width:100%;border-collapse:collapse;font-size:12px}th{background:#0F172A;color:#fff;text-align:left;padding:8px 10px}td{border-bottom:1px solid #E2E8F0;padding:7px 10px}tr:nth-child(even){background:#F8FAFC}</style></head><body><h1>Finanzas Pro — ${esc(rep.title)}</h1><div class="sub">Generado el ${new Date().toLocaleString('es-MX')} • Moneda: ${getCurrencyCode()}</div><table><thead><tr>${rep.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rowsHtml || '<tr><td colspan="6">Sin registros.</td></tr>'}</tbody></table><script>window.onload=function(){window.print();}</script></body></html>`);
  win.document.close();
}


// ==================== AUTOMATIZACIONES: LECTOR GMAIL Y REPORTES POR CORREO ====================
async function scanGmailNow(dias = 2) {
  const out = document.getElementById('autoDiagResult');
  if (out) { out.classList.remove('hidden'); out.innerText = 'Revisando solo correos nuevos posteriores a tu fecha de corte...'; }
  toast('Revisando correos bancarios nuevos...');
  try {
    if (getSyncQueue().length > 0) await flushOfflineQueue(false);
    const res = await apiCall('POST', { action: 'scan_gmail', dias: dias });
    if (res.locked) return showLock();
    if (res.ok) {
      if (res.data) {
        db = normalizeDB(JSON.parse(res.data));
        localStorage.setItem(CACHE_KEY, JSON.stringify(db));
      }
      const msg = res.encontrados > 0
        ? `Gmail revisado (${res.modelUsed || 'IA'}): ${res.encontrados} movimiento(s) nuevo(s)${res.modoAuto ? ' procesado(s)' : ' en tu bandeja Por confirmar'}.`
        : `Gmail revisado: sin movimientos bancarios nuevos posteriores a tu corte (${res.desdeTexto || 'hoy'}).`;
      if (out) { out.classList.remove('hidden'); out.innerText = msg; }
      render();
      toast(res.encontrados > 0 ? `${res.encontrados} movimiento(s) nuevo(s) de Gmail` : 'Sin movimientos nuevos en Gmail');
    } else {
      const errMsg = res.error || 'Publica Codigo.gs v5.2 y ejecuta autorizarYActivarTodo() en Apps Script.';
      if (out) { out.classList.remove('hidden'); out.innerText = 'Error Gmail: ' + errMsg; }
      toast('Error revisando Gmail', true);
    }
  } catch (err) {
    if (out) { out.classList.remove('hidden'); out.innerText = 'Error de red: ' + err.message; }
    toast('Error conectando con Apps Script', true);
  }
}

async function resetGmailCutoffNow() {
  db.config.gmailDesdeTs = Date.now();
  logChange(db, 'Gmail', 'Fecha de corte fijada a este momento (ignora correos anteriores)');
  saveDB(true);
  await flushOfflineQueue(false);
  try { await apiCall('POST', { action: 'reset_gmail_cutoff', sinceTs: db.config.gmailDesdeTs }); } catch {}
  render();
  toast('Corte de Gmail fijado a AHORA: solo leerá correos futuros');
}

async function sendTestEmailReport() {
  const out = document.getElementById('autoDiagResult');
  if (out) { out.classList.remove('hidden'); out.innerText = 'Generando y enviando reporte del contador a tu correo...'; }
  toast('Generando reporte por correo...');
  try {
    if (getSyncQueue().length > 0) await flushOfflineQueue(false);
    const res = await apiCall('POST', { action: 'send_email_report' });
    if (res.locked) return showLock();
    if (res.ok) {
      const msg = `Reporte enviado a ${res.to || 'tu correo'} (${res.modelUsed || 'Resumen local'}).`;
      if (out) { out.classList.remove('hidden'); out.innerText = msg; }
      toast('Reporte enviado a tu correo');
    } else {
      const errMsg = res.error || 'Publica Codigo.gs v5.1 y ejecuta autorizarYActivarTodo() para dar permiso a MailApp.';
      if (out) { out.classList.remove('hidden'); out.innerText = 'Error al enviar correo: ' + errMsg; }
      toast('No se pudo enviar el reporte', true);
    }
  } catch (err) {
    if (out) { out.classList.remove('hidden'); out.innerText = 'Error de red: ' + err.message; }
    toast('Error de conexión', true);
  }
}

async function setupBackendTriggers() {
  const out = document.getElementById('autoDiagResult');
  if (out) { out.classList.remove('hidden'); out.innerText = 'Activando lector de Gmail cada hora y reporte automático...'; }
  try {
    if (getSyncQueue().length > 0) await flushOfflineQueue(false);
    const res = await apiCall('POST', { action: 'setup_triggers' });
    if (res.locked) return showLock();
    if (res.ok) {
      ui.triggersStatus = res.statusText || 'Activos (Gmail c/hora + Reporte 8:00 PM)';
      if (out) { out.classList.remove('hidden'); out.innerText = 'Automatizaciones activadas: ' + ui.triggersStatus; }
      toast('Automatizaciones activadas');
      render();
    } else {
      if (out) { out.classList.remove('hidden'); out.innerText = 'Permiso requerido: abre Google Apps Script, selecciona "autorizarYActivarTodo" y pulsa Ejecutar una sola vez. Detalle: ' + (res.error || ''); }
      toast('Ejecuta autorizarYActivarTodo en Apps Script', true);
    }
  } catch (err) {
    if (out) { out.classList.remove('hidden'); out.innerText = 'Error de red: ' + err.message; }
    toast('Error activando automatizaciones', true);
  }
}

async function removeBackendTriggers() {
  const out = document.getElementById('autoDiagResult');
  if (out) { out.classList.remove('hidden'); out.innerText = 'Pausando automatizaciones...'; }
  try {
    const res = await apiCall('POST', { action: 'remove_triggers' });
    if (res.locked) return showLock();
    if (res.ok) {
      ui.triggersStatus = 'Pausadas';
      if (out) { out.classList.remove('hidden'); out.innerText = 'Automatizaciones en segundo plano pausadas.'; }
      toast('Automatizaciones pausadas');
      render();
    } else {
      if (out) { out.classList.remove('hidden'); out.innerText = res.error || 'No se pudieron pausar.'; }
      toast('Error pausando automatizaciones', true);
    }
  } catch (err) {
    if (out) { out.classList.remove('hidden'); out.innerText = 'Error de red: ' + err.message; }
  }
}


// ==================== BOT DE TELEGRAM Y NOTIFICACIONES PUSH (v6.5) ====================
async function refreshTelegramStatusSilent() {
  if (!navigator.onLine || API_URL.includes('TU_ID_AQUI') || (hasPin && !sessionToken)) return;
  try {
    const res = await apiCall('POST', { action: 'telegram_status' });
    if (res && res.ok) {
      ui.telegramStatus = {
        configured: !!res.configured,
        chatIdMasked: res.chatIdMasked || '',
        webhookOk: !!res.webhookOk
      };
      if (ui.route === 'config') render();
    }
  } catch {}
}

async function detectTelegramChatId() {
  const token = (document.getElementById('tgToken')?.value || '').trim();
  const out = document.getElementById('tgDiagResult');
  if (!token && !(ui.telegramStatus && ui.telegramStatus.configured)) {
    return toast('Pega primero el Token que te dio @BotFather', true);
  }
  if (out) { out.classList.remove('hidden'); out.innerText = 'Buscando tu mensaje /start en Telegram...'; }
  try {
    const res = await apiCall('POST', { action: 'telegram_detect_chat', botToken: token, webAppUrl: API_URL });
    if (res.locked) return showLock();
    if (res.ok && res.chatId) {
      const chatInp = document.getElementById('tgChatId');
      if (chatInp) chatInp.value = String(res.chatId);
      if (out) {
        out.classList.remove('hidden');
        out.innerText = `Chat ID detectado: ${res.chatId}${res.username ? ' (@' + res.username + ')' : ''}. Ahora pulsa "Guardar y Conectar Bot".`;
      }
      toast('Chat ID detectado correctamente');
    } else {
      const msg = res.error || 'Abre tu bot en Telegram, envía /start o "hola" y vuelve a pulsar Detectar Chat ID.';
      if (out) { out.classList.remove('hidden'); out.innerText = msg; }
      toast('Envía /start a tu bot primero', true);
    }
  } catch (err) {
    if (out) { out.classList.remove('hidden'); out.innerText = 'Error de red: ' + err.message; }
    toast('Error conectando con Apps Script', true);
  }
}

async function saveAndConnectTelegram() {
  const token = (document.getElementById('tgToken')?.value || '').trim();
  const chatId = (document.getElementById('tgChatId')?.value || '').trim();
  const out = document.getElementById('tgDiagResult');

  db.config.telegramAlertDue = !!document.getElementById('tgAlDue')?.checked;
  db.config.telegramAlertGmail = !!document.getElementById('tgAlGmail')?.checked;
  db.config.telegramAlertBudget = !!document.getElementById('tgAlBudget')?.checked;
  db.config.telegramAlertQuincena = !!document.getElementById('tgAlQuincena')?.checked;
  db.config.telegramEnabled = true;

  if (out) { out.classList.remove('hidden'); out.innerText = 'Guardando credenciales seguras y conectando webhook de Telegram...'; }
  try {
    saveDB(true);
    await flushOfflineQueue(false);
    const res = await apiCall('POST', {
      action: 'telegram_setup',
      botToken: token,
      chatId: chatId,
      webAppUrl: API_URL
    });
    if (res.locked) return showLock();
    if (res.ok) {
      ui.telegramStatus = { configured: true, chatIdMasked: res.chatIdMasked || chatId, webhookOk: !!res.webhookOk };
      if (out) {
        out.classList.remove('hidden');
        out.innerText = res.mensaje || 'Bot de Telegram conectado y mensaje de bienvenida enviado.';
      }
      const tkEl = document.getElementById('tgToken');
      if (tkEl) tkEl.value = '';
      logChange(db, 'Telegram', 'Bot de Telegram conectado con notificaciones activas');
      saveDB();
      render();
      toast('Bot de Telegram conectado');
    } else {
      if (out) { out.classList.remove('hidden'); out.innerText = 'Error Telegram: ' + (res.error || 'Revisa tu Token y Chat ID.'); }
      toast('No se pudo conectar Telegram', true);
    }
  } catch (err) {
    if (out) { out.classList.remove('hidden'); out.innerText = 'Error de red: ' + err.message; }
    toast('Error conectando con Apps Script', true);
  }
}

async function sendTelegramTest(mode = 'ping') {
  const out = document.getElementById('tgDiagResult');
  if (out) { out.classList.remove('hidden'); out.innerText = mode === 'daily' ? 'Enviando simulación de alerta 9:00 AM a Telegram...' : 'Enviando mensaje de prueba a Telegram...'; }
  try {
    if (getSyncQueue().length > 0) await flushOfflineQueue(false);
    const res = await apiCall('POST', { action: mode === 'daily' ? 'telegram_test_daily' : 'telegram_test' });
    if (res.locked) return showLock();
    if (res.ok) {
      if (out) { out.classList.remove('hidden'); out.innerText = res.mensaje || 'Mensaje enviado a tu Telegram.'; }
      toast('Notificación enviada a Telegram');
    } else {
      if (out) { out.classList.remove('hidden'); out.innerText = 'Error: ' + (res.error || 'Configura primero tu bot de Telegram.'); }
      toast('Error enviando a Telegram', true);
    }
  } catch (err) {
    if (out) { out.classList.remove('hidden'); out.innerText = 'Error de red: ' + err.message; }
    toast('Error de red', true);
  }
}

async function disconnectTelegram() {
  openConfirmModal('Desconectar Telegram', 'Se borrará el Token y Chat ID del servidor y se pausarán las notificaciones de Telegram. ¿Continuar?', async () => {
    db.config.telegramEnabled = false;
    ui.telegramStatus = { configured: false, chatIdMasked: '', webhookOk: false };
    saveDB(true);
    try { await apiCall('POST', { action: 'telegram_disconnect' }); } catch {}
    render();
    toast('Bot de Telegram desconectado');
  });
}
