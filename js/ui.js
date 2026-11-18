/* Eisenhower Matrix — overlays (task drawer, confirm, search, mobile menu) and drag & drop. */
(function () {
  'use strict';
  var EM = window.EM, S = EM.S, $ = EM.$, $$ = EM.$$, esc = EM.esc, ic = EM.ic, D = EM.D;

  // ---------------------------------------------------------------- shared layers
  var layer = null; // 'drawer' | 'modal' | 'menu' | null
  function scrim(on) { $('#scrim').classList.toggle('on', on); document.body.style.overflow = on && layer !== 'menu' ? 'hidden' : ''; }
  EM.closeLayers = function () { EM.closeDrawer(); EM.closeModal(); EM.closeMenu(); };

  // ---------------------------------------------------------------- task drawer
  var U = null; // { t, isNew, touchedRemind, imp, urg }

  function qpick(q) {
    return EM.QKEYS.map(function (k) {
      var Q = EM.QUADS[k];
      return '<button type="button" class="' + k + '" data-act="pick-q" data-q="' + k + '" aria-pressed="' + (q === k) + '"><b><i class="qdot ' + k + '"></i>' + Q.name + '</b><small>' + Q.tag + '</small></button>';
    }).join('');
  }
  function opts(list, cur, fmt) { return list.map(function (v) { var val = Array.isArray(v) ? v[0] : v, lab = Array.isArray(v) ? v[1] : fmt(v); return '<option value="' + (val == null ? '' : val) + '"' + ((val == null ? cur == null : String(val) === String(cur)) ? ' selected' : '') + '>' + lab + '</option>'; }).join(''); }
  function yn(k, label, cur) {
    return '<div class="yn"><span>' + label + '</span><div class="seg">' +
      '<button type="button" data-act="wiz" data-k="' + k + '" data-v="1" aria-pressed="' + (cur === 1) + '">Yes</button>' +
      '<button type="button" data-act="wiz" data-k="' + k + '" data-v="0" aria-pressed="' + (cur === 0) + '">No</button></div></div>';
  }
  // ---- reminder block: pick time, duration and when to be reminded, then press the button
  function durLabel(m) { return m >= 60 && m % 60 === 0 ? (m / 60) + ' hour' + (m > 60 ? 's' : '') : m + ' minutes'; }
  function remLabel(v) { var r = EM.REMINDS.filter(function (x) { return x[0] === v; })[0]; return r ? r[1] : ''; }
  function defaultTime(date) {
    if (date !== D.today()) return '09:00';
    var h = new Date().getHours() + 1; if (h > 23) h = 23;
    return D.pad(h) + ':00';
  }
  function remHtml() {
    var t = U.t, has = !!t.time;
    if (U.remOpen) {
      var d = U.rem;
      return '<span class="lbl">Reminder</span><div class="rem-panel"><div class="row2"><div><label for="r-time">Time</label><input id="r-time" class="inp" type="time" value="' + esc(d.time) + '"></div>' +
        '<div><label for="r-dur">Duration</label><select id="r-dur" class="sel">' + opts(EM.DURATIONS, d.dur, durLabel) + '</select></div></div>' +
        '<div style="margin-top:12px"><label for="r-when">Remind me</label><select id="r-when" class="sel">' + opts(EM.REMINDS, d.remind) + '</select></div>' +
        '<p class="help" id="r-help">Choose the time, how long it lasts and when to be reminded, then press the button. The Google Calendar event is created when you save the task.</p>' +
        '<div class="rem-actions"><button type="button" class="btn sm ghost" data-act="rem-cancel">Cancel</button><button type="button" class="btn sm" data-act="rem-add">' + ic('bell', 15) + (has ? 'Update reminder' : 'Add reminder') + '</button></div></div>';
    }
    if (has) {
      return '<span class="lbl">Reminder</span><div class="rem-chip"><span class="rc-ic">' + ic('bell', 18) + '</span><div><b>' + esc(t.time) + ' · ' + durLabel(t.dur) + '</b><small>' + (t.remind == null ? 'Scheduled, no pop-up reminder' : remLabel(t.remind) + ' · on Google Calendar') + '</small></div>' +
        '<button type="button" class="btn sm ghost" data-act="rem-edit">Edit</button><button type="button" class="icon-btn sm" data-act="rem-remove" data-tip="Remove reminder" aria-label="Remove reminder">' + ic('x', 16) + '</button></div>';
    }
    return '<span class="lbl">Reminder</span><button type="button" class="btn ghost rem-add-btn" data-act="rem-open">' + ic('bell', 18) + ' Add reminder</button><p class="help">Set a time, duration and when to be reminded. It shows up in your Google Calendar.</p>';
  }
  function renderRem(focusId) { var b = $('#rem-box'); if (!b) return; b.innerHTML = remHtml(); if (focusId) { var f = $('#' + focusId); if (f) f.focus(); } }

  function drawerHtml() {
    var t = U.t;
    return '<div class="dr-h"><h2>' + (U.isNew ? 'New task' : 'Task details') + '</h2><button type="button" class="icon-btn" data-act="drawer-close" aria-label="Close">' + ic('x') + '</button></div>' +
      '<div class="dr-b">' +
      '<div class="field"><label for="f-text">What needs to be done?</label><input id="f-text" class="inp" maxlength="500" autocomplete="off" placeholder="e.g. Send the project proposal" value="' + esc(t.text) + '"></div>' +
      '<div class="field"><span class="lbl">Quadrant</span><div class="qpick" id="f-q">' + qpick(t.q) + '</div>' +
      '<div class="helper" id="helper"><button type="button" data-act="helper-toggle">' + ic('wand', 16) + ' Not sure? Help me decide</button>' +
      '<div class="hb"><div><div class="in">' + yn('imp', 'Does it help a goal that matters to you?', U.imp) + yn('urg', 'Does it need action today or soon?', U.urg) + '<p class="help">Important = it moves a goal or protects something you care about. Urgent = a real deadline or consequence within a day or two.</p><p class="help" id="wiz-out"></p></div></div></div></div></div>' +
      '<div class="field"><label for="f-date">Date</label><input id="f-date" class="inp" type="date" value="' + esc(t.date) + '"></div>' +
      '<div class="field" id="rem-box">' + remHtml() + '</div>' +
      '<div class="field"><label for="f-note">Notes</label><textarea id="f-note" class="txa" maxlength="20000" placeholder="Details, links, next steps…">' + esc(t.note) + '</textarea></div>' +
      (U.isNew ? '' : '<div class="switch"><span>Mark as done</span><button type="button" class="tog" role="switch" id="f-done" data-act="drawer-done" aria-checked="' + !!t.done + '" aria-label="Mark as done"></button></div>') +
      '</div>' +
      '<div class="dr-f">' + (U.isNew ? '' : '<button type="button" class="btn danger" data-act="drawer-delete" aria-label="Delete task">' + ic('trash', 18) + '</button>') +
      '<button type="button" class="btn ghost" data-act="drawer-close">Cancel</button><button type="button" class="btn" data-act="drawer-save">' + (U.isNew ? 'Add task' : 'Save changes') + '</button></div>';
  }
  function updateHelp() {
    var tm = $('#f-time').value, sel = $('#f-remind'), h = $('#f-help');
    sel.disabled = !tm;
    if (!tm) { h.textContent = 'Add a time to put this task on your Google Calendar.'; return; }
    var r = sel.value;
    h.textContent = r === '' ? 'No Calendar event will be created.' : 'A Calendar event with a popup reminder will be created, and kept in sync.';
  }
  EM.openTask = function (id) { var t = S.tasks[id]; if (!t) return; openDrawer(Object.assign({}, t), false); };
  EM.openNew = function (preset) { openDrawer(EM.newTask(preset), true); };
  function openDrawer(t, isNew) {
    EM.closeMenu(); EM.closeModal();
    U = { t: t, isNew: isNew, touchedRemind: !isNew, imp: undefined, urg: undefined, remOpen: false, rem: null };
    var d = $('#drawer');
    d.innerHTML = drawerHtml();
    layer = 'drawer'; scrim(true); d.classList.add('on'); d.setAttribute('aria-hidden', 'false');
    setTimeout(function () { var f = $('#f-text'); if (f && isNew) f.focus(); }, 380);
  }
  EM.closeDrawer = function () {
    if (layer !== 'drawer') return;
    $('#drawer').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); layer = null; scrim(false); U = null;
  };
  function readDrawer() {
    var t = U.t;
    t.text = $('#f-text').value.trim();
    t.date = D.isDate($('#f-date').value) ? $('#f-date').value : t.date;
    t.note = $('#f-note').value;
    return t;
  }
  Object.assign(EM.acts, {
    'drawer-close': function () { EM.closeDrawer(); },
    'pick-q': function (el) { U.t.q = el.dataset.q; $$('#f-q button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.q === U.t.q)); }); },
    'helper-toggle': function () { $('#helper').classList.toggle('open'); },
    'wiz': function (el) {
      U[el.dataset.k] = Number(el.dataset.v);
      $$('[data-act="wiz"][data-k="' + el.dataset.k + '"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); });
      if (U.imp !== undefined && U.urg !== undefined) {
        var q = U.imp ? (U.urg ? 'q1' : 'q2') : (U.urg ? 'q3' : 'q4');
        EM.acts['pick-q']({ dataset: { q: q } });
        $('#wiz-out').innerHTML = 'Suggested: <b>' + EM.QUADS[q].name + '</b>. ' + EM.QUADS[q].hint;
      }
    },
    'drawer-done': function (el) { var on = el.getAttribute('aria-checked') !== 'true'; el.setAttribute('aria-checked', String(on)); U.t.done = on; },
    'drawer-save': function () {
      var inp = $('#f-text');
      if (!inp.value.trim()) { inp.focus(); inp.animate && inp.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 }); EM.toast('Give the task a name first.'); return; }
      if (U.remOpen) { var rp = $('.rem-panel'); if (rp && rp.animate) rp.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 }); EM.toast('Finish the reminder first: press "Add reminder" or Cancel.'); return; }
      var wasNew = U.isNew, t = readDrawer();
      var prev = S.tasks[t.id];
      if (t.done && !(prev && prev.done)) t.doneAt = Date.now(); if (!t.done) t.doneAt = null;
      EM.putTask(t); EM.closeDrawer();
      EM.render({ flip: true });
      EM.toast(wasNew ? 'Task added to ' + EM.QUADS[t.q].name : 'Changes saved', { ms: 2000 });
    },
    'drawer-delete': function () {
      var id = U.t.id, removed = EM.delTask(id); EM.closeDrawer(); EM.render({ flip: true });
      EM.toast('Task deleted', { label: 'Undo', ms: 6000, onClick: function () { removed.eventId = ''; EM.putTask(removed); EM.render({ flip: true }); } });
    }
  });
  document.addEventListener('input', function (e) {
    if (layer !== 'drawer' || !U) return;
    if (e.target.id === 'f-time') {
      var sel = $('#f-remind');
      if (e.target.value && !U.touchedRemind && sel.value === '' && S.settings.defaultRemind != null) sel.value = String(S.settings.defaultRemind);
      if (!e.target.value) sel.value = '';
      updateHelp();
    }
  });
  document.addEventListener('change', function (e) {
    if (layer !== 'drawer' || !U) return;
    if (e.target.id === 'f-remind') { U.touchedRemind = true; updateHelp(); }
  });

  // ---------------------------------------------------------------- generic modal (confirm, search)
  var modalResolve = null, searchState = null;
  EM.closeModal = function (val) {
    var m = $('#modal');
    if (layer !== 'modal') return;
    m.classList.remove('on'); layer = null; scrim(false); searchState = null;
    var r = modalResolve; modalResolve = null; if (r) r(val === true);
  };
  EM.confirm = function (o) {
    return new Promise(function (resolve) {
      EM.closeDrawer();
      modalResolve = resolve;
      $('#modal').innerHTML = '<div class="m-b"><h2>' + esc(o.title) + '</h2><p>' + esc(o.body) + '</p></div><div class="m-f"><button type="button" class="btn ghost" data-act="modal-cancel">Cancel</button><button type="button" class="btn ' + (o.danger ? 'danger' : '') + '" data-act="modal-ok">' + esc(o.ok || 'OK') + '</button></div>';
      layer = 'modal'; scrim(true); $('#modal').classList.add('on');
      setTimeout(function () { var b = $('[data-act="modal-ok"]'); if (b) b.focus(); }, 300);
    });
  };
  EM.acts['modal-cancel'] = function () { EM.closeModal(false); };
  EM.acts['modal-ok'] = function () { EM.closeModal(true); };

  EM.openSearch = function () {
    EM.closeDrawer(); EM.closeMenu();
    if (layer === 'modal') EM.closeModal(false);
    searchState = { q: '', i: 0, list: [] };
    $('#modal').innerHTML = '<div class="search-box">' + ic('search', 20) + '<input id="s-in" type="search" autocomplete="off" placeholder="Search tasks and notes…" aria-label="Search tasks"></div><div class="search-res" id="s-res"></div>';
    layer = 'modal'; scrim(true); $('#modal').classList.add('on');
    searchRender();
    setTimeout(function () { var i = $('#s-in'); if (i) i.focus(); }, 250);
  };
  function searchRender() {
    var q = searchState.q.trim().toLowerCase();
    var list = EM.all().filter(function (t) { return !q || t.text.toLowerCase().indexOf(q) >= 0 || (t.note || '').toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).slice(0, 30);
    searchState.list = list; searchState.i = Math.min(searchState.i, Math.max(0, list.length - 1));
    $('#s-res').innerHTML = list.length ? list.map(function (t, i) {
      return '<button type="button" class="sr-item' + (i === searchState.i ? ' act' : '') + '" data-act="search-open" data-id="' + esc(t.id) + '"><i class="qdot ' + t.q + '"></i><span style="min-width:0"><b>' + esc(t.text) + '</b><small>' + EM.fmtDate(t.date, 'short') + ' · ' + EM.QUADS[t.q].name + (t.done ? ' · Done' : '') + '</small></span></button>';
    }).join('') : '<div class="empty"><b>' + (q ? 'No matches' : 'No tasks yet') + '</b>' + (q ? 'Try a different word.' : 'Add your first task to see it here.') + '</div>';
  }
  document.addEventListener('input', function (e) { if (e.target.id === 's-in' && searchState) { searchState.q = e.target.value; searchState.i = 0; searchRender(); } });
  EM.acts['search-open'] = function (el) { var id = el.dataset.id; EM.closeModal(false); EM.openTask(id); };

  // ---------------------------------------------------------------- mobile "More" menu
  EM.closeMenu = function () { var m = $('#menu'); if (m && m.classList.contains('on')) { m.classList.remove('on'); if (layer === 'menu') { layer = null; scrim(false); } } };
  EM.acts['nav-more'] = function () {
    var m = $('#menu');
    if (m.classList.contains('on')) { EM.closeMenu(); return; }
    EM.closeDrawer(); layer = 'menu'; m.classList.add('on'); scrim(true);
  };

  // ---------------------------------------------------------------- global shortcuts + scrim
  document.addEventListener('click', function (e) { if (e.target.id === 'scrim') EM.closeLayers(); });
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if (e.key === 'Escape') { if (layer) { e.preventDefault(); layer === 'modal' ? EM.closeModal(false) : EM.closeLayers(); } return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); EM.openSearch(); return; }
    if (layer === 'modal' && searchState) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var n = searchState.list.length; if (n) { searchState.i = (searchState.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; searchRender(); var a = $('.sr-item.act'); if (a) a.scrollIntoView({ block: 'nearest' }); } return; }
      if (e.key === 'Enter') { var t = searchState.list[searchState.i]; if (t) { e.preventDefault(); EM.closeModal(false); EM.openTask(t.id); } return; }
    }
    if (layer === 'drawer' && U) {
      if (e.key === 'Enter' && e.target.id === 'f-text') { e.preventDefault(); EM.acts['drawer-save'](); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); EM.acts['drawer-save'](); }
      return;
    }
    if (!typing && !layer && !e.ctrlKey && !e.metaKey && !e.altKey && S.loaded) {
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); EM.openNew(); }
      else if (e.key === '/') { e.preventDefault(); EM.openSearch(); }
    }
  });

  // ---------------------------------------------------------------- drag & drop (mouse + touch via pointer events)
  document.addEventListener('pointerdown', function (e) {
    var grip = e.target.closest && e.target.closest('.grip');
    if (!grip || (e.button !== undefined && e.button !== 0)) return;
    var row = grip.closest('.trow'); if (!row) return;
    e.preventDefault();
    var id = row.dataset.id, rect = row.getBoundingClientRect();
    var ghost = row.cloneNode(true);
    ghost.classList.add('drag-ghost'); ghost.removeAttribute('data-flip');
    ghost.style.width = rect.width + 'px'; ghost.style.left = rect.left + 'px'; ghost.style.top = rect.top + 'px';
    document.body.appendChild(ghost);
    row.classList.add('dragging-src'); S.dragging = true; document.body.style.userSelect = 'none';
    var offX = e.clientX - rect.left, offY = e.clientY - rect.top, drop = null, line = document.createElement('div'), lastY = e.clientY, raf = 0;
    line.className = 'drop-line';
    function over(ev) {
      ghost.style.left = (ev.clientX - offX) + 'px'; ghost.style.top = (ev.clientY - offY) + 'px'; lastY = ev.clientY;
      ghost.style.display = 'none'; var under = document.elementFromPoint(ev.clientX, ev.clientY); ghost.style.display = '';
      $$('.quad.over').forEach(function (q) { q.classList.remove('over'); });
      var quad = under && under.closest('.quad');
      if (!quad) { line.remove(); drop = null; return; }
      quad.classList.add('over');
      var list = quad.querySelector('.tlist'), rows = $$('.trow:not(.dragging-src)', list), idx = rows.length;
      for (var i = 0; i < rows.length; i++) { var r = rows[i].getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { idx = i; break; } }
      if (rows[idx]) list.insertBefore(line, rows[idx]); else list.appendChild(line);
      drop = { q: quad.dataset.q, index: idx };
    }
    function scrollLoop() {
      if (!S.dragging) return;
      var list = $('.quad.over .tlist'), moved = false;
      if (list && list.scrollHeight > list.clientHeight + 2) {
        var lr = list.getBoundingClientRect();
        if (lastY < lr.top + 40) { list.scrollTop -= 10; moved = true; } else if (lastY > lr.bottom - 40) { list.scrollTop += 10; moved = true; }
      }
      if (!moved) { var sc = EM.scroller(); if (lastY < 90) sc.scrollBy(0, -14); else if (lastY > window.innerHeight - 90) sc.scrollBy(0, 14); }
      raf = requestAnimationFrame(scrollLoop);
    }
    raf = requestAnimationFrame(scrollLoop);
    function end(ev) {
      window.removeEventListener('pointermove', over); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end);
      cancelAnimationFrame(raf); ghost.remove(); line.remove(); row.classList.remove('dragging-src');
      $$('.quad.over').forEach(function (q) { q.classList.remove('over'); });
      S.dragging = false; document.body.style.userSelect = '';
      if (drop && ev.type === 'pointerup') { EM.moveTask(id, drop.q, drop.index); EM.render({ flip: true }); }
    }
    window.addEventListener('pointermove', over); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  });

  // ---------------------------------------------------------------- arrange-quadrants and "how to choose" windows
  function showModal(html) {
    if (layer === 'modal') { $('#modal').innerHTML = html; return; }
    EM.closeDrawer(); EM.closeMenu();
    $('#modal').innerHTML = html; layer = 'modal'; scrim(true); $('#modal').classList.add('on');
  }
  EM.openLayout = function () {
    showModal('<div class="m-b"><h2>Arrange quadrants</h2><p style="margin-bottom:16px">Choose which quadrant sits in each corner. It applies to the Dashboard summary and to the Matrix.</p>' + EM.layoutEditorHtml() + '</div><div class="m-f"><button type="button" class="btn" data-act="modal-ok">Done</button></div>');
  };
  EM.openTips = function () {
    var rows = [['q1', 'Urgent + Important', 'Do it today, first.'], ['q2', 'Important, not urgent', 'Pick a date and time. Protect it.'], ['q3', 'Urgent, not important', 'Hand it off, batch it or keep it short.'], ['q4', 'Neither', 'Delete it or park it.']];
    showModal('<div class="m-b"><h2>How to choose a quadrant</h2><p>Ask two questions, in this order:</p>' +
      '<ol class="how"><li><b>Urgent?</b> Is there a real deadline or consequence in the next day or two, or is someone waiting on you right now?</li><li><b>Important?</b> Does it move a goal, or protect health, money, people or commitments you care about?</li></ol>' +
      '<div class="tipgrid">' + rows.map(function (r) { return '<div class="tg ' + r[0] + '"><b>' + EM.QUADS[r[0]].name + '</b><span>' + r[1] + '</span><em>' + r[2] + '</em></div>'; }).join('') + '</div>' +
      '<p class="help">Stuck? Ask "What happens if I do this in two days?" (urgent) and "Will I care about this in a month?" (important).</p></div>' +
      '<div class="m-f"><button type="button" class="btn ghost" data-act="tips-guide">Read the full guide</button><button type="button" class="btn" data-act="modal-ok">Got it</button></div>');
  };
  EM.acts['tips-guide'] = function () {
    EM.closeModal(false); EM.go('guide');
    setTimeout(function () { var t = document.getElementById('g-decide'); if (t) t.scrollIntoView({ behavior: EM.reduced ? 'auto' : 'smooth', block: 'start' }); }, 650);
  };

  // ---------------------------------------------------------------- reminder acts
  function openRem() { var t = U.t; U.remOpen = true; U.rem = { time: t.time || defaultTime(t.date), dur: t.dur || EM.S.settings.defaultDuration || 30, remind: t.time ? t.remind : EM.S.settings.defaultRemind }; renderRem('r-time'); }
  Object.assign(EM.acts, {
    'rem-open': openRem, 'rem-edit': openRem,
    'rem-cancel': function () { U.remOpen = false; renderRem(); },
    'rem-remove': function () { U.t.time = ''; U.t.remind = null; renderRem(); },
    'rem-add': function () {
      var tm = $('#r-time').value;
      if (!tm) { var inp = $('#r-time'); inp.focus(); if (inp.animate) inp.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 260 }); var h = $('#r-help'); if (h) { h.textContent = 'Choose a time first.'; h.style.color = 'var(--q1)'; } return; }
      var w = $('#r-when').value;
      U.t.time = tm; U.t.dur = Number($('#r-dur').value) || 30; U.t.remind = w === '' ? null : Number(w);
      U.remOpen = false; renderRem();
      EM.toast(U.t.remind == null ? 'Time saved. Save the task to keep it.' : 'Reminder added. It is created on Google Calendar when you save the task.', { ms: 2600 });
    }
  });

  // ---------------------------------------------------------------- tooltips (hover or keyboard focus)
  var tipEl = null, tipTimer = null, tipFor = null, TIPSEL = '[data-tip],button[aria-label],[title]';
  function tipText(el) {
    var t = el.getAttribute('data-tip'); if (t) return t;
    if (el.getAttribute('title')) { t = el.getAttribute('title'); el.setAttribute('data-tip', t); el.removeAttribute('title'); return t; }
    var a = el.getAttribute('aria-label');
    return a && el.tagName === 'BUTTON' && !el.textContent.trim() ? a : '';
  }
  function showTip(el) {
    var t = tipText(el); if (!t) return;
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'em-tip'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
    tipEl.textContent = t; tipEl.classList.remove('on'); tipEl.style.left = '0px'; tipEl.style.top = '0px';
    var r = el.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    var x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8), y = r.top < h + 16 ? r.bottom + 8 : r.top - h - 8;
    tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px'; tipFor = el;
    requestAnimationFrame(function () { if (tipFor === el) tipEl.classList.add('on'); });
  }
  function hideTip() { clearTimeout(tipTimer); tipFor = null; if (tipEl) tipEl.classList.remove('on'); }
  var canHover = !!(window.matchMedia && window.matchMedia('(hover: hover)').matches);
  document.addEventListener('mouseover', function (e) {
    if (!canHover || !e.target.closest) return;
    var el = e.target.closest(TIPSEL); if (!el || el === tipFor) return;
    clearTimeout(tipTimer); tipTimer = setTimeout(function () { showTip(el); }, 300);
  });
  document.addEventListener('mouseout', function (e) {
    var el = e.target.closest && e.target.closest(TIPSEL);
    if (el && (!e.relatedTarget || !el.contains(e.relatedTarget))) hideTip();
  });
  document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches(':focus-visible')) { var el = e.target.closest(TIPSEL); if (el) showTip(el); } });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('click', hideTip, true);
  document.addEventListener('keydown', hideTip, true);
  window.addEventListener('scroll', hideTip, true);

  // ---------------------------------------------------------------- shared window + date-range window
  EM.showModal = showModal;
  EM.openRange = function () {
    showModal('<div class="m-b"><h2>Choose a date range</h2><p style="margin-bottom:14px">The weekly chart and its completion rate follow this range. The default is the current week.</p>' + EM.rangeEditorHtml() + '</div><div class="m-f"><button type="button" class="btn" data-act="modal-ok">Done</button></div>');
  };
})();
