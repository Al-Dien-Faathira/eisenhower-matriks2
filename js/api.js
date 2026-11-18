/* Eisenhower Matrix — talks to Google directly from the browser.
 *   Google Drive/Sheets: the user's own spreadsheet "Eisenhower Matrix – Data" (created on first use, drive.file scope)
 *   Google Calendar:     reminder events on the user's primary calendar (calendar.events.owned scope)
 * Public calls (same names and shapes as before): api_bootstrap, api_load, api_sync, api_events, api_saveSettings.
 * Every failure is an Error with .status (HTTP) and .code ('auth' | 'offline' | 'scope' | 'notfound' | undefined).
 */
(function () {
  'use strict';
  var VERSION = '1.0.0';
  var SCHEMA = '1';                       // bump when HEADERS / column layout change
  var TAG = 'eisenhower-matrix';
  var FILE_NAME = 'Eisenhower Matrix – Data';
  var TAB = 'Tasks', SET_TAB = 'Settings';
  var HEADERS = ['ID', 'Date', 'Quadrant', 'Task', 'Done', 'Notes', 'Created', 'Completed at', 'Updated',
    'Time', 'Duration (min)', 'Reminder (min before)', 'Calendar Event ID', 'Order'];
  var COL = { ID: 0, DATE: 1, Q: 2, TEXT: 3, DONE: 4, NOTE: 5, CREATED: 6, DONE_AT: 7, UPDATED: 8, TIME: 9, DUR: 10, REMIND: 11, EVENT: 12, ORDER: 13 };
  var NCOL = HEADERS.length, LAST_COL = 'N';
  var MAX_TEXT = 500, MAX_NOTE = 20000, MAX_OPS = 2000;
  var REMIND_OK = [0, 10, 30, 60, 1440];
  var QUAD_NAMES = { q1: 'Do First', q2: 'Schedule', q3: 'Delegate', q4: 'Eliminate' };
  var QUAD_COLOR = { q1: '11', q2: '9', q3: '5', q4: '8' };       // Calendar colour ids: tomato, blueberry, banana, graphite
  var DEFAULTS = { displayName: '', defaultRemind: 10, defaultDuration: 30, weekStart: 1, showAllCalendars: false, layout: 'q1,q2,q3,q4', weeklyGoal: 15 };
  /** Quadrant positions in reading order: top left, top right, bottom left, bottom right. Must be a permutation of q1..q4. */
  function validLayout(s) { var a = String(s).split(','); return a.length === 4 && ['q1', 'q2', 'q3', 'q4'].every(function (k) { return a.indexOf(k) >= 0; }); }
  var DRIVE = 'https://www.googleapis.com/drive/v3/files';
  var SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets/';
  var CAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
  var TZ = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } })();

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dstr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDay(s, n) { var p = s.split('-'); return dstr(new Date(+p[0], +p[1] - 1, +p[2] + n)); }
  function stamp(date, time, addMin) {
    var p = date.split('-'), q = time.split(':'), d = new Date(+p[0], +p[1] - 1, +p[2], +q[0], +q[1] + (addMin || 0));
    return dstr(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':00';
  }
  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')); }
  function isTime(s) { return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
  function iso(ms) { return ms ? new Date(ms).toISOString() : ''; }
  function num(v, d) { var n = Number(v); return isFinite(n) && n > 0 ? n : d; }
  function rng(tab, a1) { return encodeURIComponent(tab + '!' + a1); }
  function apiErr(msg, status, code) { var e = new Error(msg); e.status = status; e.code = code; return e; }
  function short(e) { return String((e && e.message) || e || 'unknown error').slice(0, 140); }

  // ---------------------------------------------------------------- HTTP
  function gfetch(url, o, retried) {
    o = o || {};
    return EMAUTH.getToken().then(function (tok) {
      var h = { Authorization: 'Bearer ' + tok };
      if (o.body) h['Content-Type'] = 'application/json';
      return fetch(url, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store' }).then(function (r) {
        if (r.ok) return r.status === 204 ? {} : r.json().catch(function () { return {}; });
        return r.json().catch(function () { return {}; }).then(function (j) {
          var msg = (j.error && j.error.message) || r.statusText || 'Request failed';
          if (r.status === 401 && !retried) { EMAUTH.invalidate(); return gfetch(url, o, true); }
          if (r.status === 401) throw apiErr('Google rejected the sign-in. Please sign in again.', 401, 'auth');
          if (r.status === 403 && /insufficient|scope|permission/i.test(msg)) throw apiErr('Google did not grant this permission. Sign out, sign in again and allow all access.', 403, 'scope');
          if (r.status === 404) throw apiErr(msg, 404, 'notfound');
          throw apiErr(msg, r.status);
        });
      }, function () { throw apiErr('You appear to be offline.', 0, 'offline'); });
    });
  }

  // ---------------------------------------------------------------- the spreadsheet
  var book = null, bookP = null;

  function tabsOf(r) { return (r.sheets || []).map(function (s) { return s.properties; }); }
  function sheetMeta(id) { return gfetch(SHEETS + id + '?fields=sheets.properties(sheetId,title,gridProperties)').then(tabsOf); }

  function ensureTabs(id, props, created) {
    return (props ? Promise.resolve(props) : sheetMeta(id)).then(function (list) {
      var hasT = list.some(function (t) { return t.title === TAB; }), hasS = list.some(function (t) { return t.title === SET_TAB; }), reqs = [];
      if (!hasT) {
        if (created && list.length === 1) reqs.push({ updateSheetProperties: { properties: { sheetId: list[0].sheetId, title: TAB, gridProperties: { frozenRowCount: 1 } }, fields: 'title,gridProperties.frozenRowCount' } });
        else reqs.push({ addSheet: { properties: { title: TAB, gridProperties: { frozenRowCount: 1 } } } });
      }
      if (!hasS) reqs.push({ addSheet: { properties: { title: SET_TAB } } });
      var step = reqs.length ? gfetch(SHEETS + id + ':batchUpdate', { method: 'POST', body: { requests: reqs } }) : Promise.resolve();
      return step
        .then(function () { return gfetch(SHEETS + id + '/values/' + rng(TAB, 'A1:' + LAST_COL + '1') + '?valueInputOption=RAW', { method: 'PUT', body: { values: [HEADERS] } }); })
        .then(function () { return sheetMeta(id); })
        .then(function (l2) {
          var t = l2.filter(function (x) { return x.title === TAB; })[0];
          gfetch(SHEETS + id + ':batchUpdate', { method: 'POST', body: { requests: [{ repeatCell: { range: { sheetId: t.sheetId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: 'userEnteredFormat.textFormat.bold' } }] } }).catch(function () {});
          lsSet('em-schema', SCHEMA);
          return { id: id, sheetId: t.sheetId, rowCount: (t.gridProperties && t.gridProperties.rowCount) || 1000 };
        });
    });
  }
  function openKnown(id) {
    return sheetMeta(id).then(function (list) {
      var t = list.filter(function (x) { return x.title === TAB; })[0], hasS = list.some(function (x) { return x.title === SET_TAB; });
      if (!t || !hasS || lsGet('em-schema') !== SCHEMA) return ensureTabs(id, list, false);
      return { id: id, sheetId: t.sheetId, rowCount: (t.gridProperties && t.gridProperties.rowCount) || 1000 };
    });
  }
  function findOrCreate() {
    var q = "appProperties has { key='app' and value='" + TAG + "' } and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false";
    return gfetch(DRIVE + '?spaces=drive&pageSize=10&orderBy=createdTime&fields=files(id,name)&q=' + encodeURIComponent(q)).then(function (res) {
      var f = res.files && res.files[0];
      if (f) return openKnown(f.id);
      return gfetch(DRIVE + '?fields=id', { method: 'POST', body: { name: FILE_NAME, mimeType: 'application/vnd.google-apps.spreadsheet', appProperties: { app: TAG, v: '1' } } })
        .then(function (nf) { return ensureTabs(nf.id, null, true); });
    });
  }
  function getBook() {
    if (book) return Promise.resolve(book);
    if (bookP) return bookP;
    var cached = lsGet('em-book');
    var first = cached ? openKnown(cached).catch(function (e) { if (e.code === 'notfound' || e.status === 403) return null; throw e; }) : Promise.resolve(null);
    bookP = first.then(function (b) { return b || findOrCreate(); }).then(function (b) { book = b; lsSet('em-book', b.id); bookP = null; return b; }, function (e) { bookP = null; throw e; });
    return bookP;
  }
  function bookUrl(b) { return 'https://docs.google.com/spreadsheets/d/' + b.id + '/edit'; }

  // ---------------------------------------------------------------- rows <-> tasks
  function quadFrom(v) {
    v = String(v == null ? '' : v).trim().toLowerCase();
    if (QUAD_NAMES[v]) return v;
    for (var k in QUAD_NAMES) if (QUAD_NAMES[k].toLowerCase() === v) return k;
    return 'q2';
  }
  function cellDate(v) {
    if (typeof v === 'number') { var d = new Date(Math.round((v - 25569) * 864e5)); return dstr(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
    v = String(v == null ? '' : v).trim();
    return isDate(v) ? v : null;
  }
  function cellTime(v) {
    if (typeof v === 'number' && v >= 0 && v < 1) { var m = Math.round(v * 1440); return pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60); }
    var mm = /^(\d{1,2})[:.](\d{2})/.exec(String(v == null ? '' : v).trim());
    if (!mm) return '';
    var t = pad(+mm[1]) + ':' + mm[2];
    return isTime(t) ? t : '';
  }
  function cellMs(v) {
    if (v === '' || v == null) return null;
    if (typeof v === 'number') return Math.round((v - 25569) * 864e5);
    var t = Date.parse(v); return isNaN(t) ? null : t;
  }
  function rowToTask(r) {
    var id = String(r[COL.ID] == null ? '' : r[COL.ID]).trim(), date = cellDate(r[COL.DATE]), text = String(r[COL.TEXT] == null ? '' : r[COL.TEXT]);
    if (!id || !date || !text) return null;
    var done = r[COL.DONE] === true || String(r[COL.DONE]).toUpperCase() === 'TRUE';
    var dur = Number(r[COL.DUR]);
    var rem = r[COL.REMIND] === '' || r[COL.REMIND] == null || isNaN(Number(r[COL.REMIND])) ? null : Number(r[COL.REMIND]);
    var ord = r[COL.ORDER] === '' || r[COL.ORDER] == null || isNaN(Number(r[COL.ORDER])) ? null : Number(r[COL.ORDER]);
    return {
      id: id, date: date, q: quadFrom(r[COL.Q]), text: text.slice(0, MAX_TEXT), done: done,
      note: String(r[COL.NOTE] == null ? '' : r[COL.NOTE]).slice(0, MAX_NOTE),
      createdAt: cellMs(r[COL.CREATED]) || 0, doneAt: done ? cellMs(r[COL.DONE_AT]) : null, updatedAt: cellMs(r[COL.UPDATED]) || 0,
      time: cellTime(r[COL.TIME]), dur: dur >= 5 && dur <= 1440 ? Math.round(dur) : 30, remind: rem,
      eventId: String(r[COL.EVENT] == null ? '' : r[COL.EVENT]).trim(), order: ord
    };
  }
  function taskToRow(t) {
    return [t.id, t.date, QUAD_NAMES[t.q], t.text, !!t.done, t.note || '', iso(t.createdAt), t.done ? iso(t.doneAt) : '', iso(t.updatedAt),
      t.time || '', t.dur || 30, t.remind == null ? '' : t.remind, t.eventId || '', t.order == null ? '' : t.order];
  }
  /** Never trust input (also protects against a hand-edited sheet): returns a clean task or null. */
  function cleanTask(t) {
    if (!t || typeof t !== 'object') return null;
    var id = String(t.id || '');
    if (!/^[A-Za-z0-9_-]{4,48}$/.test(id)) return null;
    var text = String(t.text == null ? '' : t.text).replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_TEXT);
    if (!text || !isDate(t.date)) return null;
    var done = !!t.done, now = Date.now(), dur = Number(t.dur);
    var rem = t.remind === null || t.remind === undefined || t.remind === '' ? null : Number(t.remind);
    if (rem !== null && REMIND_OK.indexOf(rem) < 0) rem = null;
    var ord = t.order === null || t.order === undefined || t.order === '' || !isFinite(Number(t.order)) ? null : Math.round(Number(t.order));
    return {
      id: id, date: t.date, q: QUAD_NAMES[t.q] ? t.q : 'q2', text: text, done: done, note: String(t.note == null ? '' : t.note).slice(0, MAX_NOTE),
      createdAt: num(t.createdAt, now), doneAt: done ? num(t.doneAt, now) : null, updatedAt: num(t.updatedAt, now),
      time: isTime(t.time) ? t.time : '', dur: dur >= 5 && dur <= 1440 ? Math.round(dur) : 30, remind: rem, eventId: '', order: ord
    };
  }

  function readTasks(b) {
    return gfetch(SHEETS + b.id + '/values/' + rng(TAB, 'A2:' + LAST_COL) + '?valueRenderOption=UNFORMATTED_VALUE&majorDimension=ROWS').then(function (res) {
      var rows = res.values || [], out = [];
      rows.forEach(function (r) { var t = rowToTask(r); if (t) out.push(t); });
      return { list: out, count: rows.length };
    });
  }
  function writeTasks(b, list, prevCount) {
    list.sort(function (a, c) { return a.date < c.date ? -1 : a.date > c.date ? 1 : (a.createdAt || 0) - (c.createdAt || 0); });
    var rows = list.map(taskToRow), total = Math.max(rows.length, prevCount);
    if (!total) return Promise.resolve();
    while (rows.length < total) { var blank = []; for (var i = 0; i < NCOL; i++) blank.push(''); rows.push(blank); }
    var need = total + 1;
    var grow = need > b.rowCount ? gfetch(SHEETS + b.id + ':batchUpdate', { method: 'POST', body: { requests: [{ appendDimension: { sheetId: b.sheetId, dimension: 'ROWS', length: need - b.rowCount + 200 } }] } }).then(function () { b.rowCount += need - b.rowCount + 200; }) : Promise.resolve();
    return grow.then(function () {
      // RAW: text is stored exactly as typed, never evaluated as a formula and never turned into a date.
      return gfetch(SHEETS + b.id + '/values/' + rng(TAB, 'A2:' + LAST_COL + (total + 1)) + '?valueInputOption=RAW', { method: 'PUT', body: { values: rows } });
    });
  }

  // ---------------------------------------------------------------- settings (tab "Settings": key | value)
  function readSettings(b) {
    return gfetch(SHEETS + b.id + '/values/' + rng(SET_TAB, 'A1:B20') + '?valueRenderOption=UNFORMATTED_VALUE').then(function (res) {
      var s = Object.assign({}, DEFAULTS);
      (res.values || []).forEach(function (r) {
        var k = r[0], v = r[1];
        if (k === 'displayName') s.displayName = String(v == null ? '' : v).slice(0, 40);
        else if (k === 'defaultRemind') s.defaultRemind = v === '' || v == null ? null : (REMIND_OK.indexOf(Number(v)) >= 0 ? Number(v) : DEFAULTS.defaultRemind);
        else if (k === 'defaultDuration' && Number(v) >= 5 && Number(v) <= 480) s.defaultDuration = Math.round(Number(v));
        else if (k === 'weekStart' && (Number(v) === 0 || Number(v) === 1)) s.weekStart = Number(v);
        else if (k === 'layout' && validLayout(v)) s.layout = String(v);
        else if (k === 'weeklyGoal' && v !== '' && Number(v) >= 0 && Number(v) <= 200) s.weeklyGoal = Math.round(Number(v));
      });
      return s;
    }).catch(function (e) { if (e.code === 'auth' || e.code === 'offline') throw e; return Object.assign({}, DEFAULTS); });
  }

  // ---------------------------------------------------------------- Google Calendar
  function eventBody(t) {
    return {
      summary: t.text,
      description: QUAD_NAMES[t.q] + ' · Eisenhower Matrix' + (t.note ? '\n\n' + t.note : ''),
      start: { dateTime: stamp(t.date, t.time, 0), timeZone: TZ },
      end: { dateTime: stamp(t.date, t.time, t.dur || 30), timeZone: TZ },
      colorId: QUAD_COLOR[t.q],
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: t.remind }] },
      extendedProperties: { private: { emTask: t.id } }
    };
  }
  function deleteEvent(id) {
    if (!id) return Promise.resolve();
    return gfetch(CAL + '/' + encodeURIComponent(id) + '?sendUpdates=none', { method: 'DELETE' }).then(function () {}, function (e) { if (e.status === 404 || e.status === 410) return; throw e; });
  }
  /** A task has a Calendar event only while it has a time, a reminder choice, and is not done. Keeps t.eventId in sync. */
  function syncEvent(t) {
    var want = !!(t.time && t.remind !== null && !t.done);
    if (!want) { var old = t.eventId; t.eventId = ''; return deleteEvent(old); }
    function insert() { return gfetch(CAL + '?sendUpdates=none', { method: 'POST', body: eventBody(t) }).then(function (ev) { t.eventId = ev.id; }); }
    if (!t.eventId) return insert();
    return gfetch(CAL + '/' + encodeURIComponent(t.eventId) + '?sendUpdates=none', { method: 'PATCH', body: eventBody(t) }).then(function (ev) {
      if (ev && ev.status === 'cancelled') { t.eventId = ''; return insert(); }
      t.eventId = ev.id || t.eventId;
    }, function (e) { if (e.status === 404 || e.status === 410) { t.eventId = ''; return insert(); } throw e; });
  }
  function calWarning(e) {
    return e.code === 'scope' ? 'Saved, but Google Calendar access was not granted. Sign out, sign in again and allow Calendar.' : 'Saved, but Google Calendar could not be updated: ' + short(e);
  }
  function runLimited(jobs, limit) {
    var i = 0;
    function worker() { if (i >= jobs.length) return Promise.resolve(); var j = jobs[i++]; return j().then(worker); }
    var ws = []; for (var k = 0; k < Math.min(limit, jobs.length); k++) ws.push(worker());
    return Promise.all(ws);
  }
  function lock(fn) { return (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) ? navigator.locks.request('em-sync', fn) : fn(); }

  // ---------------------------------------------------------------- public API
  function nameFromEmail(email) {
    var local = String(email || '').split('@')[0].replace(/[._-]+/g, ' ').trim();
    if (!local) return 'there';
    var first = local.split(' ')[0];
    return first.charAt(0).toUpperCase() + first.slice(1);
  }
  function api_bootstrap() {
    return getBook().then(function (b) {
      return Promise.all([readTasks(b), readSettings(b)]).then(function (r) {
        var prof = EMAUTH.profile() || {};
        return {
          user: { email: prof.email || '', name: r[1].displayName || (prof.name ? String(prof.name).split(' ')[0] : nameFromEmail(prof.email)) },
          settings: r[1], tasks: r[0].list, sheetUrl: bookUrl(b), tz: TZ, version: VERSION
        };
      });
    });
  }
  function api_load() { return getBook().then(readTasks).then(function (r) { return { tasks: r.list }; }); }

  /** ops: [{t:'put',task} | {t:'del',id} | {t:'order',items:[{id,q,order}]}] -> { tasks, warnings } */
  function api_sync(ops) {
    if (!Array.isArray(ops)) return Promise.reject(new Error('Invalid request.'));
    if (ops.length > MAX_OPS) return Promise.reject(new Error('Too many changes at once.'));
    return lock(function () {
      return getBook().then(function (b) {
        return readTasks(b).then(function (cur) {
          var list = cur.list, byId = {}, jobs = {}, warnings = [], now = Date.now();
          list.forEach(function (t) { byId[t.id] = t; });
          ops.forEach(function (op) {
            if (!op) return;
            if (op.t === 'put') {
              var t = cleanTask(op.task); if (!t) return;
              var old = byId[t.id];
              t.eventId = old ? old.eventId : '';             // the calendar link is owned by this module, not by the caller
              if (old) list[list.indexOf(old)] = t; else list.push(t);
              byId[t.id] = t; jobs[t.id] = { kind: 'sync', t: t };
            } else if (op.t === 'del') {
              var id = String(op.id || ''), c = byId[id]; if (!c) return;
              list.splice(list.indexOf(c), 1); delete byId[id];
              if (c.eventId) jobs[id] = { kind: 'del', eventId: c.eventId }; else delete jobs[id];
            } else if (op.t === 'order' && Array.isArray(op.items)) {
              op.items.forEach(function (it) {
                var c2 = it && byId[String(it.id)]; if (!c2) return;
                var q = QUAD_NAMES[it.q] ? it.q : c2.q, changed = q !== c2.q;
                c2.q = q; c2.order = isFinite(Number(it.order)) ? Math.round(Number(it.order)) : null; c2.updatedAt = now;
                if (changed && c2.eventId && !jobs[c2.id]) jobs[c2.id] = { kind: 'sync', t: c2 };
              });
            }
          });
          var work = Object.keys(jobs).map(function (k) {
            var j = jobs[k];
            return function () { return (j.kind === 'sync' ? syncEvent(j.t) : deleteEvent(j.eventId)).catch(function (e) { if (e.code === 'auth' || e.code === 'offline') throw e; warnings.push(calWarning(e)); }); };
          });
          return runLimited(work, 4).then(function () { return writeTasks(b, list, cur.count); }).then(function () {
            return { tasks: list, warnings: warnings.filter(function (w, i) { return warnings.indexOf(w) === i; }).slice(0, 3) };
          });
        });
      });
    });
  }

  /** Google Calendar events between two yyyy-MM-dd dates, inclusive (device time zone). */
  function api_events(fromStr, toStr) {
    if (!isDate(fromStr) || !isDate(toStr)) return Promise.reject(new Error('Invalid date range.'));
    var a = new Date(fromStr + 'T00:00:00'), z = new Date(addDay(toStr, 1) + 'T00:00:00');
    if (z - a > 70 * 864e5 || z <= a) return Promise.reject(new Error('Date range too large.'));
    var out = [];
    function page(token, n) {
      var u = CAL + '?singleEvents=true&orderBy=startTime&maxResults=250&timeZone=' + encodeURIComponent(TZ) + '&timeMin=' + encodeURIComponent(a.toISOString()) + '&timeMax=' + encodeURIComponent(z.toISOString()) +
        '&fields=' + encodeURIComponent('nextPageToken,items(id,summary,start,end,location,status,attendees(self,responseStatus))') + (token ? '&pageToken=' + encodeURIComponent(token) : '');
      return gfetch(u).then(function (res) {
        (res.items || []).forEach(function (ev) {
          if (ev.status === 'cancelled') return;
          if ((ev.attendees || []).some(function (x) { return x.self && x.responseStatus === 'declined'; })) return;
          if (!ev.start || !ev.end) return;
          var allDay = !!ev.start.date, s, e;
          if (allDay) { s = ev.start.date; e = addDay(ev.end.date, -1); if (e < s) e = s; }
          else { s = String(ev.start.dateTime).slice(0, 16); e = String(ev.end.dateTime).slice(0, 16); }
          out.push({ id: ev.id, title: ev.summary || '(No title)', allDay: allDay, start: s, end: e, cal: 'Google Calendar', color: '', place: ev.location || '' });
        });
        if (res.nextPageToken && n < 4) return page(res.nextPageToken, n + 1);
      });
    }
    return page(null, 0).then(function () { return { events: out.slice(0, 1500) }; });
  }

  function api_saveSettings(obj) {
    obj = obj || {};
    return getBook().then(function (b) {
      return readSettings(b).then(function (cur) {
        var s = Object.assign({}, DEFAULTS, cur);
        if (typeof obj.displayName === 'string') s.displayName = obj.displayName.trim().slice(0, 40);
        if (obj.defaultRemind === null || REMIND_OK.indexOf(Number(obj.defaultRemind)) >= 0) s.defaultRemind = obj.defaultRemind === null ? null : Number(obj.defaultRemind);
        var dur = Number(obj.defaultDuration); if (dur >= 5 && dur <= 480) s.defaultDuration = Math.round(dur);
        if (obj.weekStart === 0 || obj.weekStart === 1) s.weekStart = obj.weekStart;
        if (typeof obj.layout === 'string' && validLayout(obj.layout)) s.layout = obj.layout;
        if (obj.weeklyGoal !== undefined && obj.weeklyGoal !== null && obj.weeklyGoal !== '' && Number(obj.weeklyGoal) >= 0 && Number(obj.weeklyGoal) <= 200) s.weeklyGoal = Math.round(Number(obj.weeklyGoal));
        var rows = [['displayName', s.displayName], ['defaultRemind', s.defaultRemind === null ? '' : s.defaultRemind], ['defaultDuration', s.defaultDuration], ['weekStart', s.weekStart], ['layout', s.layout], ['weeklyGoal', s.weeklyGoal]];
        return gfetch(SHEETS + b.id + '/values/' + rng(SET_TAB, 'A1:B6') + '?valueInputOption=RAW', { method: 'PUT', body: { values: rows } }).then(function () { return { settings: s }; });
      });
    });
  }

  window.EMAPI = { api_bootstrap: api_bootstrap, api_load: api_load, api_sync: api_sync, api_events: api_events, api_saveSettings: api_saveSettings, _forget: function () { book = null; bookP = null; lsDel('em-book'); lsDel('em-schema'); } };
})();
