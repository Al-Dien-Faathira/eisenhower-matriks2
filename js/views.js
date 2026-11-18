/* Eisenhower Matrix — screens: Dashboard, Matrix, Calendar, History, Guide, Settings. */
(function () {
  'use strict';
  var EM = window.EM, S = EM.S, $ = EM.$, $$ = EM.$$, esc = EM.esc, ic = EM.ic, D = EM.D, QU = EM.QUADS, QK = EM.QKEYS;

  function ri(i) { return ' style="--i:' + i + '"'; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function firstName() { return String(S.user.name || 'there').split(' ')[0]; }
  function safeColor(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : ''; }
  function nowStamp() { var n = new Date(); return D.str(n) + 'T' + D.pad(n.getHours()) + ':' + D.pad(n.getMinutes()); }

  // ---------------------------------------------------------------- shared: task row
  function taskRow(t, o) {
    o = o || {};
    var late = !t.done && t.date < D.today(), meta = [];
    if (o.date) meta.push('<span class="' + (late ? 'late' : '') + '">' + ic('calendar', 13) + (late ? 'Overdue · ' + EM.fmtDate(t.date, 'md') : EM.relDay(t.date)) + '</span>');
    else if (late) meta.push('<span class="late">' + ic('calendar', 13) + 'Overdue · ' + EM.fmtDate(t.date, 'md') + '</span>');
    if (o.quad) meta.push('<span><i class="qdot ' + t.q + '"></i>' + QU[t.q].name + '</span>');
    if (t.time) meta.push('<span>' + ic('clock', 13) + esc(t.time) + '</span>');
    if (t.time && t.remind != null) meta.push('<span title="Google Calendar reminder">' + ic('bell', 13) + '</span>');
    if (t.note) meta.push('<span title="Has notes">' + ic('note', 13) + '</span>');
    return '<div class="trow' + (t.done ? ' is-done' : '') + '" data-id="' + esc(t.id) + '" data-flip="' + (o.k || 'r') + esc(t.id) + '"' + (o.leave ? ' data-leave="1"' : '') + '>' +
      (o.grip ? '<span class="grip" title="Drag to move" aria-label="Drag to move">' + ic('drag', 16) + '</span>' : '') +
      '<button type="button" class="chk ' + t.q + '" data-act="toggle" data-id="' + esc(t.id) + '" aria-label="' + (t.done ? 'Mark as not done' : 'Mark as done') + '">' + ic('check', 15, 3) + '</button>' +
      '<div class="tx" data-act="open" data-id="' + esc(t.id) + '"><div class="ttl">' + esc(t.text) + '</div>' + (meta.length ? '<div class="tmeta">' + meta.join('') + '</div>' : '') + '</div></div>';
  }
  Object.assign(EM.acts, {
    'open': function (el) { EM.openTask(el.dataset.id); },
    'new': function () { EM.openNew({ date: S.view === 'calendar' ? S.cal.sel : S.view === 'matrix' ? S.date : D.today() }); },
    'search': function () { EM.openSearch(); },
    'theme': function (el) { EM.cycleTheme(el); },
    'nav': function (el) { EM.go(el.dataset.nav); },
    'toggle': function (el) {
      var row = el.closest('.trow'), id = el.dataset.id;
      if (row) {
        row.classList.toggle('is-done');
        if (row.dataset.leave && row.classList.contains('is-done')) setTimeout(function () { row.style.opacity = 0; row.style.transform = 'translateX(18px)'; }, 260);
      }
      EM.toggleDone(id);
      clearTimeout(EM._toggleT);
      EM._toggleT = setTimeout(function () { EM.render({ flip: true }); if (EM.refreshPanel) EM.refreshPanel(); }, 520);
    }
  });

  // ================================================================ DASHBOARD
  function dashStats() {
    var today = D.today(), all = EM.all();
    var tt = all.filter(function (t) { return t.date === today; });
    var openToday = tt.filter(function (t) { return !t.done; }).length, doneToday = tt.length - openToday;
    var overdue = all.filter(function (t) { return !t.done && t.date < today; });
    var rg = dashRange(), week = [], wkTotal = 0, wkDone = 0;
    for (var day = rg.from, guard = 0; day <= rg.to && guard < 10; day = D.add(day, 1), guard++) {
      var l = all.filter(function (t) { return t.date === day; }), dn = l.filter(function (t) { return t.done; }).length, byq = {};
      QK.forEach(function (q) { var lq = l.filter(function (t) { return t.q === q; }); byq[q] = { done: lq.filter(function (t) { return t.done; }).length, open: lq.filter(function (t) { return !t.done; }).length }; });
      week.push({ day: day, total: l.length, done: dn, q: byq }); wkTotal += l.length; wkDone += dn;
    }
    var doneDays = {}; all.forEach(function (t) { if (t.done && t.doneAt) doneDays[D.ofMs(t.doneAt)] = 1; });
    var streak = 0, cur = doneDays[today] ? today : D.add(today, -1);
    while (doneDays[cur]) { streak++; cur = D.add(cur, -1); }
    var best = 0, run = 0, prevDay = '';
    Object.keys(doneDays).sort().forEach(function (d) { run = prevDay && D.add(prevDay, 1) === d ? run + 1 : 1; if (run > best) best = run; prevDay = d; });
    var nowD = new Date(), nowMin = nowD.getHours() * 60 + nowD.getMinutes();
    var timed = tt.filter(function (t) { return t.time; });
    var plannedMin = timed.reduce(function (a, t) { return a + (t.dur || 30); }, 0);
    var leftMin = timed.filter(function (t) { return !t.done; }).reduce(function (a, t) { return a + (t.dur || 30); }, 0);
    var nextTask = timed.filter(function (t) { return !t.done && tmin(t.time) >= nowMin; }).sort(function (a, b) { return tmin(a.time) - tmin(b.time); })[0] || null;
    var focusN = tt.filter(function (t) { return t.q === 'q1' || t.q === 'q2'; }).length;
    var qp = {}; QK.forEach(function (q) { var lq = tt.filter(function (t) { return t.q === q; }); qp[q] = { done: lq.filter(function (t) { return t.done; }).length, total: lq.length }; });
    var wk0 = weekStartOf(today), wk1 = D.add(wk0, 6);
    var goalDone = all.filter(function (t) { var d = t.done ? (t.doneAt ? D.ofMs(t.doneAt) : t.date) : ''; return d && d >= wk0 && d <= wk1; }).length;
    var active = {}; QK.forEach(function (q) { active[q] = 0; });
    all.forEach(function (t) { if (!t.done && t.date <= today) active[t.q]++; });
    var lm = D.add(D.monday(today), -7), le = D.add(lm, 6);
    var lw = all.filter(function (t) { return t.date >= lm && t.date <= le; }), lwDone = lw.filter(function (t) { return t.done; });
    var lwQ = {}; QK.forEach(function (q) { lwQ[q] = lwDone.filter(function (t) { return t.q === q; }).length; });
    return { today: today, openToday: openToday, doneToday: doneToday, totalToday: tt.length, overdue: overdue, week: week, range: rg, wkDone: wkDone, best: Math.max(best, streak), nowMin: nowMin, plannedMin: plannedMin, leftMin: leftMin, timedN: timed.length, nextTask: nextTask, focusPct: tt.length ? Math.round(focusN / tt.length * 100) : null, qp: qp, goalDone: goalDone, wkRate: wkTotal ? Math.round(wkDone / wkTotal * 100) : 0, wkTotal: wkTotal, streak: streak, active: active, lw: { from: lm, to: le, total: lw.length, done: lwDone.length, q: lwQ } };
  }
  function insightText(st) {
    var tot = QK.reduce(function (a, q) { return a + st.active[q]; }, 0);
    if (!tot) return 'No open tasks for today. A perfect moment to plan something in <b>Schedule</b>.';
    if (st.active.q1 > 3) return 'You have <b>' + st.active.q1 + '</b> tasks in Do First. Pick the 3 that truly cannot wait and reschedule the rest.';
    if (st.active.q3 + st.active.q4 > st.active.q1 + st.active.q2) return 'Most open tasks are not important. Delegate or drop a few to protect your focus.';
    if (!st.active.q2) return 'Nothing in Schedule yet. Add one task that moves a long-term goal forward.';
    return 'Healthy balance. Keep protecting time for <b>Schedule</b>, that is where long-term progress happens.';
  }
  function reviewHtml(st) {
    var w = st.lw, rate = w.total ? Math.round(w.done / w.total * 100) : 0, q2s = w.done ? Math.round(w.q.q2 / w.done * 100) : 0, q4s = w.done ? Math.round(w.q.q4 / w.done * 100) : 0, tip;
    if (!w.total) tip = 'No tasks were planned last week. Try planning 3 tasks a day this week.';
    else if (st.overdue.length > 5) tip = plural(st.overdue.length, 'task') + ' are overdue. Reschedule, delegate or delete them so the list stays honest.';
    else if (w.done && q2s < 20) tip = 'Only ' + q2s + '% of finished work was in Schedule. Block time for important, non-urgent tasks this week.';
    else if (w.done && q4s > 25) tip = q4s + '% of finished work was low value. Consider dropping tasks like these.';
    else tip = 'Solid week. Keep protecting your Schedule time.';
    return '<div class="sumrow" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px"><div><b class="display" style="font-size:30px">' + w.done + '/' + w.total + '</b><span class="muted" style="font-size:12.5px">completed</span></div><div><b class="display" style="font-size:30px">' + rate + '%</b><span class="muted" style="font-size:12.5px">completion</span></div><div><b class="display" style="font-size:30px">' + q2s + '%</b><span class="muted" style="font-size:12.5px">in Schedule</span></div></div>' +
      '<div class="insight">' + ic('spark', 18) + '<span>' + esc(tip) + '</span></div>';
  }
  function upNextItems(events) {
    var today = D.today(), tom = D.add(today, 1), now = nowStamp(), linked = {}, items = [];
    EM.all().forEach(function (t) { if (t.eventId) linked[t.eventId] = 1; });
    (events || []).forEach(function (ev) {
      if (linked[ev.id]) return;
      var d = ev.start.slice(0, 10), e = ev.end.slice(0, 10);
      if (ev.allDay) { if (e < today || d > tom) return; items.push({ kind: 'ev', day: d < today ? today : d, sort: '00:00', time: 'All day', title: ev.title, sub: ev.cal, color: safeColor(ev.color) }); }
      else { if (d < today || d > tom || ev.end < now) return; items.push({ kind: 'ev', day: d, sort: ev.start.slice(11), time: ev.start.slice(11), title: ev.title, sub: ev.cal, color: safeColor(ev.color) }); }
    });
    EM.all().forEach(function (t) {
      if (!t.done && t.time && (t.date === today || t.date === tom) && (t.date + 'T' + t.time) >= today + 'T00:00') items.push({ kind: 'task', day: t.date, sort: t.time, time: t.time, title: t.text, sub: QU[t.q].name, q: t.q, id: t.id });
    });
    items.sort(function (a, b) { return (a.day < b.day ? -1 : a.day > b.day ? 1 : 0) || (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0); });
    return items.slice(0, 6);
  }
  function upNextHtml(events, err) {
    if (err) return '<div class="empty"><b>Google Calendar is not reachable</b>' + esc(err) + '<br><button type="button" class="btn sm ghost" style="margin-top:12px" data-act="upnext-retry">Try again</button></div>';
    if (events === null) return '<div class="skeleton" style="height:56px;margin-bottom:8px"></div><div class="skeleton" style="height:56px"></div>';
    var items = upNextItems(events);
    if (!items.length) return '<div class="empty"><b>Clear for now</b>No events or timed tasks today or tomorrow.</div>';
    var last = '', out = '';
    items.forEach(function (it) {
      if (it.day !== last) { out += '<div class="ag-sec" style="margin-top:' + (last ? 14 : 0) + 'px">' + EM.relDay(it.day) + '</div>'; last = it.day; }
      out += '<div class="evt' + (it.kind === 'task' ? ' task ' + it.q : '') + '"' + (it.kind === 'task' ? ' data-act="open" data-id="' + esc(it.id) + '"' : (it.color ? ' style="border-left-color:' + it.color + '"' : '')) + '><span class="tm">' + esc(it.time) + '</span><div><b>' + esc(it.title) + '</b><small>' + esc(it.sub) + '</small></div></div>';
    });
    return out;
  }
  function fillUpNext(root, force) {
    var box = $('#upnext', root); if (!box) return;
    if (S.upTab === 'deadlines') { box.innerHTML = deadlinesHtml(); return; }
    var from = D.today(), to = D.add(from, 1), cached = EM.cachedEvents(from, to);
    if (cached && !force) { box.innerHTML = loadHtml(cached) + upNextHtml(cached); return; }
    box.innerHTML = upNextHtml(null);
    EM.loadEvents(from, to, force).then(function (ev) { var b = $('#upnext'); if (b && S.upTab !== 'deadlines') b.innerHTML = loadHtml(ev) + upNextHtml(ev); })
      .catch(function (e) { var b = $('#upnext'); if (b && S.upTab !== 'deadlines') b.innerHTML = upNextHtml([], e.message); });
  }
  EM.acts['upnext-retry'] = function () { fillUpNext($('#view'), true); };
  EM.acts['goto-q'] = function (el) { EM.openPanel({ kind: 'quad', q: el.dataset.q }); };
  EM.acts['quick-add'] = function () {
    var v = (S.drafts.quick || '').trim(); S.drafts.quick = '';
    var i = $('[data-draft="quick"]'); if (i) i.value = '';
    EM.openNew({ text: v, date: D.today() });
  };
  EM.acts['overdue-today'] = function () {
    var today = D.today(), list = EM.all().filter(function (t) { return !t.done && t.date < today; });
    if (!list.length) return;
    var prev = list.map(function (t) { return { id: t.id, date: t.date }; });
    list.forEach(function (t) { t.date = today; EM.putTask(t); });
    EM.render({ flip: true }); if (EM.refreshPanel) EM.refreshPanel();
    EM.toast(plural(list.length, 'task') + ' moved to today', { label: 'Undo', ms: 6000, onClick: function () { prev.forEach(function (p) { var t = S.tasks[p.id]; if (t) { t.date = p.date; EM.putTask(t); } }); EM.render({ flip: true }); } });
  };

  // ---------------------------------------------------------------- date range for the weekly chart (default: the current week)
  S.dash = S.dash || { from: '', to: '' };
  function weekStartOf(s) { var d = D.parse(s), back = S.settings.weekStart === 0 ? d.getDay() : (d.getDay() + 6) % 7; d.setDate(d.getDate() - back); return D.str(d); }
  function dashRange() {
    if (S.dash.from && S.dash.to && S.dash.from <= S.dash.to) return { from: S.dash.from, to: S.dash.to, auto: false };
    var s = weekStartOf(D.today()); return { from: s, to: D.add(s, 6), auto: true };
  }
  EM.dashRange = dashRange;
  var RG_PRESETS = [['week', 'This week'], ['last', 'Last week'], ['7d', 'Last 7 days']];
  function presetRange(p) {
    var t = D.today(), s;
    if (p === 'week') return null;
    if (p === 'last') { s = D.add(weekStartOf(t), -7); return [s, D.add(s, 6)]; }
    return [D.add(t, -6), t];
  }
  EM.rangeEditorHtml = function () {
    var rg = dashRange();
    var pills = RG_PRESETS.map(function (p) {
      var r = presetRange(p[0]), on = r ? (rg.from === r[0] && rg.to === r[1] && !rg.auto) : rg.auto;
      return '<button type="button" data-act="rg-preset" data-p="' + p[0] + '" aria-pressed="' + on + '">' + p[1] + '</button>';
    }).join('');
    return '<div class="rg-ed"><div class="seg lay-presets">' + pills + '</div><div class="row2"><div><label for="rg-from">From</label><input id="rg-from" data-rg="from" class="inp" type="date" value="' + rg.from + '"></div><div><label for="rg-to">To</label><input id="rg-to" data-rg="to" class="inp" type="date" value="' + rg.to + '"></div></div><p class="help">A range covers at most 7 days and can start on any date. "This week" goes back to the automatic range (' + EM.fmtDate(weekStartOf(D.today()), 'md') + ' – ' + EM.fmtDate(D.add(weekStartOf(D.today()), 6), 'md') + ').</p></div>';
  };
  function refreshRangeWindow() { if ($('#modal.on .rg-ed')) EM.openRange(); }
  EM.acts['open-range'] = function () { EM.openRange(); };
  EM.acts['rg-preset'] = function (el) {
    var r = presetRange(el.dataset.p);
    if (r) { S.dash.from = r[0]; S.dash.to = r[1]; } else { S.dash.from = ''; S.dash.to = ''; }
    EM.render({ flip: true, soft: true }); refreshRangeWindow();
  };
  document.addEventListener('change', function (e) {
    var k = e.target.dataset && e.target.dataset.rg; if (!k) return;
    var f = $('#rg-from').value, t = $('#rg-to').value; if (!D.isDate(f) || !D.isDate(t)) return;
    if (k === 'from') { if (t < f || D.diff(t, f) > 6) t = D.add(f, 6); }
    else { if (t < f) f = t; if (D.diff(t, f) > 6) { f = D.add(t, -6); EM.toast('Ranges are limited to 7 days.', { ms: 1800 }); } }
    S.dash.from = f; S.dash.to = t;
    EM.render({ flip: true, soft: true }); refreshRangeWindow();
  });

  // ---------------------------------------------------------------- dashboard extras: time helpers, calendar load, deadlines, streak, goal
  S.upTab = S.upTab || 'today';
  function tmin(s) { var p = String(s).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function fmtMins(m) { m = Math.max(0, Math.round(m)); var h = Math.floor(m / 60), r = m % 60; return h ? h + 'h' + (r ? ' ' + r + 'm' : '') : r + 'm'; }
  function hm(m) { return D.pad(Math.floor(m / 60)) + ':' + D.pad(m % 60); }
  /** Busy and free time for the rest of today (08:00 to 20:00) from Google Calendar events. */
  var ldItems = [], ldTip = null, ldTimer = null;
  function loadHtml(events) {
    var today = D.today(), W0 = 480, W1 = 1200, total = W1 - W0, items = [], linked = {};
    EM.all().forEach(function (t) { if (t.eventId) linked[t.eventId] = 1; });
    (events || []).forEach(function (ev) {
      if (ev.allDay || linked[ev.id]) return;                                   // a task's own calendar event is shown as the task
      var d = ev.start.slice(0, 10), e = ev.end.slice(0, 10); if (d > today || e < today) return;
      items.push({ s: d < today ? 0 : tmin(ev.start.slice(11)), e: e > today ? 1440 : tmin(ev.end.slice(11)), title: ev.title, kind: 'event' });
    });
    EM.all().filter(function (t) { return t.date === today && t.time && !t.done; }).forEach(function (t) { var s = tmin(t.time); items.push({ s: s, e: s + (t.dur || 30), title: t.text, kind: 'task', q: t.q }); });
    ldItems = items;
    var iv = items.map(function (x) { return [Math.max(x.s, W0), Math.min(x.e, W1)]; }).filter(function (x) { return x[1] > x[0]; }).sort(function (a, b) { return a[0] - b[0]; });
    var merged = []; iv.forEach(function (x) { var l = merged[merged.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else merged.push([x[0], x[1]]); });
    var now = new Date(), nm = now.getHours() * 60 + now.getMinutes(), S0 = Math.min(Math.max(nm, W0), W1);
    var busy = 0, cur = S0, best = { len: 0, at: S0 };
    merged.forEach(function (x) { var a = Math.max(x[0], S0), b = x[1]; if (b <= a) return; busy += b - a; if (a - cur > best.len) best = { len: a - cur, at: cur }; cur = Math.max(cur, b); });
    if (W1 - cur > best.len) best = { len: W1 - cur, at: cur };
    var free = (W1 - S0) - busy;
    var segs = '<i class="ld-past" style="width:' + ((S0 - W0) / total * 100) + '%"></i>' + items.map(function (x) {
      var a = Math.max(x.s, W0), b = Math.min(x.e, W1); if (b <= a) return '';
      return '<i class="ld-seg' + (x.kind === 'task' ? ' t ' + x.q : '') + '" style="left:' + ((a - W0) / total * 100) + '%;width:' + ((b - a) / total * 100) + '%"></i>';
    }).join('') + (nm >= W0 && nm <= W1 ? '<i class="ld-now" style="left:' + ((nm - W0) / total * 100) + '%"></i>' : '') + '<i class="ld-hover"></i>';
    return '<div class="load"><div class="ld-top"><span><b>Today’s schedule</b> · busy ' + fmtMins(busy) + ' · free ' + fmtMins(free) + '</span><a class="link" data-act="nav" data-nav="calendar" href="#">Open ' + ic('arrow', 13) + '</a></div>' +
      '<div class="ld-strip">' + segs + '</div>' +
      '<div class="ld-note">' + (best.len >= 30 ? 'Longest free block: ' + fmtMins(best.len) + ' (' + hm(best.at) + '–' + hm(best.at + best.len) + ')' : 'No free block of 30 minutes or more left today.') + ' · Hover the bar to see what is at each time.</div></div>';
  }
  /** What is at a given minute of today: the items covering it, or the free block around it. */
  function ldInfo(min) {
    var hit = ldItems.filter(function (x) { return min >= x.s && min < x.e; }).sort(function (a, b) { return a.s - b.s; });
    if (hit.length) return hit.map(function (x) { return '<b>' + esc(x.title) + '</b> ' + hm(x.s) + '–' + hm(Math.min(x.e, 1440)) + ' · ' + (x.kind === 'task' ? QU[x.q].name + ' task' : 'Google Calendar'); });
    var before = Math.max.apply(null, [480].concat(ldItems.filter(function (x) { return x.e <= min; }).map(function (x) { return Math.max(x.e, 480); })));
    var after = Math.min.apply(null, [1200].concat(ldItems.filter(function (x) { return x.s > min; }).map(function (x) { return Math.min(x.s, 1200); })));
    return ['Free ' + hm(before) + '–' + hm(after) + ' (' + fmtMins(after - before) + ')'];
  }
  function hideLd() { clearTimeout(ldTimer); if (ldTip) ldTip.classList.remove('on'); var hv = document.querySelector('.ld-hover'); if (hv) hv.style.opacity = 0; }
  function showLd(e, strip) {
    var r = strip.getBoundingClientRect(), pct = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), min = Math.min(1199, Math.round(480 + pct * 720));
    var hv = strip.querySelector('.ld-hover'); if (hv) { hv.style.left = (pct * 100) + '%'; hv.style.opacity = 1; }
    if (!ldTip) { ldTip = document.createElement('div'); ldTip.className = 'ld-tip'; document.body.appendChild(ldTip); }
    ldTip.innerHTML = '<div class="lt-h">' + hm(min) + '</div>' + ldInfo(min).map(function (l) { return '<div class="lt-l">' + l + '</div>'; }).join('');
    var w = ldTip.offsetWidth, h = ldTip.offsetHeight, x = Math.min(Math.max(8, e.clientX - w / 2), window.innerWidth - w - 8), y = r.top - h - 10 < 8 ? r.bottom + 10 : r.top - h - 10;
    ldTip.style.left = x + 'px'; ldTip.style.top = y + 'px'; ldTip.classList.add('on');
  }
  document.addEventListener('mousemove', function (e) { var strip = e.target.closest && e.target.closest('.ld-strip'); if (strip) showLd(e, strip); else if (ldTip && ldTip.classList.contains('on')) hideLd(); });
  document.addEventListener('click', function (e) { var strip = e.target.closest && e.target.closest('.ld-strip'); if (strip) { showLd(e, strip); clearTimeout(ldTimer); ldTimer = setTimeout(hideLd, 3500); } });   // touch screens: tap the bar
  /** Tasks due in the next 7 days; Schedule tasks within two days are flagged because they are about to turn urgent. */
  function deadlinesHtml() {
    var today = D.today(), end = D.add(today, 7);
    var list = EM.all().filter(function (t) { return !t.done && t.date > today && t.date <= end; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : QK.indexOf(a.q) - QK.indexOf(b.q); });
    if (!list.length) return '<div class="empty"><b>No deadlines ahead</b>Nothing is planned for the next 7 days.</div>';
    var risky = list.filter(function (t) { return t.q === 'q2' && D.diff(t.date, today) <= 2; }).length;
    return '<div class="dl-head"><b>' + plural(list.length, 'task') + '</b> in the next 7 days' + (risky ? ' · <span class="warnt">' + plural(risky, 'Schedule task') + ' getting urgent</span>' : '') + '</div>' +
      list.slice(0, 12).map(function (t) {
        var d = D.parse(t.date), near = t.q === 'q2' && D.diff(t.date, today) <= 2;
        return '<div class="evt task ' + t.q + '" data-act="open" data-id="' + esc(t.id) + '"><span class="tm">' + EM.F.wd.format(d) + ' ' + d.getDate() + '</span><div><b>' + esc(t.text) + '</b><small>' + QU[t.q].name + (t.time ? ' · ' + esc(t.time) : '') + (near ? ' · <span class="warnt">Getting urgent, schedule it now</span>' : '') + '</small></div></div>';
      }).join('');
  }
  EM.acts['up-tab'] = function (el) { S.upTab = el.dataset.tab; $$('.up-tabs button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); }); fillUpNext($('#view'), false); };
  EM.acts['show-day'] = function (el) { EM.openPanel({ kind: 'day', date: el.dataset.date }); };
  EM.openQuadProg = function () {
    var st = dashStats();
    var rows = EM.layout().map(function (q) { var c = st.qp[q], p = c.total ? Math.round(c.done / c.total * 100) : 0; return '<div class="qp-row"><span class="nm"><i class="qdot ' + q + '"></i>' + QU[q].name + '</span><div class="qbar ' + q + '"><i style="width:' + p + '%"></i></div><b>' + c.done + '/' + c.total + '</b></div>'; }).join('');
    EM.showModal('<div class="m-b"><h2>Progress by quadrant</h2><p style="margin-bottom:14px">Today’s tasks: finished out of planned.</p><div class="qp">' + rows + '</div><p class="help">' + (st.totalToday ? 'A good day has finished work in Do First and Schedule, not only in the lower quadrants.' : 'No tasks planned for today yet.') + '</p></div><div class="m-f"><button type="button" class="btn" data-act="modal-ok">Close</button></div>');
  };
  EM.openStreak = function () {
    var st = dashStats();
    EM.showModal('<div class="m-b"><h2>What is a streak?</h2><p>Your streak is the number of days in a row on which you finished at least one task. Today never breaks it while the day is still running.</p><div class="tipgrid"><div class="tg q2"><b>Current</b><span>' + plural(st.streak, 'day') + '</span></div><div class="tg q1"><b>Best</b><span>' + plural(st.best, 'day') + '</span></div></div><p class="help">Miss a whole day and the streak restarts from zero. One small finished task is enough to keep it alive.</p></div><div class="m-f"><button type="button" class="btn ghost" data-act="streak-guide">Read more in the Guide</button><button type="button" class="btn" data-act="modal-ok">Got it</button></div>');
  };
  EM.setGoal = function (n) {
    n = Math.max(0, Math.min(200, Math.round(Number(n) || 0)));
    S.settings.weeklyGoal = n; EM.saveCache();
    EM.call('api_saveSettings', { weeklyGoal: n }).catch(function (e) { EM.toast('Could not save the goal: ' + e.message); });
    EM.closeModal(false); EM.render({ flip: true, soft: true });
    EM.toast(n ? 'Weekly goal set to ' + plural(n, 'task') : 'Weekly goal turned off', { ms: 1800 });
  };
  EM.openGoal = function () {
    var g = S.settings.weeklyGoal | 0;
    EM.showModal('<div class="m-b"><h2>Weekly goal</h2><p style="margin-bottom:14px">How many tasks do you want to finish each week? Counted by the day you finish them.</p><div class="seg lay-presets">' + [5, 10, 15, 20, 30].map(function (n) { return '<button type="button" data-act="goal-pick" data-n="' + n + '" aria-pressed="' + (g === n) + '">' + n + '</button>'; }).join('') + '</div><label for="goal-in">Custom number</label><input id="goal-in" class="inp" type="number" min="0" max="200" value="' + g + '"></div><div class="m-f"><button type="button" class="btn ghost" data-act="goal-off">Turn off</button><button type="button" class="btn" data-act="goal-save">Save</button></div>');
  };
  Object.assign(EM.acts, {
    'show-quadprog': function () { EM.openQuadProg(); },
    'streak-info': function () { EM.openStreak(); },
    'streak-guide': function () { EM.closeModal(false); EM.go('guide'); setTimeout(function () { var t = document.getElementById('g-streak'); if (t) t.scrollIntoView({ behavior: EM.reduced ? 'auto' : 'smooth', block: 'start' }); }, 650); },
    'goal-edit': function () { EM.openGoal(); },
    'goal-pick': function (el) { var i = $('#goal-in'); if (i) i.value = el.dataset.n; $$('[data-act="goal-pick"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); }); },
    'goal-save': function () { EM.setGoal($('#goal-in').value); },
    'goal-off': function () { EM.setGoal(0); }
  });

  // ---------------------------------------------------------------- task list panel (open today, overdue, one quadrant) grouped by quadrant
  EM.panel = null;
  function panelHtml(p) {
    var today = D.today(), all = EM.all(), list, title, sub;
    if (p.kind === 'open') { list = all.filter(function (t) { return !t.done && t.date === today; }); title = 'Open today'; sub = 'Tasks planned for today that are not done yet, by quadrant.'; }
    else if (p.kind === 'overdue') { list = all.filter(function (t) { return !t.done && t.date < today; }); title = 'Overdue'; sub = 'Open tasks from earlier days. Finish them, move them to today or drop them.'; }
    else if (p.kind === 'day') { list = all.filter(function (t) { return t.date === p.date; }); title = EM.fmtDate(p.date, 'long'); sub = 'Everything planned for this day, by quadrant. Finished tasks are struck through.'; }
    else { list = all.filter(function (t) { return !t.done && t.date <= today && t.q === p.q; }); title = QU[p.q].name; sub = QU[p.q].tag + '. Open tasks for today and earlier.'; }
    var order = p.kind === 'quad' ? [p.q] : EM.layout();
    var groups = order.map(function (q) {
      var items = EM.sortTasks(list.filter(function (t) { return t.q === q; }));
      if (!items.length) return '';
      return '<div class="tp-group"><h3><i class="qdot ' + q + '"></i>' + QU[q].name + '<span class="count">' + items.length + '</span></h3><div class="tlist">' + items.map(function (t) { return taskRow(t, { date: p.kind === 'overdue' || p.kind === 'quad', k: 'p' }); }).join('') + '</div></div>';
    }).join('') || '<div class="empty"><b>' + (p.kind === 'overdue' ? 'Nothing overdue' : p.kind === 'day' ? 'Nothing planned' : 'Nothing open') + '</b>' + (p.kind === 'overdue' ? 'You are on track.' : 'All clear here.') + '</div>';
    return '<div class="m-b tpanel"><h2>' + esc(title) + ' <span class="muted">(' + list.length + ')</span></h2><p class="muted" style="margin-bottom:6px">' + sub + '</p>' + groups + '</div>' +
      '<div class="m-f">' + (p.kind === 'overdue' && list.length ? '<button type="button" class="btn ghost" data-act="overdue-today">Move all to today</button>' : '') +
      '<button type="button" class="btn ghost" data-act="panel-matrix">Open in Matrix</button><button type="button" class="btn" data-act="modal-ok">Close</button></div>';
  }
  EM.openPanel = function (p) { EM.panel = p; EM.showModal(panelHtml(p)); };
  EM.refreshPanel = function () { if (EM.panel && $('#modal.on .tpanel')) EM.showModal(panelHtml(EM.panel)); else EM.panel = null; };
  EM.acts['show-open'] = function () { EM.openPanel({ kind: 'open' }); };
  EM.acts['show-overdue'] = function () { EM.openPanel({ kind: 'overdue' }); };
  EM.acts['panel-matrix'] = function () {
    var p = EM.panel || {}, date = p.kind === 'day' ? p.date : D.today();
    if (p.kind === 'overdue') { var past = EM.all().filter(function (t) { return !t.done && t.date < date; }).map(function (t) { return t.date; }).sort(); if (past.length) date = past[past.length - 1]; }
    EM.closeModal(false); EM.go('matrix', { date: date, focusQ: p.kind === 'quad' ? p.q : null, force: true });
  };

  EM.views.dashboard = {
    title: 'Dashboard',
    fit: true,
    html: function () {
      var st = dashStats(), h = new Date().getHours(), greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
      var sub = st.openToday ? 'You have <b>' + plural(st.openToday, 'open task') + '</b> today' + (st.overdue.length ? ' and <b>' + st.overdue.length + ' overdue</b>' : '') + '.'
        : st.doneToday ? 'Everything planned for today is done. Nicely played.' : st.overdue.length ? plural(st.overdue.length, 'task') + ' overdue. A quick reschedule will clear your head.' : 'Nothing planned for today yet. Add your first task.';
      var pct = st.totalToday ? st.doneToday / st.totalToday : 0;
      var focus = EM.all().filter(function (t) { return !t.done && t.q === 'q1' && t.date <= st.today; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).slice(0, 5);
      var alt = !focus.length ? EM.all().filter(function (t) { return !t.done && t.q === 'q2' && t.date <= st.today; }).slice(0, 3) : [];
      var nd = st.week.length, max = Math.max.apply(null, st.week.map(function (d) { return d.total; }).concat([1]));
      var bars = st.week.map(function (d, i) {
        var hT = d.total ? Math.max(10, d.total / max * 100) : 0, hD = d.total ? hT * d.done / d.total : 0;
        var lab = d.day === st.today ? 'Today' : EM.F.wd.format(D.parse(d.day));
        return '<div class="bar-col' + (d.day === st.today ? ' today' : '') + (d.day > st.today ? ' future' : '') + '" data-tip="' + EM.fmtDate(d.day, 'short') + ': ' + d.done + ' of ' + d.total + ' done"><span class="v">' + (d.total ? d.done + '/' + d.total : '') + '</span><div class="stack">' + (d.total ? '<div class="total" style="--i:' + i + ';height:' + hT + '%"></div>' + (hD ? '<div class="done" style="--i:' + i + ';height:' + hD + '%"></div>' : '') : '<div class="none"></div>') + '</div><small>' + lab + '</small></div>';
      }).join('');
      var bestDay = st.week.slice().sort(function (a, b) { return b.done - a.done; })[0];
      var rsum = [['Done', st.wkDone], ['Per day', (st.wkDone / Math.max(1, nd)).toFixed(1)], ['Best day', bestDay && bestDay.done ? EM.F.wd.format(D.parse(bestDay.day)) + ' ' + bestDay.done : '—']];
      var goal = S.settings.weeklyGoal | 0, gp = goal ? Math.min(100, Math.round(st.goalDone / goal * 100)) : 0;
      var goalRow = goal ? '<button type="button" class="goalrow" data-act="goal-edit" data-tip="Edit your weekly goal"><span>Weekly goal</span><i class="gbar"><i style="width:' + gp + '%"></i></i><b>' + st.goalDone + ' / ' + goal + '</b></button>' : '<button type="button" class="goalrow off" data-act="goal-edit">Set a weekly goal</button>';
      var nextLine = st.nextTask ? '<span class="nx"><b class="nx-t">' + esc(st.nextTask.text) + '</b><span class="nx-m">' + esc(st.nextTask.time) + ' · ' + (tmin(st.nextTask.time) - st.nowMin <= 0 ? 'now' : 'in ' + fmtMins(tmin(st.nextTask.time) - st.nowMin)) + '</span></span>' : '<span class="muted">' + (st.plannedMin ? 'Nothing else scheduled today' : 'No timed tasks today') + '</span>';
      var snap = EM.layout().map(function (q) { return '<button type="button" class="' + q + '" data-flip="snap-' + q + '" data-act="goto-q" data-q="' + q + '"><span class="n" data-count="' + st.active[q] + '">' + st.active[q] + '</span><span class="t">' + QU[q].name + '</span><span class="s">' + QU[q].tag + '</span></button>'; }).join('');
      return '<div class="dash-grid">' +
        '<div class="d-hero col-12 rise"' + ri(0) + '><div class="hero"><div><div class="date">' + EM.fmtDate(D.today(), 'full') + '</div><h1 class="display">' + greet + ', <em>' + esc(firstName()) + '</em></h1><p>' + sub + '</p></div>' +
        '<div class="quickadd"><button type="button" class="qa-plus" data-act="quick-add" data-tip="Add a task" aria-label="Add a task">' + ic('plus', 20) + '</button><input data-draft="quick" data-enter="quick-add" maxlength="500" autocomplete="off" placeholder="Capture a task…" value="' + esc(S.drafts.quick || '') + '"><button type="button" class="btn sm" data-act="quick-add">Add</button></div></div></div>' +
        '<button type="button" class="d-stat col-3 half card stat stat-btn rise" data-act="show-open" data-tip="See today\'s open tasks by quadrant"' + ri(1) + '><div class="label">' + ic('clock', 16) + 'Open today<span class="go">' + ic('right', 14) + '</span></div><div class="num" data-count="' + st.openToday + '">' + st.openToday + '</div><div class="sub">of ' + st.totalToday + ' planned · tap to see</div></button>' +
        '<div class="d-stat col-3 half card stat rise"' + ri(2) + '><div class="label">' + ic('check', 16) + 'Done today</div><div class="num" data-count="' + st.doneToday + '">' + st.doneToday + '</div><div class="sub">' + (st.doneToday ? 'Keep the momentum' : 'Nothing finished yet') + '</div></div>' +
        '<button type="button" class="d-stat col-3 half card stat stat-btn' + (st.overdue.length ? ' warn' : '') + ' rise" data-act="show-overdue" data-tip="See the overdue tasks"' + ri(3) + '><div class="label">' + ic('flame', 16) + 'Overdue<span class="go">' + ic('right', 14) + '</span></div><div class="num" data-count="' + st.overdue.length + '">' + st.overdue.length + '</div><div class="sub">' + (st.overdue.length ? 'Tap to reschedule or drop them' : 'You are on track') + '</div></button>' +
        '<div class="d-stat col-3 half card stat rise"' + ri(4) + '><div class="label">' + ic('history', 16) + (st.range.auto ? 'This week' : 'Selected range') + '</div><div class="num"><span data-count="' + st.wkRate + '" data-suffix="%">' + st.wkRate + '%</span></div><div class="sub">tasks completed</div></div>' +
        '<div class="d-progress col-4 card rise"' + ri(5) + '><div class="card-h"><h2>Today’s progress</h2><button type="button" class="btn sm ghost" data-act="show-quadprog" data-tip="Progress by quadrant">' + ic('matrix', 14) + 'By quadrant</button></div><div class="cbody"><div class="today-card"><div class="ring-wrap">' + EM.ring(pct, 132, 12) + '<div class="mid"><div><b data-count="' + Math.round(pct * 100) + '" data-suffix="%">' + Math.round(pct * 100) + '%</b><span>done</span></div></div></div><div class="tc-text"><p>' + (st.totalToday ? st.doneToday + ' of ' + st.totalToday + ' tasks finished.' : 'No tasks planned today.') + '</p>' +
        '<div class="streak-row"><span class="streak">' + ic('flame', 15) + (st.streak ? st.streak + '-day streak' : 'No streak yet') + '</span><button type="button" class="info-btn" data-act="streak-info" data-tip="What is a streak?" aria-label="What is a streak?">?</button></div><div class="best">Best streak: ' + plural(st.best, 'day') + '</div></div></div>' +
        '<div class="pfacts"><div class="pf pf-next" data-tip="Your next task of today that has a time set"><span class="k">Next</span><span class="v">' + nextLine + '</span></div>' +
        '<div class="pf pf-time" data-tip="Tasks that you gave a time, for example 14:00 for 1 hour. The first line is how much of that time is still ahead of you today."><span class="k">Booked</span><span class="v">' + (st.plannedMin ? '<span class="bk"><b>' + fmtMins(st.leftMin) + ' still to do</b><span class="muted">' + plural(st.timedN, 'task') + ' with a set time · ' + fmtMins(st.plannedMin) + ' in total</span></span>' : '<span class="muted">No tasks with a set time today</span>') + '</span></div>' +
        '<div class="pf" data-tip="Share of today’s tasks that sit in Do First or Schedule"><span class="k">Focus</span><span class="v">' + (st.focusPct == null ? '<span class="muted">No tasks yet</span>' : '<i class="fbar"><i style="width:' + st.focusPct + '%"></i></i><b>' + st.focusPct + '%</b>') + '</span></div></div></div></div>' +
        '<div class="d-chart col-4 card rise"' + ri(6) + '><div class="card-h"><h2>' + (st.range.auto ? 'This week' : 'Selected range') + '</h2><button type="button" class="range-btn" data-act="open-range" data-tip="Choose a date range (up to 7 days)">' + ic('calendar', 15) + EM.fmtDate(st.range.from, 'md') + ' – ' + EM.fmtDate(st.range.to, 'md') + '</button></div><div class="cbody"><div class="bars">' + bars + '</div>' +
        '<div class="legend chart-legend"><span><i style="background:var(--line)"></i>Planned</span><span><i style="background:var(--accent)"></i>Done</span></div>' +
        '<div class="rsum">' + rsum.map(function (r) { return '<div class="rs"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>' + goalRow + '</div></div>' +
        '<div class="d-snap col-4 card rise"' + ri(7) + '><div class="card-h"><h2>Priority snapshot</h2><button type="button" class="btn sm ghost" data-act="open-layout" aria-label="Arrange quadrants">' + ic('matrix', 15) + 'Arrange</button></div><div class="snap">' + snap + '</div><div class="insight">' + ic('spark', 18) + '<span>' + insightText(st) + '</span></div></div>' +
        '<div class="d-first col-4 card rise"' + ri(8) + '><div class="card-h"><h2 data-tip="Open tasks you placed in the Do First quadrant that are due today or earlier, oldest first (up to 5)">' + (focus.length || !alt.length ? 'Do first' : 'Nothing urgent. Schedule something') + '</h2>' + (st.overdue.length ? '<button type="button" class="btn sm ghost" data-act="overdue-today">Move ' + st.overdue.length + ' overdue to today</button>' : '') + '</div>' +
        '<div class="tlist">' + (focus.length ? focus.map(function (t) { return taskRow(t, { k: 'f', leave: true }); }).join('') : alt.length ? alt.map(function (t) { return taskRow(t, { k: 'f', leave: true }); }).join('') : '<div class="empty"><b>All clear</b>No urgent tasks. Use the time for something important.</div>') + '</div></div>' +
        '<div class="d-next col-4 card rise"' + ri(9) + '><div class="card-h"><h2>Up next</h2><div class="seg sm up-tabs"><button type="button" data-act="up-tab" data-tab="today" aria-pressed="' + (S.upTab !== 'deadlines') + '">Today</button><button type="button" data-act="up-tab" data-tab="deadlines" aria-pressed="' + (S.upTab === 'deadlines') + '">Deadlines</button></div></div><div id="upnext" class="scrollbody"></div></div>' +
        '<div class="d-review col-4 card rise"' + ri(10) + '><div class="card-h"><h2>Weekly review</h2><span class="muted" style="font-size:13px">' + EM.fmtDate(st.lw.from, 'md') + ' – ' + EM.fmtDate(st.lw.to, 'md') + '</span></div><div class="scrollbody">' + reviewHtml(st) + '</div></div>' +
        '</div>';
    },
    after: function (root) { fillUpNext(root, false); }
  };

  // ================================================================ MATRIX
  var EMPTY = { q1: 'No fires right now.', q2: 'Plan something that matters.', q3: 'Nothing to hand off.', q4: 'Nothing to drop.' };
  EM.acts['add-inline'] = function (el) {
    var q = el.dataset.q, inp = $('[data-draft="add-' + q + '"]');
    var text = ((inp && inp.value) || '').trim();
    if (!text) { if (inp) inp.focus(); return; }
    S.drafts['add-' + q] = '';
    EM.putTask(EM.newTask({ q: q, text: text, date: S.date }));
    EM.render({ flip: true });
  };
  function setMxDate(d) { S.date = d; EM.render({ flip: true }); }
  EM.acts['day-prev'] = function () { setMxDate(D.add(S.date, -1)); };
  EM.acts['day-next'] = function () { setMxDate(D.add(S.date, 1)); };
  EM.acts['day-today'] = function () { setMxDate(D.today()); };
  EM.acts['qjump'] = function (el) { var t = $('.quad.' + el.dataset.q); if (t) t.scrollIntoView({ behavior: EM.reduced ? 'auto' : 'smooth', block: 'start' }); };
  EM.acts['open-layout'] = function () { EM.openLayout(); };
  EM.acts['open-tips'] = function () { EM.openTips(); };
  EM.views.matrix = {
    title: 'Matrix',
    fit: true,
    html: function () {
      var isToday = S.date === D.today(), lay = EM.layout(), ax = EM.axes(lay);
      function quad(q, i) {
        var list = EM.on(S.date, q), open = list.filter(function (t) { return !t.done; }).length;
        return '<section class="quad ' + q + ' rise" data-q="' + q + '" data-flip="quad-' + q + '"' + ri(i) + '><div class="quad-h"><div><h2>' + QU[q].name + '</h2><p>' + QU[q].hint + '</p></div><span class="count" title="Open tasks">' + open + '</span></div>' +
          '<div class="tlist">' + (list.length ? list.map(function (t) { return taskRow(t, { grip: true, k: 'm' }); }).join('') : '<div class="quad-empty">' + EMPTY[q] + '</div>') + '</div>' +
          '<label class="add-inline">' + ic('plus', 18) + '<input data-draft="add-' + q + '" data-enter="add-inline" data-q="' + q + '" maxlength="500" autocomplete="off" placeholder="' + QU[q].ph + '" value="' + esc(S.drafts['add-' + q] || '') + '"><button type="button" data-act="add-inline" data-q="' + q + '" aria-label="Add task">' + ic('check', 18, 2.4) + '</button></label></section>';
      }
      var chips = lay.map(function (q) {
        var n = EM.on(S.date, q).filter(function (t) { return !t.done; }).length;
        return '<button type="button" class="qchip ' + q + '" data-act="qjump" data-q="' + q + '"><i class="qdot ' + q + '"></i>' + QU[q].name + '<b>' + n + '</b></button>';
      }).join('');
      var grid = ax
        ? '<div class="mx"><span></span><span class="ax">' + ax.top[0] + '</span><span class="ax">' + ax.top[1] + '</span><span class="ax v">' + ax.left[0] + '</span>' + quad(lay[0], 1) + quad(lay[1], 2) + '<span class="ax v">' + ax.left[1] + '</span>' + quad(lay[2], 3) + quad(lay[3], 4) + '</div>'
        : '<div class="mx no-ax">' + quad(lay[0], 1) + quad(lay[1], 2) + quad(lay[2], 3) + quad(lay[3], 4) + '</div>';
      return '<div class="fitcol"><div class="datebar rise"' + ri(0) + '><div class="when">' + EM.fmtDate(S.date, 'long') + '<small>' + (isToday ? 'Today' : EM.relDay(S.date) !== EM.fmtDate(S.date, 'short') ? EM.relDay(S.date) : D.parse(S.date).getFullYear()) + '</small></div>' +
        '<button type="button" class="icon-btn" data-act="day-prev" aria-label="Previous day">' + ic('left') + '</button>' +
        (isToday ? '' : '<button type="button" class="btn sm ghost" data-act="day-today">Today</button>') +
        '<button type="button" class="icon-btn" data-act="day-next" aria-label="Next day">' + ic('right') + '</button>' +
        '<input type="date" class="date-input" id="mx-date" value="' + S.date + '" aria-label="Pick a date">' +
        '<button type="button" class="icon-btn" data-act="open-tips" aria-label="How to choose a quadrant" title="How to choose a quadrant">' + ic('wand', 19) + '</button>' +
        '<button type="button" class="icon-btn" data-act="open-layout" aria-label="Arrange quadrants" title="Arrange quadrants">' + ic('matrix', 19) + '</button></div>' +
        '<div class="qnav rise"' + ri(1) + '>' + chips + '</div>' + grid + '</div>';
    }
  };

  // ================================================================ CALENDAR
  var calSlide = '', calErr = '';
  function gridStart() {
    var first = new Date(S.cal.y, S.cal.m, 1), lead = (first.getDay() - S.settings.weekStart + 7) % 7;
    return D.add(D.str(first), -lead);
  }
  function eventsByDay(events) {
    var map = {}, linked = {};
    EM.all().forEach(function (t) { if (t.eventId) linked[t.eventId] = 1; });
    (events || []).forEach(function (ev) {
      if (linked[ev.id]) return;
      var d = ev.start.slice(0, 10), e = ev.end.slice(0, 10), guard = 0;
      if (e < d) e = d;
      while (d <= e && guard++ < 45) { (map[d] = map[d] || []).push(ev); d = D.add(d, 1); }
    });
    return map;
  }
  function agendaHtml(events) {
    var sel = S.cal.sel, evs = (eventsByDay(events)[sel] || []).slice(), tasks = EM.on(sel);
    var allday = evs.filter(function (e) { return e.allDay; });
    var timed = evs.filter(function (e) { return !e.allDay; }).map(function (e) { return { s: e.start.slice(11), kind: 'ev', e: e }; })
      .concat(tasks.filter(function (t) { return t.time; }).map(function (t) { return { s: t.time, kind: 'task', t: t }; }))
      .sort(function (a, b) { return a.s < b.s ? -1 : a.s > b.s ? 1 : 0; });
    var loose = tasks.filter(function (t) { return !t.time; });
    function evRow(e) { var c = safeColor(e.color); return '<div class="evt"' + (c ? ' style="border-left-color:' + c + '"' : '') + '><span class="tm">' + (e.allDay ? 'All day' : e.start.slice(11)) + '</span><div><b>' + esc(e.title) + '</b><small>' + (e.allDay ? '' : e.start.slice(11) + ' – ' + e.end.slice(11) + ' · ') + esc(e.cal) + (e.place ? ' · ' + esc(e.place) : '') + '</small></div></div>'; }
    function tRow(t) { return '<div class="evt task ' + t.q + '" data-act="open" data-id="' + esc(t.id) + '"><span class="tm">' + (t.time || '') + '</span><div><b' + (t.done ? ' style="text-decoration:line-through;opacity:.6"' : '') + '>' + esc(t.text) + '</b><small>' + QU[t.q].name + (t.remind != null && t.time ? ' · Calendar reminder' : '') + (t.done ? ' · Done' : '') + '</small></div></div>'; }
    var out = '<h2>' + EM.F.wd.format(D.parse(sel)) + (sel === D.today() ? ' · Today' : '') + '</h2><p class="sub">' + EM.fmtDate(sel, 'full').replace(/^[A-Za-z]+, /, '') + '</p>' +
      '<button type="button" class="btn sm" data-act="cal-add" style="margin-bottom:6px">' + ic('plus', 16) + ' Add task</button>';
    if (calErr) out += '<div class="insight" style="margin-top:14px">' + ic('bell', 18) + '<span>Google Calendar events could not be loaded (' + esc(calErr) + '). Your tasks are still shown. <button type="button" class="btn sm ghost" data-act="cal-retry" style="margin-top:8px">Try again</button></span></div>';
    if (allday.length) out += '<div class="ag-sec">All day</div>' + allday.map(evRow).join('');
    if (timed.length) out += '<div class="ag-sec">Schedule</div>' + timed.map(function (x) { return x.kind === 'ev' ? evRow(x.e) : tRow(x.t); }).join('');
    if (loose.length) out += '<div class="ag-sec">Tasks</div>' + loose.map(tRow).join('');
    if (!allday.length && !timed.length && !loose.length) out += '<div class="empty"><b>A free day</b>Nothing planned. Add a task to schedule it.</div>';
    return out;
  }
  function calRange() { var s = gridStart(); return [s, D.add(s, 41)]; }
  function loadMonth(force) {
    var r = calRange(), key = r.join('|');
    EM.loadEvents(r[0], r[1], force).then(function () { calErr = ''; if (S.view === 'calendar' && calRange().join('|') === key) EM.render({ soft: true }); })
      .catch(function (e) { calErr = e.message; if (S.view === 'calendar' && calRange().join('|') === key) EM.render({ soft: true }); });
  }
  function calNav(delta) {
    var d = new Date(S.cal.y, S.cal.m + delta, 1); S.cal.y = d.getFullYear(); S.cal.m = d.getMonth();
    var sel = D.parse(S.cal.sel); if (sel.getMonth() !== S.cal.m || sel.getFullYear() !== S.cal.y) S.cal.sel = D.str(new Date(S.cal.y, S.cal.m, Math.min(sel.getDate(), D.daysIn(S.cal.y, S.cal.m))));
    calSlide = delta > 0 ? 'slide-l' : 'slide-r'; calErr = '';
    EM.render({});
  }
  Object.assign(EM.acts, {
    'cal-prev': function () { calNav(-1); }, 'cal-next': function () { calNav(1); },
    'cal-today': function () {
      var t = new Date(), d = (t.getFullYear() * 12 + t.getMonth()) - (S.cal.y * 12 + S.cal.m);
      S.cal.sel = D.today();
      if (d) { S.cal.y = t.getFullYear(); S.cal.m = t.getMonth(); calSlide = d > 0 ? 'slide-l' : 'slide-r'; EM.render({}); } else EM.acts['cal-day']({ dataset: { date: D.today() } });
    },
    'cal-add': function () { EM.openNew({ date: S.cal.sel }); },
    'cal-retry': function () { calErr = ''; loadMonth(true); EM.render({ soft: true }); },
    'cal-refresh': function () { EM.invalidateEvents(); calErr = ''; loadMonth(true); EM.toast('Refreshing from Google Calendar…', { ms: 1500 }); },
    'cal-day': function (el) {
      var d = el.dataset.date; S.cal.sel = d;
      var dt = D.parse(d);
      if (dt.getMonth() !== S.cal.m || dt.getFullYear() !== S.cal.y) { calNav(dt > new Date(S.cal.y, S.cal.m, 1) ? 1 : -1); S.cal.sel = d; EM.render({ soft: true }); return; }
      $$('.day').forEach(function (b) { b.classList.toggle('sel', b.dataset.date === d); });
      var ag = $('#agenda'); if (ag) { var r = calRange(); ag.innerHTML = agendaHtml(EM.cachedEvents(r[0], r[1])); if (ag.animate && !EM.reduced) ag.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,.9,.28,1)' }); }
    }
  });
  EM.views.calendar = {
    title: 'Calendar',
    fit: true,
    html: function () {
      var r = calRange(), events = EM.cachedEvents(r[0], r[1]), byDay = eventsByDay(events), start = r[0], today = D.today();
      var names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], dow = '';
      for (var i = 0; i < 7; i++) dow += '<span>' + names[(S.settings.weekStart + i) % 7] + '</span>';
      var cells = '';
      for (var n = 0; n < 42; n++) {
        var day = D.add(start, n), dt = D.parse(day), out = dt.getMonth() !== S.cal.m;
        var tl = EM.on(day), dots = tl.map(function (t) { return '<i class="' + (t.done ? 'ev' : t.q) + '"></i>'; }).concat((byDay[day] || []).map(function () { return '<i class="ev"></i>'; }));
        cells += '<button type="button" class="day' + (out ? ' out' : '') + (day === today ? ' today' : '') + (day === S.cal.sel ? ' sel' : '') + '" data-act="cal-day" data-date="' + day + '" aria-label="' + EM.fmtDate(day, 'full') + '"><span class="dn">' + dt.getDate() + '</span><span class="dots">' + dots.slice(0, 4).join('') + (dots.length > 4 ? '<em>+' + (dots.length - 4) + '</em>' : '') + '</span></button>';
      }
      var slide = calSlide; calSlide = '';
      return '<div class="fitcol"><div class="cal-head rise"' + ri(0) + '><div class="when">' + EM.F.month.format(new Date(S.cal.y, S.cal.m, 1)) + '</div>' +
        '<a class="gc-badge" href="https://calendar.google.com/calendar/u/0/r/month/' + S.cal.y + '/' + (S.cal.m + 1) + '/1" target="_blank" rel="noopener noreferrer"><i></i>Google Calendar ' + ic('ext', 13) + '</a>' +
        '<button type="button" class="icon-btn" data-act="cal-refresh" aria-label="Refresh from Google Calendar">' + ic('refresh', 18) + '</button>' +
        '<button type="button" class="btn sm ghost" data-act="cal-today">Today</button>' +
        '<button type="button" class="icon-btn" data-act="cal-prev" aria-label="Previous month">' + ic('left') + '</button><button type="button" class="icon-btn" data-act="cal-next" aria-label="Next month">' + ic('right') + '</button></div>' +
        '<div class="cal-wrap"><div class="card month rise"' + ri(1) + '><div class="dow">' + dow + '</div><div class="days ' + slide + '">' + cells + '</div>' +
        '<div class="legend" style="margin-top:12px;flex-wrap:wrap"><span><i style="background:var(--q1)"></i>Do First</span><span><i style="background:var(--q2)"></i>Schedule</span><span><i style="background:var(--q3)"></i>Delegate</span><span><i style="background:var(--q4)"></i>Eliminate</span><span><i style="background:var(--ink-2);opacity:.55"></i>Calendar event</span></div></div>' +
        '<div class="card agenda rise"' + ri(2) + ' id="agenda">' + agendaHtml(events) + '</div></div></div>';
    },
    after: function () { var r = calRange(); if (!EM.cachedEvents(r[0], r[1]) && !calErr) loadMonth(false); }
  };
  document.addEventListener('change', function (e) {
    if (e.target.id === 'mx-date' && D.isDate(e.target.value)) setMxDate(e.target.value);
  });

  // ================================================================ HISTORY
  function histRange() {
    var h = S.hist, t = D.today(), m;
    if (h.preset === '7d') return [D.add(t, -6), t];
    if (h.preset === 'week') { m = D.monday(t); return [m, D.add(m, 6)]; }
    if (h.preset === 'last') { m = D.add(D.monday(t), -7); return [m, D.add(m, 6)]; }
    var f = D.isDate(h.from) ? h.from : D.add(t, -6), to = D.isDate(h.to) ? h.to : t;
    return f <= to ? [f, to] : [to, f];
  }
  function histTasks() { var r = histRange(); return EM.all().filter(function (t) { return t.date >= r[0] && t.date <= r[1]; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.done - b.done); }); }
  Object.assign(EM.acts, {
    'h-preset': function (el) { S.hist.preset = el.dataset.v; EM.render({ flip: true }); },
    'h-group': function (el) { S.hist.group = el.dataset.v; EM.ls.set('em-hgroup', S.hist.group); EM.render({ flip: true }); },
    'h-clear': function () {
      var list = histTasks(), r = histRange(); if (!list.length) return;
      EM.confirm({ title: 'Clear this range?', body: 'This permanently deletes ' + plural(list.length, 'task') + ' from ' + EM.fmtDate(r[0], 'md') + ' to ' + EM.fmtDate(r[1], 'md') + ', including their Google Calendar reminders.', ok: 'Delete ' + list.length, danger: true }).then(function (ok) {
        if (!ok) return;
        var saved = list.map(function (t) { return Object.assign({}, t); });
        list.forEach(function (t) { EM.delTask(t.id); });
        EM.render({ flip: true });
        EM.toast(plural(saved.length, 'task') + ' deleted', { label: 'Undo', ms: 8000, onClick: function () { saved.forEach(function (t) { t.eventId = ''; EM.putTask(t); }); EM.render({ flip: true }); } });
      });
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'h-from' || e.target.id === 'h-to') { S.hist.preset = 'custom'; S.hist[e.target.id === 'h-from' ? 'from' : 'to'] = e.target.value; EM.render({ flip: true }); }
  });
  EM.views.history = {
    title: 'History',
    html: function () {
      var r = histRange(), list = histTasks(), done = list.filter(function (t) { return t.done; }), rate = list.length ? Math.round(done.length / list.length * 100) : 0, g = S.hist.group;
      var presets = [['7d', 'Last 7 days'], ['week', 'This week'], ['last', 'Last week'], ['custom', 'Custom']];
      var sections = '';
      function sec(title, dot, items, idx) {
        if (!items.length) return '';
        return '<div class="h-sec rise"' + ri(idx) + '><h3>' + (dot ? '<i class="qdot ' + dot + '"></i>' : '') + title + '<span class="count">' + items.length + '</span></h3><div class="tlist">' + items.map(function (t) { return taskRow(t, { date: true, quad: g === 'status', k: 'h' }); }).join('') + '</div></div>';
      }
      if (g === 'status') sections = sec('Completed', '', done, 3) + sec('Still open', '', list.filter(function (t) { return !t.done; }), 4);
      else sections = QK.map(function (q, i) { return sec(QU[q].name, q, list.filter(function (t) { return t.q === q; }), 3 + i); }).join('');
      return '<div class="page-head rise"' + ri(0) + '><h1 class="display">History</h1><p>Look back at what you planned and finished. ' + EM.fmtDate(r[0], 'md') + ' – ' + EM.fmtDate(r[1], 'md') + '.</p></div>' +
        '<div class="filters rise"' + ri(1) + '><div class="seg">' + presets.map(function (p) { return '<button type="button" data-act="h-preset" data-v="' + p[0] + '" aria-pressed="' + (S.hist.preset === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div>' +
        (S.hist.preset === 'custom' ? '<span class="range-inputs"><input type="date" class="date-input" id="h-from" value="' + r[0] + '" aria-label="From"><span class="muted">to</span><input type="date" class="date-input" id="h-to" value="' + r[1] + '" aria-label="To"></span>' : '') +
        '<div class="seg" style="margin-left:auto"><button type="button" data-act="h-group" data-v="status" aria-pressed="' + (g === 'status') + '">By status</button><button type="button" data-act="h-group" data-v="quadrant" aria-pressed="' + (g === 'quadrant') + '">By quadrant</button></div></div>' +
        '<div class="sumrow rise"' + ri(2) + '><div class="card"><b data-count="' + list.length + '">' + list.length + '</b><span>planned</span></div><div class="card"><b data-count="' + done.length + '">' + done.length + '</b><span>completed</span></div><div class="card"><b data-count="' + rate + '" data-suffix="%">' + rate + '%</b><span>completion</span></div></div>' +
        (list.length ? sections + '<div class="rise"' + ri(8) + '><button type="button" class="btn danger" data-act="h-clear">' + ic('trash', 16) + ' Clear this range</button></div>' : '<div class="card empty rise"' + ri(3) + '><b>Nothing in this range</b>Pick another period or add tasks from the Matrix.</div>');
    }
  };

  // ================================================================ GUIDE
  var FAQ = [
    ['Where is my data stored?', 'In a Google Sheet called “Eisenhower Matrix – Data” in your own Google Drive. It is created automatically the first time you open the app. The developer cannot see it. You can open it from Settings.'],
    ['Can I edit the Google Sheet directly?', 'Yes, but keep the header row and the ID column unchanged. Edit task names, dates or notes freely. Changes appear in the app after the next refresh.'],
    ['How do Google Calendar reminders work?', 'Give a task a time and choose a reminder. The app creates a Calendar event (colour-coded by quadrant) with a popup reminder. Change the task and the event follows. Mark it done or delete it and the event is removed.'],
    ['Why does Google ask for permissions?', 'Drive (only files this app creates): to keep your tasks in your own Google Sheet. Calendar events: to create reminders and show your agenda. Profile and email: to show who is signed in. The app cannot open your other Drive files.'],
    ['Does it work offline?', 'Yes. The app opens offline and shows your last synced tasks. Changes you make are queued on your device and sync automatically when you are back online. Calendar events need a connection.'],
    ['How do I switch Google accounts?', 'Open Settings, tap Sign out, then sign in with the other account. Each account keeps its tasks in its own Google Sheet.']
  ];
  EM.acts['faq'] = function (el) { var f = el.closest('.faq'); f.classList.toggle('open'); el.setAttribute('aria-expanded', String(f.classList.contains('open'))); };
  EM.acts['guide-jump'] = function (el) { var t = document.getElementById(el.dataset.to); if (t) t.scrollIntoView({ behavior: EM.reduced ? 'auto' : 'smooth', block: 'start' }); };
  function installSteps() {
    return '<div class="gq"><div class="card"><h3>Android (Chrome)</h3><ol class="how"><li>Open the app link in Chrome.</li><li>Tap the <b>⋮</b> menu.</li><li>Tap <b>Install app</b> (or <b>Add to Home screen</b>).</li><li>Open it from your home screen like any other app.</li></ol></div>' +
      '<div class="card"><h3>iPhone / iPad (Safari)</h3><ol class="how"><li>Open the app link in Safari.</li><li>Tap the <b>Share</b> button.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. Open it from the new icon.</li></ol></div>' +
      '<div class="card"><h3>Computer (Chrome / Edge)</h3><ol class="how"><li>Open the app link.</li><li>Click the <b>Install</b> icon at the right end of the address bar.</li><li>Confirm. It opens in its own window.</li></ol></div></div>' +
      '<p class="help">The installed app opens full screen, works offline and keeps you signed in to Google.</p>';
  }
  function streakHtml() {
    var cards = [['How it is counted', 'A day counts when you finish at least one task on that day. The day you tick the task is what matters, not the planned date. Today does not break your streak while the day is still running: it counts as soon as you finish something.'],
      ['When it resets', 'If a whole day passes with nothing finished, the streak starts again from zero. Your best streak stays as a personal record.'],
      ['Where you see it', 'On the Dashboard, in Today’s progress: your current streak and your best one. Tap the ? next to it for a short explanation.'],
      ['Using it well', 'Keep it small. One short task from Schedule is enough to keep the chain alive. Do not tick off tiny tasks just for the number: the point is steady progress on what matters.']];
    return '<section class="g-sec rise" id="g-streak"' + ri(5) + '><h2>What is a streak?</h2><p>A <b>streak</b> counts the days in a row on which you finished at least one task. It rewards showing up every day, not the size of the task.</p><div class="tips">' + cards.map(function (c) { return '<div class="tip"><b>' + ic('flame', 16) + c[0] + '</b><p>' + c[1] + '</p></div>'; }).join('') + '</div></section>';
  }
  function decideHtml() {
    var res = [['q1', 'Urgent and important', 'Do First', 'Do it today, before anything else. If you have more than three, re-check "urgent".'],
      ['q2', 'Important, not urgent', 'Schedule', 'Give it a date and a time block now, with a Calendar reminder. This is where long-term results come from.'],
      ['q3', 'Urgent, not important', 'Delegate', 'Hand it off, reply with a template, or batch it into one short window.'],
      ['q4', 'Neither', 'Eliminate', 'Delete it, or park it on a "someday" list. Do not feel guilty about dropping it.']];
    var impTests = ['It helps a goal that matters to you (career, health, money, family, learning).', 'You would regret skipping it a year from now.', 'Someone depends on you and there is a real consequence if you let them down.', 'It prevents a bigger problem later.', 'It is a core part of your role or responsibility.'];
    var urgTests = ['The deadline is within about two days.', 'Someone is waiting on you right now and it blocks them.', 'Waiting costs money, a penalty or a missed chance.', 'It is a notification demanding an instant reply. (This feels urgent, but check importance.)'];
    var ties = [['What happens if I do this in two days instead of today?', 'Nothing bad? It is not urgent.'], ['What happens if I never do it?', 'Nothing? It is not important. Delegate or eliminate it.'], ['Whose deadline is it?', 'Someone else’s urgency is yours only if the consequence lands on you.'], ['Is the deadline real or self-imposed?', 'Self-imposed deadlines belong in Schedule. Pick a date you can keep.'], ['Is the task too big to judge?', 'Split it. Place each step by its own two answers.'], ['Still torn?', 'Put it in Schedule with a date. Your weekly review will correct it.'], ['Schedule tasks drift.', 'As a deadline gets close, move the task to Do First, or better, schedule it earlier.']];
    var ex = [['q1', 'Submit the tax report due tomorrow', 'Real deadline and a real penalty.'], ['q1', 'The website is down for customers', 'Harm is happening now.'], ['q2', 'Plan next quarter’s goals', 'Matters a lot, no deadline pressure. Block an hour.'], ['q2', 'Exercise three times a week', 'Protects your health. Nobody will chase you for it.'], ['q2', 'Pay a bill due in 10 days', 'Schedule a payment day now, before it becomes urgent.'], ['q2', 'Renew a passport that expires in 5 months', 'Important, with time. Pick a date.'],
      ['q3', 'A colleague’s non-critical chat message', 'Feels urgent, does not move your goals. Reply in a batch.'], ['q3', 'Booking a room someone else could book', 'Urgent for others. Delegate it.'], ['q3', 'A meeting with no agenda', 'Ask for notes, or decline.'], ['q4', 'Scrolling social media', 'Neither. Limit it as a small reward.'], ['q4', 'Re-organising desktop icons', 'Busywork. Drop it.'], ['q4', 'Reading every newsletter', 'Keep one or two, unsubscribe from the rest.']];
    return '<section class="g-sec rise" id="g-decide"' + ri(4) + '><h2>Choosing a quadrant</h2>' +
      '<p>You only need two honest answers. Ask them in this order, about the task as it is today.</p>' +
      '<div class="flow"><div class="fl-q"><b>1. Is it urgent?</b><span>A real deadline or consequence within about two days, or someone is waiting on you now.</span></div><div class="fl-q"><b>2. Is it important?</b><span>It moves a goal, or protects health, money, people or commitments you care about.</span></div></div>' +
      '<div class="res">' + res.map(function (r) { return '<div class="' + r[0] + '"><small>' + r[1] + '</small><b>' + r[2] + '</b><span>' + r[3] + '</span></div>'; }).join('') + '</div>' +
      '<h3 class="h3">Quick tests</h3><div class="tests"><div><b>It is important if any answer is yes</b><ul class="chk-list">' + impTests.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>' +
      '<div><b>It is urgent if any answer is yes</b><ul class="chk-list">' + urgTests.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div></div>' +
      '<h3 class="h3">When you are stuck</h3><div class="ties">' + ties.map(function (t) { return '<div class="tie"><b>' + t[0] + '</b><span>' + t[1] + '</span></div>'; }).join('') + '</div>' +
      '<h3 class="h3">Examples</h3><div class="ex">' + ex.map(function (r) { return '<div class="ex-row"><span class="qtag ' + r[0] + '">' + QU[r[0]].name + '</span><div><b>' + r[1] + '</b><small>' + r[2] + '</small></div></div>'; }).join('') + '</div></section>';
  }
  EM.views.guide = {
    title: 'Guide',
    html: function () {
      var toc = [['what', 'What it is'], ['quads', 'The four quadrants'], ['how', 'How to use it'], ['decide', 'Choosing a quadrant'], ['inapp', 'In this app'], ['streak', 'What is a streak'], ['tips', 'Tips for beginners'], ['mistakes', 'Common mistakes'], ['phone', 'Install on your phone'], ['faq', 'FAQ']];
      var Q = {
        q1: ['Important · Urgent', 'Do First', 'Real deadlines and genuine emergencies. Do them now, then ask how they got this urgent.', ['Report due today', 'Burst pipe', 'Client escalation']],
        q2: ['Important · Not urgent', 'Schedule', 'The work that builds your future. It never shouts, so give it a date and time.', ['Exercise', 'Learning a skill', 'Planning next quarter']],
        q3: ['Not important · Urgent', 'Delegate', 'Someone else’s priority landing on you. Hand it off, batch it, or keep it short.', ['Most emails and pings', 'Routine admin', 'Unplanned interruptions']],
        q4: ['Not important · Not urgent', 'Eliminate', 'Busywork and distraction. Drop it without guilt, or limit it to a small reward.', ['Endless scrolling', 'Low-value meetings', 'Re-organising notes']]
      };
      var steps = [['Capture everything', 'Write every task and commitment that is in your head. Do not judge yet.'], ['Ask two questions', '<b>Important?</b> Does it serve a goal, value or responsibility that matters to you? <b>Urgent?</b> Does it have a real deadline or consequence soon?'], ['Place it in a quadrant', 'Yes + yes is Do First. Important only is Schedule. Urgent only is Delegate. Neither is Eliminate.'], ['Act by quadrant', 'Do, schedule, delegate or delete. Every task gets exactly one of those four verbs.'], ['Review every week', 'Look at what slipped, what you completed and where your time went. Adjust.']];
      var tips = [
        ['Keep Do First to three', 'More than three “must do today” tasks means some of them are not really urgent. Pick three and move the rest.'],
        ['Start with verbs, not nouns', 'Write “Call Rina about the invoice”, not “Invoice”. A clear first action makes starting easy.'],
        ['Test urgency honestly', 'Ask: what actually happens if this waits until tomorrow? If the answer is “nothing”, it is not urgent.'],
        ['Test importance too', 'Ask: will I care about this in a month? Does it move a goal? If not, it belongs in Delegate or Eliminate.'],
        ['Protect Schedule time', 'Give Schedule tasks a date, a time and a Calendar reminder. Put them in your best energy hours. Over time this should become your biggest quadrant.'],
        ['Batch the noise', 'Handle Delegate tasks in two short windows a day instead of reacting all day.'],
        ['Say no with a script', '“I can’t take this on, but [name] might help” is a complete answer.'],
        ['Right-size your day', 'Plan 5 to 7 tasks, not 20. A realistic list gets finished, and finishing builds the habit.'],
        ['Split big tasks', 'A task you keep postponing is usually too big. Turn it into a 30-minute first step.'],
        ['Move overdue tasks on purpose', 'Reschedule, delegate or delete. If a task slips three times, it probably does not matter.']
      ];
      var mist = [['Everything is Do First', 'If all is urgent, nothing is. Be strict about real deadlines.'], ['Schedule never gets scheduled', 'A Schedule task with no date is a wish. Give it a time.'], ['The matrix becomes a dumping ground', 'Review weekly and delete what no longer matters.'], ['Over-planning', 'Sorting tasks is not doing them. Spend minutes on triage, hours on work.']];
      return '<div class="guide"><div class="page-head rise"' + ri(0) + '><h1 class="display">The Eisenhower Matrix</h1><p>A simple way to decide what deserves your time. Learn the idea, then use it every day in this app.</p></div>' +
        '<div class="toc rise"' + ri(1) + '>' + toc.map(function (t) { return '<a data-act="guide-jump" data-to="g-' + t[0] + '">' + t[1] + '</a>'; }).join('') + '</div>' +
        '<section class="g-sec rise" id="g-what"' + ri(2) + '><h2>What it is</h2><p>The Eisenhower Matrix sorts tasks with two questions: <b>how important is it</b> and <b>how urgent is it</b>. The answers place every task in one of four boxes, and each box has a clear action.</p>' +
        '<p><b>Important</b> means it contributes to your long-term goals, values or responsibilities. <b>Urgent</b> means it demands attention right now, usually because of a deadline or someone waiting.</p>' +
        '<div class="quote">“What is important is seldom urgent, and what is urgent is seldom important.”<small>Dwight D. Eisenhower, 34th US President, quoting a college president in a 1954 speech. Stephen Covey later popularised the four-box version.</small></div></section>' +
        '<section class="g-sec rise" id="g-quads"' + ri(3) + '><h2>The four quadrants</h2><div class="gq">' + QK.map(function (q) { var x = Q[q]; return '<div class="card ' + q + '"><span class="tag">' + x[0] + '</span><h3>' + x[1] + '</h3><p>' + x[2] + '</p><ul>' + x[3].map(function (e) { return '<li>' + e + '</li>'; }).join('') + '</ul></div>'; }).join('') + '</div></section>' +
        '<section class="g-sec rise" id="g-how"' + ri(4) + '><h2>How to use it</h2><ol class="steps">' + steps.map(function (s) { return '<li><div><b>' + s[0] + '</b><span>' + s[1] + '</span></div></li>'; }).join('') + '</ol></section>' +
        decideHtml() + '<section class="g-sec rise" id="g-inapp"' + ri(5) + '><h2>In this app</h2><ol class="steps">' +
        '<li><div><b>Morning, 5 minutes</b><span>Open the <b>Dashboard</b>. Check Do First and anything overdue. Use <b>Move overdue to today</b> or reschedule on purpose.</span></div></li>' +
        '<li><div><b>Plan your Schedule time</b><span>Add a task, set a time and choose a reminder. It appears in <b>Google Calendar</b>, colour-coded: red Do First, blue Schedule, yellow Delegate, grey Eliminate.</span></div></li>' +
        '<li><div><b>During the day</b><span>Capture new things from the Dashboard. Drag tasks between quadrants as priorities change. Not sure where something goes? Use <b>Help me decide</b> in the task panel.</span></div></li>' +
        '<li><div><b>Evening and weekly</b><span>Tick what is done, move the rest. Once a week, read the <b>Weekly review</b> card and the <b>History</b> page.</span></div></li></ol>' +
        '<div class="callout">Shortcuts on a computer: <b>N</b> new task, <b>/</b> or <b>Ctrl+K</b> search, <b>Esc</b> close panels.</div></section>' +
        streakHtml() + '<section class="g-sec rise" id="g-tips"' + ri(6) + '><h2>Tips for beginners</h2><div class="tips">' + tips.map(function (t) { return '<div class="tip"><b>' + ic('spark', 16) + t[0] + '</b><p>' + t[1] + '</p></div>'; }).join('') + '</div></section>' +
        '<section class="g-sec rise" id="g-mistakes"' + ri(7) + '><h2>Common mistakes</h2><div class="tips">' + mist.map(function (t) { return '<div class="tip"><b>' + t[0] + '</b><p>' + t[1] + '</p></div>'; }).join('') + '</div></section>' +
        '<section class="g-sec rise" id="g-phone"' + ri(8) + '><h2>Install on your phone</h2>' + installSteps() + '</section>' +
        '<section class="g-sec rise" id="g-faq"' + ri(9) + '><h2>FAQ</h2>' + FAQ.map(function (f) { return '<div class="faq"><button type="button" data-act="faq" aria-expanded="false">' + f[0] + ic('right', 18) + '</button><div class="ans"><div><p>' + f[1] + '</p></div></div></div>'; }).join('') + '</section></div>';
    }
  };

  // ================================================================ SETTINGS
  function savePrefs(patch, msg) {
    Object.assign(S.settings, patch);
    EM.call('api_saveSettings', patch).then(function (res) { Object.assign(S.settings, res.settings); if (patch.showAllCalendars !== undefined || patch.weekStart !== undefined) EM.invalidateEvents(); EM.saveCache(); EM.toast(msg || 'Saved', { ms: 1500 }); })
      .catch(function (e) { EM.toast('Could not save: ' + e.message); });
  }
  EM.acts['set-theme'] = function (el) { EM.setTheme(el.dataset.v, true, el); setTimeout(function () { EM.render({ soft: true }); }, 90); };
  EM.acts['tog-allcal'] = function (el) { var on = el.getAttribute('aria-checked') !== 'true'; el.setAttribute('aria-checked', String(on)); savePrefs({ showAllCalendars: on }, on ? 'Showing all your calendars' : 'Showing your main calendar only'); };
  EM.acts['reload'] = function () { EM.toast('Syncing…', { ms: 1200 }); EM.invalidateEvents(); EM.refresh(); };
  EM.acts['clear-cache'] = function () {
    EM.confirm({ title: 'Clear data stored on this device?', body: 'Your tasks stay safe in Google Sheets. Only the local copy used for fast loading is removed.', ok: 'Clear' }).then(function (ok) { if (ok && !EM.hasOps()) { EM.ls.del('em-cache'); EM.toast('Local copy cleared'); } else if (ok) EM.toast('Wait until all changes are saved, then try again.'); });
  };
  document.addEventListener('change', function (e) {
    var k = e.target.dataset && e.target.dataset.pref; if (!k) return;
    var v = e.target.value;
    if (k === 'displayName') { savePrefs({ displayName: v }, 'Name saved'); S.user.name = v.trim() || S.user.name; var w = $('#userName'); if (w) w.textContent = S.user.name; }
    else if (k === 'defaultRemind') savePrefs({ defaultRemind: v === '' ? null : Number(v) });
    else if (k === 'defaultDuration') savePrefs({ defaultDuration: Number(v) });
    else if (k === 'weekStart') savePrefs({ weekStart: Number(v) });
    else if (k === 'weeklyGoal') savePrefs({ weeklyGoal: Math.max(0, Math.min(200, Math.round(Number(v) || 0))) });
  });
  // ---------------------------------------------------------------- quadrant arrangement editor (used in Settings and in the "Arrange" window)
  var POS = ['Top left', 'Top right', 'Bottom left', 'Bottom right'];
  var PRESET_LIST = [['classic', 'Classic'], ['mirror', 'Mirrored'], ['urgent', 'Urgent on top']];
  EM.layoutEditorHtml = function () {
    var lay = EM.layout(), key = lay.join(',');
    var presets = PRESET_LIST.map(function (p) { return '<button type="button" data-act="lay-preset" data-p="' + p[0] + '" aria-pressed="' + (EM.PRESETS[p[0]].join(',') === key) + '">' + p[1] + '</button>'; }).join('');
    var cells = lay.map(function (q, i) {
      return '<div class="lay-cell ' + q + '"><span>' + POS[i] + '</span><select class="sel" data-lay="' + i + '" aria-label="' + POS[i] + '">' + QK.map(function (k) { return '<option value="' + k + '"' + (k === q ? ' selected' : '') + '>' + QU[k].name + '</option>'; }).join('') + '</select></div>';
    }).join('');
    return '<div class="seg lay-presets">' + presets + '</div><div class="lay-grid">' + cells + '</div><p class="help">Pick a preset or choose each corner yourself. Choosing a quadrant that is already placed swaps the two. The choice is saved to your Google Sheet.</p>';
  };
  function refreshLayoutWindow() { if ($('#modal.on .lay-grid')) EM.openLayout(); }
  EM.acts['lay-preset'] = function (el) { EM.setLayout(EM.PRESETS[el.dataset.p].slice()); refreshLayoutWindow(); };
  document.addEventListener('change', function (e) {
    var i = e.target.dataset && e.target.dataset.lay; if (i === undefined) return;
    var arr = EM.layout(), v = e.target.value, from = arr.indexOf(v), old = arr[+i];
    arr[+i] = v; if (from >= 0) arr[from] = old;
    EM.setLayout(arr); refreshLayoutWindow();
  });

  EM.views.settings = {
    title: 'Settings',
    html: function () {
      var s = S.settings, th = S.theme;
      function sel(id, k, list, cur) { return '<select id="' + id + '" class="sel" data-pref="' + k + '">' + list.map(function (o) { return '<option value="' + (o[0] == null ? '' : o[0]) + '"' + ((o[0] == null ? cur == null : String(o[0]) === String(cur)) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }
      return '<div class="page-head rise"' + ri(0) + '><h1 class="display">Settings</h1><p>Make the app yours. Everything is saved to your Google account.</p></div>' +
        '<div class="set-grid"><div class="card rise"' + ri(1) + '><div class="card-h"><h2>Profile &amp; look</h2></div>' +
        '<div class="field"><label for="p-name">Display name</label><input id="p-name" class="inp" data-pref="displayName" maxlength="40" value="' + esc(s.displayName || S.user.name) + '" placeholder="How should we greet you?"></div>' +
        '<div class="field"><span class="lbl">Theme</span><div class="seg"><button type="button" data-act="set-theme" data-v="system" aria-pressed="' + (th === 'system') + '">' + ic('monitor', 15) + 'Device</button><button type="button" data-act="set-theme" data-v="light" aria-pressed="' + (th === 'light') + '">' + ic('sun', 15) + 'Cream</button><button type="button" data-act="set-theme" data-v="dark" aria-pressed="' + (th === 'dark') + '">' + ic('moon', 15) + 'Navy</button></div><p class="help">Cream is the light theme, navy is the night theme.</p></div>' +
        '<div class="field"><label for="p-week">Week starts on</label>' + sel('p-week', 'weekStart', [[1, 'Monday'], [0, 'Sunday']], s.weekStart) + '</div>' +
        '<div class="field"><label for="p-goal">Weekly goal (tasks finished per week, 0 = off)</label><input id="p-goal" class="inp" type="number" min="0" max="200" data-pref="weeklyGoal" value="' + (s.weeklyGoal | 0) + '"></div></div>' +
        '<div class="card rise"' + ri(2) + '><div class="card-h"><h2>Quadrant layout</h2></div>' + EM.layoutEditorHtml() + '</div>' +
        '<div class="card rise"' + ri(2) + '><div class="card-h"><h2>Calendar reminders</h2></div>' +
        '<div class="field"><label for="p-rem">Default reminder when a time is set</label>' + sel('p-rem', 'defaultRemind', EM.REMINDS, s.defaultRemind) + '</div>' +
        '<div class="field"><label for="p-dur">Default duration</label>' + sel('p-dur', 'defaultDuration', EM.DURATIONS.map(function (m) { return [m, m + ' minutes']; }), s.defaultDuration) + '</div>' +
        '</div>' +
        '<div class="card rise"' + ri(3) + '><div class="card-h"><h2>Your Google data</h2></div><p class="muted" style="margin-bottom:14px">Tasks live in a Google Sheet in your Drive. Reminders live in your Google Calendar. You own both.</p>' +
        '<div class="linkrow"><a class="btn sm ghost" href="' + esc(S.sheetUrl || '#') + '" target="_blank" rel="noopener noreferrer">' + ic('ext', 15) + 'Open Google Sheet</a><a class="btn sm ghost" href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer">' + ic('ext', 15) + 'Open Google Calendar</a><button type="button" class="btn sm ghost" data-act="reload">' + ic('refresh', 15) + 'Sync now</button></div>' +
        '<p class="help" style="margin-top:14px">Signed in as <b>' + esc(S.user.email || 'your Google account') + '</b>.</p><div class="linkrow" style="margin-top:10px"><button type="button" class="btn sm danger" data-act="sign-out">Sign out</button><a class="btn sm ghost" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">Manage Google access</a></div></div>' +
        '<div class="card rise"' + ri(4) + '><div class="card-h"><h2>Install the app</h2></div>' + (EM.installEvt ? '<button type="button" class="btn" data-act="install-app" style="margin-bottom:14px">Install Eisenhower Matrix</button>' : '') + installSteps().replace('class="gq"', 'class="gq" style="grid-template-columns:1fr;margin:0 0 8px"') + '</div>' +
        '<div class="card rise"' + ri(5) + '><div class="card-h"><h2>About</h2></div><p class="muted">Eisenhower Matrix · version ' + esc(S.version || '1.0.0') + ' · By Al Dien</p><p class="muted" style="margin-top:8px">Your tasks stay in your Google account. A small login server only exchanges Google sign-in codes and does not store your data. A copy of your tasks is kept on this device so the app works offline.</p><div class="linkrow" style="margin-top:14px"><button type="button" class="btn sm ghost" data-act="clear-cache">Clear local copy</button></div></div></div>';
    }
  };
})();
