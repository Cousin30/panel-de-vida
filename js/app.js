// Panel de Vida — toda la lógica de la app.
// Los datos se guardan en este navegador (localStorage). Usa el botón ⤓ para hacer copia.
(() => {
  'use strict';

  const LS = 'panelVida.v1';

  // ---------- utilidades ----------
  const uid = () => Math.random().toString(36).slice(2, 10);
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const addMonths = (ym, n) => { const d = parse(ym + '-01'); d.setMonth(d.getMonth() + n); return iso(d).slice(0, 7); };
  const todayISO = () => iso(new Date());
  const wdIdx = s => (parse(s).getDay() + 6) % 7; // lunes = 0
  const weekStart = s => addDays(s, -wdIdx(s));
  const diffDays = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const sum = (arr, f = x => x.amount) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
  const byTime = (a, b) => (a.time || '99').localeCompare(b.time || '99');

  const CATS = {
    groceries: '#5fb878', rent: '#4b8fd8', transport: '#e5b23f', uni: '#8c6ad6',
    bills: '#ef8a3d', fun: '#e98fa6', clothes: '#5cc2c4', health: '#e2574c', other: '#a5a29d'
  };
  const SUBJECT_COLORS = ['#ef8a3d', '#4b8fd8', '#5fb878', '#8c6ad6', '#e98fa6', '#e5b23f', '#5cc2c4', '#e2574c'];
  const PRIO = { high: '#e2574c', medium: '#ef8a3d', low: '#5fb878', none: '#a5a29d' };
  const TV_RE = /SmartTV|SMART-TV|Tizen|Web0S|WebOS|NetCast|HbbTV|BRAVIA|AFT[A-Z]|GoogleTV|Android TV|CrKey|VIDAA|Roku|Opera TV/i;
  const tvParam = new URLSearchParams(location.search).get('tv');
  if (tvParam !== null) { try { localStorage.setItem('pv.tv', tvParam === '0' ? '0' : '1'); } catch (e) { /* nada */ } }
  const tvStored = (() => { try { return localStorage.getItem('pv.tv'); } catch (e) { return null; } })();
  const tvMode = tvStored ? tvStored === '1' : TV_RE.test(navigator.userAgent);
  const TAB_KEYS = ['today', 'uni', 'calendar', 'notebook', 'money', 'media'];
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
  const TAB_ICONS = {
    today: '<path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/><circle cx="12" cy="12" r="4"/>',
    uni: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/><path d="M22 9v6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    notebook: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z"/><path d="M6 3v18M10 8h5M10 12h5"/>',
    money: '<rect x="2.5" y="6" width="19" height="13" rx="3"/><circle cx="12" cy="12.5" r="2.6"/><path d="M6 9.5v0M18 15.5v0"/>',
    media: '<rect x="2.5" y="4.5" width="19" height="15" rx="3.5"/><path d="M10 9v6l5-3z"/>'
  };

  // ---------- datos ----------
  // El panel empieza vacío: sin datos de ejemplo
  function defaults() {
    return {
      settings: {
        lang: 'es', waterGoal: 8,
        theme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
      },
      schedule: [], trackers: [], habits: [], reminders: [], log: {},
      subjects: [], classes: [], tasks: [], events: [], highlights: {}, pages: [], media: [],
      money: { income: [], expenses: [], bills: [], paid: {} },
      deleted: {}, updatedAt: 0, samplesRemoved: true
    };
  }

  // Las primeras versiones traían datos de ejemplo. Esto los quita una sola vez,
  // tocando solo lo que es idéntico al ejemplo (lo que tú agregaste o cambiaste se queda).
  function removeSamples() {
    if (S.samplesRemoved) return false;
    const gone = [];
    const drop = (arr, test) => arr.filter(x => (test(x) ? (gone.push(x.id), false) : true));
    const SCHED = ['07:00|Despertar, lavar cara y dientes', '07:30|Desayuno', '08:30|Clases', '14:00|Comida', '16:00|Estudio', '19:00|Gimnasio', '21:00|Cena', '23:00|Dormir'];
    S.schedule = drop(S.schedule, x => SCHED.includes(x.time + '|' + x.title));
    S.trackers = drop(S.trackers, x => ['Vitaminas', 'Leer 20 min', 'Meditar'].includes(x.name));
    S.habits = drop(S.habits, x => ['Levantarme a las 7', 'Sin móvil 1 h antes de dormir', 'Sin celular 1 h antes de dormir', 'Estudiar 2 h'].includes(x.name));
    const SUBJ = ['Matemáticas|#ef8a3d', 'Programación|#4b8fd8', 'Economía|#5fb878'];
    const sampleSubj = S.subjects.filter(s => SUBJ.includes(s.name + '|' + s.color)).map(s => s.id);
    const CLS = ['0|09:00|11:00|A-12', '1|11:00|13:00|Lab 3', '3|09:00|11:00|B-04'];
    S.classes = drop(S.classes, c => sampleSubj.includes(c.subjectId) && CLS.includes([c.day, c.start, c.end, c.room].join('|')));
    const TASKS = ['Repasar tema 3|17:00|task', 'Práctica de bucles|23:59|assign', 'Parcial|09:00|exam'];
    S.tasks = drop(S.tasks, x => TASKS.includes([x.title, x.time, x.type].join('|')) && (!x.subjectId || sampleSubj.includes(x.subjectId)));
    // una asignatura de ejemplo solo se borra si ya no tiene clases ni tareas tuyas
    S.subjects = drop(S.subjects, s => sampleSubj.includes(s.id) && !S.classes.some(c => c.subjectId === s.id) && !S.tasks.some(x => x.subjectId === s.id));
    S.pages = drop(S.pages, p => p.title === 'Ideas' && p.html === '<p>Esta es tu primera página. Escribe lo que quieras: apuntes, ideas, listas…</p>');
    const now = Date.now();
    gone.forEach(id => { S.deleted[id] = now; });
    S.samplesRemoved = true;
    return true;
  }

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(LS));
      if (d && typeof d === 'object') return normalize(d);
    } catch (e) { /* datos corruptos: empezamos de cero */ }
    return defaults();
  }
  function normalize(d) {
    const base = defaults();
    const out = Object.assign({}, base, d);
    out.settings = Object.assign({}, base.settings, d.settings || {});
    out.money = Object.assign({ income: [], expenses: [], bills: [], paid: {} }, d.money || {});
    ['schedule', 'trackers', 'habits', 'reminders', 'subjects', 'classes', 'tasks', 'events', 'pages', 'media'].forEach(k => {
      if (!Array.isArray(out[k])) out[k] = [];
    });
    if (!out.log || typeof out.log !== 'object') out.log = {};
    if (!out.highlights || typeof out.highlights !== 'object') out.highlights = {};
    if (!out.deleted || typeof out.deleted !== 'object') out.deleted = {}; // ids borrados, para que no "resuciten" al sincronizar
    out.updatedAt = Number(d.updatedAt) || 0;
    out.samplesRemoved = !!d.samplesRemoved;
    return out;
  }

  let S = load();
  const writeLocal = () => {
    try { localStorage.setItem(LS, JSON.stringify(S)); }
    catch (e) { toast('No se pudo guardar / Could not save'); }
  };
  // cada cambio se guarda aquí y se sube a la nube unos segundos después
  const save = () => {
    S.updatedAt = Date.now();
    SYNC.dirty = true; saveSync();
    writeLocal();
    scheduleSync();
  };

  // =====================================================
  //  SINCRONIZACIÓN (iPhone ⇄ PC) con un gist privado de GitHub
  // =====================================================
  const SK = 'panelVida.sync', FILE = 'panel-de-vida.json';
  let SYNC = (() => { try { return JSON.parse(localStorage.getItem(SK)) || {}; } catch (e) { return {}; } })();
  function saveSync() {
    const { token, gistId, lastRemoteAt, dirty, lastAt } = SYNC;
    localStorage.setItem(SK, JSON.stringify({ token, gistId, lastRemoteAt, dirty, lastAt }));
  }
  let syncState = SYNC.token ? 'idle' : 'off', syncMsg = '';
  function setSyncState(s, msg = '') {
    syncState = s; syncMsg = msg;
    document.querySelectorAll('.sync-btn').forEach(b => { b.dataset.state = s; });
    const st = document.querySelector('[data-sync-status]'); if (st) st.textContent = syncStatusText();
  }
  function syncStatusText() {
    if (syncState === 'off') return t('syncOff');
    if (syncState === 'busy') return t('syncBusy');
    if (syncState === 'error') return syncMsg || t('syncOffline');
    if (!SYNC.lastAt) return t('syncOn');
    return t('syncLast', new Intl.DateTimeFormat(loc(), { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }).format(new Date(SYNC.lastAt)));
  }

  async function gh(path, opts = {}) {
    const r = await fetch('https://api.github.com' + path, {
      ...opts, cache: 'no-store',
      headers: { Authorization: 'Bearer ' + SYNC.token, Accept: 'application/vnd.github+json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }
    });
    if (!r.ok) { const e = new Error('GitHub ' + r.status); e.status = r.status; throw e; }
    return r.status === 204 ? null : r.json();
  }
  async function findGist() {
    for (let page = 1; page <= 5; page++) {
      const list = await gh(`/gists?per_page=100&page=${page}`);
      const g = list.find(x => x.files && x.files[FILE]);
      if (g) return g.id;
      if (list.length < 100) break;
    }
    return null;
  }
  async function pull() {
    if (!SYNC.gistId) { SYNC.gistId = await findGist(); saveSync(); if (!SYNC.gistId) return null; }
    let g;
    try { g = await gh('/gists/' + SYNC.gistId); }
    catch (e) { if (e.status === 404) { SYNC.gistId = await findGist(); saveSync(); if (!SYNC.gistId) return null; g = await gh('/gists/' + SYNC.gistId); } else throw e; }
    const f = g.files && g.files[FILE]; if (!f) return null;
    const txt = f.truncated ? await (await fetch(f.raw_url, { cache: 'no-store' })).text() : f.content;
    return normalize(JSON.parse(txt));
  }
  async function push() {
    if (!S.updatedAt) S.updatedAt = Date.now();
    const at = S.updatedAt, body = { files: { [FILE]: { content: JSON.stringify(S) } } };
    if (SYNC.gistId) await gh('/gists/' + SYNC.gistId, { method: 'PATCH', body: JSON.stringify(body) });
    else {
      const g = await gh('/gists', { method: 'POST', body: JSON.stringify({ ...body, description: 'Panel de Vida — tus datos (no borrar)', public: false }) });
      SYNC.gistId = g.id;
    }
    SYNC.lastRemoteAt = at;
    if (S.updatedAt === at) SYNC.dirty = false; // si cambiaste algo mientras subía, se vuelve a subir después
    saveSync();
  }

  // Une los datos de la nube con los de este dispositivo (gana este dispositivo si el mismo elemento cambió en los dos)
  function merge(remote, local) {
    const r = normalize(remote), out = normalize(JSON.parse(JSON.stringify(local)));
    const dead = Object.assign({}, r.deleted, out.deleted);
    out.deleted = dead;
    const byId = (a, b, pick = (x, y) => y) => {
      const m = new Map();
      a.forEach(x => m.set(x.id, x));
      b.forEach(y => m.set(y.id, m.has(y.id) ? pick(m.get(y.id), y) : y));
      return [...m.values()].filter(x => !dead[x.id]);
    };
    ['schedule', 'trackers', 'habits', 'reminders', 'subjects', 'classes', 'tasks', 'events', 'media'].forEach(k => { out[k] = byId(r[k], out[k]); });
    out.pages = byId(r.pages, out.pages, (x, y) => ((x.updated || 0) > (y.updated || 0) ? x : y));
    ['income', 'expenses', 'bills'].forEach(k => { out.money[k] = byId(r.money[k] || [], out.money[k] || []); });
    Object.entries(r.money.paid || {}).forEach(([m, ids]) => { out.money.paid[m] = [...new Set([...(out.money.paid[m] || []), ...ids])]; });
    Object.entries(r.log).forEach(([d, L]) => {
      const mine = out.log[d];
      if (!mine) { out.log[d] = L; return; }
      ['schedule', 'trackers', 'habits'].forEach(k => { mine[k] = [...new Set([...(L[k] || []), ...(mine[k] || [])])]; });
      ['water', 'mood', 'energy', 'label'].forEach(k => { if (mine[k] == null || mine[k] === '' || mine[k] === 0) mine[k] = L[k]; });
    });
    Object.entries(r.highlights).forEach(([m, txt]) => { if (!out.highlights[m]) out.highlights[m] = txt; });
    if (!out.driveKey && r.driveKey) out.driveKey = r.driveKey;
    return out;
  }
  // el tema y el idioma son de cada dispositivo: no se copian desde la nube
  const adopt = data => { const mine = S.settings; S = normalize(data); S.settings = mine; };
  // mientras escribes o ves un video, no se repinta la app ni se recarga
  const isEditing = () => {
    if (document.getElementById('player')?.classList.contains('open')) return true;
    const a = document.activeElement; return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  };

  let syncing = false, syncAgain = false, syncTimer = null;
  function scheduleSync() { if (!SYNC.token) return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 1500); }
  async function syncNow() {
    if (!SYNC.token) return;
    if (!navigator.onLine) { setSyncState('error', t('syncOffline')); return; }
    if (syncing) { syncAgain = true; return; }
    syncing = true; setSyncState('busy');
    try {
      const remote = await pull();
      if (!remote) await push();
      else if (remote.updatedAt === SYNC.lastRemoteAt) { if (SYNC.dirty) await push(); }
      else if (!isEditing()) {
        // la nube trae cambios hechos en otro dispositivo
        if (SYNC.dirty) { S = Object.assign(merge(remote, S), { settings: S.settings, updatedAt: Date.now() }); writeLocal(); await push(); }
        else { adopt(remote); SYNC.lastRemoteAt = remote.updatedAt; writeLocal(); saveSync(); }
        if (removeSamples()) { writeLocal(); save(); }
        render();
      }
      SYNC.lastAt = Date.now(); saveSync(); setSyncState('ok');
    } catch (e) {
      setSyncState('error', e.status === 401 ? t('syncBadToken') : e.status === 403 || e.status === 404 ? t('syncNoPerm') : t('syncOffline'));
    } finally {
      syncing = false;
      if (syncAgain) { syncAgain = false; scheduleSync(); }
    }
  }
  async function connect(token) {
    SYNC = { token, gistId: null, lastRemoteAt: null, dirty: true };
    setSyncState('busy');
    try {
      await gh('/user');
      const remote = await pull();
      if (remote) {
        if (confirm(t('syncUseCloudQ'))) { adopt(remote); SYNC.lastRemoteAt = remote.updatedAt; SYNC.dirty = false; writeLocal(); }
        else { S = Object.assign(merge(remote, S), { settings: S.settings, updatedAt: Date.now() }); writeLocal(); await push(); }
        if (removeSamples()) save();
      } else await push();
      SYNC.lastAt = Date.now(); saveSync(); setSyncState('ok');
      toast(t('syncConnected'));
    } catch (e) {
      SYNC = {}; saveSync(); setSyncState('off');
      toast(e.status === 401 ? t('syncBadToken') : e.status === 403 || e.status === 404 ? t('syncNoPerm') : t('syncOffline'));
    }
    render();
  }

  const UI = {
    tab: sessionStorage.getItem('pv.tab') || 'today',
    date: todayISO(),
    uniView: 'day', uniDate: todayISO(),
    calMonth: todayISO().slice(0, 7), calSel: todayISO(),
    moneyMonth: todayISO().slice(0, 7),
    page: null
  };

  // ---------- idioma y formato ----------
  function t(k, ...a) {
    const dict = I18N[S.settings.lang] || I18N.es;
    let s = dict[k] ?? I18N.es[k] ?? k;
    if (typeof s === 'string') a.forEach((v, i) => { s = s.replace('{' + i + '}', v); });
    return s;
  }
  const loc = () => (S.settings.lang === 'en' ? 'en-US' : 'es-CO');
  const fmt = (s, o) => new Intl.DateTimeFormat(loc(), o).format(parse(s));
  // Dinero siempre en pesos colombianos (COP), sin decimales: $ 1.250.000
  const COP = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const money = n => COP.format(Math.round(n || 0));
  const groupDigits = s => { const d = String(s).replace(/\D/g, '').replace(/^0+(?=\d)/, ''); return d ? Number(d).toLocaleString('es-CO') : ''; };
  const relDay = d => {
    const n = diffDays(todayISO(), d);
    return n === 0 ? t('todayW') : n === 1 ? t('tomorrow') : t('inDays', n);
  };

  // ---------- registro diario ----------
  function getLog(d, create) {
    if (S.log[d]) return S.log[d];
    const empty = { schedule: [], trackers: [], habits: [], water: 0, mood: null, energy: null, label: '' };
    if (create) S.log[d] = empty;
    return empty;
  }
  const isDone = (d, list, id) => (getLog(d)[list] || []).includes(id);

  function dayStats(d) {
    const L = getLog(d);
    const cnt = (list, arr) => arr.filter(x => (L[list] || []).includes(x.id)).length;
    const tasks = S.tasks.filter(x => x.date === d);
    const parts = [
      { k: 'p_uni', d: tasks.filter(x => x.done).length, t: tasks.length },
      { k: 'p_routine', d: cnt('schedule', S.schedule), t: S.schedule.length },
      { k: 'p_habits', d: cnt('habits', S.habits), t: S.habits.length },
      { k: 'p_trackers', d: cnt('trackers', S.trackers) + ((L.water || 0) >= S.settings.waterGoal ? 1 : 0), t: S.trackers.length + 1 }
    ];
    const total = parts.reduce((a, p) => a + p.t, 0), done = parts.reduce((a, p) => a + p.d, 0);
    return { parts, total, done, pct: total ? done / total : 0 };
  }

  function habitStreak(id, from) {
    let d = from, n = 0;
    if (!isDone(d, 'habits', id)) d = addDays(d, -1);
    while (isDone(d, 'habits', id) && n < 3650) { n++; d = addDays(d, -1); }
    return n;
  }

  const subj = id => S.subjects.find(s => s.id === id);

  // ---------- piezas visuales ----------
  function stones(w) {
    return `<svg class="stones" viewBox="0 0 120 120" width="${w}" height="${w}" aria-hidden="true">
      <ellipse cx="60" cy="112" rx="40" ry="4" class="shadow-st"/>
      <g class="st st1"><ellipse cx="60" cy="100" rx="44" ry="13" fill="#7cc48f"/><ellipse cx="54" cy="96" rx="26" ry="5" fill="#fff" opacity=".22"/></g>
      <g class="st st2"><ellipse cx="62" cy="80" rx="33" ry="11" fill="#f2a5b6"/><ellipse cx="56" cy="76" rx="18" ry="4" fill="#fff" opacity=".25"/></g>
      <g class="st st3"><ellipse cx="58" cy="61" rx="25" ry="9.5" fill="#f4a067"/><ellipse cx="53" cy="58" rx="13" ry="3.4" fill="#fff" opacity=".25"/></g>
      <g class="st st4"><ellipse cx="61" cy="45" rx="17" ry="7.5" fill="#f6c7a3"/><ellipse cx="57" cy="42.5" rx="8" ry="2.6" fill="#fff" opacity=".3"/></g>
      <g class="st st5"><ellipse cx="59" cy="32" rx="10" ry="5.5" fill="#e6e0d6"/></g>
    </svg>`;
  }
  // Los elementos con data-k se animan desde su valor anterior (o desde 0 al entrar en la pestaña)
  function ring(p, label, key) {
    const r = 13, c = 2 * Math.PI * r, to = (c * (1 - p)).toFixed(2);
    return `<svg viewBox="0 0 34 34" width="34" height="34" class="ring"><circle cx="17" cy="17" r="${r}" class="ring-bg"/>
      <circle cx="17" cy="17" r="${r}" class="ring-fg ${p ? '' : 'zero'}" stroke-dasharray="${c.toFixed(2)}" style="stroke-dashoffset:${to}" data-k="${key}" data-kind="ring" data-to="${to}" data-zero="${c.toFixed(2)}" transform="rotate(-90 17 17)"/>
      <text x="17" y="21" text-anchor="middle">${label}</text></svg>`;
  }
  const bar = (p, cls = '', key = '', color = '') => {
    const w = Math.round(p * 1000) / 10;
    return `<div class="bar ${cls}"><i ${key ? `data-k="${key}" data-kind="w" data-to="${w}"` : ''} style="width:${w}%${color ? ';background:' + color : ''}"></i></div>`;
  };
  // número que cuenta hacia arriba: kind 'pct' (31%) o 'money' ($ 1.200)
  const counter = (key, n, kind) => `<span data-k="${key}" data-kind="${kind}" data-to="${n}">${kind === 'money' ? money(n) : n + '%'}</span>`;
  const check = (on, act, attrs) => `<button class="check ${on ? 'on' : ''}" data-act="${act}" ${attrs} aria-pressed="${on}" aria-label="✓"></button>`;
  const xBtn = (list, id) => `<button class="x" data-act="del" data-list="${list}" data-id="${id}" title="${t('del')}" aria-label="${t('del')}">×</button>`;
  const emptyMsg = m => `<div class="empty">${m}</div>`;
  const typeTag = ty => ty === 'exam' ? `<span class="tag exam">${t('ty_exam')}</span>` : ty === 'assign' ? `<span class="tag assign">${t('ty_assign')}</span>` : '';
  const subjTag = id => { const s = subj(id); return s ? `<span class="tag"><span class="dot" style="background:${s.color}"></span>${esc(s.name)}</span>` : ''; };

  function taskRow(x, opts = {}) {
    return `<div class="row ${x.done ? 'done' : ''}">
      ${check(x.done, 'toggleTask', `data-id="${x.id}"`)}
      <div class="row-main"><div class="row-title"><span class="dot" style="background:${PRIO[x.priority] || PRIO.none};margin-right:6px"></span>${esc(x.title)}</div>
        <div class="meta">${opts.showDate ? `<span>${cap(fmt(x.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</span>` : ''}${x.time ? `<span>${x.time}</span>` : ''}${subjTag(x.subjectId)}${typeTag(x.type)}${opts.rel ? `<span>· ${relDay(x.date)}</span>` : ''}</div></div>
      ${opts.toToday ? `<button class="mini-btn" data-act="taskToday" data-id="${x.id}">${t('toToday')}</button>` : ''}
      ${xBtn('tasks', x.id)}</div>`;
  }

  // ---------- cabecera ----------
  function header() {
    const dark = S.settings.theme === 'dark';
    return `<header class="top">
      <div class="brand">${stones(32)}</div>
      <div class="top-title">${t('tab_' + UI.tab)}</div>
      <nav class="tabs" role="tablist"><span class="tab-ind" aria-hidden="true"></span>${TAB_KEYS.map(k => `<button role="tab" aria-selected="${UI.tab === k}" class="tab ${UI.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}">
        <svg class="ti" viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[k]}</svg><span class="tl"><span class="tl-l">${t('tab_' + k)}</span><span class="tl-s">${(I18N[S.settings.lang] || I18N.es)['tabS_' + k] || t('tab_' + k)}</span></span></button>`).join('')}</nav>
      <div class="top-r">
        <div class="seg">${['es', 'en'].map(l => `<button class="${S.settings.lang === l ? 'on' : ''}" data-act="lang" data-v="${l}">${l.toUpperCase()}</button>`).join('')}</div>
        <div class="seg"><button class="${!dark ? 'on' : ''}" data-act="theme" data-v="light" aria-label="${t('light')}">☀<span class="hide-m"> ${t('light')}</span></button><button class="${dark ? 'on' : ''}" data-act="theme" data-v="dark" aria-label="${t('dark')}">☾<span class="hide-m"> ${t('dark')}</span></button></div>
        <button class="pill icon sync-btn" data-state="${syncState}" data-act="openSync" title="${t('syncTitle')}" aria-label="${t('syncTitle')}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.5a4.75 4.75 0 0 1-.5 9.5z"/><path class="sync-arrows" d="M10 13.5l2-2 2 2M12 11.5v4"/></svg><i class="sync-dot"></i></button>
      </div></header>`;
  }

  // ---------- HOY ----------
  function vToday() {
    const d = UI.date, st = dayStats(d), L = getLog(d), now = todayISO();
    const ws = weekStart(d), days = [...Array(7)].map((_, i) => addDays(ws, i));
    const range = `${fmt(ws, { day: 'numeric', month: 'short' })} – ${fmt(days[6], { day: 'numeric', month: 'short' })}`;

    const hero = `<section class="card hero">
      <div><h1>${cap(fmt(d, { weekday: 'long' }))}</h1>
        <div class="muted" style="margin-top:6px">${fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        <input class="day-label" data-input="dayLabel" maxlength="40" value="${esc(L.label || '')}" placeholder="✎ ${t('nameDay')}" aria-label="${t('nameDay')}"></div>
      <div class="hero-art">${stones(120)}</div>
      <div class="hero-stat"><div class="big">${counter('daypct', Math.round(st.pct * 100), 'pct')}</div><div class="muted sm" style="margin-top:6px">${t('dayDone', st.done, st.total)}</div>
        <ul class="mini">${st.parts.map(p => `<li><span>${t(p.k)}</span><b>${p.d}/${p.t}</b></li>`).join('')}</ul></div>
    </section>`;

    const weekNav = `<div class="toolbar-row mt">
      <button class="circ" data-act="shiftDay" data-v="-7" aria-label="‹">‹</button><span class="pill">${range}</span>
      <button class="circ" data-act="shiftDay" data-v="7" aria-label="›">›</button>
      ${d !== now ? `<button class="pill" data-act="goToday">${t('today')}</button>` : ''}</div>
      <div class="week" data-swipe="shiftDay" data-step="7">${days.map(x => {
        const lab = getLog(x).label;
        return `<button class="day ${x === d ? 'on' : ''} ${x === now ? 'is-today' : ''}" data-act="pickDay" data-v="${x}">
          <span>${cap(fmt(x, { weekday: 'short' }).replace('.', ''))}</span>${ring(dayStats(x).pct, parse(x).getDate(), 'ring-' + wdIdx(x))}${lab ? `<span class="lbl">${esc(lab)}</span>` : ''}</button>`;
      }).join('')}</div>`;

    // tarjetas resumen
    const tasks = S.tasks.filter(x => x.date === d).sort(byTime);
    const catCard = (title, items, color, tab, key) => {
      const done = items.filter(i => i.done).length, p = items.length ? done / items.length : 0;
      return `<div class="card cat-card"><div class="card-h"><h3>${title}</h3><span class="pct">${counter('cp-' + key, Math.round(p * 100), 'pct')}</span></div>
        ${bar(p, color, 'cb-' + key)}<div class="muted sm" style="margin-top:8px">${t('doneOf', done, items.length)}</div>
        <ul>${items.slice(0, 4).map(i => `<li class="${i.done ? 'done' : ''}"><span class="dot" style="background:${i.c || 'var(--muted)'}"></span><span class="t">${esc(i.t)}</span></li>`).join('') || `<li class="muted">${t('nothingYet')}</li>`}</ul>
        ${tab ? `<button class="link" data-act="tab" data-v="${tab}">${t('open')} →</button>` : ''}</div>`;
    };
    const cards = `<div class="grid g3 snap">
      ${catCard(t('uniToday'), tasks.map(x => ({ t: x.title, done: x.done, c: PRIO[x.priority] })), '', 'uni', 'uni')}
      ${catCard(t('routineToday'), S.schedule.slice().sort(byTime).map(x => ({ t: x.title, done: isDone(d, 'schedule', x.id), c: 'var(--orange)' })), '', '', 'rut')}
      ${catCard(t('habitsToday'), S.habits.map(x => ({ t: x.name, done: isDone(d, 'habits', x.id), c: 'var(--green)' })), 'green', '', 'hab')}
    </div>`;

    // horario
    const sched = S.schedule.slice().sort(byTime);
    const schedDone = sched.filter(x => isDone(d, 'schedule', x.id)).length;
    const scheduleCard = `<div class="card"><div class="card-h"><h3>${t('schedule')}</h3><span class="end muted sm">${schedDone}/${sched.length}</span></div>
      <div class="list">${sched.map(x => `<div class="row ${isDone(d, 'schedule', x.id) ? 'done' : ''}">
        ${check(isDone(d, 'schedule', x.id), 'toggleLog', `data-list="schedule" data-id="${x.id}"`)}
        <span class="time">${esc(x.time)}</span><div class="row-main"><div class="row-title">${esc(x.title)}</div></div>${xBtn('schedule', x.id)}</div>`).join('') || emptyMsg(t('nothingYet'))}</div>
      <form class="add" data-form="schedule"><input type="time" name="time" aria-label="${t('ph_time')}"><input class="grow" name="title" placeholder="${t('ph_activity')}" required><button class="circ ink" aria-label="${t('add')}">+</button></form></div>`;

    // seguimiento
    const water = L.water || 0, goal = S.settings.waterGoal;
    const trDone = S.trackers.filter(x => isDone(d, 'trackers', x.id)).length;
    const trackersCard = `<div class="card"><div class="card-h"><h3>${t('trackers')}</h3><span class="end muted sm">${trDone}/${S.trackers.length}</span></div>
      <div class="list">${S.trackers.map(x => `<div class="row ${isDone(d, 'trackers', x.id) ? 'done' : ''}">
        ${check(isDone(d, 'trackers', x.id), 'toggleLog', `data-list="trackers" data-id="${x.id}"`)}<div class="row-main"><div class="row-title">${esc(x.name)}</div></div>${xBtn('trackers', x.id)}</div>`).join('')}</div>
      <form class="add" data-form="tracker"><input class="grow" name="name" placeholder="${t('ph_tracker')}" required><button class="circ ink" aria-label="${t('add')}">+</button></form>
      <div class="sub-h"><span>${t('water')}</span><span class="muted">${t('glasses', water, goal)}</span></div>
      <div class="drops">${[...Array(goal)].map((_, i) => `<button class="drop ${i < water ? 'on' : ''}" data-act="water" data-v="${i + 1}" aria-label="${i + 1}">💧</button>`).join('')}</div>
      <div class="sub-h"><span>${t('mood')}</span></div>
      <div class="moods">${t('moods').map((m, i) => `<button class="${L.mood === i ? 'on' : ''}" data-act="mood" data-v="${i}">${m}</button>`).join('')}</div>
      <div class="sub-h"><span>${t('energy')}</span></div>
      <div class="levels">${[1, 2, 3, 4, 5].map(n => `<button class="${L.energy === n ? 'on' : ''}" data-act="energy" data-v="${n}">${n}</button>`).join('')}</div></div>`;

    // columna derecha
    const upcoming = [
      ...S.events.filter(e => e.date > now && diffDays(now, e.date) <= 7).map(e => ({ date: e.date, time: e.time, title: e.title, k: 'ev' })),
      ...S.tasks.filter(x => !x.done && x.type !== 'task' && x.date > now && diffDays(now, x.date) <= 7).map(x => ({ date: x.date, time: x.time, title: x.title, k: x.type, s: x.subjectId }))
    ].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    const comingCard = `<div class="card"><div class="card-h"><h3>${t('comingUp')}</h3><span class="end"><button class="pill" data-act="tab" data-v="calendar">${t('tab_calendar')}</button></span></div>
      ${upcoming.length ? `<div class="list">${upcoming.map(u => `<div class="row"><div class="row-main"><div class="row-title">${esc(u.title)}</div>
        <div class="meta"><span>${cap(fmt(u.date, { weekday: 'short', day: 'numeric' }))}${u.time ? ' · ' + u.time : ''}</span>${u.s ? subjTag(u.s) : ''}${typeTag(u.k)}</div></div></div>`).join('')}</div>` : emptyMsg(t('nothing7'))}</div>`;

    const cls = S.classes.filter(c => c.day === wdIdx(d)).sort((a, b) => a.start.localeCompare(b.start));
    const classesCard = `<div class="card"><div class="card-h"><h3>${t('classesToday')}</h3></div>
      ${cls.length ? cls.map(c => { const s = subj(c.subjectId); return `<div class="tt-item" style="border-color:${s ? s.color : 'var(--muted)'}"><b>${esc(s ? s.name : '?')}</b><div class="muted">${c.start}–${c.end}${c.room ? ' · ' + esc(c.room) : ''}</div></div>`; }).join('') : emptyMsg(t('noClasses'))}</div>`;

    const remindersCard = `<div class="card"><div class="card-h"><h3>${t('reminders')}</h3></div>
      <div class="list">${S.reminders.map(r => `<div class="row ${r.done ? 'done' : ''}">${check(r.done, 'toggleReminder', `data-id="${r.id}"`)}<div class="row-main"><div class="row-title">${esc(r.text)}</div></div>${xBtn('reminders', r.id)}</div>`).join('') || emptyMsg(t('noReminders'))}</div>
      <form class="add" data-form="reminder"><input class="grow" name="text" placeholder="${t('ph_reminder')}" required><button class="circ ink" aria-label="${t('add')}">+</button></form></div>`;

    const habDone = S.habits.filter(h => isDone(d, 'habits', h.id)).length;
    const habitsCard = `<div class="card"><div class="card-h"><h3>${t('habits')}</h3><span class="end muted sm">${habDone}/${S.habits.length}</span></div>
      <div class="list">${S.habits.map(h => { const on = isDone(d, 'habits', h.id), st = habitStreak(h.id, d); return `<div class="row ${on ? 'done' : ''}">
        ${check(on, 'toggleLog', `data-list="habits" data-id="${h.id}"`)}<div class="row-main"><div class="row-title">${esc(h.name)}</div>${st ? `<div class="meta"><span class="tag streak">${t('streak', st)}</span></div>` : ''}</div>${xBtn('habits', h.id)}</div>`; }).join('')}</div>
      <form class="add" data-form="habit"><input class="grow" name="name" placeholder="${t('ph_habit')}" required><button class="circ ink" aria-label="${t('add')}">+</button></form></div>`;

    return hero + weekNav + cards + `<div class="grid g-main mt">${scheduleCard}<div class="stack">${trackersCard}</div><div class="stack">${comingCard}${classesCard}${remindersCard}${habitsCard}</div></div>`;
  }

  // ---------- UNIVERSIDAD ----------
  function taskForm(date) {
    return `<form class="add col" data-form="task">
      <div class="frow"><input name="title" placeholder="${t('ph_task')}" required style="flex:3"><input type="time" name="time" aria-label="${t('ph_time')}" style="flex:0 0 110px"></div>
      <div class="frow" style="align-items:center">
        <div class="chips">${['high', 'medium', 'low', 'none'].map(p => `<label class="chip"><input type="radio" name="priority" value="${p}" ${p === 'medium' ? 'checked' : ''}><span><span class="dot" style="background:${PRIO[p]}"></span>${t('pr_' + p)}</span></label>`).join('')}</div>
      </div>
      <div class="frow" style="align-items:center">
        <div class="chips">${['task', 'exam', 'assign'].map(p => `<label class="chip"><input type="radio" name="type" value="${p}" ${p === 'task' ? 'checked' : ''}><span>${t('ty_' + p)}</span></label>`).join('')}</div>
        <select name="subjectId" aria-label="${t('subjects')}"><option value="">${t('noSubject')}</option>${S.subjects.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
        <input type="date" name="date" value="${date}" required>
      </div>
      <button class="btn-ink full">${t('addTask')}</button></form>`;
  }

  function vUni() {
    const d = UI.uniDate, now = todayISO();
    const isWeek = UI.uniView === 'week';
    const ws = weekStart(d);
    const title = isWeek
      ? `${fmt(ws, { day: 'numeric', month: 'short' })} – ${fmt(addDays(ws, 6), { day: 'numeric', month: 'short' })}`
      : cap(fmt(d, { weekday: 'long', day: 'numeric', month: 'short' }));
    const topBar = `<div class="toolbar-row">
      <div class="seg"><button class="${!isWeek ? 'on' : ''}" data-act="uniView" data-v="day">${t('dayView')}</button><button class="${isWeek ? 'on' : ''}" data-act="uniView" data-v="week">${t('weekView')}</button></div>
      <button class="circ" data-act="uniShift" data-v="${isWeek ? -7 : -1}" aria-label="‹">‹</button><h2>${title}</h2>
      <button class="circ" data-act="uniShift" data-v="${isWeek ? 7 : 1}" aria-label="›">›</button>
      ${d !== now ? `<button class="pill" data-act="uniToday">${t('today')}</button>` : ''}</div>`;

    let main;
    if (isWeek) {
      const days = [...Array(7)].map((_, i) => addDays(ws, i));
      main = `<div class="week-cols snap">${days.map(x => {
        const tk = S.tasks.filter(k => k.date === x).sort(byTime);
        const cl = S.classes.filter(c => c.day === wdIdx(x)).sort((a, b) => a.start.localeCompare(b.start));
        return `<div class="week-col ${x === now ? 'today' : ''}"><h4><button data-act="uniOpenDay" data-v="${x}">${cap(fmt(x, { weekday: 'short' }).replace('.', ''))}</button><span class="muted">${parse(x).getDate()}</span></h4>
          ${cl.map(c => { const s = subj(c.subjectId); return `<div class="wclass" style="border-color:${s ? s.color : 'var(--muted)'}">${c.start} ${esc(s ? s.name : '')}</div>`; }).join('')}
          ${tk.map(k => `<div class="wtask ${k.done ? 'done' : ''}">${check(k.done, 'toggleTask', `data-id="${k.id}"`)}<div><div class="t">${esc(k.title)}</div><div class="meta">${k.time ? k.time : ''} ${typeTag(k.type)}</div></div></div>`).join('')}
        </div>`;
      }).join('')}</div>`;
    } else {
      const tasks = S.tasks.filter(x => x.date === d).sort(byTime);
      const done = tasks.filter(x => x.done).length;
      const agenda = `<div class="card"><div class="card-h"><h3>${t('agenda')}</h3><span class="end muted sm">${t('doneOf', done, tasks.length)}</span></div>
        ${taskForm(d)}<div class="list mt">${tasks.map(x => taskRow(x)).join('') || emptyMsg(t('nothingPlanned'))}</div>
        <div class="hint">${t('hintCheck')}</div></div>`;
      const cls = S.classes.filter(c => c.day === wdIdx(d)).sort((a, b) => a.start.localeCompare(b.start));
      const classes = `<div class="card"><div class="card-h"><h3>${t('classesToday')}</h3></div>
        ${cls.length ? cls.map(c => { const s = subj(c.subjectId); return `<div class="tt-item" style="border-color:${s ? s.color : 'var(--muted)'}"><b>${esc(s ? s.name : '?')}</b><div class="muted">${c.start}–${c.end}${c.room ? ' · ' + esc(c.room) : ''}</div></div>`; }).join('') : emptyMsg(t('noClasses'))}</div>`;
      const overdue = S.tasks.filter(x => !x.done && x.date < now).sort((a, b) => a.date.localeCompare(b.date));
      const carried = `<div class="card"><div class="card-h"><h3>${t('carried')}</h3>${overdue.length ? `<span class="end"><span class="muted sm">${t('pendingN', overdue.length)}</span><button class="mini-btn" data-act="allToday">${t('moveAll')}</button></span>` : ''}</div>
        <div class="list">${overdue.map(x => taskRow(x, { showDate: true, toToday: true })).join('') || emptyMsg(t('carriedEmpty'))}</div></div>`;
      const exams = S.tasks.filter(x => !x.done && x.type !== 'task' && x.date >= now).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
      const examsCard = `<div class="card"><div class="card-h"><h3>${t('exams')}</h3></div>
        <div class="list">${exams.map(x => taskRow(x, { showDate: true, rel: true })).join('') || emptyMsg(t('noExams'))}</div></div>`;
      const next = S.tasks.filter(x => x.date > d && diffDays(d, x.date) <= 7 && x.type === 'task').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const nextCard = `<div class="card"><div class="card-h"><h3>${t('next7')}</h3></div>
        <div class="list">${next.map(x => taskRow(x, { showDate: true })).join('') || emptyMsg(t('nothing7'))}</div></div>`;
      main = `<div class="grid g-uni"><div class="stack">${agenda}${classes}</div><div class="stack">${carried}${examsCard}${nextCard}</div></div>`;
    }

    // asignaturas y horario
    const subjectsCard = `<div class="card"><div class="card-h"><h3>${t('subjects')}</h3></div>
      <div class="list">${S.subjects.map(s => {
        const pend = S.tasks.filter(x => x.subjectId === s.id && !x.done).length;
        return `<div class="row"><span class="dot" style="background:${s.color};width:12px;height:12px"></span><div class="row-main"><div class="row-title">${esc(s.name)}</div></div><span class="muted sm">${t('pendingN', pend)}</span>${xBtn('subjects', s.id)}</div>`;
      }).join('') || emptyMsg(t('noSubjects'))}</div>
      <form class="add" data-form="subject"><input class="grow" name="name" placeholder="${t('ph_subject')}" required><input type="color" name="color" value="${SUBJECT_COLORS[S.subjects.length % SUBJECT_COLORS.length]}" aria-label="color"><button class="circ ink" aria-label="${t('add')}">+</button></form></div>`;

    const showDays = [0, 1, 2, 3, 4].concat([5, 6].filter(i => S.classes.some(c => c.day === i)));
    const mon = weekStart(todayISO());
    const dayName = i => fmt(addDays(mon, i), { weekday: 'long' });
    const timetable = `<div class="card"><div class="card-h"><h3>${t('timetable')}</h3></div>
      ${S.classes.length ? `<div class="timetable" style="grid-template-columns:repeat(${showDays.length},minmax(0,1fr))">${showDays.map(i => `<div class="tt-col"><h4>${dayName(i)}</h4>
        ${S.classes.filter(c => c.day === i).sort((a, b) => a.start.localeCompare(b.start)).map(c => { const s = subj(c.subjectId); return `<div class="tt-item" style="border-color:${s ? s.color : 'var(--muted)'}"><b>${esc(s ? s.name : '?')}</b><div class="muted">${c.start}–${c.end}</div>${c.room ? `<div class="muted">${esc(c.room)}</div>` : ''}${xBtn('classes', c.id)}</div>`; }).join('')}</div>`).join('')}</div>` : emptyMsg(t('noTimetable'))}
      ${S.subjects.length ? `<form class="add" data-form="class">
        <select name="subjectId" required>${S.subjects.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
        <select name="day">${[0, 1, 2, 3, 4, 5, 6].map(i => `<option value="${i}">${cap(dayName(i))}</option>`).join('')}</select>
        <input type="time" name="start" value="09:00" required><input type="time" name="end" value="11:00" required>
        <input name="room" placeholder="${t('ph_room')}" style="width:90px">
        <button class="btn-ink">${t('addClass')}</button></form>` : ''}</div>`;

    return topBar + main + `<div class="grid g-uni mt">${timetable}${subjectsCard}</div>`;
  }

  // ---------- CALENDARIO ----------
  function vCalendar() {
    const ym = UI.calMonth, first = ym + '-01', now = todayISO();
    const start = weekStart(first);
    const cells = [...Array(42)].map((_, i) => addDays(start, i));
    const rows = cells[35].slice(0, 7) === ym ? 6 : 5;
    const itemsOn = d => [
      ...S.events.filter(e => e.date === d).sort(byTime).map(e => ({ cls: '', txt: (e.time ? e.time + ' ' : '') + e.title })),
      ...S.tasks.filter(x => x.date === d && !x.done).sort(byTime).map(x => ({ cls: x.type === 'task' ? 'task' : x.type, txt: x.title }))
    ];
    const head = `<div class="toolbar-row">
      <button class="circ" data-act="calShift" data-v="-1" aria-label="‹">‹</button><h2>${cap(fmt(first, { month: 'long', year: 'numeric' }))}</h2>
      <button class="circ" data-act="calShift" data-v="1" aria-label="›">›</button>
      ${ym !== now.slice(0, 7) ? `<button class="pill" data-act="calNow">${t('thisMonth')}</button>` : ''}</div>`;
    const grid = `<div class="card cal-card" data-swipe="calShift" data-step="1"><div class="cal">
      ${[...Array(7)].map((_, i) => `<div class="cal-hd">${fmt(addDays(start, i), { weekday: 'short' }).replace('.', '')}</div>`).join('')}
      ${cells.slice(0, rows * 7).map(d => {
        const it = itemsOn(d);
        return `<button class="cell ${d.slice(0, 7) !== ym ? 'out' : ''} ${d === now ? 'today' : ''} ${d === UI.calSel ? 'sel' : ''}" data-act="calPick" data-v="${d}">
          <span class="n">${parse(d).getDate()}</span>${it.slice(0, 3).map(x => `<span class="ev ${x.cls}">${esc(x.txt)}</span>`).join('')}${it.length > 3 ? `<span class="more">${t('more', it.length - 3)}</span>` : ''}
          ${it.length ? `<span class="dots">${it.slice(0, 3).map(x => `<i class="${x.cls || 'evt'}"></i>`).join('')}</span>` : ''}</button>`;
      }).join('')}</div></div>`;

    const sel = UI.calSel;
    const evs = S.events.filter(e => e.date === sel).sort(byTime);
    const tks = S.tasks.filter(x => x.date === sel).sort(byTime);
    const dayCard = `<div class="card"><div class="card-h"><h3>${cap(fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3></div>
      <div class="list">${evs.map(e => `<div class="row"><span class="time">${esc(e.time || '')}</span><div class="row-main"><div class="row-title">${esc(e.title)}</div></div>${xBtn('events', e.id)}</div>`).join('')}
      ${tks.map(x => taskRow(x)).join('')}${!evs.length && !tks.length ? emptyMsg(t('dayEmpty')) : ''}</div>
      <form class="add" data-form="event"><input type="time" name="time" aria-label="${t('ph_time')}"><input class="grow" name="title" placeholder="${t('ph_event')}" required><button class="circ ink" aria-label="${t('add')}">+</button></form></div>`;
    const hl = `<div class="card"><div class="card-h"><h3>${t('highlights')}</h3></div>
      <textarea class="field" data-input="highlights" placeholder="${t('ph_highlights')}">${esc(S.highlights[ym] || '')}</textarea></div>`;
    return head + grid + `<div class="grid g2 mt">${dayCard}${hl}</div>`;
  }

  // ---------- CUADERNO ----------
  function vNotebook() {
    if (!S.pages.length) { S.pages.push({ id: uid(), title: '', html: '', updated: Date.now() }); save(); }
    const pages = S.pages.slice().sort((a, b) => b.updated - a.updated);
    if (!UI.page || !S.pages.some(p => p.id === UI.page)) UI.page = pages[0].id;
    const p = S.pages.find(x => x.id === UI.page);
    const preview = h => { const div = document.createElement('div'); div.innerHTML = h || ''; return div.textContent.slice(0, 60); };
    const side = `<div class="card nb-side"><div class="card-h"><h3>${t('pages')}</h3><span class="end"><button class="circ ink" data-act="newPage" title="${t('newPage')}" aria-label="${t('newPage')}">+</button></span></div>
      <div class="side-pages">${pages.map(x => `<button class="page-item ${x.id === p.id ? 'on' : ''}" data-act="openPage" data-v="${x.id}">
        <div class="pt"><span data-ptitle="${x.id}">${esc(x.title || t('untitled'))}</span><small>${fmt(iso(new Date(x.updated)), { day: 'numeric', month: 'short' })}</small></div>
        <div class="pp">${esc(preview(x.html))}</div></button>`).join('')}</div></div>`;
    const tools = [
      ['formatBlock', 'H1', 'H1'], ['formatBlock', 'H2', 'H2'], ['formatBlock', 'P', 'Aa'], 'sep',
      ['bold', '', '<b>B</b>'], ['italic', '', '<i>I</i>'], ['underline', '', '<u>U</u>'], ['strikeThrough', '', '<s>S</s>'], 'sep',
      ['insertUnorderedList', '', '• —'], ['insertOrderedList', '', '1.'], ['hilite', '', '🖍'], 'sep',
      ['undo', '', '↶'], ['redo', '', '↷']
    ];
    const editor = `<div>
      <div class="card ed-tools">${tools.map(x => x === 'sep' ? '<span class="sep"></span>' : `<button data-act="fmt" data-cmd="${x[0]}" data-arg="${x[1]}" ${x[0] === 'hilite' ? `title="${t('highlight')}"` : ''}>${x[2]}</button>`).join('')}
        <span style="margin-left:auto"></span><button data-act="delPage" title="${t('delPage')}" aria-label="${t('delPage')}">🗑</button></div>
      <div class="paper"><input class="title" data-input="pageTitle" value="${esc(p.title)}" placeholder="${t('untitled')}">
        <div class="editor" id="editor" contenteditable="true" data-ph="${t('startWriting')}">${p.html || ''}</div></div></div>`;
    return `<div class="nb">${side}${editor}</div>`;
  }

  // ---------- DINERO ----------
  function monthData(m) {
    const ex = S.money.expenses.filter(x => x.date.startsWith(m));
    const inc = S.money.income.filter(x => x.date.startsWith(m));
    const tIn = sum(inc), tEx = sum(ex), tBills = sum(S.money.bills);
    const byCat = {};
    ex.forEach(x => { byCat[x.cat] = (byCat[x.cat] || 0) + Number(x.amount); });
    S.money.bills.forEach(b => { byCat[b.cat] = (byCat[b.cat] || 0) + Number(b.amount); });
    return { ex, inc, tIn, tEx, tBills, out: tEx + tBills, left: tIn - tEx - tBills, byCat };
  }

  function vMoney() {
    const m = UI.moneyMonth, D = monthData(m), now = todayISO();
    const head = `<div class="toolbar-row">
      <button class="circ" data-act="moneyShift" data-v="-1" aria-label="‹">‹</button><h2>${cap(fmt(m + '-01', { month: 'long', year: 'numeric' }))}</h2>
      <button class="circ" data-act="moneyShift" data-v="1" aria-label="›">›</button>
      ${m !== now.slice(0, 7) ? `<button class="pill" data-act="moneyNow">${t('thisMonth')}</button>` : ''}
      <span class="pill cop-pill" title="Peso colombiano">🇨🇴 COP</span></div>`;

    const cats = Object.entries(D.byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const base = Math.max(D.tIn, D.out) || 1;
    const savedPct = D.tIn ? Math.max(0, Math.round(D.left / D.tIn * 100)) : 0;
    const hero = `<section class="card money-hero" data-swipe="moneyShift" data-step="1">
      <div><div class="muted">${t('leftMonth')}</div><div class="big money-big ${D.left < 0 ? 'neg' : ''}" style="margin:8px 0">${counter('m-left', Math.round(D.left), 'money')}</div>
        <div class="muted sm">${t('incomeLine', money(D.tIn), money(D.out))}</div></div>
      <div><div class="stats">
        <div class="stat"><div class="muted sm">${t('income')}</div><div class="v">${counter('m-in', Math.round(D.tIn), 'money')}</div></div>
        <div class="stat"><div class="muted sm">${t('bills')}</div><div class="v">${counter('m-bills', Math.round(D.tBills), 'money')}</div></div>
        <div class="stat"><div class="muted sm">${t('expenses')}</div><div class="v">${counter('m-ex', Math.round(D.tEx), 'money')}</div></div>
        <div class="stat"><div class="muted sm">${t('saved')}</div><div class="v">${counter('m-saved', savedPct, 'pct')}</div></div></div>
        <div class="stackbar">${cats.map(([k, v]) => { const w = Math.round(v / base * 1000) / 10; return `<i data-k="sb-${k}" data-kind="w" data-to="${w}" style="width:${w}%;background:${CATS[k] || CATS.other}" title="${t('cat_' + k)}: ${money(v)}"></i>`; }).join('')}</div>
        <div class="legend">${cats.map(([k, v]) => `<span><span class="dot" style="background:${CATS[k] || CATS.other}"></span>${t('cat_' + k)} ${money(v)}</span>`).join('')}${D.left > 0 ? `<span><span class="dot" style="background:var(--soft);border:1px solid var(--line)"></span>${t('left')} ${money(D.left)}</span>` : ''}</div></div>
    </section>`;
    const amountInput = ph => `<input name="amount" inputmode="numeric" autocomplete="off" data-money placeholder="$ ${ph}" required>`;

    const defDate = m === now.slice(0, 7) ? now : m + '-01';
    const catChips = (name, def, keys = Object.keys(CATS)) => `<div class="chips">${keys.map(k => `<label class="chip"><input type="radio" name="${name}" value="${k}" ${k === def ? 'checked' : ''}><span><span class="dot" style="background:${CATS[k]}"></span>${t('cat_' + k)}</span></label>`).join('')}</div>`;
    const spendCard = `<div class="card"><div class="card-h"><h3>${t('spending')}</h3></div>
      <form class="add col" data-form="expense" style="margin-top:0">
        <div class="frow">${amountInput(t('ph_amount'))}<input name="desc" placeholder="${t('ph_what')}"></div>
        <input type="date" name="date" value="${defDate}" required>
        ${catChips('cat', 'groceries', ['groceries', 'transport', 'uni', 'fun', 'clothes', 'health', 'other'])}
        <button class="btn-ink full">${t('addExpense')}</button></form></div>`;

    const maxCat = cats.length ? cats[0][1] : 1;
    const whereCard = `<div class="card"><div class="card-h"><h3>${t('whereWent')}</h3></div>
      ${cats.length ? `<div class="cat-bars">${cats.map(([k, v]) => `<div><div class="lab"><span>${t('cat_' + k)}</span><b>${money(v)}</b></div>${bar(v / maxCat, '', 'wb-' + k, CATS[k] || CATS.other)}</div>`).join('')}</div>` : emptyMsg(t('noExpenses'))}
      ${D.ex.length ? `<div class="sub-h" style="margin-top:20px"><span>${t('recent')}</span></div><div class="list">${D.ex.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12).map(x => `<div class="row"><span class="dot" style="background:${CATS[x.cat] || CATS.other}"></span><div class="row-main"><div class="row-title">${esc(x.desc || t('cat_' + x.cat))}</div><div class="meta">${fmt(x.date, { day: 'numeric', month: 'short' })}</div></div><span class="amt">${money(x.amount)}</span>${xBtn('expenses', x.id)}</div>`).join('')}</div>` : ''}</div>`;

    const paid = S.money.paid[m] || [];
    const bills = S.money.bills.slice().sort((a, b) => a.day - b.day);
    const billsCard = `<div class="card"><div class="card-h"><h3>${t('bills')}</h3><span class="end muted sm">${t('paidN', bills.filter(b => paid.includes(b.id)).length, bills.length)} · ${money(D.tBills)}</span></div>
      <div class="list">${bills.map(b => { const on = paid.includes(b.id); return `<div class="row ${on ? 'done' : ''}">${check(on, 'payBill', `data-id="${b.id}"`)}
        <div class="row-main"><div class="row-title">${esc(b.name)}</div><div class="meta"><span class="dot" style="background:${CATS[b.cat] || CATS.other}"></span>${t('cat_' + b.cat)} · ${t('dueDay', b.day)}</div></div><span class="amt">${money(b.amount)}</span>${xBtn('bills', b.id)}</div>`; }).join('') || emptyMsg(t('noBills'))}</div>
      <form class="add col" data-form="bill">
        <input name="name" placeholder="${t('ph_bill')}" required>
        <div class="frow">${amountInput(t('ph_amount'))}<input type="number" inputmode="numeric" name="day" min="1" max="31" placeholder="${t('ph_day')}" required style="flex:0 0 84px"></div>
        ${catChips('cat', 'bills', ['rent', 'bills', 'uni', 'transport', 'health', 'other'])}
        <button class="btn-ink full">${t('add')}</button></form></div>`;

    const incomeCard = `<div class="card"><div class="card-h"><h3>${t('income')}</h3><span class="end muted sm">${money(D.tIn)}</span></div>
      <div class="list">${D.inc.slice().sort((a, b) => a.date.localeCompare(b.date)).map(x => `<div class="row"><span class="ic">${esc((x.desc || '$').slice(0, 2).toUpperCase())}</span><div class="row-main"><div class="row-title">${esc(x.desc || t('income'))}</div><div class="meta">${fmt(x.date, { day: 'numeric', month: 'short' })}</div></div><span class="amt" style="color:var(--green)">+${money(x.amount)}</span>${xBtn('income', x.id)}</div>`).join('') || emptyMsg(t('noIncome'))}</div>
      <form class="add col" data-form="income">
        <input name="desc" placeholder="${t('ph_income')}" required>
        <div class="frow">${amountInput(t('ph_amount'))}<input type="date" name="date" value="${defDate}" required></div>
        <button class="btn-ink full">${t('add')}</button></form></div>`;

    return head + hero + `<div class="grid g-money mt"><div class="stack">${spendCard}${whereCard}</div><div class="stack">${billsCard}</div><div class="stack">${incomeCard}</div></div>`;
  }

  // ---------- PELIS Y SERIES ----------
  // Solo se aceptan links http(s). Se reconoce YouTube, Vimeo, Google Drive, Dropbox y links directos a video.
  // los espacios (por ejemplo en carpetas como «Better Call Saul T6») se convierten en %20
  const safeUrl = u => { const v = (u || '').trim().replace(/ /g, '%20'); return /^https?:\/\/\S+$/i.test(v) ? v : ''; };
  function videoSource(url) {
    const u = safeUrl(url); if (!u) return null;
    let m;
    // .mpd = transmisión fragmentada de una web de streaming, no un archivo de video: el navegador solo lo descargaría
    if (/\.mpd(\?|#|$)/i.test(u)) return { kind: 'none' };
    if ((m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/)))
      return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${m[1]}?playsinline=1&rel=0&autoplay=1`, thumb: `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` };
    if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/))) return { kind: 'iframe', src: `https://player.vimeo.com/video/${m[1]}?autoplay=1&playsinline=1` };
    if ((m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{20,})/))) {
      const preview = `https://drive.google.com/file/d/${m[1]}/preview`, thumb = `https://drive.google.com/thumbnail?id=${m[1]}&sz=w640`;
      // Drive no deja que otras páginas reproduzcan sus archivos directo; con una clave de la API oficial sí
      if (S.driveKey) {
        const direct = `https://www.googleapis.com/drive/v3/files/${m[1]}?alt=media&key=${encodeURIComponent(S.driveKey)}`;
        // con el ayudante (sw.js) el video se pide de la forma que Google sí acepta; si no está, directo
        const viaSw = navigator.serviceWorker && navigator.serviceWorker.controller ? new URL(`__drive/${m[1]}?key=${encodeURIComponent(S.driveKey)}`, location.href).href : '';
        return { kind: 'video', src: viaSw || direct, alt: viaSw ? direct : '', fallback: preview, thumb, drive: true, driveId: m[1], viaSw: !!viaSw };
      }
      return { kind: 'iframe', src: preview, thumb, drive: true, noKey: true };
    }
    if (/dropbox\.com\//i.test(u)) { try { const x = new URL(u); x.searchParams.delete('dl'); x.searchParams.set('raw', '1'); return { kind: 'video', src: x.toString() }; } catch (e) { /* sigue */ } }
    if (/\.(mp4|m4v|webm|mov|ogv|m3u8)(\?|#|$)/i.test(u)) return { kind: 'video', src: u };
    return { kind: 'iframe', src: u, unknown: true };
  }
  const MEDIA_GRAD = [['#f6c7a3', '#ef8a3d'], ['#f2a5b6', '#8c6ad6'], ['#b9e2c4', '#4b8fd8'], ['#f3d27a', '#e2574c'], ['#a8e0e1', '#5fb878']];
  const hashIdx = str => [...(str || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % MEDIA_GRAD.length;
  const curMedia = () => S.media.find(x => x.id === UI.mediaId);
  const nextEp = m => { const e = m.episodes || []; return e.find(x => !x.watched && safeUrl(x.url)) || e.find(x => safeUrl(x.url)) || null; };
  function updateStatus(m, movieEnded) {
    if (m.kind === 'series') {
      const e = m.episodes || [], w = e.filter(x => x.watched).length;
      m.status = e.length && w === e.length ? 'seen' : w > 0 ? 'watching' : m.status === 'seen' ? 'watching' : m.status;
    } else if (movieEnded) m.status = 'seen';
    m.touched = Date.now();
  }

  // ----- catálogo estilo plataforma de streaming -----
  const thumbOf = url => (videoSource(url) || {}).thumb;
  // portada propia: un link de Google Drive (imagen compartida con enlace) o de cualquier imagen https
  function imageSrc(url, w = 1600) {
    const u = safeUrl(url); if (!u) return '';
    const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=|thumbnail\?(?:.*&)?id=)([\w-]{20,})/);
    return m ? `https://lh3.googleusercontent.com/d/${m[1]}=w${w}` : u;
  }
  const coverOf = (m, w) => imageSrc(m.cover, w);
  // dos capas: la imagen y una copia difuminada de fondo (para portadas verticales tipo póster)
  const coverImgs = src => `<img class="cv-blur" src="${src}" alt="" aria-hidden="true"><img class="cv" src="${src}" alt="" loading="lazy" onload="if(this.naturalHeight>this.naturalWidth*1.05)this.closest('[data-cv]').classList.add('portrait')" onerror="this.closest('[data-cv]').classList.add('cv-err')">`;
  const epLabel = (m, e) => e.title || t('episodeN', m.episodes.indexOf(e) + 1);
  const progOf = h => (h && h.dur ? Math.min(1, (h.pos || 0) / h.dur) : 0);
  const minsLeft = h => (h && h.dur && h.pos ? Math.max(1, Math.round((h.dur - h.pos) / 60)) : 0);
  const initialOf = m => esc(((m.title || '?').trim()[0] || '?').toUpperCase());
  // qué botón principal mostrar: Ver / Continuar / Ver de nuevo (y qué episodio)
  function playInfo(m) {
    if (m.kind !== 'series') {
      if (!safeUrl(m.url)) return null;
      return { label: m.status === 'seen' ? t('watchAgain') : progOf(m) ? t('continue') : t('play'), ep: '' };
    }
    const eps = m.episodes || []; if (!eps.length) return null;
    const w = eps.filter(e => e.watched).length;
    if (w === eps.length) return { label: t('watchAgain'), ep: eps[0].id };
    const cur = nextEp(m); if (!cur) return null;
    const n = eps.indexOf(cur) + 1;
    return { label: (w || progOf(cur)) ? t('continueEp', n) : t('playEp', n), ep: cur.id, cur };
  }

  function mediaTile(m, cont) {
    const eps = m.episodes || [], cur = m.kind === 'series' ? nextEp(m) : null;
    const thumb = thumbOf(m.kind === 'series' ? (cur || eps[0] || {}).url : m.url);
    const [c1, c2] = MEDIA_GRAD[hashIdx(m.title)];
    const w = eps.filter(e => e.watched).length;
    const p = cont ? (m.kind === 'series' ? (cur ? progOf(cur) : 0) : progOf(m)) : (m.kind === 'series' && eps.length ? w / eps.length : 0);
    const sub = cont && cur ? `${t('epShort', eps.indexOf(cur) + 1)} · ${esc(epLabel(m, cur))}`
      : m.kind === 'series' ? t('nEps', eps.length) : (minsLeft(m) ? t('minLeft', minsLeft(m)) : t('k_movie'));
    const info = playInfo(m);
    return `<div class="tile ${cont ? 'tile-cont' : ''}" style="--c1:${c1};--c2:${c2}">
      <button class="tile-hit" data-act="${cont && info ? 'mediaPlay' : 'mediaOpen'}" data-id="${m.id}" ${cont && info && info.ep ? `data-ep="${info.ep}"` : ''} aria-label="${esc(m.title)}">
        <span class="tile-img" data-cv><span class="initial">${initialOf(m)}</span>${coverOf(m, 900) ? coverImgs(coverOf(m, 900)) : thumb ? `<img src="${thumb}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>
        <span class="tile-shade"></span>
        ${m.kind === 'series' ? `<span class="tile-kind">${t('k_series')}</span>` : ''}
        ${m.status === 'seen' ? '<span class="seen-badge">✓</span>' : ''}
        <span class="tile-play"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
        <span class="tile-txt"><b>${esc(m.title)}</b><small>${sub}</small></span>
        ${p > 0 && p < 1 ? `<span class="pbar"><i style="width:${(p * 100).toFixed(1)}%"></i></span>` : ''}
      </button>
      ${cont ? `<button class="tile-info" data-act="mediaOpen" data-id="${m.id}" aria-label="${t('moreInfo')}">i</button>` : ''}
    </div>`;
  }

  function vMedia() {
    const open = UI.mediaView && S.media.find(x => x.id === UI.mediaView);
    if (open) return vMediaDetail(open);
    UI.mediaView = null;
    const all = S.media.slice().sort((a, b) => (b.touched || 0) - (a.touched || 0));
    const watching = all.filter(m => m.status === 'watching');
    const form = UI.mediaForm ? `<div class="card media-form"><div class="card-h"><h3>${t('addMedia')}</h3><span class="end"><button type="button" class="circ" data-act="mediaAdd" aria-label="×">×</button></span></div>
      <form data-form="media" class="add col" style="margin-top:0">
        <input name="title" placeholder="${t('ph_mediaTitle')}" required maxlength="120">
        <div class="chips">${['movie', 'series'].map(k => `<label class="chip"><input type="radio" name="kind" value="${k}" ${k === 'movie' ? 'checked' : ''}><span>${k === 'movie' ? '🎬' : '📺'} ${t('k_' + k)}</span></label>`).join('')}</div>
        <input name="url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="${t('ph_mediaUrl')}">
        <div class="hint" style="margin-top:0">${t('mediaUrlHint')}</div>
        <input name="cover" type="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="🖼 ${t('ph_cover')}">
        <div class="hint" style="margin-top:0">${t('coverHint')}</div>
        <button class="btn-ink full">${t('add')}</button></form></div>` : '';
    const hasDrive = S.media.some(m => [m.url, ...(m.episodes || []).map(e => e.url)].some(u => /drive\.google\.com/.test(u || '')));
    const top = `<div class="toolbar-row"><h2 class="hide-m">${t('catalog')}</h2><button class="btn-ink add-media-btn" data-act="mediaAdd">＋ ${t('addMediaShort')}</button></div>`
      + (hasDrive && !S.driveKey ? `<button class="drive-banner" data-act="openDrive"><b>🎬 ${t('driveBanner')}</b><span>${t('driveBannerSub')} →</span></button>` : '');
    if (!all.length) return top + form + `<div class="card empty-media"><div class="pop-emoji">🍿</div><h3>${t('noMedia')}</h3><p class="muted">${t('noMediaHint')}</p>${UI.mediaForm ? '' : `<button class="btn-ink" data-act="mediaAdd">＋ ${t('addMedia')}</button>`}</div>`;

    // destacado arriba: lo que estás viendo o lo último que agregaste
    const f = watching[0] || all.find(m => m.status !== 'seen') || all[0];
    const fi = playInfo(f), [c1, c2] = MEDIA_GRAD[hashIdx(f.title)], fe = f.episodes || [];
    const fthumb = thumbOf(f.kind === 'series' ? ((fi && fi.cur) || fe[0] || {}).url : f.url);
    const fmeta = f.kind === 'series'
      ? `${t('nEps', fe.length)} · ${t('nSeen', fe.filter(e => e.watched).length)}${fi && fi.cur && f.status === 'watching' ? ` · ${t('youAreAt')} ${t('epShort', fe.indexOf(fi.cur) + 1)}` : ''}`
      : (minsLeft(f) ? t('minLeft', minsLeft(f)) : t('k_movie'));
    const feat = `<section class="mfeat" data-cv style="--c1:${c1};--c2:${c2}">
      <div class="mhero-bg"><span class="initial">${initialOf(f)}</span>${coverOf(f) ? coverImgs(coverOf(f)) : fthumb ? `<img src="${fthumb}" alt="" onerror="this.remove()">` : ''}</div>
      ${coverOf(f) ? `<img class="mhero-poster" src="${coverOf(f)}" alt="">` : ''}
      <div class="mhero-in"><span class="kind">${t('k_' + f.kind)}</span><h1>${esc(f.title)}</h1><div class="mhero-meta">${fmeta}</div>
        <div class="mhero-btns">${fi ? `<button class="btn-play" data-act="mediaPlay" data-id="${f.id}" ${fi.ep ? `data-ep="${fi.ep}"` : ''}>▶ ${fi.label}</button>` : ''}
          <button class="pill glass" data-act="mediaOpen" data-id="${f.id}">ⓘ ${t('moreInfo')}</button></div></div></section>`;

    const row = (title, items, cont) => items.length ? `<section class="mrow"><h3 class="mrow-h">${title}<span class="muted">${items.length}</span></h3>
      <div class="mrow-s">${items.map(m => mediaTile(m, cont)).join('')}</div></section>` : '';
    const downloaded = all.filter(m => m.kind === 'series' ? (m.episodes || []).some(isDownloaded) : isDownloaded(m));
    setTimeout(refreshUsage, 0);
    const offBanner = navigator.onLine ? '' : `<div class="offline-banner">📴 ${t('offlineBanner')}</div>`;
    return top + offBanner + form + (navigator.onLine ? feat : '') + row('📥 ' + t('rowDownloads'), downloaded) + `<div class="dl-usage muted sm" data-dl-usage>${esc(dlUsage)}</div>`
      + row('▶ ' + t('continueW'), watching, true)
      + row(t('rowSeries'), all.filter(m => m.kind === 'series' && m.status !== 'seen'))
      + row(t('rowMovies'), all.filter(m => m.kind === 'movie' && m.status !== 'seen'))
      + row(t('rowSeen'), all.filter(m => m.status === 'seen'));
  }

  // ----- página de una serie o película -----
  function vMediaDetail(m) {
    UI.mediaId = m.id;
    const series = m.kind === 'series', eps = m.episodes || [], info = playInfo(m), cur = info && info.cur;
    const w = eps.filter(e => e.watched).length, [c1, c2] = MEDIA_GRAD[hashIdx(m.title)];
    const back = thumbOf(series ? (cur || eps[0] || {}).url : m.url);
    const meta = series
      ? [t('nEps', eps.length), t('nSeen', w)].join(' · ')
      : [t('k_movie'), m.dur ? t('minutes', Math.round(m.dur / 60)) : '', minsLeft(m) && m.status !== 'seen' ? t('minLeft', minsLeft(m)) : ''].filter(Boolean).join(' · ');
    const hero = `<section class="mhero" data-cv style="--c1:${c1};--c2:${c2}">
      <div class="mhero-bg"><span class="initial">${initialOf(m)}</span>${coverOf(m) ? coverImgs(coverOf(m)) : back ? `<img src="${back}" alt="" onerror="this.remove()">` : ''}</div>
      ${coverOf(m) ? `<img class="mhero-poster" src="${coverOf(m)}" alt="">` : ''}
      <button class="mback" data-act="mediaBack">‹ ${t('catalog')}</button>
      <div class="mhero-in"><span class="kind">${t('k_' + m.kind)}</span><h1>${esc(m.title)}</h1>
        <div class="mhero-meta">${meta}</div>
        ${series && eps.length ? `<div class="mhero-prog"><div class="bar"><i data-k="sp-${m.id}" data-kind="w" data-to="${(w / eps.length * 100).toFixed(1)}" style="width:${(w / eps.length * 100).toFixed(1)}%"></i></div></div>` : ''}
        ${cur && w < eps.length ? `<div class="you-are">${t('youAreAt')} <b>${t('epShort', eps.indexOf(cur) + 1)} · ${esc(epLabel(m, cur))}</b>${minsLeft(cur) ? ` <span>· ${t('minLeft', minsLeft(cur))}</span>` : ''}</div>` : ''}
        <div class="mhero-btns">${info ? `<button class="btn-play" data-act="mediaPlay" data-id="${m.id}" ${info.ep ? `data-ep="${info.ep}"` : ''}>▶ ${info.label}</button>` : ''}
          ${series ? '' : dlBtn(m, m, true)}
          <button class="pill glass ${UI.mediaEdit ? 'on' : ''}" data-act="mediaEdit">${UI.mediaEdit ? '✓ ' + t('done') : '✎ ' + t('edit')}</button></div></div></section>`;

    const edit = UI.mediaEdit ? `<div class="card media-edit">
      <label class="lab-s">${t('ph_mediaTitle')}</label><input class="field full-in" data-input="mediaTitle" value="${esc(m.title)}" maxlength="120">
      <label class="lab-s">🖼 ${t('cover')}</label><div class="cover-row">${coverOf(m, 400) ? `<img class="cover-prev" src="${coverOf(m, 400)}" alt="" onerror="this.remove()">` : ''}<input class="field full-in" type="url" inputmode="url" autocapitalize="off" spellcheck="false" data-input="mediaCover" value="${esc(m.cover || '')}" placeholder="${t('ph_cover')}"></div>
      <div class="hint" style="margin-top:0">${t('coverHint')}</div>
      ${series ? '' : `<label class="lab-s">${t('link')}</label><input class="field full-in" type="url" inputmode="url" autocapitalize="off" spellcheck="false" data-input="mediaUrl" value="${esc(m.url || '')}" placeholder="https://…">`}
      <div class="sub-h"><span>${t('status')}</span></div>
      <div class="seg wide-seg">${['todo', 'watching', 'seen'].map(k => `<button class="${m.status === k ? 'on' : ''}" data-act="mediaStatus" data-v="${k}">${t('ms_' + k)}</button>`).join('')}</div>
      <div class="frow mt"><button class="pill danger" data-act="mediaDel">🗑 ${t('delMedia')}</button></div></div>` : '';

    if (!series) return hero + edit;

    const epForm = UI.epForm || !eps.length ? `<div class="card ep-form"><form class="add col" data-form="episode" style="margin-top:0">
        <div class="card-h" style="margin:0"><h3>${t('addEpisode')} ${eps.length + 1}</h3>${eps.length ? `<span class="end"><button type="button" class="circ" data-act="epAddToggle" aria-label="×">×</button></span>` : ''}</div>
        <input name="title" placeholder="${t('episodeN', eps.length + 1)} (${t('optional')})" maxlength="120">
        <div class="frow"><input name="url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="${t('ph_mediaUrl')}" required class="grow"><button class="circ ink" aria-label="${t('add')}">+</button></div></form></div>` : '';
    const list = eps.map((e, i) => {
      const th = thumbOf(e.url), here = cur === e && w < eps.length, p = e.watched ? 1 : progOf(e);
      return `<div class="ep ${e.watched ? 'seen' : ''} ${here ? 'current' : ''}">
        <button class="ep-thumb" data-act="mediaPlay" data-id="${m.id}" data-ep="${e.id}" style="--c1:${c1};--c2:${c2}" aria-label="${t('play')} ${esc(epLabel(m, e))}">
          <span class="ep-n">${i + 1}</span>${th ? `<img src="${th}" alt="" loading="lazy" onerror="this.remove()">` : ''}
          <span class="ep-play"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
          ${p > 0 ? `<span class="pbar ${e.watched ? 'full' : ''}"><i style="width:${(p * 100).toFixed(1)}%"></i></span>` : ''}</button>
        <div class="ep-info">
          ${UI.mediaEdit ? `<input class="field ep-rename" data-input="epTitle" data-id="${e.id}" value="${esc(e.title || '')}" placeholder="${t('episodeN', i + 1)}" maxlength="120">`
            : `<div class="ep-t"><span class="ep-i">${i + 1}.</span> ${esc(epLabel(m, e))}</div>`}
          <div class="meta">${e.dur ? `<span>${t('minutes', Math.max(1, Math.round(e.dur / 60)))}</span>` : ''}${here ? `<span class="tag now">● ${t('nowHere')}</span>` : ''}${e.watched ? `<span class="tag streak">✓ ${t('seenTag')}</span>` : ''}${!e.watched && minsLeft(e) ? `<span>${t('minLeft', minsLeft(e))}</span>` : ''}</div>
        </div>
        <div class="ep-act">${UI.mediaEdit
          ? `<button class="mini-btn" data-act="epMove" data-id="${e.id}" data-v="-1" ${i ? '' : 'disabled'} aria-label="↑">↑</button><button class="mini-btn" data-act="epMove" data-id="${e.id}" data-v="1" ${i < eps.length - 1 ? '' : 'disabled'} aria-label="↓">↓</button><button class="x" data-act="epDel" data-id="${e.id}" aria-label="${t('del')}">×</button>`
          : check(e.watched, 'epWatched', `data-id="${e.id}"`) + dlBtn(m, e) + `<button class="ep-edit ${UI.epEditId === e.id ? 'on' : ''}" data-act="epEdit" data-id="${e.id}" title="${t('editEpisode')}" aria-label="${t('editEpisode')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg></button>`}</div>
      </div>` + (UI.epEditId === e.id ? `<form class="ep-editor" data-form="epSave">
        <input type="hidden" name="id" value="${e.id}">
        <div class="ep-editor-h"><b>✎ ${t('editEpisode')} ${i + 1}</b></div>
        <label class="lab-s">${t('epName')}</label>
        <input class="field full-in" name="title" value="${esc(e.title || '')}" placeholder="${t('episodeN', i + 1)}" maxlength="120">
        <label class="lab-s">${t('epLink')}</label>
        <input class="field full-in" name="url" type="url" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(e.url || '')}" placeholder="https://…" required>
        <div class="ep-editor-btns">
          <button class="btn-ink">✓ ${t('save')}</button>
          <button type="button" class="pill" data-act="epEdit" data-id="">${t('cancel')}</button>
          <button type="button" class="pill danger ep-editor-del" data-act="epDel" data-id="${e.id}">🗑 ${t('delEpisode')}</button>
        </div>
      </form>` : '');
    }).join('');
    return hero + edit + `<div class="eps-h"><h3>${t('episodes')}</h3><span class="muted">${t('nSeen', w)} / ${eps.length}</span>
      ${eps.length && !UI.epForm ? `<button class="pill" data-act="epAddToggle">＋ ${t('addEpisode')}</button>` : ''}</div>`
      + epForm + `<div class="eplist">${list}</div>`;
  }

  // Reproductor: vive fuera de #app para que nada lo interrumpa mientras ves el video
  // ---------- DESCARGAS (ver sin internet) ----------
  // Se guardan en este dispositivo (no se sincronizan). El ayudante (sw.js) las reproduce sin internet.
  const OFFLINE_CACHE = 'pv-offline-v1', OFF_K = 'pv.offline';
  let OFF = (() => { try { return JSON.parse(localStorage.getItem(OFF_K)) || {}; } catch (e) { return {}; } })();
  const saveOff = () => { try { localStorage.setItem(OFF_K, JSON.stringify(OFF)); } catch (e) { /* nada */ } };
  const DL = {}; // descargas en curso: { clave: { p, ac } }
  const dlKeyOf = src => { try { const u = new URL(src.src, location.href); return u.origin + u.pathname; } catch (e) { return src.src; } };
  const fmtBytes = n => n >= 1073741824 ? (n / 1073741824).toFixed(1).replace('.', ',') + ' GB' : Math.round(n / 1048576) + ' MB';
  const tellSw = () => { try { navigator.serviceWorker && navigator.serviceWorker.controller && navigator.serviceWorker.controller.postMessage({ type: 'offline-refresh' }); } catch (e) { /* nada */ } };
  const isDownloaded = h => { const src = videoSource(h && h.url); return !!(src && src.kind === 'video' && OFF[dlKeyOf(src)]); };
  const svgDl = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>';
  const svgOk = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function dlBtn(m, h, big) {
    if (tvMode || !('caches' in window)) return '';
    const src = videoSource(h.url); if (!src || src.kind !== 'video') return '';
    const k = dlKeyOf(src), ep = h === m ? '' : h.id, st = DL[k];
    const lab = txt => big ? `<span class="dl-lab">${txt}</span>` : '';
    if (OFF[k]) return `<button class="dl-btn done ${big ? 'big' : ''}" data-act="dlRemove" data-id="${m.id}" data-ep="${ep}" title="${t('dlDoneTitle')}" aria-label="${t('dlDoneTitle')}">${svgOk}${lab(t('dlDoneShort'))}</button>`;
    if (st) return `<button class="dl-btn busy ${big ? 'big' : ''}" data-act="dlCancel" data-dlk="${esc(k)}" style="--p:${st.p}" title="${t('dlCancel')}" aria-label="${t('dlCancel')}"><span class="dl-ring"></span><span class="dl-pct" data-dlp="${esc(k)}">${Math.round(st.p * 100)}%</span>${lab(t('dlDownloading'))}</button>`;
    return `<button class="dl-btn ${big ? 'big' : ''}" data-act="dlStart" data-id="${m.id}" data-ep="${ep}" title="${t('dlStart')}" aria-label="${t('dlStart')}">${svgDl}${lab(t('dlStart'))}</button>`;
  }
  function paintDl(k) {
    const st = DL[k]; if (!st) return;
    document.querySelectorAll('[data-dlp]').forEach(el => {
      if (el.dataset.dlp !== k) return;
      el.textContent = Math.round(st.p * 100) + '%';
      el.closest('.dl-btn')?.style.setProperty('--p', st.p);
    });
  }
  async function startDownload(m, h) {
    const src = videoSource(h.url);
    if (!src || src.kind !== 'video') { toast(t('dlNo')); return; }
    if (!('caches' in window)) { toast(t('dlUnsupported')); return; }
    const k = dlKeyOf(src); if (DL[k] || OFF[k]) return;
    const name = h === m ? m.title : `${m.title} · ${epLabel(m, h)}`;
    const ac = new AbortController(); DL[k] = { p: 0, ac }; render();
    toast(t('dlKeepOpen'));
    try { navigator.storage && navigator.storage.persist && await navigator.storage.persist(); } catch (e) { /* nada */ }
    let res;
    try { res = await fetch(src.src, { mode: 'cors', credentials: 'omit', cache: 'no-store', signal: ac.signal }); }
    catch (e) { delete DL[k]; render(); if (e.name !== 'AbortError') toast(src.drive ? t('dlErr') : t('dlCors')); return; }
    if (!res.ok || !res.body) { delete DL[k]; render(); toast(t('dlErr') + ' (' + res.status + ')'); return; }
    const total = +res.headers.get('content-length') || 0;
    try {
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
      if (total && est && est.quota && est.usage + total > est.quota * 0.95) { ac.abort(); delete DL[k]; render(); toast(t('dlNoSpace', fmtBytes(total))); return; }
    } catch (e) { /* sin datos de espacio */ }
    const cache = await caches.open(OFFLINE_CACHE);
    const [a, b] = res.body.tee();
    const headers = { 'Content-Type': res.headers.get('content-type') || 'video/mp4' };
    if (total) headers['Content-Length'] = String(total);
    const put = cache.put(src.src, new Response(a, { headers }));
    const reader = b.getReader(); let got = 0, last = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        got += value.length;
        if (total) { DL[k].p = got / total; const n = Date.now(); if (n - last > 300) { last = n; paintDl(k); } }
      }
      await put;
      OFF[k] = { size: got, at: Date.now(), name, mid: m.id }; saveOff(); tellSw();
      delete DL[k]; render(); toast('✓ ' + t('dlDone', name));
    } catch (e) {
      delete DL[k];
      try { await cache.delete(src.src, { ignoreSearch: true }); } catch (e2) { /* nada */ }
      render(); if (e.name !== 'AbortError') toast(t('dlErr'));
    }
  }
  async function removeDownload(m, h) {
    const src = videoSource(h.url); if (!src) return;
    const k = dlKeyOf(src);
    try { const c = await caches.open(OFFLINE_CACHE); await c.delete(src.src, { ignoreSearch: true }); } catch (e) { /* nada */ }
    delete OFF[k]; saveOff(); tellSw(); render();
  }
  // espacio usado por las descargas en este dispositivo
  // ---------- PRECARGA (video más fluido) ----------
  // Mientras ves un episodio, se baja completo en segundo plano a una copia temporal del dispositivo;
  // cuando termina, el reproductor sigue desde esa copia (sin las micro-pausas de internet). Se guardan las 2 últimas.
  const TEMP_CACHE = 'pv-temp-v1', TEMP_K = 'pv.temp';
  let TEMP = (() => { try { return JSON.parse(localStorage.getItem(TEMP_K)) || []; } catch (e) { return []; } })();
  const saveTemp = () => { try { localStorage.setItem(TEMP_K, JSON.stringify(TEMP)); } catch (e) { /* nada */ } };
  async function tempFetch(src, signal) {
    const k = dlKeyOf(src);
    const res = await fetch(src.src, { mode: 'cors', credentials: 'omit', cache: 'no-store', signal });
    if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);
    const c = await caches.open(TEMP_CACHE);
    await c.put(src.src, new Response(res.body, { headers: { 'Content-Type': res.headers.get('content-type') || 'video/mp4' } }));
    TEMP = TEMP.filter(x => x.k !== k); TEMP.push({ k, url: src.src, at: Date.now() });
    while (TEMP.length > 2) { const old = TEMP.shift(); try { await c.delete(old.url, { ignoreSearch: true }); } catch (e) { /* nada */ } }
    saveTemp();
  }
  async function cachedBlob(cacheName, src) {
    const c = await caches.open(cacheName);
    const r = await c.match(src.src, { ignoreSearch: true });
    if (!r) return null;
    const b = await r.blob();
    return b && b.size ? (b.type ? b : new Blob([b], { type: 'video/mp4' })) : null;
  }

  let dlUsage = '';
  async function refreshUsage() {
    const used = Object.values(OFF).reduce((a, x) => a + (x.size || 0), 0);
    let free = '';
    try { const est = await navigator.storage.estimate(); if (est.quota) free = fmtBytes(Math.max(0, est.quota - est.usage)); } catch (e) { /* nada */ }
    const txt = Object.keys(OFF).length ? t('dlStorage', fmtBytes(used), Object.keys(OFF).length) + (free ? ' · ' + t('dlFree', free) : '') : '';
    if (txt !== dlUsage) { dlUsage = txt; const el = document.querySelector('[data-dl-usage]'); if (el) el.textContent = txt; }
  }

  const playerEl = document.getElementById('player');
  let playing = null, lastPosSave = 0;
  // light = guardado rápido mientras ves (se sube a la nube cada 30 s); sin light = guardado normal (pausa, cerrar, salir)
  function savePos(light) {
    const v = playerEl.querySelector('video');
    if (!(v && playing && playing.holder && isFinite(v.duration) && v.currentTime > 1)) return;
    playing.holder.pos = v.currentTime; playing.holder.dur = v.duration;
    if (light === true) {
      S.updatedAt = Date.now(); SYNC.dirty = true; saveSync(); writeLocal();
      if (SYNC.token) { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 30000); }
    } else save();
  }
  // pantalla completa al darle play (en el iPhone el reproductor ya ocupa toda la pantalla)
  // El iPhone no deja poner una página en pantalla completa ni girarla sola: ahí el reproductor ya ocupa
  // toda la pantalla y, si el celular está vertical, se gira 90° por dentro para verse en horizontal (como Netflix).
  const IS_PHONE = /iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent) || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600);
  const CAN_FS = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && !/iPhone|iPod/i.test(navigator.userAgent);
  let wantLand = true; // el usuario puede volver a vertical con el botón de girar
  function applyRotation() {
    const de = document.documentElement;
    de.style.setProperty('--app-w', innerWidth + 'px'); de.style.setProperty('--app-h', innerHeight + 'px');
    const on = IS_PHONE && wantLand && innerHeight > innerWidth && playerEl.classList.contains('open') && !!playerEl.querySelector('.pl.immersive');
    playerEl.classList.toggle('rot', on);
  }
  window.addEventListener('resize', applyRotation);
  window.addEventListener('orientationchange', () => setTimeout(applyRotation, 250));
  const isRot = () => playerEl.classList.contains('rot');
  // posición del dedo/mouse a lo largo de un elemento (si está girado, se mide de arriba hacia abajo)
  const along = (e, r) => isRot() ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
  function goFull() {
    if (!CAN_FS || document.fullscreenElement || document.webkitFullscreenElement) return;
    try {
      const done = () => { try { screen.orientation && screen.orientation.lock && IS_PHONE && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* nada */ } };
      if (playerEl.requestFullscreen) playerEl.requestFullscreen({ navigationUI: 'hide' }).then(done).catch(() => {});
      else if (playerEl.webkitRequestFullscreen) { playerEl.webkitRequestFullscreen(); done(); }
    } catch (e) { /* no permitido: se queda a pantalla de la ventana */ }
  }
  // // Reproductor propio del panel (para .mp4, Dropbox y Google Drive). YouTube y Vimeo usan el suyo dentro del mismo marco.
  const PSET_K = 'pv.player';
  const pset = (() => { try { return JSON.parse(localStorage.getItem(PSET_K)) || {}; } catch (e) { return {}; } })();
  const savePset = () => { try { localStorage.setItem(PSET_K, JSON.stringify(pset)); } catch (e) { /* nada */ } };
  const fmtTime = s => {
    if (!isFinite(s) || s < 0) s = 0; s = Math.floor(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + pad(m) : m) + ':' + pad(x);
  };
  const RATES = [1, 1.25, 1.5, 2, 0.75];
  const svgI = (d, fill = true) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${fill ? 'f' : 's'}">${d}</svg>`;
  const IC = {
    play: svgI('<path d="M8 5.5v13l11-6.5z"/>'),
    pause: svgI('<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/>'),
    rew: svgI('<path d="M12 5a7.5 7.5 0 1 1-7.3 9.2"/><path d="M4.5 4.5v4.8h4.8"/><text x="12.2" y="15.6" text-anchor="middle">10</text>', false),
    fwd: svgI('<path d="M12 5a7.5 7.5 0 1 0 7.3 9.2"/><path d="M19.5 4.5v4.8h-4.8"/><text x="11.8" y="15.6" text-anchor="middle">10</text>', false),
    vol: svgI('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" class="fp"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11"/>', false),
    mute: svgI('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" class="fp"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>', false),
    pip: svgI('<rect x="3" y="5" width="18" height="14" rx="2.5"/><rect x="12" y="11.5" width="7" height="5.5" rx="1.2" class="fp"/>', false),
    fs: svgI('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', false),
    rot: svgI('<rect x="6.5" y="3" width="11" height="18" rx="2.5"/><path d="M3 14a9 9 0 0 0 7 6.8M21 10a9 9 0 0 0-7-6.8"/><path d="M10.5 18.5l-.5 2.3 2.3.7M13.5 5.5l.5-2.3-2.3-.7"/>', false),
    next: svgI('<path d="M5.5 6v12l9-6z"/><path d="M16.5 6h2.2v12h-2.2z"/>'),
    fsx: svgI('<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>', false)
  };

  function openPlayer(mid, eid) {
    const m = S.media.find(x => x.id === mid); if (!m) return;
    const eps = m.episodes || [];
    let ep = eid ? eps.find(e => e.id === eid) : null;
    if (m.kind === 'series' && !ep) ep = nextEp(m);
    const url = ep ? ep.url : m.url, src = videoSource(url);
    if (!src) { toast(t('noLink')); return; }
    if (playing) { savePos(); stopTimers(); }
    const holder = ep || m, idx = ep ? eps.indexOf(ep) : -1, next = ep ? eps.slice(idx + 1).find(e => safeUrl(e.url)) : null;
    playing = { mid, holder, timers: {}, nextId: next ? next.id : null };
    if (m.status === 'todo') m.status = 'watching';
    m.touched = Date.now(); save();
    const title = ep ? `${m.title} · ${ep.title || t('episodeN', idx + 1)}` : m.title;
    const nextTitle = next ? (next.title || t('episodeN', eps.indexOf(next) + 1)) : '';
    const stage = src.kind === 'none'
      ? `<div class="pl-stage"><div class="pl-msg"><div style="font-size:40px">🚫</div><b>${t('mpdTitle')}</b><p>${t('mpdHint')}</p></div></div>`
      : src.kind === 'video' ? vpShell(next, nextTitle)
      : `<div class="pl-stage">${iframeFor(src.src)}</div>`;
    playerEl.innerHTML = `<div class="pl-back" data-pl="close"></div><div class="pl ${src.kind === 'video' ? 'immersive' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="pl-top"><button class="circ" data-pl="close" aria-label="×">✕</button>
        <div class="pl-head"><div class="pl-title">${esc(title)}</div><div class="pl-note">${src.noKey ? t('driveNoKey') : src.unknown ? t('unknownHint') : ''}</div></div>
        ${next ? `<button class="pill pl-next" data-pl="next" data-ep="${next.id}">${t('nextEp')} ▶</button>` : ''}
        <a class="pill" href="${esc(url)}" target="_blank" rel="noopener noreferrer">↗ <span class="hide-m">${t('openNew')}</span></a></div>
      ${stage}</div>`;
    playerEl.classList.add('open'); document.body.classList.add('no-scroll');
    goFull(); applyRotation();
    if (src.kind === 'video') initVideo(src, holder, m, ep, next, title);
    else playerEl.querySelector('[data-pl=close]')?.focus({ preventScroll: true });
  }
  const iframeFor = s => `<iframe src="${esc(s)}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;

  function vpShell(next, nextTitle) {
    const pipOk = (document.pictureInPictureEnabled || 'webkitSupportsPresentationMode' in HTMLVideoElement.prototype);
    return `<div class="pl-stage vp vp-show vp-paused vp-loading">
      <video playsinline webkit-playsinline preload="auto"></video>
      <div class="vp-shade"></div>
      <div class="vp-spin" aria-hidden="true"></div>
      <div class="vp-resume" hidden><span></span><button class="pill" data-vp="restart">⟲ ${t('fromStart')}</button></div>
      <div class="vp-ripple vp-rl"><span>«  10 s</span></div><div class="vp-ripple vp-rr"><span>10 s  »</span></div>
      <button class="vp-center" data-vp="toggle" aria-label="${t('play')}">${IC.play}</button>
      ${next ? `<div class="vp-next" hidden><div class="muted sm">${t('upNext')}</div><b>${esc(nextTitle)}</b>
        <div class="vp-count"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/></svg><span>5</span></div>
        <div class="frow"><button class="btn-ink" data-pl="next" data-ep="${next.id}">▶ ${t('playNow')}</button><button class="pill" data-vp="cancelNext">${t('cancel')}</button></div></div>` : ''}
      <div class="vp-ctrl">
        <div class="vp-bar" data-vp="bar"><div class="vp-track"><i class="vp-buf"></i><i class="vp-played"></i></div><span class="vp-thumb"></span><span class="vp-tip">0:00</span></div>
        <div class="vp-row">
          <button class="vp-b vp-main" data-vp="toggle" aria-label="${t('play')}">${IC.play}</button>
          <button class="vp-b" data-vp="rew" aria-label="−10 s">${IC.rew}</button>
          <button class="vp-b" data-vp="fwd" aria-label="+10 s">${IC.fwd}</button>
          ${next ? `<button class="vp-b vp-nextb" data-pl="next" data-ep="${next.id}" title="${t('nextEp')}: ${esc(nextTitle)}" aria-label="${t('nextEp')}">${IC.next}<span class="vp-nextl">${t('nextShort')}</span></button>` : ''}
          <span class="vp-time">0:00 / 0:00</span>
          <span class="vp-sp"></span>
          <button class="vp-b vp-rate" data-vp="rate" aria-label="${t('speed')}">1×</button>
          <span class="vp-volw"><button class="vp-b" data-vp="mute" aria-label="${t('volume')}">${IC.vol}</button><input class="vp-vol" type="range" min="0" max="1" step="0.05" aria-label="${t('volume')}"></span>
          ${pipOk ? `<button class="vp-b" data-vp="pip" aria-label="PiP">${IC.pip}</button>` : ''}
          <button class="vp-b" data-vp="fs" aria-label="${CAN_FS ? t('fullscreen') : t('rotate')}">${CAN_FS ? IC.fs : IC.rot}</button>
        </div>
      </div>
    </div>`;
  }

  function stopTimers() {
    if (!playing) return;
    if (playing.bgAc) { try { playing.bgAc.abort(); } catch (e) { /* nada */ } }
    Object.values(playing.timers).forEach(x => { clearTimeout(x); clearInterval(x); });
    playing.timers = {};
  }

  function initVideo(src, holder, m, ep, next, title) {
    const st = playerEl.querySelector('.vp'), v = st.querySelector('video');
    const $ = s => st.querySelector(s);
    const played = $('.vp-played'), buf = $('.vp-buf'), thumb = $('.vp-thumb'), tip = $('.vp-tip'), time = $('.vp-time');
    const main = $('.vp-main'), center = $('.vp-center'), vol = $('.vp-vol'), rateB = $('.vp-rate');
    const touch = matchMedia('(hover: none)').matches;
    let seeking = false, triedFallback = false, started = false, retries = 0, retrying = false, triedAlt = false, overUI = false;

    v.volume = pset.vol ?? 1; v.muted = !!pset.muted; vol.value = v.muted ? 0 : v.volume;
    v.playbackRate = pset.rate || 1; rateB.textContent = (pset.rate || 1) + '×';
    // si el episodio está descargado, se lee el archivo guardado en el dispositivo (funciona sin internet, también en iPhone)
    const localKey = dlKeyOf(src);
    const inTemp = !OFF[localKey] && TEMP.some(x => x.k === localKey);
    const canPreload = !tvMode && 'caches' in window && !src.drive && !OFF[localKey] && !inTemp;
    if ((OFF[localKey] || inTemp) && 'caches' in window) {
      playing.local = true;
      cachedBlob(OFF[localKey] ? OFFLINE_CACHE : TEMP_CACHE, src).then(b => {
        if (!playing || !v.isConnected) return;
        if (b) { playing.blobUrl = URL.createObjectURL(b); v.src = playing.blobUrl; }
        else {
          playing.local = false; v.src = src.src;
          if (OFF[localKey]) { delete OFF[localKey]; saveOff(); } else { TEMP = TEMP.filter(x => x.k !== localKey); saveTemp(); }
        }
        tryPlay();
      }).catch(() => { playing.local = false; v.src = src.src; tryPlay(); });
    } else v.src = src.src;
    const tryPlay = () => { const p = v.play(); if (p && p.catch) p.catch(() => { st.classList.add('vp-paused'); showCtrl(); }); };
    if (!playing.local) tryPlay();
    // cuando la copia temporal está lista, seguir desde ella en el mismo segundo
    const swapToLocal = async () => {
      if (!playing || playing.local || !v.isConnected) return;
      let b = null; try { b = await cachedBlob(TEMP_CACHE, src); } catch (e) { /* nada */ }
      if (!b || !playing || playing.local || !v.isConnected) return;
      const t0 = v.currentTime, wasPlaying = !v.paused, rate = v.playbackRate;
      playing.local = true; playing.blobUrl = URL.createObjectURL(b);
      holder.pos = t0; retrying = true; // el manejador de "metadatos" vuelve a este segundo sin mostrar el aviso
      v.addEventListener('loadedmetadata', () => { v.playbackRate = rate; if (!wasPlaying) v.pause(); }, { once: true });
      v.src = playing.blobUrl;
    };
    // empieza a precargar tras 20 s viendo (así no gasta datos si solo lo abriste un momento)
    const startPreload = () => {
      if (!canPreload || !playing || playing.bgAc || playing.local) return;
      playing.bgAc = new AbortController();
      tempFetch(src, playing.bgAc.signal).then(swapToLocal).catch(() => { /* sin precarga: sigue por internet */ });
    };

    const showCtrl = () => {
      st.classList.add('vp-show');
      clearTimeout(playing && playing.timers.hide);
      if (playing && !v.paused) playing.timers.hide = setTimeout(() => { if (!seeking && !v.paused && !overUI) st.classList.remove('vp-show'); }, 3500);
    };
    const setIcons = () => {
      const ic = v.paused ? IC.play : IC.pause;
      main.innerHTML = ic; center.innerHTML = ic;
      st.classList.toggle('vp-paused', v.paused);
      $('[data-vp=mute]').innerHTML = v.muted || v.volume === 0 ? IC.mute : IC.vol;
    };
    const paint = () => {
      const d = v.duration, c = v.currentTime;
      const p = d ? c / d : 0;
      played.style.width = (p * 100) + '%'; thumb.style.left = (p * 100) + '%';
      time.textContent = fmtTime(c) + ' / ' + fmtTime(d);
      if (v.buffered.length && d) buf.style.width = (v.buffered.end(v.buffered.length - 1) / d * 100) + '%';
    };
    const toggle = () => { if (v.paused) tryPlay(); else v.pause(); };
    const seekBy = (s, side) => {
      v.currentTime = Math.max(0, Math.min((v.duration || 0) - 0.2, v.currentTime + s)); paint();
      if (side) { const r = $(side === 'l' ? '.vp-rl' : '.vp-rr'); r.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); }
    };
    const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const toggleFs = () => {
      // iPhone: no hay pantalla completa para páginas; el botón cambia entre horizontal y vertical
      if (!CAN_FS) { wantLand = !(isRot() || (wantLand && innerHeight > innerWidth)); applyRotation(); showCtrl(); return; }
      if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else goFull();
    };
    playing.api = { toggle, seekBy, toggleFs, v, showCtrl, vol: d => { v.muted = false; v.volume = Math.max(0, Math.min(1, v.volume + d)); }, mute: () => { v.muted = !v.muted; } };

    // eventos del video
    v.addEventListener('loadedmetadata', () => {
      if (holder.pos && holder.pos < v.duration - 10 && retrying) { v.currentTime = holder.pos; retrying = false; tryPlay(); }
      else if (holder.pos && holder.pos < v.duration - 10) {
        v.currentTime = holder.pos;
        const box = $('.vp-resume'); box.querySelector('span').textContent = t('resumingAt', fmtTime(holder.pos)); box.hidden = false;
        playing.timers.resume = setTimeout(() => { box.hidden = true; }, 6000);
      }
      paint();
      if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'Panel de Vida' });
    });
    v.addEventListener('timeupdate', () => {
      if (!seeking) paint();
      const n = Date.now(); if (n - lastPosSave > 10000) { lastPosSave = n; (window.requestIdleCallback || setTimeout)(() => savePos(true), { timeout: 2000 }); }
    });
    v.addEventListener('progress', paint);
    v.addEventListener('play', () => { setIcons(); showCtrl(); });
    v.addEventListener('pause', () => { setIcons(); showCtrl(); savePos(); });
    v.addEventListener('waiting', () => {
      st.classList.add('vp-loading');
      clearTimeout(playing.timers.stall);
      playing.timers.stall = setTimeout(() => { if (started && !v.paused && v.readyState < 3) reconnect(); }, 20000);
    });
    v.addEventListener('playing', () => {
      started = true; retries = 0; clearTimeout(playing.timers.stall);
      if (canPreload && !playing.bgAc && !playing.timers.preload) playing.timers.preload = setTimeout(startPreload, 20000);
    });
    // reconectar sin perder el minuto (Google a veces corta la conexión en videos largos)
    const reconnect = () => {
      if (!playing) return;
      if (isFinite(v.currentTime) && v.currentTime > 1) holder.pos = v.currentTime;
      retries++; retrying = true;
      st.classList.add('vp-loading');
      const n = playerEl.querySelector('.pl-note'); if (n) n.textContent = t('reconnecting');
      playing.timers.retry = setTimeout(() => { if (!playing) return; v.src = src.src + (src.src.includes('?') ? '&' : '?') + 'r=' + Date.now(); v.load(); }, 1200 * retries);
    };
    ['playing', 'canplay', 'seeked'].forEach(ev => v.addEventListener(ev, () => st.classList.remove('vp-loading')));
    v.addEventListener('volumechange', () => { pset.vol = v.volume; pset.muted = v.muted; savePset(); vol.value = v.muted ? 0 : v.volume; setIcons(); });
    v.addEventListener('ended', () => {
      holder.pos = 0; if (ep) ep.watched = true; updateStatus(m, !ep); save();
      st.classList.add('vp-show');
      if (!next) { toast('🎉 ' + t('finished')); return; }
      const box = $('.vp-next'); box.hidden = false; st.classList.add('vp-has-next');
      let n = 5; const lab = box.querySelector('.vp-count span');
      playing.timers.next = setInterval(() => {
        n--; lab.textContent = n;
        if (n <= 0) { clearInterval(playing.timers.next); openPlayer(m.id, next.id); }
      }, 1000);
    });
    v.addEventListener('error', () => {
      // Google Drive: si no deja reproducir el archivo directo (videos grandes), se usa su visor
      if (playing && playing.local) { st.classList.remove('vp-loading'); const n = playerEl.querySelector('.pl-note'); if (n) n.textContent = t('dlPlayErr'); return; }
      if (started && retries < 4) { reconnect(); return; }
      if (!started && src.alt && !triedAlt) { triedAlt = true; src.src = src.alt; v.src = src.alt; v.load(); tryPlay(); return; }
      if (src.fallback && !triedFallback) {
        triedFallback = true; savePos();
        const code = v.error ? v.error.code : 0, emsg = v.error && v.error.message ? v.error.message : '';
        playerEl.querySelector('.pl')?.classList.remove('immersive');
        st.outerHTML = `<div class="pl-stage">${iframeFor(src.fallback)}</div>`;
        const n = playerEl.querySelector('.pl-note');
        if (n) {
          n.innerHTML = `${esc(t('driveKeyErr'))} <button class="pill pl-retry" data-pl="retry">↻ ${esc(t('retryPanel'))}</button>`;
          driveReason(src.driveId).then(r => { if (n.isConnected) n.querySelector('.pl-why')?.remove(), n.insertAdjacentHTML('beforeend', `<div class="pl-why">${esc(r || t('driveWhyTv', code))}</div><div class="pl-tech">${esc(t('techDetails'))}: video ${code} ${esc(emsg)} · ${esc(probeInfo)} · sw: ${navigator.serviceWorker && navigator.serviceWorker.controller ? 'on' : 'off'}</div>`); });
        }
        return;
      }
      st.classList.remove('vp-loading');
      const n = playerEl.querySelector('.pl-note'); if (n) n.textContent = t('videoErr');
    });

    // botones
    st.addEventListener('click', e => {
      const b = e.target.closest('[data-vp]');
      if (b) {
        e.stopPropagation();
        const a = b.dataset.vp;
        if (a === 'toggle') toggle();
        else if (a === 'rew') seekBy(-10, 'l');
        else if (a === 'fwd') seekBy(10, 'r');
        else if (a === 'mute') { v.muted = !v.muted; if (!v.muted && v.volume === 0) v.volume = 0.6; }
        else if (a === 'fs') toggleFs();
        else if (a === 'pip') {
          if (document.pictureInPictureElement) document.exitPictureInPicture();
          else if (v.requestPictureInPicture) v.requestPictureInPicture().catch(() => {});
          else if (v.webkitSetPresentationMode) v.webkitSetPresentationMode('picture-in-picture');
        } else if (a === 'rate') {
          const r = RATES[(RATES.indexOf(v.playbackRate) + 1) % RATES.length] || 1;
          v.playbackRate = r; pset.rate = r; savePset(); b.textContent = r + '×';
          b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
        } else if (a === 'restart') { v.currentTime = 0; $('.vp-resume').hidden = true; tryPlay(); } else if (a === 'cancelNext') { clearInterval(playing.timers.next); $('.vp-next').hidden = true; st.classList.remove('vp-has-next'); }
        if (a !== 'bar') showCtrl();
        return;
      }
      if (e.target.closest('.vp-ctrl, .vp-next')) return;
      // toque en el video
      if (touch) {
        const r = st.getBoundingClientRect(), x = along(e, r);
        const now = Date.now(), last = playing.lastTap || 0;
        playing.lastTap = now;
        if (now - last < 300 && (x < 0.35 || x > 0.65)) { clearTimeout(playing.timers.tap); seekBy(x < 0.5 ? -10 : 10, x < 0.5 ? 'l' : 'r'); showCtrl(); return; }
        clearTimeout(playing.timers.tap);
        playing.timers.tap = setTimeout(() => { if (st.classList.contains('vp-show') && !v.paused) st.classList.remove('vp-show'); else showCtrl(); }, 260);
      } else toggle();
    });
    st.addEventListener('dblclick', e => { if (!touch && !e.target.closest('.vp-ctrl, .vp-next')) toggleFs(); });
    // el mouse se mueve por todo el reproductor (barra de arriba incluida): mostrar controles
    const plBox = playerEl.querySelector('.pl');
    plBox.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') showCtrl(); });
    plBox.addEventListener('mouseleave', () => { overUI = false; if (!v.paused && !seeking) st.classList.remove('vp-show'); });
    playerEl.querySelectorAll('.pl-top, .vp-ctrl').forEach(el => {
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { overUI = true; showCtrl(); } });
      el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { overUI = false; showCtrl(); } });
      el.addEventListener('touchstart', () => showCtrl(), { passive: true });
    });
    vol.addEventListener('input', () => { v.volume = +vol.value; v.muted = +vol.value === 0; });
    document.addEventListener('fullscreenchange', () => { const b = st.querySelector('[data-vp=fs]'); if (b) b.innerHTML = fsOn() ? IC.fsx : IC.fs; });

    // barra de progreso (arrastrable con el dedo o el mouse)
    const bar = $('.vp-bar');
    const ratio = e => { const r = bar.getBoundingClientRect(); return Math.max(0, Math.min(1, along(e, r))); };
    const preview = p => { played.style.width = p * 100 + '%'; thumb.style.left = p * 100 + '%'; tip.style.left = p * 100 + '%'; tip.textContent = fmtTime(p * (v.duration || 0)); };
    bar.addEventListener('pointerdown', e => {
      seeking = true; bar.setPointerCapture(e.pointerId); st.classList.add('vp-seeking'); preview(ratio(e)); showCtrl();
    });
    bar.addEventListener('pointermove', e => {
      if (seeking) preview(ratio(e));
      else if (e.pointerType === 'mouse') { const p = ratio(e); tip.style.left = p * 100 + '%'; tip.textContent = fmtTime(p * (v.duration || 0)); }
    });
    const endSeek = e => {
      if (!seeking) return; seeking = false; st.classList.remove('vp-seeking');
      if (v.duration) v.currentTime = ratio(e) * v.duration;
      showCtrl();
    };
    bar.addEventListener('pointerup', endSeek);
    bar.addEventListener('pointercancel', () => { seeking = false; st.classList.remove('vp-seeking'); paint(); });
    setIcons();
    st.setAttribute('tabindex', '-1'); st.focus({ preventScroll: true });
  }

  // pregunta a Google por qué no deja reproducir el archivo, para mostrarlo en pantalla
  let probeInfo = '';
  async function driveReason(id) {
    probeInfo = '';
    if (!id || !S.driveKey) return '';
    // 1) pregunta simple a la API de Drive (sin encabezados especiales)
    let r;
    try { r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=name&key=${encodeURIComponent(S.driveKey)}`, { cache: 'no-store' }); }
    catch (e) {
      // 2) ¿el TV llega a los servidores de Google?
      try { await fetch('https://www.googleapis.com/discovery/v1/apis?fields=kind', { cache: 'no-store' }); return t('whyBlockedKey'); }
      catch (e2) { return t('whyNoGoogle'); }
    }
    if (r.ok) {
      // la clave sirve; ahora probar la descarga del video en sí (Google a veces la bloquea aparte)
      try { r = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${encodeURIComponent(S.driveKey)}`, { cache: 'no-store', headers: { Range: 'bytes=0-1' } }); }
      catch (e) { probeInfo = 'media: ' + (e.message || e.name); return ''; }
      probeInfo = 'media: ' + r.status + ' ' + (r.headers.get('content-type') || '?') + ' ' + (r.headers.get('content-range') || '');
      if (r.ok || r.status === 206) {
        try { await r.body?.cancel(); } catch (e) { /* nada */ }
        // la descarga completa (la que hace el reproductor) puede estar limitada aunque un pedacito sí llegue
        try {
          const ac = new AbortController(), full = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${encodeURIComponent(S.driveKey)}`, { cache: 'no-store', signal: ac.signal });
          const ct = full.headers.get('content-type') || '';
          probeInfo += ' · full: ' + full.status + ' ' + ct;
          if (!full.ok || !/video|octet/i.test(ct)) { const txt = (await full.text()).slice(0, 3000); if (/quota/i.test(txt)) return t('whyQuota'); return t('whyOther', full.status + ' ' + ct); }
          ac.abort();
        } catch (e) { /* cortado a propósito */ }
        return '';
      }
    }
    const j = await r.json().catch(() => ({}));
    const txt = JSON.stringify(j);
    const raw = (j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || '';
    if (/abusive/i.test(txt)) return t('whyAbuse');
    if (/referer|referrer/i.test(txt)) return t('whyReferer');
    if (/quota/i.test(txt)) return t('whyQuota');
    if (/rateLimit/i.test(txt)) return t('whyRate');
    if (r.status === 404) return t('driveErrShare');
    if (/API_KEY_INVALID|not valid/i.test(txt)) return t('driveErrKey');
    return t('whyOther', (raw ? raw + ': ' : '') + ((j.error && j.error.message) || 'HTTP ' + r.status));
  }

  function closePlayer() {
    if (!playerEl.classList.contains('open')) return;
    savePos(); stopTimers();
    if (playing && playing.blobUrl) { const u = playing.blobUrl; setTimeout(() => URL.revokeObjectURL(u), 1000); }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
    const v = playerEl.querySelector('video'); if (v) v.pause();
    playing = null;
    playerEl.classList.remove('open', 'rot'); document.body.classList.remove('no-scroll'); wantLand = true;
    try { screen.orientation && screen.orientation.unlock && screen.orientation.unlock(); } catch (e) { /* nada */ }
    setTimeout(() => { if (!playerEl.classList.contains('open')) playerEl.innerHTML = ''; }, 350);
    render();
  }
  playerEl.addEventListener('click', e => {
    const b = e.target.closest('[data-pl]'); if (!b) return;
    if (b.dataset.pl === 'close') closePlayer();
    else if (b.dataset.pl === 'next' && playing) openPlayer(playing.mid, b.dataset.ep);
    else if (b.dataset.pl === 'retry' && playing) { const h = playing.holder, m = S.media.find(x => x.id === playing.mid); openPlayer(playing.mid, m && m.kind === 'series' ? h.id : undefined); }
  });
  // atajos de teclado mientras ves un video
  document.addEventListener('keydown', e => {
    if (!playerEl.classList.contains('open') || !playing || !playing.api || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    const A = playing.api, k = e.key.toLowerCase();
    if (k === 'enter' && e.target.closest && e.target.closest('button, a')) return;
    if ((k === 'n' || k === 'mediatracknext') && playing.nextId) { e.preventDefault(); openPlayer(playing.mid, playing.nextId); return; }
    const map = { ' ': A.toggle, k: A.toggle, enter: A.toggle, mediaplaypause: A.toggle, mediaplay: A.toggle, mediapause: A.toggle,
      mediafastforward: () => A.seekBy(10, 'r'), mediarewind: () => A.seekBy(-10, 'l'), arrowleft: () => A.seekBy(-5, 'l'), arrowright: () => A.seekBy(5, 'r'), j: () => A.seekBy(-10, 'l'), l: () => A.seekBy(10, 'r'),
      f: A.toggleFs, m: A.mute, arrowup: () => A.vol(0.1), arrowdown: () => A.vol(-0.1) };
    if (map[k]) { e.preventDefault(); map[k](); A.showCtrl(); }
  });

  // ---------- render ----------
  const VIEWS = { today: vToday, uni: vUni, calendar: vCalendar, notebook: vNotebook, money: vMoney, media: vMedia };
  const app = document.getElementById('app');
  let lastTab = null, enterDir = 0, popSel = null, newId = null, prevPct = null, slide = null;
  function render(opts = {}) {
    // 1) recordar los valores que se están mostrando, para animar desde ahí
    const prev = {};
    app.querySelectorAll('[data-k]').forEach(el => { prev[el.dataset.k] = parseFloat(el.dataset.to); });
    const indPrev = app.querySelector('.tab-ind')?.getAttribute('style') || '';
    const entering = lastTab !== UI.tab || opts.enter;
    const fa = document.activeElement, fd = fa && app.contains(fa) && fa.dataset && fa.dataset.act && (tvMode || fa.matches(':focus-visible')) ? fa.dataset : null;
    const fsel = fd ? `[data-act="${fd.act}"]` + (fd.id ? `[data-id="${fd.id}"]` : '') + (fd.v ? `[data-v="${fd.v}"]` : '') + (fd.list ? `[data-list="${fd.list}"]` : '') : null;

    document.documentElement.setAttribute('data-theme', S.settings.theme);
    document.documentElement.lang = S.settings.lang;
    document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', S.settings.theme === 'dark' ? '#111112' : '#ebe9e5'));
    document.title = (S.settings.lang === 'en' ? 'Life Dashboard' : 'Panel de Vida') + ' · ' + t('tab_' + UI.tab);
    app.innerHTML = header() + `<main class="${entering && !REDUCED.matches ? 'enter ' + (enterDir > 0 ? 'from-r' : enterDir < 0 ? 'from-l' : '') : ''}">${(VIEWS[UI.tab] || vToday)()}</main>` + (UI.modal === 'sync' ? syncModal() : '') + (UI.modal === 'drive' ? driveModal() : '');

    // 2) entrada escalonada de las tarjetas al cambiar de pestaña
    if (entering) {
      app.querySelectorAll('main .card, main .day, main .week-col, main .mrow, main .ep, main .mfeat, main .mhero').forEach((el, i) => { el.style.animationDelay = Math.min(i * 40, 480) + 'ms'; });
    }
    if (slide && !REDUCED.matches) app.querySelectorAll('[data-swipe]').forEach(z => z.classList.add(slide));
    moveIndicator(indPrev);
    if (fsel) { const el = app.querySelector(fsel); if (el) el.focus({ preventScroll: true }); }
    animateValues(prev, entering);

    // 3) rebote del botón tocado + chispas al marcar
    if (popSel) {
      const el = app.querySelector(popSel);
      if (el) {
        el.classList.add('pop');
        if (el.classList.contains('check') && el.classList.contains('on')) burst(el);
      }
    }
    if (newId) {
      const el = app.querySelector(`[data-id="${newId}"]`);
      const row = el && el.closest('.row, .tt-item, .wtask');
      if (row) row.classList.add('row-in');
    }
    // 4) confeti al llegar al 100 % del día
    if (UI.tab === 'today') {
      const p = dayStats(UI.date).pct;
      if (prevPct !== null && prevPct < 1 && p === 1 && !entering) confetti();
      prevPct = p;
    } else prevPct = null;
    lastTab = UI.tab; enterDir = 0; popSel = null; newId = null; slide = null;
  }
  const commit = (o) => { save(); render(o); };

  function driveModal() {
    const on = !!S.driveKey;
    const step = (n, txt, link, label) => `<li>${txt}${link ? ` <a class="pill" href="${link}" target="_blank" rel="noopener">${label} ↗</a>` : ''}</li>`;
    return `<div class="modal-back" data-act="closeModal"></div>
    <div class="modal" role="dialog" aria-modal="true" aria-label="${t('driveTitle')}">
      <div class="card-h"><h3>🎬 ${t('driveTitle')}</h3><span class="end"><button class="circ" data-act="closeModal" aria-label="×">×</button></span></div>
      <div class="sync-status ${on ? 'ok' : ''}"><i class="sync-dot"></i><span data-drive-status>${on ? t('driveOnInfo') : t('driveOffInfo')}</span></div>
      <p class="muted">${t('driveIntro')}</p>
      ${on ? '' : `<ol class="steps">
        ${step(1, t('driveS1'), 'https://console.cloud.google.com/projectcreate', t('driveS1b'))}
        ${step(2, t('driveS2'), 'https://console.cloud.google.com/apis/library/drive.googleapis.com', t('driveS2b'))}
        ${step(3, t('driveS3'), 'https://console.cloud.google.com/apis/credentials', t('driveS3b'))}
        <li>${t('driveS4')} <code>https://cousin30.github.io/*</code></li>
        <li>${t('driveS5')}</li></ol>`}
      <form class="add" data-form="driveKey"><input class="grow" type="password" name="key" placeholder="AIza…" autocomplete="off" autocapitalize="off" spellcheck="false" ${on ? '' : 'required'}><button class="btn-ink">${on ? t('driveChange') : t('driveSave')}</button></form>
      ${on ? `<div class="frow mt"><button class="pill" data-act="driveTest">▶ ${t('driveTest')}</button><button class="pill danger" data-act="driveRemove">${t('driveRemove')}</button></div>` : ''}
      <p class="hint">${t('driveSafe')}</p>
    </div>`;
  }
  // prueba la clave con un video de Drive de tu lista
  async function testDriveKey(key) {
    const ids = [];
    S.media.forEach(m => [m.url, ...(m.episodes || []).map(e => e.url)].forEach(u => { const x = (u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:.*&)?id=)([\w-]{20,})/); if (x) ids.push(x[1]); }));
    if (!ids.length) return { ok: true, msg: t('driveSavedNoVideo') };
    try {
      const r = await fetch(`https://www.googleapis.com/drive/v3/files/${ids[0]}?fields=name&supportsAllDrives=true&key=${encodeURIComponent(key)}`);
      const j = await r.json().catch(() => ({}));
      if (r.ok) return { ok: true, msg: t('driveWorks', j.name || '') };
      const reason = JSON.stringify(j);
      if (/API_KEY_INVALID|API key not valid/i.test(reason)) return { ok: false, msg: t('driveErrKey') };
      if (/accessNotConfigured|SERVICE_DISABLED|has not been used|is disabled/i.test(reason)) return { ok: false, msg: t('driveErrApi') };
      if (/REFERRER|referer/i.test(reason)) return { ok: false, msg: t('driveErrRef') };
      if (r.status === 404) return { ok: false, msg: t('driveErrShare') };
      return { ok: false, msg: t('driveErrOther', r.status) };
    } catch (e) { return { ok: false, msg: t('syncOffline') }; }
  }

  function syncModal() {
    const on = !!SYNC.token;
    return `<div class="modal-back" data-act="closeModal"></div>
    <div class="modal" role="dialog" aria-modal="true" aria-label="${t('syncTitle')}">
      <div class="card-h"><h3>☁️ ${t('syncTitle')}</h3><span class="end"><button class="circ" data-act="closeModal" aria-label="×">×</button></span></div>
      <div class="sync-status ${syncState}"><i class="sync-dot"></i><span data-sync-status>${esc(syncStatusText())}</span></div>
      ${on ? `<p class="muted">${t('syncOnInfo')}</p>
        <div class="frow"><button class="btn-ink" data-act="syncNow">${t('syncNowBtn')}</button><button class="pill" data-act="disconnect">${t('syncDisconnect')}</button></div>`
      : `<p class="muted">${t('syncIntro')}</p>
        <ol class="steps">
          <li>${t('syncStep1')} <a class="pill" href="https://github.com/settings/tokens/new?scopes=gist&description=Panel%20de%20Vida" target="_blank" rel="noopener">${t('syncStep1Btn')} ↗</a></li>
          <li>${t('syncStep2')}</li>
          <li>${t('syncStep3')}</li>
        </ol>
        <form class="add" data-form="connect"><input class="grow tok-in" type="password" name="token" placeholder="ghp_…" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" required><button type="button" class="pill" data-act="showTok">👁 ${t('showKey')}</button><button class="btn-ink">${t('syncConnect')}</button></form>
        <p class="hint">${t('syncStep4')}</p>`}
      <div class="sub-h" style="margin-top:22px"><span>🎬 ${t('driveTitle')}</span></div>
      <div class="frow"><button class="pill" data-act="openDrive">${S.driveKey ? '✓ ' + t('driveOn') : t('driveSetup')}</button></div>
      <div class="sub-h" style="margin-top:22px"><span>${t('backup')}</span></div>
      <div class="frow"><button class="pill" data-act="export">⤓ ${t('export')}</button><button class="pill" data-act="import">⤒ ${t('import')}</button></div>
    </div>`;
  }

  function moveIndicator(prevStyle) {
    const nav = app.querySelector('.tabs'), ind = app.querySelector('.tab-ind'), on = app.querySelector('.tab.on');
    if (!nav || !ind || !on) return;
    const place = () => `transform:translate(${on.offsetLeft}px,${on.offsetTop}px);width:${on.offsetWidth}px;height:${on.offsetHeight}px`;
    if (prevStyle && !REDUCED.matches) {
      ind.style.cssText = prevStyle + ';transition:none';
      ind.getBoundingClientRect();
      ind.style.cssText = place();
    } else ind.style.cssText = place() + ';transition:none';
  }
  // si cambia el tamaño de la ventana o terminan de cargar las letras, recolocar el indicador sin animación
  const replaceInd = () => moveIndicator('');
  window.addEventListener('resize', replaceInd);
  document.fonts && document.fonts.ready.then(replaceInd);

  const ease = x => 1 - Math.pow(1 - x, 3);
  function animateValues(prev, entering) {
    const els = [...app.querySelectorAll('[data-k]')];
    const apply = (el, v) => {
      const k = el.dataset.kind;
      if (k === 'w') el.style.width = v + '%';
      else if (k === 'ring') el.style.strokeDashoffset = v;
      else if (k === 'money') el.textContent = money(v);
      else el.textContent = Math.round(v) + '%';
    };
    const jobs = [];
    els.forEach(el => {
      const to = parseFloat(el.dataset.to);
      const zero = el.dataset.zero !== undefined ? parseFloat(el.dataset.zero) : 0;
      let from = el.dataset.k in prev ? prev[el.dataset.k] : (entering ? zero : to);
      if (entering && !(el.dataset.k in prev)) from = zero;
      if (from === to || REDUCED.matches) return apply(el, to);
      if (el.dataset.kind === 'ring') el.classList.remove('zero');
      apply(el, from);
      jobs.push({ el, from, to });
    });
    if (!jobs.length) return;
    const t0 = performance.now(), dur = entering ? 900 : 600;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = ease(p);
      jobs.forEach(j => {
        if (!j.el.isConnected) return;
        apply(j.el, j.from + (j.to - j.from) * e);
        if (p === 1 && j.el.dataset.kind === 'ring' && j.to === parseFloat(j.el.dataset.zero)) j.el.classList.add('zero');
      });
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // chispas pequeñas que salen de un check
  function burst(el) {
    if (REDUCED.matches) return;
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const colors = ['#5fb878', '#ef8a3d', '#e98fa6', '#4b8fd8', '#e5b23f'];
    for (let i = 0; i < 8; i++) {
      const s = document.createElement('i');
      s.className = 'spark';
      const a = (Math.PI * 2 * i) / 8, d = 18 + Math.random() * 10;
      s.style.cssText = `left:${cx}px;top:${cy}px;background:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 600);
    }
  }
  function confetti() {
    if (REDUCED.matches) return;
    const colors = ['#5fb878', '#ef8a3d', '#e98fa6', '#4b8fd8', '#e5b23f', '#8c6ad6'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.cssText = `left:${Math.random() * 100}vw;background:${colors[i % colors.length]};--rx:${(Math.random() - .5) * 200}px;--rot:${Math.random() * 720}deg;animation-delay:${Math.random() * .4}s;animation-duration:${1.6 + Math.random()}s`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 3200);
    }
    toast(S.settings.lang === 'en' ? 'Day complete! 🎉' : '¡Día completo! 🎉');
  }

  function toastAction(msg, label, fn) {
    document.querySelectorAll('.toast').forEach(x => x.remove());
    const el = document.createElement('div');
    el.className = 'toast toast-act'; el.innerHTML = `<span>${esc(msg)}</span><button>${esc(label)}</button>`;
    el.querySelector('button').onclick = () => { el.remove(); fn(); };
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 6000);
  }
  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast'; el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  // listas que se pueden borrar
  const LISTS = {
    schedule: () => S.schedule, trackers: () => S.trackers, habits: () => S.habits, reminders: () => S.reminders,
    tasks: () => S.tasks, events: () => S.events, classes: () => S.classes, subjects: () => S.subjects,
    expenses: () => S.money.expenses, income: () => S.money.income, bills: () => S.money.bills
  };

  // ---------- acciones (clics) ----------
  const ACT = {
    tab(el) {
      const v = el.dataset.v;
      if (v === UI.tab) { if (v === 'media' && UI.mediaView) { UI.mediaView = null; window.scrollTo(0, 0); render({ enter: true }); } return; }
      enterDir = TAB_KEYS.indexOf(v) - TAB_KEYS.indexOf(UI.tab);
      UI.tab = v; sessionStorage.setItem('pv.tab', UI.tab);
      window.scrollTo(0, 0); render();
    },
    lang(el) { if (S.settings.lang === el.dataset.v) return; S.settings.lang = el.dataset.v; commit({ enter: true }); },
    theme(el, e) {
      const v = el.dataset.v; if (v === S.settings.theme) return;
      // cambio de tema con un círculo que se expande desde el botón (si el navegador lo permite)
      if (!document.startViewTransition || REDUCED.matches) { S.settings.theme = v; return commit(); }
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.startViewTransition(() => { S.settings.theme = v; commit(); }).ready.then(() => {
        document.documentElement.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] },
          { duration: 550, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
      }).catch(() => {});
    },
    export() {
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `panel-de-vida-${todayISO()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast(t('exported'));
    },
    import() { document.getElementById('importFile').click(); },
    showTok() { const i = document.querySelector('.tok-in'); if (i) { i.type = i.type === 'password' ? 'text' : 'password'; i.focus(); } },
    openSync() { UI.modal = 'sync'; render(); },
    openDrive() { UI.modal = 'drive'; render(); },
    async driveTest() { const r = await testDriveKey(S.driveKey); toast(r.msg); },
    driveRemove() { if (!confirm(t('driveRemoveQ'))) return; S.driveKey = ''; commit(); },
    closeModal() { UI.modal = null; render(); },
    syncNow() { syncNow(); },
    mediaFilter(el) { UI.mediaFilter = el.dataset.v; render(); },
    mediaAdd() {
      UI.mediaForm = !UI.mediaForm; render();
      if (UI.mediaForm) setTimeout(() => document.querySelector('form[data-form="media"] input[name=title]')?.focus(), 60);
    },
    mediaOpen(el) { UI.mediaView = UI.mediaId = el.dataset.id; UI.mediaEdit = false; UI.epForm = false; window.scrollTo(0, 0); render({ enter: true }); },
    mediaBack() { UI.epEditId = null; UI.mediaView = null; UI.mediaEdit = false; window.scrollTo(0, 0); render({ enter: true }); },
    mediaEdit() { UI.mediaEdit = !UI.mediaEdit; render(); },
    epAddToggle() { UI.epForm = !UI.epForm; render(); if (UI.epForm) setTimeout(() => document.querySelector('form[data-form="episode"] input[name=url]')?.focus(), 60); },
    epMove(el) {
      const m = curMedia(); if (!m) return;
      const i = m.episodes.findIndex(x => x.id === el.dataset.id), j = i + +el.dataset.v;
      if (i < 0 || j < 0 || j >= m.episodes.length) return;
      [m.episodes[i], m.episodes[j]] = [m.episodes[j], m.episodes[i]]; m.touched = Date.now(); commit();
    },
    mediaPlay(el) { openPlayer(el.dataset.id, el.dataset.ep); },
    mediaStatus(el) {
      const m = curMedia(); if (!m) return;
      m.status = el.dataset.v;
      if (m.kind === 'series' && m.status === 'seen') m.episodes.forEach(e => { e.watched = true; });
      if (m.kind === 'series' && m.status === 'todo') m.episodes.forEach(e => { e.watched = false; });
      m.touched = Date.now(); commit();
    },
    epWatched(el) { const m = curMedia(), e = m && m.episodes.find(x => x.id === el.dataset.id); if (e) { e.watched = !e.watched; updateStatus(m); commit(); } },
    dlStart(el) { const m = S.media.find(x => x.id === el.dataset.id); if (!m) return; const h = el.dataset.ep ? m.episodes.find(e => e.id === el.dataset.ep) : m; if (h) startDownload(m, h); },
    dlCancel(el) { const st = DL[el.dataset.dlk]; if (st) st.ac.abort(); },
    dlRemove(el) {
      const m = S.media.find(x => x.id === el.dataset.id); if (!m) return;
      const h = el.dataset.ep ? m.episodes.find(e => e.id === el.dataset.ep) : m; if (!h) return;
      if (confirm(t('dlRemoveQ', h === m ? m.title : epLabel(m, h)))) removeDownload(m, h);
    },
    epEdit(el) {
      const id = el.dataset.id || null;
      UI.epEditId = UI.epEditId === id ? null : id; render();
      if (UI.epEditId) setTimeout(() => { const f = document.querySelector('.ep-editor'); f?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
    },
    epDel(el) {
      const m = curMedia(); if (!m) return;
      const i = m.episodes.findIndex(x => x.id === el.dataset.id); if (i < 0) return;
      const ep = m.episodes[i], name = ep.title || t('episodeN', i + 1);
      if (!confirm(t('delEpisodeQ', name))) return;
      const go = () => {
        m.episodes.splice(i, 1); UI.epEditId = null; updateStatus(m); commit();
        // se puede deshacer durante unos segundos
        toastAction(t('epDeleted', name), t('undo'), () => {
          const mm = S.media.find(x => x.id === m.id); if (!mm || mm.episodes.some(x => x.id === ep.id)) return;
          mm.episodes.splice(Math.min(i, mm.episodes.length), 0, ep); updateStatus(mm); newId = ep.id; commit();
        });
      };
      const row = el.closest('.ep-editor')?.previousElementSibling || el.closest('.ep, .row'); if (row && !REDUCED.matches) { row.classList.add('row-out'); setTimeout(go, 230); } else go();
    },
    mediaDel() {
      const m = curMedia(); if (!m || !confirm(t('delMediaQ'))) return;
      S.media = S.media.filter(x => x.id !== m.id); S.deleted[m.id] = Date.now(); UI.modal = null; UI.mediaView = null; UI.mediaEdit = false; commit({ enter: true });
    },
    disconnect() { if (!confirm(t('syncDisconnectQ'))) return; SYNC = {}; saveSync(); setSyncState('off'); render(); },

    shiftDay(el) { slide = +el.dataset.v > 0 ? 'swipe-l' : 'swipe-r'; UI.date = addDays(UI.date, +el.dataset.v); render(); },
    goToday() { UI.date = todayISO(); render(); },
    pickDay(el) { UI.date = el.dataset.v; render(); },
    toggleLog(el) {
      const L = getLog(UI.date, true), list = el.dataset.list, id = el.dataset.id;
      L[list] = L[list] || [];
      L[list] = L[list].includes(id) ? L[list].filter(x => x !== id) : [...L[list], id];
      commit();
    },
    water(el) { const L = getLog(UI.date, true), v = +el.dataset.v; L.water = L.water === v ? v - 1 : v; commit(); },
    mood(el) { const L = getLog(UI.date, true), v = +el.dataset.v; L.mood = L.mood === v ? null : v; commit(); },
    energy(el) { const L = getLog(UI.date, true), v = +el.dataset.v; L.energy = L.energy === v ? null : v; commit(); },
    toggleReminder(el) { const r = S.reminders.find(x => x.id === el.dataset.id); if (r) { r.done = !r.done; commit(); } },
    toggleTask(el) { const x = S.tasks.find(k => k.id === el.dataset.id); if (x) { x.done = !x.done; commit(); } },
    taskToday(el) { const x = S.tasks.find(k => k.id === el.dataset.id); if (x) { x.date = todayISO(); commit(); } },
    allToday() { const n = todayISO(); S.tasks.forEach(x => { if (!x.done && x.date < n) x.date = n; }); commit(); },
    del(el) {
      const list = el.dataset.list, id = el.dataset.id, arr = LISTS[list] && LISTS[list]();
      if (!arr) return;
      if (list === 'subjects' && !confirm(t('confirmDel'))) return;
      const doIt = () => {
        const i = arr.findIndex(x => x.id === id);
        if (i > -1) arr.splice(i, 1);
        S.deleted[id] = Date.now();
        if (list === 'subjects') {
          S.classes.filter(c => c.subjectId === id).forEach(c => { S.deleted[c.id] = Date.now(); });
          S.classes = S.classes.filter(c => c.subjectId !== id);
          S.tasks.forEach(x => { if (x.subjectId === id) x.subjectId = ''; });
        }
        commit();
      };
      // la fila se desliza y desaparece antes de borrarse
      const row = el.closest('.row, .tt-item, .wtask');
      if (row && !REDUCED.matches) { row.classList.add('row-out'); setTimeout(doIt, 230); } else doIt();
    },

    uniView(el) { UI.uniView = el.dataset.v; render(); },
    uniShift(el) { slide = +el.dataset.v > 0 ? 'swipe-l' : 'swipe-r'; UI.uniDate = addDays(UI.uniDate, +el.dataset.v); render(); },
    uniToday() { UI.uniDate = todayISO(); render(); },
    uniOpenDay(el) { UI.uniDate = el.dataset.v; UI.uniView = 'day'; render(); },

    calShift(el) { slide = +el.dataset.v > 0 ? 'swipe-l' : 'swipe-r'; UI.calMonth = addMonths(UI.calMonth, +el.dataset.v); render(); },
    calNow() { UI.calMonth = todayISO().slice(0, 7); UI.calSel = todayISO(); render(); },
    calPick(el) { UI.calSel = el.dataset.v; if (UI.calSel.slice(0, 7) !== UI.calMonth) UI.calMonth = UI.calSel.slice(0, 7); render(); },

    newPage() { const p = { id: uid(), title: '', html: '', updated: Date.now() }; S.pages.push(p); UI.page = p.id; commit(); document.querySelector('.paper .title')?.focus(); },
    openPage(el) { UI.page = el.dataset.v; render(); },
    delPage() {
      if (!confirm(t('delPageQ'))) return;
      S.deleted[UI.page] = Date.now();
      S.pages = S.pages.filter(p => p.id !== UI.page); UI.page = null; commit();
    },
    fmt(el) {
      const ed = document.getElementById('editor'); if (!ed) return;
      ed.focus();
      const cmd = el.dataset.cmd, arg = el.dataset.arg;
      if (cmd === 'hilite') {
        const sel = window.getSelection();
        if (sel.rangeCount && !sel.isCollapsed) {
          const mark = document.createElement('mark');
          try { sel.getRangeAt(0).surroundContents(mark); } catch (e) { document.execCommand('hiliteColor', false, '#f3d27a'); }
        }
      } else if (cmd === 'formatBlock') {
        document.execCommand('formatBlock', false, '<' + arg + '>');
      } else {
        document.execCommand(cmd, false, arg || null);
      }
      savePage();
    },

    moneyShift(el) { slide = +el.dataset.v > 0 ? 'swipe-l' : 'swipe-r'; UI.moneyMonth = addMonths(UI.moneyMonth, +el.dataset.v); render(); },
    moneyNow() { UI.moneyMonth = todayISO().slice(0, 7); render(); },
    payBill(el) {
      const m = UI.moneyMonth, id = el.dataset.id, p = S.money.paid[m] || [];
      S.money.paid[m] = p.includes(id) ? p.filter(x => x !== id) : [...p, id];
      commit();
    }
  };

  // ---------- formularios ----------
  // pesos: solo cuentan los dígitos ("1.250.000" → 1250000)
  const num = v => parseInt(String(v).replace(/\D/g, ''), 10) || 0;
  const mk = (arr, o) => { o.id = uid(); arr.push(o); newId = o.id; };
  const FORM = {
    media: f => {
      const title = (f.title || '').trim(), url = safeUrl(f.url);
      if (!title) return false;
      if ((f.url || '').trim() && !url) { toast(t('badUrl')); return false; }
      const kind = f.kind === 'series' ? 'series' : 'movie';
      if ((f.cover || '').trim() && !safeUrl(f.cover)) { toast(t('badUrl')); return false; }
      const o = { title, kind, url: kind === 'movie' ? url : '', cover: safeUrl(f.cover), episodes: [], status: 'todo', touched: Date.now() };
      if (kind === 'series' && url) o.episodes.push({ id: uid(), title: '', url, watched: false });
      mk(S.media, o); UI.mediaForm = false;
    },
    epSave: f => {
      const m = curMedia(), ep = m && m.episodes.find(x => x.id === f.id); if (!ep) return false;
      const url = safeUrl(f.url); if (!url) { toast(t('badUrl')); return false; }
      if (url !== ep.url) { ep.pos = 0; ep.dur = 0; } // otro archivo: empieza desde cero
      ep.title = (f.title || '').trim(); ep.url = url; m.touched = Date.now();
      UI.epEditId = null; toast('✓ ' + t('saved2'));
    },
    episode: f => {
      const m = curMedia(), url = safeUrl(f.url);
      if (!m) return false;
      if (!url) { toast(t('badUrl')); return false; }
      m.episodes.push({ id: uid(), title: (f.title || '').trim(), url, watched: false });
      updateStatus(m); newId = m.episodes[m.episodes.length - 1].id;
    },
    driveKey: f => {
      const key = (f.key || '').trim();
      if (!/^AIza[\w-]{30,}$/.test(key)) { toast(t('driveErrFormat')); return false; }
      testDriveKey(key).then(r => {
        if (r.ok) { S.driveKey = key; commit(); toast('✓ ' + r.msg); }
        else toast(r.msg);
      });
      return 'async';
    },
    connect: f => {
      // limpia errores típicos al escribir con el control o el teclado del TV: espacios y la primera letra en mayúscula
      let tok = (f.token || '').replace(/\s+/g, '');
      if (/^ghp_/i.test(tok)) tok = 'ghp_' + tok.slice(4);
      if (/^ghp_/.test(tok) && tok.length !== 40) { toast(t('tokenLen', tok.length)); return false; }
      if (tok.length < 20) { toast(t('tokenLen', tok.length)); return false; }
      connect(tok); return 'async';
    },
    schedule: f => mk(S.schedule, { time: f.time || '', title: f.title.trim() }),
    tracker: f => mk(S.trackers, { name: f.name.trim() }),
    habit: f => mk(S.habits, { name: f.name.trim() }),
    reminder: f => mk(S.reminders, { text: f.text.trim(), done: false }),
    task: f => mk(S.tasks, { title: f.title.trim(), time: f.time || '', priority: f.priority || 'none', type: f.type || 'task', subjectId: f.subjectId || '', date: f.date || UI.uniDate, done: false }),
    subject: f => mk(S.subjects, { name: f.name.trim(), color: f.color || SUBJECT_COLORS[0] }),
    class: f => {
      if (f.end <= f.start) return false;
      mk(S.classes, { subjectId: f.subjectId, day: +f.day, start: f.start, end: f.end, room: (f.room || '').trim() });
    },
    event: f => mk(S.events, { date: UI.calSel, time: f.time || '', title: f.title.trim() }),
    expense: f => { const a = num(f.amount); if (!(a > 0)) return false; mk(S.money.expenses, { amount: a, desc: (f.desc || '').trim(), date: f.date, cat: f.cat || 'other' }); },
    income: f => { const a = num(f.amount); if (!(a > 0)) return false; mk(S.money.income, { amount: a, desc: f.desc.trim(), date: f.date }); },
    bill: f => { const a = num(f.amount); if (!(a > 0)) return false; mk(S.money.bills, { name: f.name.trim(), amount: a, day: Math.min(31, Math.max(1, +f.day || 1)), cat: f.cat || 'bills' }); }
  };

  document.addEventListener('submit', e => {
    const form = e.target.closest('form[data-form]'); if (!form) return;
    e.preventDefault();
    const name = form.dataset.form, data = Object.fromEntries(new FormData(form));
    const res = FORM[name] ? FORM[name](data) : false;
    if (res === 'async') return;
    if (res !== false) {
      commit();
      // en el móvil no volvemos a abrir el teclado; en el ordenador sí, para seguir escribiendo
      if (matchMedia('(hover: hover)').matches) {
        const again = document.querySelector(`form[data-form="${name}"] input[name=title], form[data-form="${name}"] input[name=name], form[data-form="${name}"] input[name=text], form[data-form="${name}"] input[name=amount]`);
        again && again.focus();
      } else document.activeElement && document.activeElement.blur && document.activeElement.blur();
    } else {
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
    }
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = ACT[el.dataset.act]; if (!fn) return;
    e.preventDefault();
    const d = el.dataset;
    popSel = `[data-act="${d.act}"]` + (d.id ? `[data-id="${d.id}"]` : '') + (d.list ? `[data-list="${d.list}"]` : '') + (d.v ? `[data-v="${d.v}"]` : '');
    fn(el, e);
  });

  // deslizar con el dedo: semana (Hoy), mes (Calendario)
  let touch = null;
  document.addEventListener('touchstart', e => {
    const zone = e.target.closest('[data-swipe]');
    touch = zone ? { zone, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    const z = touch.zone; touch = null;
    if (Math.abs(dx) < 55 || Math.abs(dy) > 45) return;
    const step = +(z.dataset.step || 1) * (dx < 0 ? 1 : -1);
        ACT[z.dataset.swipe]({ dataset: { v: String(step) } });
  }, { passive: true });

  // al escribir un importe, se agrupan los miles: 1250000 → 1.250.000
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.hasAttribute && el.hasAttribute('data-money')) {
      const fromEnd = el.value.length - el.selectionStart;
      el.value = groupDigits(el.value);
      const pos = Math.max(0, el.value.length - fromEnd);
      try { el.setSelectionRange(pos, pos); } catch (err) { /* sin cursor */ }
    }
  });
  // que los botones del editor no quiten la selección del texto
  document.addEventListener('mousedown', e => { if (e.target.closest('.ed-tools button')) e.preventDefault(); });

  // ---------- entradas que se guardan sin repintar ----------
  let pageTimer;
  function savePage() {
    const ed = document.getElementById('editor'), p = S.pages.find(x => x.id === UI.page);
    if (!ed || !p) return;
    p.html = ed.innerHTML; p.updated = Date.now();
    clearTimeout(pageTimer); pageTimer = setTimeout(() => { pageTimer = null; save(); }, 300);
  }
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'editor') return savePage();
    const k = el.dataset && el.dataset.input; if (!k) return;
    if (k === 'dayLabel') { getLog(UI.date, true).label = el.value.trim(); save(); }
    if (k === 'highlights') { S.highlights[UI.calMonth] = el.value; save(); }
    if (k === 'pageTitle') {
      const p = S.pages.find(x => x.id === UI.page); if (!p) return;
      p.title = el.value; p.updated = Date.now(); save();
      const span = document.querySelector(`[data-ptitle="${p.id}"]`); if (span) span.textContent = el.value || t('untitled');
    }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset && el.dataset.input === 'dayLabel') render();
    if (el.dataset && (el.dataset.input === 'mediaTitle' || el.dataset.input === 'mediaUrl')) {
      const m = curMedia(); if (!m) return;
      if (el.dataset.input === 'mediaTitle') { if (el.value.trim()) m.title = el.value.trim(); }
      else { const u = el.value.trim(); if (u && !safeUrl(u)) { toast(t('badUrl')); return; } m.url = safeUrl(u); }
      m.touched = Date.now(); commit();
    }
    if (el.dataset && el.dataset.input === 'mediaCover') {
      const m = curMedia(); if (!m) return;
      const u = el.value.trim(); if (u && !safeUrl(u)) { toast(t('badUrl')); return; }
      m.cover = safeUrl(u); m.touched = Date.now(); commit();
    }
    if (el.dataset && el.dataset.input === 'epTitle') {
      const m = curMedia(), ep = m && m.episodes.find(x => x.id === el.dataset.id); if (!ep) return;
      ep.title = el.value.trim(); m.touched = Date.now(); save();
    }
  });
  document.addEventListener('keydown', e => {
    // Enter en el título de la página salta al texto
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.input === 'pageTitle') { e.preventDefault(); document.getElementById('editor')?.focus(); }
  });
  document.addEventListener('focusout', e => { if (e.target.id === 'editor') { savePage(); save(); } });
  // guarda una nota a medio escribir si se cierra la app justo en ese momento
  const flush = () => { if (pageTimer) { clearTimeout(pageTimer); pageTimer = null; save(); } };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { savePos(); flush(); if (SYNC.dirty) syncNow(); } else syncNow(); });
  window.addEventListener('online', () => { syncNow(); if (UI.tab === 'media') render(); });
  window.addEventListener('offline', () => { if (UI.tab === 'media') render(); });
  setInterval(() => { if (!document.hidden) syncNow(); }, 20000);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (playerEl.classList.contains('open')) closePlayer();
    else if (UI.modal) { UI.modal = null; render(); }
  });
  window.addEventListener('pagehide', savePos);

  // ---------- importar copia ----------
  document.getElementById('importFile').addEventListener('change', e => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || typeof d !== 'object' || !d.settings) throw new Error('bad');
        S = normalize(d); commit(); toast(t('importOk'));
      } catch (err) { toast(t('importErr')); }
      e.target.value = '';
    };
    r.readAsText(file);
  });

  // si pasa la medianoche con la app abierta, se actualiza el día
  let lastDay = todayISO();
  setInterval(() => {
    const n = todayISO();
    if (n !== lastDay) { if (UI.date === lastDay) UI.date = n; if (UI.uniDate === lastDay) UI.uniDate = n; lastDay = n; render(); }
  }, 60000);

  // ---------- actualización automática ----------
  // Mira si hay una versión nueva publicada y, si la hay, recarga la app (sin perder datos: están guardados).
  const myVersion = document.querySelector('meta[name=app-version]')?.content || '0';
  async function checkUpdate() {
    if (location.protocol === 'file:') return;
    try {
      const html = await (await fetch('index.html?check=' + Date.now(), { cache: 'no-store' })).text();
      const m = html.match(/name="app-version" content="([^"]+)"/);
      // solo un intento por versión, para no quedar recargando si el navegador insiste en la copia vieja
      if (m && m[1] !== myVersion && !isEditing() && sessionStorage.getItem('pv.reloadedFor') !== m[1]) {
        sessionStorage.setItem('pv.reloadedFor', m[1]);
        if (pageTimer) { clearTimeout(pageTimer); pageTimer = null; writeLocal(); }
        location.reload();
      }
    } catch (e) { /* sin internet: se intenta luego */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  setInterval(checkUpdate, 5 * 60000);

  // ---------- MODO TV (control remoto) ----------
  // Se activa solo en televisores, o abriendo la página con ?tv=1 (y se apaga con ?tv=0).
  function setupTv() {
    if (!tvMode) return;
    document.documentElement.classList.add('tv');
    const zoom = () => { app.style.zoom = Math.max(1, Math.min(1.6, innerWidth / 1440)).toFixed(2); };
    zoom(); window.addEventListener('resize', zoom);
  }
  const FOC = 'button:not([disabled]), a[href], input:not([type=hidden]):not([type=radio]), select, textarea, label.chip, [contenteditable="true"]';
  function navMove(dir) {
    const root = playerEl.classList.contains('open') ? playerEl : (app.querySelector('.modal') || app);
    const els = [...root.querySelectorAll(FOC)].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; });
    if (!els.length) return;
    const cur = document.activeElement;
    if (!cur || !els.includes(cur)) { (els.find(el => el.closest('main')) || els[0]).focus(); return; }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, horiz = dir === 'left' || dir === 'right';
    let best = null, bs = Infinity;
    els.forEach(el => {
      if (el === cur) return;
      const b = el.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      if (!(dir === 'right' ? dx > 4 : dir === 'left' ? dx < -4 : dir === 'down' ? dy > 4 : dy < -4)) return;
      // a los lados solo se salta a algo que esté en la misma fila
      if (horiz && !(b.top < a.bottom - 2 && b.bottom > a.top + 2)) return;
      const sc = (horiz ? Math.abs(dx) : Math.abs(dy)) + (horiz ? Math.abs(dy) : Math.abs(dx)) * 2.5;
      if (sc < bs) { bs = sc; best = el; }
    });
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'center', inline: 'center', behavior: REDUCED.matches ? 'auto' : 'smooth' }); }
  }
  function goBack() {
    if (playerEl.classList.contains('open')) closePlayer();
    else if (UI.modal) { UI.modal = null; render(); }
    else if (UI.tab === 'media' && UI.mediaView) ACT.mediaBack();
  }
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    // botón "Atrás" del control (Samsung 10009, LG 461) o Backspace en TV
    if (e.key === 'GoBack' || e.key === 'BrowserBack' || e.keyCode === 10009 || e.keyCode === 461 || (tvMode && e.key === 'Backspace' && !typing)) {
      e.preventDefault(); goBack(); return;
    }
    if (!tvMode || (playerEl.classList.contains('open') && playing && playing.api)) return;
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (!dir || (typing && (dir === 'left' || dir === 'right'))) return;
    e.preventDefault(); e.stopPropagation(); navMove(dir);
  }, true);
  setupTv();

  // ayudante para reproducir los videos de Drive (sw.js)
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

  if (removeSamples()) save();
  render();
  syncNow();
  checkUpdate();
})();
