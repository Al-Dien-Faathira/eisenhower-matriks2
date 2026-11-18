/* Eisenhower Matrix — startup: sign-in gate, instant paint from cache, sync with Google, service worker, install prompt. */
(function () {
  'use strict';
  var EM = window.EM, S = EM.S, $ = EM.$, esc = EM.esc, AUTH = window.EMAUTH;

  EM.setTheme(EM.ls.get('em-theme') || 'system');
  var savedView = EM.ls.get('em-view');
  if (savedView && EM.views[savedView]) S.view = savedView;
  if (EM.ls.get('em-hgroup') === 'quadrant') S.hist.group = 'quadrant';

  // ---------------------------------------------------------------- screens
  function showScreen(name) {
    $('#shell').hidden = name !== 'app';
    $('#login').hidden = name !== 'login';
    $('#setup').hidden = name !== 'setup';
    document.body.classList.toggle('in-app', name === 'app');
  }
  function showLogin(msg) {
    showScreen('login');
    var e = $('#loginError'); e.hidden = !msg; e.textContent = msg || '';
  }
  function paintUser() {
    var n = S.user.name || 'You', e = S.user.email || '';
    $('#userName').textContent = n; $('#userEmail').textContent = e || 'Google account';
    $('#userAv').textContent = n.trim().charAt(0).toUpperCase() || '?';
  }
  function skeleton() {
    $('#view').innerHTML = '<div class="skeleton" style="height:120px;margin-bottom:18px"></div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-bottom:18px"><div class="skeleton" style="height:130px"></div><div class="skeleton" style="height:130px"></div><div class="skeleton" style="height:130px"></div><div class="skeleton" style="height:130px"></div></div><div class="skeleton" style="height:280px"></div>';
  }
  function showError(msg) {
    $('#view').removeAttribute('data-static');
    $('#view').innerHTML = '<div class="card empty rise" style="max-width:560px;margin:8vh auto"><b>We could not load your tasks</b>' + esc(msg) +
      '<button type="button" class="btn" style="margin-top:16px" data-act="retry-boot">Try again</button></div>';
    EM.setSync('err', 'Not connected');
  }

  // ---------------------------------------------------------------- session
  EM.authLost = function () {
    EM.setSync('err', 'Sign in again');
    EM.toast('Your Google session ended. Sign in again to keep syncing.', { label: 'Sign in', ms: 10000, onClick: function () { AUTH.login({ hint: S.user.email }); } });
  };
  document.addEventListener('click', function (e) {
    var s = e.target.closest && e.target.closest('.sync');
    if (s && s.dataset.state === 'err' && /Sign in/.test(s.textContent)) AUTH.login({ hint: S.user.email });
  });
  EM.acts['sign-in'] = function () { var b = $('#btnGoogle'); if (b) b.disabled = true; AUTH.login(); };
  EM.acts['sign-out'] = function () {
    EM.confirm({ title: 'Sign out?', body: EM.pending() ? 'Some changes have not synced yet and will be lost on this device.' : 'Your tasks stay safe in your Google Sheet. The copy on this device is removed.', ok: 'Sign out', danger: true }).then(function (ok) {
      if (!ok) return;
      ['em-cache', 'em-ops', 'em-book', 'em-schema', 'em-welcomed', 'em-view'].forEach(EM.ls.del);
      AUTH.signOut();
      location.replace(location.pathname);
    });
  };
  EM.acts['install-app'] = function () {
    var ev = EM.installEvt; if (!ev) { EM.toast('Use your browser menu: Install app or Add to Home Screen.'); return; }
    EM.installEvt = null; ev.prompt(); ev.userChoice && ev.userChoice.then(function () { if (S.view === 'settings') EM.render({ soft: true }); });
  };
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); EM.installEvt = e; if (S.view === 'settings' && S.loaded) EM.render({ soft: true }); });
  window.addEventListener('appinstalled', function () { EM.installEvt = null; EM.toast('Installed. Open it from your home screen.'); });

  // ---------------------------------------------------------------- data boot
  var booting = false;
  function boot() {
    if (booting) return; booting = true;
    EM.setSync('busy', 'Syncing…');
    EM.call('api_bootstrap').then(function (data) {
      booting = false;
      var first = !S.loaded;
      EM.applyBootstrap(data); paintUser();
      if (first) EM.render({ anim: true }); else EM.render({ soft: true, flip: true });
      if (EM.pending()) EM.flush(); else EM.setSync('ok', 'Saved');
      if (!EM.all().length && !EM.ls.get('em-welcomed')) { EM.ls.set('em-welcomed', '1'); EM.toast('Welcome! Tap + to add your first task, or open the Guide.', { ms: 6000 }); }
    }).catch(function (e) {
      booting = false;
      if (e && e.code === 'auth') { if (!S.loaded) showLogin('Your Google session has ended. Please sign in again.'); else EM.authLost(); return; }
      if (!S.loaded) showError(e.message); else EM.setSync('err', e && e.code === 'offline' ? 'Offline · cached' : 'Sync failed');
    });
  }
  EM.acts['retry-boot'] = function () { skeleton(); boot(); };

  function enterApp() {
    showScreen('app');
    var prof = AUTH.profile(), cache = EM.readCache();
    if (cache && prof && cache.email && prof.email && cache.email !== prof.email) {   // a different account signed in on this device
      ['em-cache', 'em-ops', 'em-book', 'em-schema', 'em-welcomed'].forEach(EM.ls.del);
      location.reload(); return;
    }
    if (cache) {
      EM.applyBootstrap({ user: cache.user || { email: cache.email || '', name: '' }, settings: cache.settings || {}, sheetUrl: cache.sheetUrl || '', tz: '', version: '', tasks: cache.tasks });
      paintUser(); EM.updateNav(); EM.render({ anim: true });
    } else { EM.updateNav(); skeleton(); }
    boot();
    if (/[?&]new=1/.test(location.search)) { try { history.replaceState(null, '', location.pathname); } catch (e) {} setTimeout(function () { EM.openNew(); }, 700); }
  }

  function start() {
    if (!AUTH.configured()) { showScreen('setup'); return; }
    AUTH.handleRedirect().then(function (r) {
      if (r.handled && !r.ok) { showLogin(r.error); return; }
      if (!AUTH.hasSession()) { showLogin(); return; }
      enterApp();
    });
  }
  start();

  // ---------------------------------------------------------------- keep fresh
  var lastRefresh = Date.now();
  function tick() { if (document.visibilityState !== 'visible' || !S.loaded) return; if (Date.now() - lastRefresh > 20000) { lastRefresh = Date.now(); EM.refresh(); } }
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('focus', tick);
  window.addEventListener('online', function () { if (!S.loaded) return; if (EM.pending()) EM.flush(); EM.refresh(); EM.toast('Back online', { ms: 1500 }); });
  window.addEventListener('offline', function () { if (S.loaded) EM.setSync('err', 'Offline · will sync'); });
  setInterval(tick, 90000);
  window.addEventListener('resize', function () { EM.updateNav(); });
  window.addEventListener('pagehide', function () { try { EM.saveCache(); } catch (e) {} });

  // ---------------------------------------------------------------- service worker (offline + installable)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    var had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!had) { had = true; return; }
      EM.toast('App updated.', { label: 'Reload', ms: 12000, onClick: function () { location.reload(); } });
    });
  }
})();
