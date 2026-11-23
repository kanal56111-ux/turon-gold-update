// fc.js v4 — FlowCraft helpers that run inside the Google Flow page (main world).
// The same file is used by the phone app (WebView), the computer app (Chrome / Edge window)
// and the iPhone userscript. Method of the TryAIToday Flow Automator v1.6.6 (inject.js +
// sidepanel FLOW_RPC registry): the page's own session, cookies and the REAL reCAPTCHA
// execute (captured by recap.js before Flow wraps it) make each picture.
//
// Every call is bounded by a timeout, so a hung request never freezes a run, and every
// failure comes back with a `kind` the app's engine acts on (retry, reload, cool down…).
(function () {
  // No blue tap boxes on buttons (phone).
  try {
    var addCss = function () {
      if (document.getElementById('fc-css')) return;
      var st = document.createElement('style'); st.id = 'fc-css';
      st.textContent = '*{-webkit-tap-highlight-color:transparent!important}';
      (document.head || document.documentElement).appendChild(st);
    };
    if (document.documentElement) addCss();
    document.addEventListener('DOMContentLoaded', addCss);
  } catch (_) {}
  if (window.__fc && window.__fc.v >= 4) return;

  var newFlow = function () { return /(^|\.)flow\.google\.com$/.test(location.hostname); };
  var uuid = function () { return (self.crypto && crypto.randomUUID) ? crypto.randomUUID().toUpperCase() : String(Date.now()) + Math.random(); };
  var aborters = window.__fcAborters || (window.__fcAborters = new Set());
  var projectOf = function () { var m = location.href.match(/project\/([a-f0-9-]+)/); return m ? m[1] : null; };

  // One fetch with its own timeout; Stop (abort) cancels it too.
  var tfetch = async function (url, opt, ms) {
    var ac = new AbortController(); aborters.add(ac);
    var timedOut = false;
    var t = setTimeout(function () { timedOut = true; try { ac.abort(); } catch (_) {} }, ms || 60000);
    try {
      opt = opt || {}; opt.signal = ac.signal;
      return { r: await window.fetch(url, opt) };
    } catch (e) {
      if (timedOut) return { error: 'timeout', kind: 'timeout' };
      if (e && e.name === 'AbortError') return { error: 'aborted', kind: 'aborted' };
      return { error: String((e && e.message) || e), kind: 'network' };
    } finally { clearTimeout(t); aborters.delete(ac); }
  };

  // What went wrong, in one word the engine understands (TryAIToday's qe() + batchexecute codes).
  var classify = function (text, status) {
    var s = String(text || '').toLowerCase();
    if (s.indexOf('aborted') >= 0) return 'aborted';
    if (s.indexOf('unusual_activity') >= 0 || s.indexOf('unusual activity') >= 0) return 'unusual';
    if (s.indexOf('daily_quota') >= 0 || s.indexOf('per_model_daily_quota') >= 0 || s.indexOf('quota_exceeded') >= 0) return 'daily';
    if (s.indexOf('unsafe') >= 0 || s.indexOf('content_polic') >= 0 || s.indexOf('content polic') >= 0 ||
        s.indexOf('safety_') >= 0 || s.indexOf('policy_violation') >= 0 || s.indexOf('prohibited') >= 0) return 'policy';
    if (s.indexOf('no recaptcha') >= 0) return 'recaptcha';
    if (s.indexOf('no project') >= 0) return 'noproject';
    if (s.indexOf('no at token') >= 0 || status === 401) return 'expired';
    if (status === 429 || s.indexOf('resource_exhausted') >= 0 || s.indexOf('rate limit') >= 0 || s.indexOf('too many') >= 0 || /rpc: \[8,/.test(s)) return 'rate';
    if (status === 403) return (s.indexOf('permission') >= 0 || s.indexOf('forbidden') >= 0 || s.indexOf('auth') >= 0) ? 'expired' : 'blocked';
    if (/rpc: \[16,/.test(s)) return 'expired';
    if (/rpc: \[7,/.test(s)) return 'blocked';
    if (s.indexOf('timeout') >= 0) return 'timeout';
    if (status >= 500) return 'network';
    if (s.indexOf('rpc') >= 0) return 'rpc';
    return 'other';
  };
  var fail = function (error, status, extra) {
    var o = { error: String(error || 'failed'), kind: classify(error, status || 0) };
    if (status) o.status = status;
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  };

  var bearer = async function () {
    for (var p of ['/fx/api/auth/session', '/api/auth/session']) {
      var x = await tfetch(p, { credentials: 'include' }, 15000);
      if (!x.r) continue;
      try { var j = await x.r.json(); if (j && j.access_token) return j.access_token; } catch (_) {}
    }
    return null;
  };

  // Real reCAPTCHA token. Flow poisons the public execute (tokens get action
  // "extension_hijack_detected" → UNUSUAL_ACTIVITY); recap.js keeps the native one.
  var recaptcha = function (key, action) {
    var real = window.__tatRealExecute;
    var ent = window.grecaptcha && window.grecaptcha.enterprise;
    var pub = ent && ent.execute && ent.execute.bind(ent);
    if (typeof real !== 'function' && pub && newFlow()) {
      try { if (Function.prototype.toString.call(ent.execute).indexOf('[native code]') < 0) return Promise.resolve(null); } catch (_) {}
    }
    var run = (typeof real === 'function') ? real : pub;
    if (typeof run !== 'function') return Promise.resolve(null);

    // Inson harakatlarini (mousemove, focus) simulyatsiya qilish orqali risk score'ni 0.9 darajasida saqlash
    try {
      var _w = window.innerWidth || 1200;
      var _h = window.innerHeight || 800;
      var _rx = Math.floor(Math.random() * (_w * 0.7)) + 60;
      var _ry = Math.floor(Math.random() * (_h * 0.7)) + 60;
      var _mev = new MouseEvent('mousemove', {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: _rx,
        clientY: _ry,
        screenX: _rx + 50,
        screenY: _ry + 50,
        movementX: (Math.random() - 0.5) * 6,
        movementY: (Math.random() - 0.5) * 6
      });
      window.dispatchEvent(_mev);
      if (document.body) {
        document.body.dispatchEvent(_mev);
        document.dispatchEvent(new Event('focus', { bubbles: true }));
      }
    } catch (_) {}

    return new Promise(function (resolve) {
      var done = false;
      var finish = function (v) { if (!done) { done = true; resolve(v || null); } };
      setTimeout(function () { finish(null); }, 20000);
      setTimeout(function () {
        var out; try { out = run(key, { action: action }); } catch (_) { finish(null); return; }
        Promise.resolve(out).then(finish, function () { finish(null); });
      }, 0);
    });
  };

  // flow.google.com transport: one endpoint, obfuscated rpcid, cookies + XSRF `at` token.
  var batchexecute = async function (rpcid, argsJson, sourcePath, ms) {
    var w = window.WIZ_global_data || {};
    var at = w.SNlM0e;
    if (!at) return fail('no at token');
    var sp = sourcePath || location.pathname || '/';
    var freq = JSON.stringify([[[rpcid, argsJson, null, 'generic']]]);
    var qs = 'rpcids=' + encodeURIComponent(rpcid) + '&source-path=' + encodeURIComponent(sp) + '&bl=' + encodeURIComponent(w.cfb2h || '') +
      '&f.sid=' + encodeURIComponent(w.FdrFJe || '') + '&hl=' + encodeURIComponent(w.NsqkG || document.documentElement.lang || 'en') +
      '&_reqid=' + (Math.floor(Math.random() * 900000) + 100000) + '&rt=c';
    var body = 'f.req=' + encodeURIComponent(freq) + '&at=' + encodeURIComponent(at) + '&';
    // multi-login: /u/1/… pages must call the /u/1/ endpoint (else wrong account / 401)
    var um = location.pathname.match(/^\/u\/(\d+)\//);
    var base = location.origin + (um ? '/u/' + um[1] : '');
    var x = await tfetch(base + '/_/AiSandboxAngularFrontend/data/batchexecute?' + qs, {
      method: 'POST', credentials: 'include',
      // X-Same-Domain: 1 — without it Flow answers PUBLIC_ERROR_UNUSUAL_ACTIVITY (2026-09-22 build)
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'X-Same-Domain': '1' }, body: body
    }, ms || 120000);
    if (!x.r) return { error: x.error, kind: x.kind };
    var r = x.r;
    var txt = '';
    try { txt = await r.text(); } catch (_) {}
    if (!r.ok) return fail('HTTP ' + r.status + ' ' + txt.slice(0, 200), r.status);
    var data = null, rpcErr = null;
    for (var line of txt.replace(/^\)\]\}'/, '').split('\n')) {
      var s = line.trim();
      if (!s || s[0] !== '[') continue;
      var arr; try { arr = JSON.parse(s); } catch (_) { continue; }
      var rows = Array.isArray(arr[0]) ? arr : [arr];
      for (var row of rows) {
        if (row[0] === 'wrb.fr' && row[1] === rpcid) {
          if (row[2] != null) { try { data = JSON.parse(row[2]); } catch (_) { data = row[2]; } }
          else if (row[5]) rpcErr = JSON.stringify(row[5]).slice(0, 400);
        } else if (row[0] === 'er') rpcErr = String(row[2] || 'rpc error');
      }
    }
    if (data == null && rpcErr) return fail('rpc: ' + rpcErr);
    if (data == null) return fail('rpc: empty reply ' + txt.replace(/\s+/g, ' ').slice(0, 160));
    return { ok: true, data: data };
  };

  var imgUrls = function (obj) {
    var out = [];
    JSON.stringify(obj || null).replace(/https:\/\/flow-content\.google\/image\/[^"\\?]+(\?[^"\\]*)?/g, function (m) {
      m = m.replace(/\\u0026/g, '&');
      if (out.indexOf(m) < 0) out.push(m);
      return m;
    });
    return out;
  };

  var b64 = function (buf) {
    var s = '', chunk = 0x8000;
    for (var i = 0; i < buf.length; i += chunk) s += String.fromCharCode.apply(null, buf.subarray(i, i + chunk));
    return btoa(s);
  };
  var isImg = function (b) {
    return b.length > 2000 && ((b[0] === 0xFF && b[1] === 0xD8) || (b[0] === 0x89 && b[1] === 0x50) ||
      (b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50));
  };

  window.__fc = {
    v: 4,
    status: function () {
      var w = window.WIZ_global_data || {};
      return {
        host: location.hostname, url: location.href, newFlow: newFlow(),
        signedIn: /(^|\.)accounts\.google\.com$/.test(location.hostname) ? false : newFlow() ? !!(w.SNlM0e || w.oPEP7c) : true,   // Google kirish sahifasida — hali kirilmagan
        email: w.oPEP7c || null, project: projectOf(),
        recaptcha: !!(window.grecaptcha && window.grecaptcha.enterprise),
        realCaptured: typeof window.__tatRealExecute === 'function',
        captureLoaded: !!window.__tatCaptureLoaded,
        ready: document.readyState
      };
    },

    // Creates a new Flow project → its id (new flow.google.com only).
    createProject: async function (rpcid, name) {
      var r = await batchexecute(rpcid, JSON.stringify(['projects/*', [null, [name || new Date().toISOString().slice(0, 16).replace('T', ' ')]], [null, 22]]), '/', 30000);
      if (!r.ok) return r;
      var d = r.data;
      var id = Array.isArray(d) ? d[0] : null;
      if (Array.isArray(id)) id = id[0];
      return id ? { ok: true, id: String(id) } : fail('no project id ' + JSON.stringify(d).slice(0, 200));
    },

    // One picture for one prompt.
    // o = {prompt, aspect(1..5), aspectEnum, model, siteKey, rpcid, refs:[mediaId], timeoutMs}
    generate: async function (o) {
      var pid = projectOf();
      if (!pid) return fail('no project');
      var token = await recaptcha(o.siteKey, 'IMAGE_GENERATION');
      if (!token) return fail('no recaptcha');
      var seed = Math.floor(Math.random() * 33554432);
      var refs = (o.refs || []).filter(Boolean);
      if (newFlow()) {
        // FLOW_RPC.generateImage (ogiZ0b) — synchronous: the reply carries the image URL.
        var cc = [null, 22, null, null, null, pid, null, null, null, null, [token, 1]];
        var inputs = refs.length ? refs.map(function (m) { return [m, null, null, null, 1]; }) : null;
        var args = [null, [[null, null, inputs, seed, o.aspect || 3, o.model || 'BELUGA', null, cc, [[[o.prompt || '']]], null, null, null, uuid(), uuid()]], 1, cc, [uuid()]];
        var r = await batchexecute(o.rpcid, JSON.stringify(args), '/project/' + pid, o.timeoutMs || 120000);
        if (!r.ok) return r;
        var urls = imgUrls(r.data);
        if (!urls.length) return { error: 'no image in reply ' + JSON.stringify(r.data).slice(0, 200), kind: 'noimage' };
        var ids = urls.map(function (u) { return (u.match(/\/image\/([a-f0-9-]+)/) || [])[1]; }).filter(Boolean);
        var wf = r.data && r.data[0] && r.data[0][0];
        return { ok: true, urls: urls, ids: ids, workflowId: (wf && wf[2]) || null };
      }
      // labs.google (older Flow): Bearer REST API
      var bt = await bearer();
      if (!bt) return fail('no at token');
      var ctx = { recaptchaContext: { applicationType: 'RECAPTCHA_APPLICATION_TYPE_WEB', token: token }, projectId: pid, tool: 'PINHOLE', sessionId: ';' + Date.now() + Math.random().toString(36).slice(2) };
      var body = { clientContext: ctx, mediaGenerationContext: { batchId: uuid().toLowerCase() }, useNewMedia: true,
        requests: [{ clientContext: ctx, imageAspectRatio: o.aspectEnum, imageInputs: refs.map(function (m) { return { imageInputType: 'IMAGE_INPUT_TYPE_REFERENCE', name: m }; }),
          imageModelName: o.model || 'BELUGA', seed: seed, structuredPrompt: { parts: [{ text: o.prompt || '' }] } }] };
      var x = await tfetch('https://aisandbox-pa.googleapis.com/v1/projects/' + pid + '/flowMedia:batchGenerateImages', {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8', 'Authorization': 'Bearer ' + bt }, credentials: 'include', body: JSON.stringify(body)
      }, o.timeoutMs || 120000);
      if (!x.r) return { error: x.error, kind: x.kind };
      var t = ''; try { t = await x.r.text(); } catch (_) {}
      if (!x.r.ok) return fail('HTTP ' + x.r.status + ' ' + t.slice(0, 300), x.r.status);
      var j = null; try { j = JSON.parse(t); } catch (_) {}
      var list = [];
      ((j && j.media) || []).forEach(function (m) { var u = m && m.image && m.image.generatedImage && m.image.generatedImage.fifeUrl; if (u) list.push(u); });
      if (!list.length) list = imgUrls(j);
      if (!list.length) return { error: 'no image in reply ' + t.slice(0, 200), kind: 'noimage' };
      return { ok: true, urls: list, ids: [] };
    },

    // Picture bytes as base64: fetch in the page (same-site cookies), canvas as a fallback.
    bytes: async function (u, ms) {
      var x = await tfetch(u, { credentials: 'include' }, ms || 60000);
      if (x.r && x.r.ok) {
        try {
          var buf = new Uint8Array(await x.r.arrayBuffer());
          if (isImg(buf)) return { b64: b64(buf), mime: x.r.headers.get('content-type') || '', size: buf.length };
        } catch (_) {}
      }
      if (x.kind === 'aborted') return { error: 'aborted', kind: 'aborted' };
      return await new Promise(function (resolve) {
        var done = false;
        var finish = function (v) { if (!done) { done = true; resolve(v); } };
        setTimeout(function () { finish({ error: 'timeout', kind: 'timeout' }); }, ms || 60000);
        var img = new Image(); img.crossOrigin = 'anonymous';
        img.onload = function () {
          try {
            var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            finish({ b64: c.toDataURL('image/jpeg', 0.95).split(',')[1], mime: 'image/jpeg' });
          } catch (e) { finish({ error: String(e.message || e), kind: 'other' }); }
        };
        img.onerror = function () { finish({ error: 'image load failed', kind: 'network' }); };
        img.src = u;
      });
    },

    abort: function () { try { for (var ac of aborters) { try { ac.abort(); } catch (_) {} } aborters.clear(); } catch (_) {} return true; }
  };
})();
