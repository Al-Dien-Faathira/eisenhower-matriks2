/* Eisenhower Matrix — Google sign-in for the PWA.
 *
 * Flow (authorization code, full-page redirect, works in installed PWAs on iOS and Android):
 *   login()          -> Google consent screen -> back to this page with ?code=...
 *   handleRedirect() -> sends the code to the small login server (Apps Script), which returns a sealed
 *                       session blob + a short-lived access token. The blob lets the app renew access for ~180 days.
 *   getToken()       -> returns a valid access token, renewing it through the login server when needed.
 * No Client Secret and no refresh token ever lives in this app: the blob is opaque to the browser.
 */
(function () {
  'use strict';
  var C = window.APP_CONFIG || {};
  var SCOPES = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/calendar.events.owned'].join(' ');
  var CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events.owned';
  var K = { session: 'em-session', state: 'em-oauth-state', profile: 'em-profile', scope: 'em-scope' };
  var token = null, tokenExp = 0, pending = null;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function err(msg, code) { var e = new Error(msg); e.code = code; return e; }

  function configured() {
    return /^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(C.GOOGLE_CLIENT_ID || '') &&
      /^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(C.BROKER_URL || '');
  }
  function redirectUri() { return C.REDIRECT_URI || new URL('./', location.href).href; }
  function rand() {
    var a = new Uint8Array(18); crypto.getRandomValues(a);
    return btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // text/plain body = "simple" CORS request, so Apps Script needs no preflight handling.
  function broker(action, payload) {
    var body = JSON.stringify(Object.assign({ action: action }, payload || {}));
    return fetch(C.BROKER_URL, { method: 'POST', body: body, redirect: 'follow', cache: 'no-store' }).then(function (r) {
      return r.text().then(function (t) {
        try { return JSON.parse(t); } catch (e) { throw err('The login server gave an unexpected reply. Check BROKER_URL and that the web app is deployed for "Anyone".', 'broker'); }
      });
    }, function () { throw err('You appear to be offline.', 'offline'); });
  }
  function message(code) {
    return ({
      not_configured: 'The login server is not set up yet. Finish the setup steps in the guide.',
      no_refresh: 'Google did not grant long-term access. Open myaccount.google.com/permissions, remove "Eisenhower Matrix", then sign in again.',
      scope: 'Please allow access to the Google Drive files created by this app. It is needed to store your tasks.',
      exchange: 'Google rejected the sign-in. Check the Client ID, Client Secret and the redirect URI.',
      bad_request: 'The login request was not valid. Please try again.'
    })[code] || 'Sign-in failed. Please try again.';
  }
  function accept(r) {
    token = r.access_token; tokenExp = Date.now() + (Number(r.expires_in) || 3600) * 1000;
    if (r.session) lsSet(K.session, r.session);
    if (r.profile) lsSet(K.profile, JSON.stringify(r.profile));
    if (typeof r.scope === 'string') lsSet(K.scope, r.scope);
  }

  function login(opts) {
    opts = opts || {};
    var state = rand();
    lsSet(K.state, JSON.stringify({ s: state, t: Date.now() }));
    var p = new URLSearchParams({
      client_id: C.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'code', scope: SCOPES,
      access_type: 'offline', include_granted_scopes: 'true', prompt: opts.hint ? 'consent' : 'consent select_account', state: state
    });
    if (opts.hint && /^[^\s@]+@[^\s@]+$/.test(opts.hint)) p.set('login_hint', opts.hint);
    location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p.toString());
  }

  /** Call once on page load. Resolves { handled:false } or { handled:true, ok, error? }. */
  function handleRedirect() {
    var q = new URLSearchParams(location.search), code = q.get('code'), st = q.get('state'), e = q.get('error');
    if (!code && !e) return Promise.resolve({ handled: false });
    var saved = null; try { saved = JSON.parse(lsGet(K.state) || 'null'); } catch (x) {}
    lsDel(K.state);
    try { history.replaceState(null, '', location.pathname); } catch (x) {}
    if (e) return Promise.resolve({ handled: true, ok: false, error: e === 'access_denied' ? 'You cancelled the Google sign-in.' : 'Google sign-in failed (' + e + ').' });
    if (!saved || saved.s !== st || Date.now() - saved.t > 600000) return Promise.resolve({ handled: true, ok: false, error: 'The sign-in session expired. Please try again.' });
    return broker('exchange', { code: code, redirect_uri: redirectUri() }).then(function (r) {
      if (!r.ok) return { handled: true, ok: false, error: message(r.error) };
      accept(r);
      return { handled: true, ok: true };
    }).catch(function (x) { return { handled: true, ok: false, error: x.message }; });
  }

  /** Resolves with a valid access token. Rejects with e.code 'auth' (must sign in), 'offline' or 'server'. */
  function getToken(force) {
    if (!force && token && Date.now() < tokenExp - 60000) return Promise.resolve(token);
    if (pending) return pending;
    var s = lsGet(K.session);
    if (!s) return Promise.reject(err('You are signed out.', 'auth'));
    pending = broker('refresh', { session: s }).then(function (r) {
      if (r.ok) { accept(r); return token; }
      if (r.error === 'no_session') { lsDel(K.session); token = null; throw err('Your Google session has ended. Please sign in again.', 'auth'); }
      throw err('Could not renew access (' + (r.error || 'unknown') + ').', 'server');
    }).then(function (t) { pending = null; return t; }, function (e) { pending = null; throw e; });
    return pending;
  }

  window.EMAUTH = {
    SCOPES: SCOPES,
    configured: configured, redirectUri: redirectUri, login: login, handleRedirect: handleRedirect, getToken: getToken,
    invalidate: function () { token = null; tokenExp = 0; },
    hasSession: function () { return !!lsGet(K.session); },
    profile: function () { try { return JSON.parse(lsGet(K.profile) || 'null'); } catch (e) { return null; } },
    calendarGranted: function () { return (lsGet(K.scope) || '').indexOf(CAL_SCOPE) >= 0; },
    signOut: function () { token = null; tokenExp = 0; pending = null; [K.session, K.profile, K.scope, K.state].forEach(lsDel); }
  };
})();
