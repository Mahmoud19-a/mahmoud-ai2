/* Bawaba: injected at document start into every game page.
   Makes an HTML5 game that was packed for Android feel at home on iOS:
   stubs the Android-only plugins (ads, status bar, splash screen...), the orientation and
   fullscreen calls the iPhone does not allow, and adds a phone-sized viewport if the page has none. */
(function () {
  'use strict';
  if (window.__bawaba) return;
  window.__bawaba = { version: 1 };
  var noop = function () {};
  var post = function (msg) { try { window.webkit.messageHandlers.bawaba.postMessage(msg); } catch (e) { /* not in the app */ } };
  window.__bawaba.post = post;

  // An object that accepts any call or property and does nothing. "then" is left out so awaiting it does not hang.
  function stub() {
    var target = function () {};
    var p = new Proxy(target, {
      get: function (t, k) {
        if (k === 'then') return undefined;
        if (k === Symbol.toPrimitive) return function (hint) { return hint === 'number' ? 0 : ''; };
        if (k === 'toString' || k === 'valueOf') return function () { return ''; };
        if (k === 'length') return 0;
        return p;
      },
      set: function () { return true; },
      apply: function () { return p; },
      construct: function () { return p; },
      has: function () { return true; },
    });
    return p;
  }
  window.__bawaba.stub = stub;
  function soft(obj, name, value) {
    try { if (obj[name] === undefined) Object.defineProperty(obj, name, { value: value, writable: true, configurable: true }); } catch (e) { /* read-only */ }
  }

  // ads, store, analytics and other native plugins seen in HTML5 APKs
  ['admob', 'AdMob', 'AdMobPro', 'AdMobAds', 'admobid', 'appodeal', 'Appodeal', 'UnityAds', 'unityads', 'IronSource', 'ironsource',
   'FacebookAds', 'facebookAds', 'chartboost', 'Chartboost', 'applovin', 'AppLovinMAX', 'FirebasePlugin', 'inAppPurchase', 'CdvPurchase',
   'GameCenter', 'googleplaygame', 'PlayGamesServices', 'StatusBar', 'AndroidFullScreen', 'AndroidNotch', 'Keyboard', 'plugins'
  ].forEach(function (n) { soft(window, n, stub()); });

  soft(window, 'device', { platform: 'Android', version: '13', model: 'Bawaba', manufacturer: 'Bawaba', cordova: '12.0.0', isVirtual: false, serial: 'unknown', available: true,
    uuid: (function () { try { var k = '__bawaba_uuid', v = localStorage.getItem(k); if (!v) { v = Math.random().toString(16).slice(2) + Date.now().toString(16); localStorage.setItem(k, v); } return v; } catch (e) { return 'bawaba'; } })() });
  soft(navigator, 'app', { exitApp: function () { post({ type: 'exit' }); }, backHistory: function () { history.back(); }, clearCache: noop, clearHistory: noop, overrideBackbutton: noop, overrideButton: noop, loadUrl: function (u) { location.href = u; } });
  soft(navigator, 'splashscreen', { show: noop, hide: noop });
  if (!navigator.vibrate) soft(navigator, 'vibrate', function () { return true; });

  // the iPhone does not let pages lock the orientation or go fullscreen: say yes and carry on
  try { if (screen.orientation) screen.orientation.lock = function () { return Promise.resolve(); }; } catch (e) { /* ignore */ }
  soft(screen, 'lockOrientation', function () { return true; });
  soft(screen, 'unlockOrientation', function () { return true; });
  var EP = Element.prototype;
  if (!EP.requestFullscreen) EP.requestFullscreen = EP.webkitRequestFullscreen ? function () { try { return Promise.resolve(this.webkitRequestFullscreen()); } catch (e) { return Promise.resolve(); } } : function () { return Promise.resolve(); };
  if (!document.exitFullscreen) document.exitFullscreen = function () { return Promise.resolve(); };

  // Android's WebView lays a page out at the phone's width even without a viewport tag; iOS uses 980px, so add one
  function viewport() {
    if (document.querySelector('meta[name="viewport"]')) return;
    var m = document.createElement('meta'); m.name = 'viewport'; m.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
    (document.head || document.documentElement).appendChild(m);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', viewport); else viewport();

  // report script errors to the app (shown in the player menu) to help tell why a game does not start
  window.addEventListener('error', function (e) { post({ type: 'error', message: String(e.message || e), source: String(e.filename || ''), line: e.lineno || 0 }); });
  window.addEventListener('unhandledrejection', function (e) { post({ type: 'error', message: 'Promise: ' + String(e.reason && (e.reason.message || e.reason)) }); });
})();
