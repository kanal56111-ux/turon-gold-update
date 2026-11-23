// flow-cdp.js — Chrome DevTools Protocol (CDP) bridge for Google Flow.
// FlowCraft 1.8.0 arxitekturasi:
// 1) "Google hisobiga kirish": oddiy brauzer oynasini debugging portsiz ochadi (Google bloklamaydi).
// 2) "Ishchi rejim": --remote-debugging-port=0 bilan ochiladi, DevToolsActivePort orqali ulanadi.
// 3) recap.js (document_start) va fc.js har bir Runtime.evaluate ga kiritilib, window.__fc to'liq ishlaydi.

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, spawnSync, execSync } = require('node:child_process');
const WebSocket = globalThis.WebSocket || require('ws');

const PROFILE_DIR = path.join(os.homedir(), 'FlowCraft', 'flow-browser');
const PORT_FILE = path.join(PROFILE_DIR, 'DevToolsActivePort');
const FLOW_SCRIPTS_DIR = path.join(__dirname, 'flow');

function findBrowser() {
  const candidates = [
    { name: 'Google Chrome', path: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' },
    { name: 'Google Chrome', path: 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe' },
    { name: 'Google Chrome', path: path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe') },
    { name: 'Microsoft Edge', path: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' },
    { name: 'Microsoft Edge', path: 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe' },
    // Mac
    { name: 'Google Chrome', path: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' },
    { name: 'Google Chrome', path: path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome') },
    { name: 'Microsoft Edge', path: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge' }
  ];
  for (const c of candidates) {
    if (c.path && fs.existsSync(c.path)) return c;
  }
  return null;
}

function killBrowserProcesses(targetPid) {
  if (process.platform !== 'win32') {   // Mac: shu profil bilan ochilgan Chrome jarayonlarini yopish
    if (targetPid) { try { process.kill(targetPid, 'SIGKILL'); } catch {} }
    try { spawnSync('/usr/bin/pkill', ['-f', 'flow-browser'], { timeout: 3000 }); } catch {}
    return;
  }
  if (targetPid) {
    try {
      execSync(`taskkill /F /T /PID ${targetPid}`, { stdio: 'ignore', timeout: 2000 });
    } catch {}
  }
  const script = "Get-CimInstance Win32_Process -Filter \"Name = 'chrome.exe' or Name = 'msedge.exe'\" | Where-Object { $_.CommandLine -like '*flow-browser*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }";
  const b64 = Buffer.from(script, 'utf16le').toString('base64');
  try {
    spawnSync('powershell.exe', ['-NoProfile', '-EncodedCommand', b64], { timeout: 3000 });
  } catch {}
}

function findExtensionDir() {
  const home = os.homedir();
  const candidates = [
    path.join(home, 'Downloads', 'Turon_Gold_Extension_v1.7.12', 'Turon_Gold_Extension'),
    path.join(home, 'Downloads', 'FlowCraft_AI_Extension'),
    path.join(home, 'Downloads', 'Turon_Gold_Extension')
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'manifest.json'))) return c;
  }
  return null;
}

async function waitProfileFree() {
  const files = ['lockfile', 'SingletonLock', 'SingletonCookie', 'SingletonSocket', 'DevToolsActivePort'];
  for (let attempt = 0; attempt < 25; attempt++) {
    let busy = false;
    for (const f of files) {
      const p = path.join(PROFILE_DIR, f);
      if (fs.existsSync(p)) {
        try {
          fs.unlinkSync(p);
        } catch {
          busy = true;
        }
      }
    }
    if (!busy) return true;
    await new Promise(r => setTimeout(r, 200));
  }
  return false;
}

function cleanupProfileLocks() {
  const files = ['DevToolsActivePort', 'lockfile', 'SingletonLock', 'SingletonCookie', 'SingletonSocket'];
  for (const f of files) {
    try {
      const p = path.join(PROFILE_DIR, f);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch {}
  }
}

async function isPortAlive(port) {
  if (!port || port <= 0) return false;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1200) });
    return res.ok;
  } catch {
    return false;
  }
}

class FlowCdp {
  constructor() {
    this.ws = null;
    this.msgId = 0;
    this.pending = new Map();
    this.activePort = 0;
    this.targetTab = null;
    this.signInProc = null;
    this.proc = null;
    this.connecting = null;
    this.fcJsCache = null;
    this.recapJsCache = null;
  }

  getBrowser() {
    return findBrowser();
  }

  getProfileDir() {
    return PROFILE_DIR;
  }

  getScripts() {
    if (!this.recapJsCache) {
      const p = path.join(FLOW_SCRIPTS_DIR, 'recap.js');
      if (fs.existsSync(p)) this.recapJsCache = fs.readFileSync(p, 'utf8');
    }
    if (!this.fcJsCache) {
      const p = path.join(FLOW_SCRIPTS_DIR, 'fc.js');
      if (fs.existsSync(p)) this.fcJsCache = fs.readFileSync(p, 'utf8');
    }
    return { recapJs: this.recapJsCache || '', fcJs: this.fcJsCache || '' };
  }

  // Boshqariladigan (CDP) brauzerni to'liq va xavfsiz yopish (FlowCraft closeControlled uslubida)
  async closeControlled() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        await this.send('Browser.close').catch(() => {});
      } catch {}
    }
    await this.disconnect();

    let port = this.activePort;
    if (!port && fs.existsSync(PORT_FILE)) {
      try {
        port = parseInt(fs.readFileSync(PORT_FILE, 'utf8').split('\n')[0].trim(), 10);
      } catch {}
    }
    if (port && (await isPortAlive(port))) {
      try {
        const vRes = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1000) });
        const vJson = await vRes.json();
        if (vJson.webSocketDebuggerUrl) {
          await new Promise(resolve => {
            const ws = new WebSocket(vJson.webSocketDebuggerUrl);
            ws.onopen = () => {
              try { ws.send(JSON.stringify({ id: 1, method: 'Browser.close' })); } catch {}
              setTimeout(() => { try { ws.close(); } catch {}; resolve(); }, 300);
            };
            ws.onerror = () => resolve();
            setTimeout(resolve, 800);
          });
        }
      } catch {}
    }

    await new Promise(r => setTimeout(r, 200));
    killBrowserProcesses(this.proc?.pid);
    this.proc = null;
    await waitProfileFree();
  }

  // Google hisobiga kirish oynasini yopish
  async closeSignIn() {
    if (this.signInProc) {
      killBrowserProcesses(this.signInProc.pid);
      this.signInProc = null;
    }
    killBrowserProcesses();
    await waitProfileFree();
  }

  // Google hisobiga kirish uchun oddiy brauzer oynasini ochish (debugging portsiz)
  async openSignIn() {
    const b = findBrowser();
    if (!b) throw new Error("Google Chrome yoki Microsoft Edge topilmadi.");

    // Avval boshqariladigan brauzer jarayonlarini to'liq yopamiz
    await this.closeControlled();
    await this.closeSignIn();

    fs.mkdirSync(PROFILE_DIR, { recursive: true });
    await waitProfileFree();

    const signUrl = 'https://accounts.google.com/ServiceLogin?continue=' + encodeURIComponent('https://flow.google.com/');
    const args = [
      `--user-data-dir=${PROFILE_DIR}`,
      '--disable-blink-features=AutomationControlled',
      '--disable-infobars',
      '--no-first-run',
      '--no-default-browser-check',
      '--new-window',
      signUrl
    ];

    this.signInProc = spawn(b.path, args, { stdio: 'ignore', detached: true });
    this.signInProc.unref();

    setTimeout(() => {
      try {
        const ps = `(New-Object -ComObject WScript.Shell).AppActivate('Google')`;
        execSync(`powershell -NoProfile -Command "${ps}"`, { stdio: 'ignore', timeout: 2000 });
      } catch {}
    }, 1000);

    return { ok: true, browser: b.name };
  }

  async connect() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return this;
    if (this.connecting) return this.connecting;

    this.connecting = (async () => {
      try {
        const b = findBrowser();
        if (!b) throw new Error("Google Chrome yoki Microsoft Edge topilmadi. Iltimos, Chrome o'rnating.");

        // Agar sign-in oynasi ochiq bo'lsa, uni avval yopamiz
        if (this.signInProc) {
          await this.closeSignIn();
        }

        fs.mkdirSync(PROFILE_DIR, { recursive: true });

        let port = 0;
        if (fs.existsSync(PORT_FILE)) {
          try {
            port = parseInt(fs.readFileSync(PORT_FILE, 'utf8').split('\n')[0].trim(), 10);
          } catch {}
        }

        if (!port || !(await isPortAlive(port))) {
          killBrowserProcesses();
          await waitProfileFree();
          cleanupProfileLocks();

          // Turon Gold kengaytmasini to'g'ridan-to'g'ri brauzerga yuklaymiz
          const extDir = findExtensionDir();

          const args = [
            '--remote-debugging-port=0',
            '--remote-allow-origins=*',
            `--user-data-dir=${PROFILE_DIR}`,
            '--disable-blink-features=AutomationControlled',
            '--disable-infobars',
            ...(extDir ? [`--load-extension=${extDir}`] : []),
            '--no-first-run',
            '--no-default-browser-check',
            '--hide-crash-restore-bubble',
            '--disable-background-timer-throttling',
            '--disable-renderer-backgrounding',
            '--disable-backgrounding-occluded-windows',
            '--disable-features=CalculateNativeWinOcclusion',
            'https://flow.google.com/'
          ];
          const proc = spawn(b.path, args, { stdio: 'ignore', detached: true });
          this.proc = proc;
          proc.unref();

          for (let i = 0; i < 50; i++) {
            await new Promise(r => setTimeout(r, 200));
            if (fs.existsSync(PORT_FILE)) {
              try {
                const txt = fs.readFileSync(PORT_FILE, 'utf8').split('\n')[0].trim();
                port = parseInt(txt, 10);
                if (port > 0 && (await isPortAlive(port))) break;
              } catch {}
            }
          }
        }

        if (!port || !(await isPortAlive(port))) {
          throw new Error("Brauzer ishga tushmadi yoki ulanish porti aniqlanmadi.");
        }

        this.activePort = port;

        // Sahifani topish (loyiha sahifasi bo'lsa, birinchi navbatda unga ulanamiz)
        const listRes = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(5000) });
        const list = await listRes.json();
        let tab = list.find(x => x.type === 'page' && x.url.includes('/project/')) ||
                  list.find(x => x.type === 'page' && (x.url.includes('flow.google.com') || x.url.includes('labs.google')));
        if (!tab) {
          const newRes = await fetch(`http://127.0.0.1:${port}/json/new?https://flow.google.com/`, { method: 'PUT', signal: AbortSignal.timeout(5000) });
          tab = await newRes.json();
        }
        if (!tab || !tab.webSocketDebuggerUrl) {
          throw new Error("Flow sahifasi ochilmadi yoki WebSocket URL topilmadi.");
        }

        this.targetTab = tab;

        // WebSocket ulanish
        await new Promise((resolve, reject) => {
          const ws = new WebSocket(tab.webSocketDebuggerUrl);
          const t = setTimeout(() => reject(new Error("CDP WebSocket ulanish vaqti tugadi")), 10000);

          ws.onopen = () => {
            clearTimeout(t);
            this.ws = ws;
            this.setupWs();
            resolve();
          };
          ws.onerror = err => {
            clearTimeout(t);
            reject(err);
          };
        });

        await this.initSession();

        // Agar ochilgan sahifa about:blank bo'lsa, flow.google.com ga yo'naltirish
        const loc = await this.evalRaw('location.href').catch(() => '');
        if (!loc || loc === 'about:blank' || !/flow\.google\.com|labs\.google/.test(loc)) {
          await this.navigate('https://flow.google.com/');
          for (let i = 0; i < 20; i++) {
            await new Promise(r => setTimeout(r, 400));
            const cur = await this.evalRaw('location.href').catch(() => '');
            if (cur && /flow\.google\.com|labs\.google/.test(cur)) break;
          }
        }

        return this;
      } finally {
        this.connecting = null;
      }
    })();

    return this.connecting;
  }

  setupWs() {
    this.ws.onmessage = ev => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else resolve(msg.result);
        }
      } catch {}
    };

    this.ws.onclose = () => {
      this.ws = null;
      for (const { reject } of this.pending.values()) {
        reject(new Error("CDP aloqasi uzildi"));
      }
      this.pending.clear();
    };
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error("CDP ulanmagan"));
      }
      const id = ++this.msgId;
      // Himoya: brauzer javob bermasa (sahifa osilib qolsa) jarayon abadiy kutib qolmasin — 3 daqiqadan keyin xato.
      const timer = setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error("Flow sahifasi javob bermadi (3 daqiqa)")); } }, 180000);
      this.pending.set(id, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
      try {
        this.ws.send(JSON.stringify({ id, method, params }));
      } catch (e) {
        this.pending.delete(id);
        reject(e);
      }
    });
  }

  async initSession() {
    const { recapJs, fcJs } = this.getScripts();

    await this.send('Page.enable');
    await this.send('Runtime.enable');

    if (recapJs) {
      await this.send('Page.addScriptToEvaluateOnNewDocument', { source: recapJs }).catch(() => {});
      await this.evalRaw(recapJs).catch(() => {});
    }
    if (fcJs) {
      await this.evalRaw(fcJs).catch(() => {});
    }
  }

  async evalRaw(expression, awaitPromise = false) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue: true
    });
    return res?.result?.value;
  }

  async eval(expression, awaitPromise = true) {
    await this.connect();
    const { fcJs } = this.getScripts();
    // FlowCraft uslubida: har bir evaluate oldidan fcJs qo'shiladi
    const fullExpr = fcJs ? `${fcJs}\n${expression}` : expression;
    const res = await this.send('Runtime.evaluate', {
      expression: fullExpr,
      awaitPromise,
      returnByValue: true
    });
    return res?.result?.value;
  }

  async status() {
    try {
      if (!this.ws || this.ws.readyState !== 1) {
        let port = this.activePort;
        if (!port && fs.existsSync(PORT_FILE)) {
          try {
            port = parseInt(fs.readFileSync(PORT_FILE, 'utf8').split('\n')[0].trim(), 10);
          } catch {}
        }
        if (!port || !(await isPortAlive(port))) {
          return { notConnected: true, host: false };
        }
        await this.connect();
      }

      let txt = await this.eval('JSON.stringify(window.__fc ? window.__fc.status() : null)').catch(() => null);
      let st = txt ? JSON.parse(txt) : null;

      // Agar sahifa yuklanish bosqichida bo'lsa (ready === 'loading'), WIZ_global_data
      // to'liq o'qilishi uchun kutamiz
      if (st && st.ready === 'loading') {
        for (let i = 0; i < 8; i++) {
          await new Promise(r => setTimeout(r, 250));
          const nextTxt = await this.eval('JSON.stringify(window.__fc ? window.__fc.status() : null)').catch(() => null);
          if (nextTxt) {
            try {
              st = JSON.parse(nextTxt);
              if (st && (st.signedIn || st.ready === 'complete')) break;
            } catch {}
          }
        }
      }

      return st || { notConnected: false, host: true };
    } catch (e) {
      return { notConnected: true, error: String(e.message || e) };
    }
  }

  async bringToFront() {
    try {
      await this.connect();
      await this.send('Page.bringToFront').catch(() => {});
      try {
        const ps = `(New-Object -ComObject WScript.Shell).AppActivate('Flow')`;
        execSync(`powershell -NoProfile -Command "${ps}"`, { stdio: 'ignore', timeout: 2000 });
      } catch {}
      return true;
    } catch {
      return false;
    }
  }

  async navigate(url) {
    await this.connect();
    const { recapJs } = this.getScripts();
    if (recapJs) {
      await this.send('Page.addScriptToEvaluateOnNewDocument', { source: recapJs }).catch(() => {});
    }
    await this.send('Page.navigate', { url });
  }

  async reload() {
    await this.connect();
    const { recapJs } = this.getScripts();
    if (recapJs) {
      await this.send('Page.addScriptToEvaluateOnNewDocument', { source: recapJs }).catch(() => {});
    }
    await this.send('Page.reload', { ignoreCache: true });
    await new Promise(r => setTimeout(r, 1500));
    await this.initSession();
  }

  async simulateHumanActivity() {
    try {
      if (!this.ws || this.ws.readyState !== 1) return;
      const startX = 250 + Math.floor(Math.random() * 300);
      const startY = 200 + Math.floor(Math.random() * 250);
      const endX = startX + Math.floor((Math.random() - 0.5) * 250);
      const endY = startY + Math.floor((Math.random() - 0.5) * 180);

      // Silliq insoniy sichqoncha harakati (Apparat darajasida)
      for (let s = 1; s <= 4; s++) {
        const cx = Math.round(startX + (endX - startX) * (s / 4));
        const cy = Math.round(startY + (endY - startY) * (s / 4));
        await this.send('Input.dispatchMouseEvent', {
          type: 'mouseMoved',
          x: cx,
          y: cy
        }).catch(() => {});
        await new Promise(r => setTimeout(r, 35));
      }

      // Kichik tasodifiy sahifa harakati (scroll)
      if (Math.random() > 0.4) {
        await this.send('Input.dispatchMouseEvent', {
          type: 'mouseWheel',
          x: endX,
          y: endY,
          deltaX: 0,
          deltaY: (Math.random() > 0.5 ? 40 : -40)
        }).catch(() => {});
      }
    } catch {}
  }

  async disconnect() {
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
    this.pending.clear();
    this.activePort = 0;
    this.targetTab = null;
  }
}

module.exports = new FlowCdp();
