// Bawaba: injected into pages of the itch.io browser (main frame only).
// Reports the page's game name and cover, and the address of the playable web game when the page has one,
// so the app can name downloads and offer "add to library".
(function () {
  if (window.__bawabaItch) return;
  window.__bawabaItch = true;
  var last = '';

  function meta(p) {
    var m = document.querySelector('meta[property="' + p + '"], meta[name="' + p + '"]');
    return m ? m.getAttribute('content') : null;
  }
  function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return null; } }

  function gameFrame() {
    var f = document.querySelector('iframe#game_drop, .game_frame iframe, iframe[src*="itch.zone"], iframe[src*="hwcdn.net"]');
    if (f && f.getAttribute('src') && !/^about:/.test(f.getAttribute('src'))) {
      return { src: abs(f.getAttribute('src')), w: parseInt(f.getAttribute('width'), 10) || f.clientWidth || 0, h: parseInt(f.getAttribute('height'), 10) || f.clientHeight || 0 };
    }
    var ph = document.querySelector('[data-iframe]');
    if (ph) {
      var html = ph.getAttribute('data-iframe') || '';
      var src = html.match(/src="([^"]+)"/), w = html.match(/width="(\d+)"/), h = html.match(/height="(\d+)"/);
      if (src) return { src: abs(src[1].replace(/&amp;/g, '&')), w: w ? +w[1] : 0, h: h ? +h[1] : 0 };
    }
    return null;
  }

  function report() {
    var heading = document.querySelector('h1.game_title, .game_title');
    var title = meta('og:title') || (heading && heading.textContent) || '';
    if (!title) title = (document.title || '').replace(/\s+by\s+[^|]+$/i, '');
    title = title.replace(/\s*-\s*itch\.io\s*$/i, '').trim();
    var image = meta('og:image') || meta('twitter:image');
    var msg = { url: location.href, title: title, image: image ? abs(image) : null, game: gameFrame() };
    var key = JSON.stringify(msg);
    if (key === last) return;
    last = key;
    try { window.webkit.messageHandlers.itch.postMessage(msg); } catch (e) {}
  }

  var timer = null;
  function soon() { clearTimeout(timer); timer = setTimeout(report, 300); }
  report();
  new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'data-iframe'] });
  window.addEventListener('pageshow', soon);
})();
