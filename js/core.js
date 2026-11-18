/* Eisenhower Matrix — client core: state, sync queue, helpers, render pipeline. */
(function () {
  'use strict';
  var EM = window.EM = { views: {}, acts: {} };

  // ---------------------------------------------------------------- constants
  var QUADS = {
    q1: { name: 'Do First', tag: 'Important · Urgent', hint: 'Crises and close deadlines. Do these now.', ph: 'Add something important and urgent' },
    q2: { name: 'Schedule', tag: 'Important · Not urgent', hint: 'Goals and growth. Pick a day and time.', ph: 'Add something to schedule' },
    q3: { name: 'Delegate', tag: 'Not important · Urgent', hint: 'Interruptions. Hand off or keep it short.', ph: 'Add something to delegate' },
    q4: { name: 'Eliminate', tag: 'Not important · Not urgent', hint: 'Time wasters. Drop them or park them.', ph: 'Add something you could drop' }
  };
  var QKEYS = ['q1', 'q2', 'q3', 'q4'];
  var REMINDS = [[null, 'No reminder'], [0, 'At start time'], [10, '10 minutes before'], [30, '30 minutes before'], [60, '1 hour before'], [1440, '1 day before']];
  var DURATIONS = [15, 30, 45, 60, 90, 120, 180];
  EM.QUADS = QUADS; EM.QKEYS = QKEYS; EM.REMINDS = REMINDS; EM.DURATIONS = DURATIONS;

  // ---------------------------------------------------------------- quadrant arrangement (top left, top right, bottom left, bottom right)
  EM.PRESETS = { classic: ['q1', 'q2', 'q3', 'q4'], mirror: ['q2', 'q1', 'q4', 'q3'], urgent: ['q1', 'q3', 'q2', 'q4'] };
  EM.validLayout = function (s) { var a = String(s).split(','); return a.length === 4 && QKEYS.every(function (k) { return a.indexOf(k) >= 0; }); };
  EM.layout = function () { var s = EM.S.settings.layout; return EM.validLayout(s) ? String(s).split(',') : EM.PRESETS.classic.slice(); };
  /** Axis labels for an arrangement, or null when the corners do not line up into clean rows and columns. */
  EM.axes = function (a) {
    var imp = { q1: 1, q2: 1, q3: 0, q4: 0 }, urg = { q1: 1, q2: 0, q3: 1, q4: 0 }, TL = a[0], TR = a[1], BL = a[2], BR = a[3];
    function name(map, k, yes, no) { return map[k] ? yes : no; }
    if (imp[TL] === imp[TR] && imp[BL] === imp[BR] && imp[TL] !== imp[BL] && urg[TL] === urg[BL] && urg[TR] === urg[BR] && urg[TL] !== urg[TR])
      return { top: [name(urg, TL, 'Urgent', 'Not urgent'), name(urg, TR, 'Urgent', 'Not urgent')], left: [name(imp, TL, 'Important', 'Not important'), name(imp, BL, 'Important', 'Not important')] };
    if (urg[TL] === urg[TR] && urg[BL] === urg[BR] && urg[TL] !== urg[BL] && imp[TL] === imp[BL] && imp[TR] === imp[BR] && imp[TL] !== imp[TR])
      return { top: [name(imp, TL, 'Important', 'Not important'), name(imp, TR, 'Important', 'Not important')], left: [name(urg, TL, 'Urgent', 'Not urgent'), name(urg, BL, 'Urgent', 'Not urgent')] };
    return null;
  };
  EM.reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------------------------------------------------------------- tiny helpers
  var $ = EM.$ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = EM.$$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  EM.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  EM.uid = function () { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  EM.ls = { get: lsGet, set: lsSet, del: lsDel };

  var D = EM.D = {
    pad: function (n) { return (n < 10 ? '0' : '') + n; },
    str: function (d) { return d.getFullYear() + '-' + D.pad(d.getMonth() + 1) + '-' + D.pad(d.getDate()); },
    parse: function (s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); },
    today: function () { return D.str(new Date()); },
    add: function (s, n) { var d = D.parse(s); d.setDate(d.getDate() + n); return D.str(d); },
    monday: function (s) { var d = D.parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return D.str(d); },
    isDate: function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); },
    diff: function (a, b) { return Math.round((D.parse(a) - D.parse(b)) / 864e5); },
    ofMs: function (ms) { return D.str(new Date(ms)); },
    daysIn: function (y, m) { return new Date(y, m + 1, 0).getDate(); }
  };
  var F = EM.F = {
    long: new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
    full: new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    short: new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
    md: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }),
    month: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }),
    wd: new Intl.DateTimeFormat('en-US', { weekday: 'short' })
  };
  EM.fmtDate = function (s, kind) { return F[kind || 'short'].format(D.parse(s)); };
  EM.relDay = function (s) {
    var n = D.diff(s, D.today());
    return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : EM.fmtDate(s, 'short');
  };

  // ---------------------------------------------------------------- icons
  var ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    matrix: '<rect x="3" y="3" width="8" height="8" rx="2.2"/><rect x="13" y="3" width="8" height="8" rx="2.2"/><rect x="3" y="13" width="8" height="8" rx="2.2"/><rect x="13" y="13" width="8" height="8" rx="2.2"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="3.5"/><path d="M8 2.5v4M16 2.5v4M3 10h18"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7.5V12l3 2"/>',
    guide: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v14H6.5a2.5 2.5 0 0 0 0 5H20"/><path d="M9 8h7M9 12h5"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16z"/><path d="M10 21h4"/>',
    note: '<path d="M5 3h10l4 4v14H5z"/><path d="M9 12h6M9 16h4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    left: '<path d="m15 5-7 7 7 7"/>', right: '<path d="m9 5 7 7-7 7"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    ext: '<path d="M14 4h6v6M20 4 10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/>',
    flame: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2.1L22 19l-2.3.9L19 22l-.7-2.1L16 19l2.3-.9z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    drag: '<circle cx="9" cy="6" r="1.5"/><circle cx="15" cy="6" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="18" r="1.5"/><circle cx="15" cy="18" r="1.5"/>',
    wand: '<path d="m4 20 11-11M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 12l.6 1.4L21 14l-1.4.6L19 16l-.6-1.4L17 14l1.4-.6z"/>'
  };
  EM.ic = function (name, size, sw) {
    size = size || 20;
    var fill = name === 'drag' || name === 'more' ? ' fill="currentColor" stroke="none"' : ' fill="none" stroke="currentColor" stroke-width="' + (sw || 1.8) + '"';
    return '<svg class="ic" viewBox="0 0 24 24" width="' + size + '" height="' + size + '"' + fill + ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  };

  // ---------------------------------------------------------------- state
  var S = EM.S = {
    view: 'dashboard', date: D.today(),
    user: { email: '', name: '' }, sheetUrl: '', tz: '', version: '',
    settings: { displayName: '', defaultRemind: 10, defaultDuration: 30, weekStart: 1, showAllCalendars: false, layout: 'q1,q2,q3,q4', weeklyGoal: 15 },
    tasks: {}, loaded: false, error: '',
    hist: { preset: '7d', from: '', to: '', group: 'status' },
    cal: { y: new Date().getFullYear(), m: new Date().getMonth(), sel: D.today() },
    drafts: {}, evVer: 0, dragging: false, theme: 'system'
  };

  // ---------------------------------------------------------------- server calls
  // Calls go straight to Google (Sheets, Calendar) through js/api.js. Errors carry e.code: 'auth' | 'offline' | undefined.
  EM.call = function (fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (!window.EMAPI || typeof window.EMAPI[fn] !== 'function') return Promise.reject(new Error('Unknown call: ' + fn));
    try { return Promise.resolve(window.EMAPI[fn].apply(null, args)); } catch (e) { return Promise.reject(e); }
  };

  // ---------------------------------------------------------------- local cache
  var cacheTimer = null;
  function saveCacheNow() {
    clearTimeout(cacheTimer);
    if (!S.loaded) return;
    lsSet('em-cache', JSON.stringify({ v: 1, email: S.user.email, user: S.user, settings: S.settings, sheetUrl: S.sheetUrl, tasks: EM.all(), at: Date.now() }));
  }
  EM.saveCache = function () { clearTimeout(cacheTimer); cacheTimer = setTimeout(saveCacheNow, 500); };
  EM.readCache = function () { try { var c = JSON.parse(lsGet('em-cache') || 'null'); return c && c.v === 1 && Array.isArray(c.tasks) ? c : null; } catch (e) { return null; } };

  // ---------------------------------------------------------------- task helpers
  EM.all = function () { return Object.keys(S.tasks).map(function (k) { return S.tasks[k]; }); };
  EM.sortTasks = function (list) {
    function key(t) { return t.order != null ? t.order : 1e13 + (t.createdAt || 0); }
    return list.slice().sort(function (a, b) { return (a.done - b.done) || (key(a) - key(b)) || (a.time < b.time ? -1 : a.time > b.time ? 1 : 0); });
  };
  EM.on = function (date, q) { return EM.sortTasks(EM.all().filter(function (t) { return t.date === date && (!q || t.q === q); })); };
  function pub(t) {
    return { id: t.id, date: t.date, q: t.q, text: t.text, done: !!t.done, note: t.note || '', createdAt: t.createdAt, doneAt: t.doneAt, updatedAt: t.updatedAt, time: t.time || '', dur: t.dur || 30, remind: t.remind == null ? null : t.remind, order: t.order == null ? null : t.order };
  }
  EM.newTask = function (preset) {
    preset = preset || {};
    var now = Date.now();
    return { id: EM.uid(), date: preset.date || S.date || D.today(), q: preset.q || 'q2', text: preset.text || '', done: false, note: '', createdAt: now, doneAt: null, updatedAt: now, time: preset.time || '', dur: S.settings.defaultDuration || 30, remind: null, eventId: '', order: null };
  };
  EM.putTask = function (t) {
    t.updatedAt = Date.now();
    var old = S.tasks[t.id];
    if (old && !t.eventId) t.eventId = old.eventId || '';
    S.tasks[t.id] = t;
    queue({ t: 'put', task: pub(t) });
    EM.saveCache();
  };
  EM.delTask = function (id) {
    var t = S.tasks[id]; if (!t) return null;
    delete S.tasks[id];
    queue({ t: 'del', id: id });
    EM.saveCache();
    return t;
  };
  EM.toggleDone = function (id) {
    var t = S.tasks[id]; if (!t) return;
    t.done = !t.done; t.doneAt = t.done ? Date.now() : null; t.updatedAt = Date.now();
    queue({ t: 'put', task: pub(t) });
    EM.saveCache();
  };
  /** Moves a task to quadrant `toQ` at position `index` (in the displayed order) on its own date. */
  EM.moveTask = function (id, toQ, index) {
    var t = S.tasks[id]; if (!t) return;
    var fromQ = t.q;
    var dest = EM.on(t.date, toQ).filter(function (x) { return x.id !== id; });
    index = Math.max(0, Math.min(index, dest.length));
    t.q = toQ;
    dest.splice(index, 0, t);
    var items = [];
    dest.forEach(function (x, i) { if (x.order !== i || x.id === id) { x.order = i; x.updatedAt = Date.now(); items.push({ id: x.id, q: toQ, order: i }); } });
    if (fromQ !== toQ) EM.on(t.date, fromQ).forEach(function (x, i) { if (x.order !== i) { x.order = i; items.push({ id: x.id, q: fromQ, order: i }); } });
    if (items.length) { queue({ t: 'order', items: items }); EM.saveCache(); }
  };

  // ---------------------------------------------------------------- sync queue
  var ops = [], inflight = 0, flushTimer = null, retryTimer = null;
  try { ops = JSON.parse(lsGet('em-ops') || '[]') || []; } catch (e) { ops = []; }
  function persistOps() { if (ops.length) lsSet('em-ops', JSON.stringify(ops)); else lsDel('em-ops'); }
  EM.setSync = function (state, label) { $$('.sync').forEach(function (el) { el.dataset.state = state; el.textContent = label; }); };
  function queue(op) {
    if (op.t === 'put') {
      for (var i = ops.length - 1; i >= inflight; i--) if (ops[i].t === 'put' && ops[i].task.id === op.task.id) { ops.splice(i, 1); break; }
    }
    ops.push(op); persistOps();
    EM.setSync('busy', 'Saving…');
    clearTimeout(flushTimer); flushTimer = setTimeout(EM.flush, 700);
  }
  EM.pending = function () { return ops.length > 0 || inflight > 0; };
  EM.flush = function () {
    clearTimeout(flushTimer); clearTimeout(retryTimer);
    if (inflight) return;
    if (!ops.length) { EM.setSync('ok', 'Saved'); return; }
    if (navigator.onLine === false) { EM.setSync('err', 'Offline · will sync'); return; }
    inflight = ops.length;
    var batch = ops.slice(0, inflight);
    EM.setSync('busy', 'Saving…');
    EM.call('api_sync', batch).then(function (res) {
      ops.splice(0, inflight); inflight = 0; persistOps();
      mergeServer(res.tasks);
      if (res.warnings && res.warnings.length) EM.toast(res.warnings[0], { ms: 6000 });
      if (ops.length) EM.flush(); else EM.setSync('ok', 'Saved');
    }).catch(function (e) {
      inflight = 0;
      if (e && e.code === 'auth') { EM.authLost(); return; }
      EM.setSync('err', e && e.code === 'offline' ? 'Offline · will sync' : 'Not saved · retrying');
      retryTimer = setTimeout(EM.flush, 8000);
      if (!EM._syncErrShown) { EM._syncErrShown = true; EM.toast('Could not save: ' + e.message, { ms: 5000 }); setTimeout(function () { EM._syncErrShown = false; }, 30000); }
    });
  };
  function fp(map) {
    return Object.keys(map).sort().map(function (k) { var t = map[k]; return [t.id, t.q, t.date, t.text, t.done ? 1 : 0, t.order, t.time, t.remind, t.dur, (t.note || '').length].join('|'); }).join('\n');
  }
  function mergeServer(arr) {
    var m = {}, evChanged = false;
    arr.forEach(function (t) { m[t.id] = t; });
    ops.forEach(function (op) {
      if (op.t === 'put') { var prev = m[op.task.id]; m[op.task.id] = Object.assign({}, op.task, { eventId: prev ? prev.eventId : (S.tasks[op.task.id] ? S.tasks[op.task.id].eventId : '') }); }
      else if (op.t === 'del') delete m[op.id];
      else if (op.t === 'order') op.items.forEach(function (it) { if (m[it.id]) { m[it.id].q = it.q; m[it.id].order = it.order; } });
    });
    Object.keys(m).forEach(function (k) { var o = S.tasks[k]; if (!o || o.eventId !== m[k].eventId) evChanged = true; });
    var before = fp(S.tasks);
    S.tasks = m;
    if (evChanged) EM.invalidateEvents();
    EM.saveCache();
    if (fp(m) !== before) EM.render({ flip: true, soft: true });
  }
  EM.refresh = function () {
    if (EM.pending() || !S.loaded || navigator.onLine === false || S.dragging) return Promise.resolve();
    return EM.call('api_load').then(function (res) { if (!EM.pending()) { mergeServer(res.tasks); EM.setSync('ok', 'Saved'); } }).catch(function (e) { if (e && e.code === 'auth') EM.authLost(); });
  };
  EM.applyBootstrap = function (data) {
    S.user = data.user; S.settings = Object.assign(S.settings, data.settings); S.sheetUrl = data.sheetUrl; S.tz = data.tz; S.version = data.version;
    var m = {}; data.tasks.forEach(function (t) { m[t.id] = t; });
    ops.forEach(function (op) {
      if (op.t === 'put') m[op.task.id] = Object.assign({}, op.task, { eventId: m[op.task.id] ? m[op.task.id].eventId : '' });
      else if (op.t === 'del') delete m[op.id];
      else if (op.t === 'order') op.items.forEach(function (it) { if (m[it.id]) { m[it.id].q = it.q; m[it.id].order = it.order; } });
    });
    S.tasks = m; S.loaded = true; EM.saveCache();
  };
  EM.hasOps = function () { return ops.length > 0; };

  // ---------------------------------------------------------------- calendar events cache
  var evCache = {};
  EM.invalidateEvents = function () { evCache = {}; S.evVer++; };
  EM.loadEvents = function (from, to, force) {
    var key = from + '|' + to + '|' + (S.settings.showAllCalendars ? 1 : 0);
    var hit = evCache[key];
    if (hit && !force && Date.now() - hit.at < 300000) return Promise.resolve(hit.list);
    return EM.call('api_events', from, to).then(function (res) { evCache[key] = { at: Date.now(), list: res.events }; return res.events; });
  };
  EM.cachedEvents = function (from, to) { var h = evCache[from + '|' + to + '|' + (S.settings.showAllCalendars ? 1 : 0)]; return h ? h.list : null; };

  // ---------------------------------------------------------------- render pipeline
  function snapRects(root) {
    var m = {};
    $$('[data-flip]', root).forEach(function (el) { m[el.getAttribute('data-flip')] = el.getBoundingClientRect(); });
    return m;
  }
  function playRects(root, m) {
    if (EM.reduced) return;
    $$('[data-flip]', root).forEach(function (el) {
      var a = m[el.getAttribute('data-flip')];
      if (!a) { if (el.animate) el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,.9,.28,1)' }); return; }
      var b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (!dx && !dy) return;
      if (el.animate) el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.22,.9,.28,1)' });
    });
  }
  EM.countUp = function (root) {
    $$('[data-count]', root).forEach(function (el) {
      var to = +el.dataset.count, suf = el.dataset.suffix || '';
      if (EM.reduced || root.hasAttribute('data-static')) { el.textContent = to + suf; return; }
      var t0 = performance.now(), d = 900;
      (function step(t) { var p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e) + suf; if (p < 1) requestAnimationFrame(step); })(t0);
    });
  };
  EM.ring = function (pct, size, sw) {
    var r = (size - sw) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, pct)));
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"><circle class="track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + sw + '"/>' +
      '<circle class="bar" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + sw + '" style="stroke-dasharray:' + c + ';stroke-dashoffset:' + c + '" data-to="' + off + '"/></svg>';
  };
  EM.animateRings = function (root) {
    var bars = $$('.ring-wrap .bar', root), stat = root.hasAttribute('data-static');
    bars.forEach(function (b) { if (stat || EM.reduced) { b.style.transition = 'none'; b.style.strokeDashoffset = b.dataset.to; } });
    if (!stat && !EM.reduced) requestAnimationFrame(function () { requestAnimationFrame(function () { bars.forEach(function (b) { b.style.strokeDashoffset = b.dataset.to; }); }); });
  };

  /**
   * opts.anim  play entrance animations (route change / first paint)
   * opts.flip  animate items that moved (FLIP)
   * opts.soft  keep the user's focused field and scroll position
   */
  EM.render = function (opts) {
    opts = opts || {};
    var v = EM.views[S.view], root = $('#view');
    if (!v || !root) return;
    root.classList.toggle('fit', !!v.fit);
    var ae = document.activeElement, focusKey = null, caret = null;
    if (ae && root.contains(ae) && ae.dataset && ae.dataset.draft) { focusKey = ae.dataset.draft; caret = ae.selectionStart; }
    var snap = opts.flip ? snapRects(root) : null;
    if (opts.anim) root.removeAttribute('data-static'); else root.setAttribute('data-static', '1');
    root.innerHTML = v.html();
    if (v.after) v.after(root, opts);
    EM.countUp(root); EM.animateRings(root);
    if (snap) playRects(root, snap);
    if (focusKey) { var el = root.querySelector('[data-draft="' + focusKey + '"]'); if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch (e) {} } }
    var t = $('#pageTitle'); if (t) t.textContent = v.title || '';
  };

  EM.go = function (view, opts) {
    opts = opts || {};
    if (opts.date) S.date = opts.date;
    EM.closeDrawer && EM.closeDrawer();
    EM.closeMenu && EM.closeMenu();
    if (view === S.view && !opts.force) { if (opts.focusQ) EM.pulseQuad(opts.focusQ); return; }
    var root = $('#view');
    root.classList.add('leaving');
    setTimeout(function () {
      S.view = view; lsSet('em-view', view);
      EM.render({ anim: true });
      root.classList.remove('leaving');
      EM.scrollTop();
      if (opts.focusQ) setTimeout(function () { EM.pulseQuad(opts.focusQ); }, 350);
    }, EM.reduced ? 0 : 150);
    S.navView = view;
    EM.updateNav(view);
  };
  EM.scrollTop = function () { var v = $('#view'); if (v) v.scrollTop = 0; window.scrollTo(0, 0); };
  /** The element that scrolls the page: the view panel on desktop (one-screen layout), the window on phones. */
  EM.scroller = function () {
    var v = $('#view');
    if (v && v.scrollHeight > v.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(v).overflowY)) return { scrollBy: function (x, y) { v.scrollBy(x, y); } };
    return { scrollBy: function (x, y) { window.scrollBy(x, y); } };
  };
  EM.setLayout = function (arr) {
    var s = arr.join(','); if (!EM.validLayout(s)) return;
    S.settings.layout = s; EM.saveCache();
    EM.call('api_saveSettings', { layout: s }).then(function (r) { if (r && r.settings && r.settings.layout) S.settings.layout = r.settings.layout; EM.saveCache(); })
      .catch(function (e) { EM.toast('Could not save the layout: ' + e.message); });
    EM.render({ flip: true });
  };
  EM.pulseQuad = function (q) { var el = $('.quad.' + q); if (el) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); el.scrollIntoView({ block: 'center', behavior: EM.reduced ? 'auto' : 'smooth' }); } };
  EM.updateNav = function (view) {
    view = view || S.navView || S.view;
    $$('[data-nav]').forEach(function (a) { if (a.dataset.nav === view || (a.dataset.nav === 'more' && (view === 'guide' || view === 'settings'))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var side = $('.nav a[aria-current="page"]'), pill = $('#navPill');
    if (side && pill) { pill.style.height = side.offsetHeight + 'px'; pill.style.transform = 'translateY(' + side.offsetTop + 'px)'; pill.style.opacity = 1; }
    var tabs = $$('.tabbar a'), tp = $('#tabPill'), idx = -1;
    tabs.forEach(function (a, i) { if (a.getAttribute('aria-current') === 'page') idx = i; });
    if (tp) { if (idx >= 0) { tp.style.transform = 'translateX(' + idx * 100 + '%)'; tp.style.opacity = 1; } else tp.style.opacity = 0; }
  };

  // ---------------------------------------------------------------- toast
  var toastTimer = null;
  EM.toast = function (msg, o) {
    o = o || {};
    var el = $('#toast'); if (!el) return;
    el.innerHTML = '<span>' + EM.esc(msg) + '</span>' + (o.label ? '<button type="button" data-act="toast-action">' + EM.esc(o.label) + '</button>' : '');
    EM._toastAction = o.onClick || null;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, o.ms || 3200);
  };
  EM.acts['toast-action'] = function () { var f = EM._toastAction; EM._toastAction = null; $('#toast').classList.remove('on'); if (f) f(); };

  // ---------------------------------------------------------------- theme
  /**
   * Smooth theme change: a circular reveal that grows from the button (View Transitions API, GPU-composited).
   * Browsers without it fall back to a short colour fade; reduced-motion users get an instant switch.
   */
  EM.setTheme = function (mode, animate, origin) {
    var next = mode === 'light' || mode === 'dark' ? mode : 'system', root = document.documentElement;
    function apply() {
      S.theme = next;
      if (next === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', next);
      lsSet('em-theme', next);
      var b = $('#themeBtn'); if (b) { b.innerHTML = EM.ic(next === 'dark' ? 'moon' : next === 'light' ? 'sun' : 'monitor', 20); b.setAttribute('data-tip', 'Theme: ' + (next === 'system' ? 'match device' : next === 'light' ? 'cream' : 'navy') + ' (click to change)'); }
    }
    if (animate && !EM.reduced && document.startViewTransition) {
      var r = origin && origin.getBoundingClientRect ? origin.getBoundingClientRect() : null;
      var x = r ? r.left + r.width / 2 : window.innerWidth - 60, y = r ? r.top + r.height / 2 : 40;
      root.style.setProperty('--vt-x', x + 'px'); root.style.setProperty('--vt-y', y + 'px');
      root.style.setProperty('--vt-r', Math.ceil(Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))) + 'px');
      root.classList.add('vt-theme');
      var t = document.startViewTransition(apply), done = function () { root.classList.remove('vt-theme'); };
      t.finished.then(done, done);
      setTimeout(function () { var ic = $('#themeBtn svg'); if (ic && ic.animate) ic.animate([{ transform: 'rotate(-80deg) scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.34,1.45,.5,1)' }); }, 40);
      return;
    }
    if (animate && !EM.reduced) { root.classList.add('theme-anim'); setTimeout(function () { root.classList.remove('theme-anim'); }, 500); }
    apply();
  };
  EM.cycleTheme = function (origin) {
    var next = S.theme === 'system' ? 'light' : S.theme === 'light' ? 'dark' : 'system';
    EM.setTheme(next, true, origin);
    setTimeout(function () { EM.toast('Theme: ' + (next === 'system' ? 'Match device' : next === 'light' ? 'Light (cream)' : 'Dark (navy)'), { ms: 1600 }); }, EM.reduced || !document.startViewTransition ? 0 : 820);   // after the reveal, so it is not clipped by it
    if (S.view === 'settings') setTimeout(function () { EM.render({ soft: true }); }, 90);
  };

  // ---------------------------------------------------------------- global events
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var f = EM.acts[el.dataset.act];
    if (f) { if (el.tagName === 'A') e.preventDefault(); f(el, e); }
  });
  document.addEventListener('input', function (e) { var k = e.target.dataset && e.target.dataset.draft; if (k) S.drafts[k] = e.target.value; });
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if (e.key === 'Enter' && el.dataset && el.dataset.enter && EM.acts[el.dataset.enter]) { e.preventDefault(); EM.acts[el.dataset.enter](el, e); }
  });
})();
