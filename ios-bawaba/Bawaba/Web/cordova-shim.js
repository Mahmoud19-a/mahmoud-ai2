/* Bawaba: served in place of the game's cordova.js. The real one talks to Android's Java side, which is not
   here, so "deviceready" would never come and the game would wait forever. This stand-in fires it straight away. */
(function () {
  'use strict';
  if (window.cordova && window.cordova.__bawaba) return;
  var noop = function () {};
  var defs = {}, mods = {}, fired = false, readyFns = [];
  function define(id, factory) { if (!defs[id]) defs[id] = factory; }
  function require(id) {
    if (mods[id]) return mods[id].exports;
    if (!defs[id]) throw new Error('Bawaba: cordova module "' + id + '" is not available');
    var m = { id: id, exports: {} }; mods[id] = m; defs[id](require, m.exports, m); return m.exports;
  }
  var docAdd = document.addEventListener.bind(document);
  document.addEventListener = function (type, fn, opts) {
    if (type === 'deviceready' && fired) {
      setTimeout(function () { if (typeof fn === 'function') fn.call(document, new Event('deviceready')); else if (fn && fn.handleEvent) fn.handleEvent(new Event('deviceready')); }, 0);
      return;
    }
    return docAdd(type, fn, opts);
  };
  function chan() {
    var subs = [], on = false;
    return { subscribe: function (f) { if (on) setTimeout(f, 0); else subs.push(f); }, unsubscribe: function (f) { subs = subs.filter(function (x) { return x !== f; }); },
      fire: function () { on = true; subs.splice(0).forEach(function (f) { try { f(); } catch (e) { setTimeout(function () { throw e; }); } }); }, state: 0 };
  }
  var channel = { onDOMContentLoaded: chan(), onNativeReady: chan(), onDeviceReady: chan(), onCordovaReady: chan(), onPluginsReady: chan(), onPause: chan(), onResume: chan(),
    create: chan, createSticky: chan, join: function (f) { setTimeout(f, 0); }, waitForInitialization: noop, initializationComplete: noop };
  function exec(ok, fail, service, action) {
    if (typeof fail === 'function') setTimeout(function () { fail('Bawaba: ' + service + '.' + action + ' is not available on iOS'); }, 0);
  }
  window.cordova = {
    __bawaba: true, version: '12.0.0', platformVersion: '13.0.0', platformId: 'android',
    define: define, require: require, exec: exec, callbackId: 0, callbacks: {}, plugins: window.plugins || {},
    addDocumentEventHandler: function () { return chan(); }, addStickyDocumentEventHandler: function () { return chan(); }, addWindowEventHandler: function () { return chan(); },
    removeDocumentEventHandler: noop, removeWindowEventHandler: noop,
    fireDocumentEvent: function (t, d) { var e = new Event(t); if (d) for (var k in d) e[k] = d[k]; document.dispatchEvent(e); },
    fireWindowEvent: function (t, d) { var e = new Event(t); if (d) for (var k in d) e[k] = d[k]; window.dispatchEvent(e); },
    getOriginalHandlers: function () { return { document: { addEventListener: docAdd, removeEventListener: document.removeEventListener.bind(document) }, window: { addEventListener: window.addEventListener.bind(window), removeEventListener: window.removeEventListener.bind(window) } }; },
  };
  define('cordova', function (r, e, m) { m.exports = window.cordova; });
  define('cordova/channel', function (r, e, m) { m.exports = channel; });
  define('cordova/exec', function (r, e, m) { m.exports = exec; });
  define('cordova/utils', function (r, e, m) { m.exports = { clone: function (o) { return JSON.parse(JSON.stringify(o)); }, isArray: Array.isArray, typeName: function (v) { return Object.prototype.toString.call(v).slice(8, -1); }, extend: function (c, p) { c.prototype = Object.create(p.prototype); c.prototype.constructor = c; } }; });
  define('cordova/platform', function (r, e, m) { m.exports = { id: 'android', bootstrap: noop }; });
  window.cordova.channel = channel;

  function fire() {
    if (fired) return;
    fired = true;
    ['onDOMContentLoaded', 'onNativeReady', 'onCordovaReady', 'onPluginsReady', 'onDeviceReady'].forEach(function (k) { channel[k].fire(); });
    document.dispatchEvent(new Event('deviceready'));
  }
  if (document.readyState === 'loading') docAdd('DOMContentLoaded', function () { setTimeout(fire, 0); }); else setTimeout(fire, 0);
  docAdd('visibilitychange', function () { var t = document.hidden ? 'pause' : 'resume'; channel[document.hidden ? 'onPause' : 'onResume'].fire(); document.dispatchEvent(new Event(t)); });
})();
