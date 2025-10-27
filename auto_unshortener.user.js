// ==UserScript==
// @name         Auto Unshortener (Auto-run)
// @namespace    http://tampermonkey.net/
// @version      1.2
// @description  Automatically expand common short links on page load and when added dynamically. Replaces href and shows final URL in title.
// @match        *://*/*
// @grant        GM_xmlhttpRequest
// @connect      *
// @run-at       document-end
// ==/UserScript==

(function() {
  'use strict';

  const SHORT_HOSTS = new Set([
    'bit.ly','t.co','tinyurl.com','goo.gl','ow.ly','is.gd','buff.ly','adf.ly','soo.gd','rb.gy','shorturl.at','shorte.st','cut.ly','tiny.one'
  ]);

  function looksLikeShort(href) {
    try {
      const u = new URL(href);
      return SHORT_HOSTS.has(u.hostname.replace(/^www\./,''));
    } catch(e){ return false; }
  }

  async function tryExpand(a) {
    const href = a.href;
    if (!href || a.dataset.unshortenerDone) return;
    if (!looksLikeShort(href)) return;
    a.dataset.unshortenerDone = '1';

    // helper using GM_xmlhttpRequest wrapped in a Promise
    function doRequest(method) {
      return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
          method: method,
          url: href,
          headers: { 'User-Agent': 'Mozilla/5.0' },
          followRedirect: true,
          onload(res) { resolve(res); },
          onerror(err) { reject(err); },
          ontimeout() { reject(new Error('timeout')); }
        });
      });
    }

    try {
      let res;
      try { res = await doRequest('HEAD'); } catch(e) { res = await doRequest('GET'); }
      const final = res.finalUrl || (res.responseHeaders && (/(?:\r\n|\n)Location:\s*(\S+)/i.exec(res.responseHeaders) || [])[1]);
      if (final && final !== href) {
        a.title = (a.title ? a.title + ' → ' : '') + final;
        a.href = final;
        a.style.outline = '2px dashed #3c9'; // optional highlight
      }
    } catch(e){
      delete a.dataset.unshortenerDone;
    }
  }

  function processAll() {
    document.querySelectorAll('a[href]').forEach(a => { tryExpand(a); });
  }

  processAll();

  const obs = new MutationObserver(muts => {
    for (const m of muts) {
      if (m.addedNodes && m.addedNodes.length) {
        m.addedNodes.forEach(node => {
          if (node.nodeType === 1) {
            if (node.matches && node.matches('a[href]')) tryExpand(node);
            node.querySelectorAll && node.querySelectorAll('a[href]').forEach(tryExpand);
          }
        });
      }
    }
  });
  obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
})();