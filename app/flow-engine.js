// flow-engine.js — Google Flow avtomatlashtirish dvigateli.
// FlowCraft 1.8.0 FlowEngine arxitekturasi asosida.

const cdp = require('./flow-cdp.js');

const SITE_KEY = '6LdsFiUsAAAAAIjVDZcuLhaHiDn5nnHVXVRQGeMV';
const RPC_MAP_URL = 'https://us-central1-tryaitoday-automator.cloudfunctions.net/flowRpcMap';
const UNUSUAL_PAUSES = [30, 90, 180, 300]; // sekundlarda

const FLOW_MODELS = {
  'Nano Banana 2': 'BELUGA',
  'Nano Banana Pro': 'GEM_PIX_2',
  'Nano Banana Lite': 'HARBOR_SEAL'
};

const ASPECT_MAP = {
  '16:9': { aspect: 3, aspectEnum: 'IMAGE_ASPECT_RATIO_LANDSCAPE' },
  '9:16': { aspect: 2, aspectEnum: 'IMAGE_ASPECT_RATIO_PORTRAIT' },
  '1:1':  { aspect: 1, aspectEnum: 'IMAGE_ASPECT_RATIO_SQUARE' }
};

class FlowEngine {
  constructor() {
    this.rpcMap = { createWorkflow: 'jHPbke', generateImage: 'ogiZ0b' };
    this.rpcFetchedAt = 0;
    this.saveImageFn = null;
    this.listeners = new Set();
    this.frameDoneListeners = new Set();

    this.state = {
      running: false,
      projectId: null,
      done: 0,
      total: 0,
      working: [],
      failed: {},
      message: '',
      warn: false,
      avgGenMs: 0,
      avgDlMs: 0,
      madeThisRun: 0,
      startedAt: 0,
      model: 'BELUGA',
      modelLabel: 'Nano Banana 2',
      parallel: 1,
      pauseUntil: 0
    };

    this.queue = [];
    this.stopRequested = false;
    this.unusualStreak = 0;
    this.genTimes = [];
    this.dlTimes = [];
    this.activeWorkers = 0;
    this.madeInCurrentProject = 0;
    this.currentProjectBaseName = 'Turon Story';
  }

  setSaveImageFn(fn) {
    this.saveImageFn = fn;
  }

  onStateChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onFrameDone(fn) {
    this.frameDoneListeners.add(fn);
    return () => this.frameDoneListeners.delete(fn);
  }

  emitState() {
    const s = this.getState();
    for (const fn of this.listeners) {
      try { fn(s); } catch {}
    }
  }

  emitFrameDone(data) {
    for (const fn of this.frameDoneListeners) {
      try { fn(data); } catch {}
    }
  }

  getState() {
    return {
      ...this.state,
      working: [...this.state.working],
      failed: { ...this.state.failed }
    };
  }

  async getPageStatus() {
    return cdp.status();
  }

  async fetchRpcMap(force = false) {
    const now = Date.now();
    if (!force && this.rpcFetchedAt > 0 && now - this.rpcFetchedAt < 3600000) {
      return this.rpcMap;
    }
    try {
      const res = await fetch(RPC_MAP_URL, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ids) {
          if (data.ids.createWorkflow) this.rpcMap.createWorkflow = data.ids.createWorkflow;
          if (data.ids.generateImage) this.rpcMap.generateImage = data.ids.generateImage;
          this.rpcFetchedAt = now;
        }
      }
    } catch {}
    return this.rpcMap;
  }

  async ensureProject(projectName = 'Turon Story') {
    let st = await cdp.status();
    if (st.project) {
      // Agar sahifada recap hali ushlanmagan bo'lsa, qayta yuklash
      if (!st.realCaptured && !st.recaptcha) {
        await cdp.reload();
        for (let i = 0; i < 20; i++) {
          await new Promise(r => setTimeout(r, 500));
          st = await cdp.status();
          if (st.realCaptured || st.recaptcha) break;
        }
      }
      return st.project;
    }

    // Yangi loyiha yaratish
    await this.fetchRpcMap();
    const createCode = `(async () => {
      const r = await window.__fc.createProject(${JSON.stringify(this.rpcMap.createWorkflow)}, ${JSON.stringify(projectName)});
      return JSON.stringify(r);
    })()`;
    const resTxt = await cdp.eval(createCode, true);
    let res = null;
    try { res = JSON.parse(resTxt); } catch {}

    if (!res || !res.ok || !res.id) {
      // DOM orqali "+ Yangi loyiha" yoki mavjud birinchi loyihani bosish
      const clickNewBtnCode = `(() => {
        const btns = Array.from(document.querySelectorAll('button, [role="button"], a'));
        const newBtn = btns.find(b => /(yangi loyiha|new project)/i.test(b.innerText || b.getAttribute('aria-label') || ''));
        if (newBtn) { newBtn.click(); return 'clicked_new'; }
        const projCard = document.querySelector('a[href*="/project/"]');
        if (projCard) { projCard.click(); return 'clicked_card'; }
        return 'not_found';
      })()`;
      await cdp.evalRaw(clickNewBtnCode).catch(() => {});
      for (let i = 0; i < 20; i++) {
        await new Promise(r => setTimeout(r, 600));
        st = await cdp.status();
        if (st.project) return st.project;
      }
      throw new Error((res && res.error) || "Flow loyihasini ochib bo'lmadi. Flow sahifasida «+ Yangi loyiha»ni bosing.");
    }

    const pid = res.id;
    await cdp.navigate(`https://flow.google.com/project/${pid}`);

    // Loyiha sahifasi yuklanishini kutish
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 600));
      st = await cdp.status();
      if (st.project === pid && (st.realCaptured || st.recaptcha)) {
        return pid;
      }
    }

    return pid;
  }

  async rotateProject(projectName) {
    try {
      await this.fetchRpcMap(true);
      const subName = `${projectName || 'Turon Story'} ${new Date().toLocaleTimeString().slice(0, 5)}`;
      const createCode = `(async () => {
        const r = await window.__fc.createProject(${JSON.stringify(this.rpcMap.createWorkflow)}, ${JSON.stringify(subName)});
        return JSON.stringify(r);
      })()`;
      const resTxt = await cdp.eval(createCode, true);
      let res = null;
      try { res = JSON.parse(resTxt); } catch {}
      if (res && res.ok && res.id) {
        await cdp.navigate(`https://flow.google.com/project/${res.id}`);
        for (let i = 0; i < 25; i++) {
          await new Promise(r => setTimeout(r, 600));
          const st = await cdp.status();
          if (st.project === res.id && (st.realCaptured || st.recaptcha)) {
            return res.id;
          }
        }
      } else {
        await cdp.reload();
      }
    } catch {}
    return null;
  }

  async waitPause() {
    while (this.state.pauseUntil > Date.now() && !this.stopRequested) {
      const remainingSec = Math.ceil((this.state.pauseUntil - Date.now()) / 1000);
      this.state.message = `Google sekinlashtirdi (shubhali faollik). ${remainingSec} sekund kutilmoqda…`;
      this.emitState();
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  async start({ projectId, projectName, ratio = '16:9', frames = [], modelLabel = 'Nano Banana 2', parallel = 2, delayMode = 'fast' }) {
    if (this.state.running) return this.getState();

    const modelCode = FLOW_MODELS[modelLabel] || 'BELUGA';
    const aspectInfo = ASPECT_MAP[ratio] || ASPECT_MAP['16:9'];
    parallel = Math.max(1, Math.min(3, parallel));

    const total = frames.length;
    const existingDone = frames.filter(f => f.hasImage).length;
    const todo = frames.map((f, i) => ({ ...f, index: i })).filter(f => !f.hasImage);

    this.lastAspect = aspectInfo;
    this.lastModel = modelCode;
    this.stopRequested = false;
    this.unusualStreak = 0;
    this.queue = [...todo];
    this.genTimes = [];
    this.dlTimes = [];
    this.madeInCurrentProject = 0;
    this.currentProjectBaseName = projectName || 'Turon Story';

    this.state = {
      running: true,
      projectId,
      done: existingDone,
      total,
      working: [],
      failed: {},
      message: 'Tayyorlanmoqda…',
      warn: false,
      avgGenMs: 0,
      avgDlMs: 0,
      madeThisRun: 0,
      startedAt: Date.now(),
      model: modelCode,
      modelLabel,
      parallel,
      delayMode,
      pauseUntil: 0
    };
    this.emitState();

    try {
      await cdp.connect();
      const pageSt = await cdp.status();
      if (!pageSt.signedIn) {
        throw new Error("Google hisobiga kirmagansiz. Avval 'Google hisobiga kirish' tugmasi bilan kiring.");
      }

      this.state.message = "Flow loyihasi tekshirilmoqda…";
      this.emitState();

      await this.ensureProject(projectName || 'Turon Story');

      this.state.message = 'Rasmlar yaratilmoqda…';
      this.emitState();

      // Parallel ishchi hovuzi
      const concurrency = Math.min(parallel, Math.max(1, this.queue.length));
      const workers = [];
      for (let i = 0; i < concurrency; i++) {
        if (i > 0) await new Promise(r => setTimeout(r, 2000)); // oraliq vaqt
        workers.push(this.workerLoop(aspectInfo, modelCode));
      }

      await Promise.all(workers);
    } catch (e) {
      this.state.message = String(e.message || e);
      this.state.warn = true;
    } finally {
      this.state.running = false;
      this.state.working = [];
      if (!this.state.message || this.state.message.includes('yaratilmoqda')) {
        const failCount = Object.keys(this.state.failed).length;
        this.state.message = failCount > 0 ? `${this.state.done}/${this.state.total} tayyor, ${failCount} ta xato` : 'Barcha rasmlar tayyor!';
      }
      this.emitState();
    }

    return this.getState();
  }

  async workerLoop(aspectInfo, modelCode) {
    while (this.queue.length > 0 && !this.stopRequested) {
      await this.waitPause();
      if (this.stopRequested) break;

      const job = this.queue.shift();
      if (!job) break;

      const idx = job.index;
      this.state.working = [...this.state.working, idx];
      this.emitState();

      const prompt = (job.prompt || '').trim();
      let ok = false;

      // Tasodifiy insoniy oraliq (Human Stagger)
      let baseDelay = 1500;
      let maxJitter = 1000;
      if (this.state.delayMode === 'balanced') {
        baseDelay = 3500;
        maxJitter = 1500;
      } else if (this.state.delayMode === 'safe') {
        baseDelay = 8000;
        maxJitter = 2000;
      }
      const staggerMs = baseDelay + Math.floor(Math.random() * maxJitter);
      await new Promise(r => setTimeout(r, staggerMs));

      // CDP apparat kursor harakati va scroll simulyatsiyasi
      await cdp.simulateHumanActivity().catch(() => {});

      for (let attempt = 0; attempt < 3; attempt++) {
        if (this.stopRequested) break;
        await this.waitPause();

        const t0 = Date.now();
        const genObj = {
          prompt,
          aspect: aspectInfo.aspect,
          aspectEnum: aspectInfo.aspectEnum,
          model: modelCode,
          siteKey: SITE_KEY,
          rpcid: this.rpcMap.generateImage || 'ogiZ0b',
          timeoutMs: 120000
        };

        const code = `(async () => {
          const r = await window.__fc.generate(${JSON.stringify(genObj)});
          return JSON.stringify(r);
        })()`;

        try {
          const resTxt = await cdp.eval(code, true);
          let res = null;
          try { res = JSON.parse(resTxt); } catch {}

          if (res && res.ok && res.urls && res.urls.length > 0) {
            const genDuration = Date.now() - t0;
            this.genTimes.push(genDuration);
            if (this.genTimes.length > 10) this.genTimes.shift();
            this.state.avgGenMs = Math.round(this.genTimes.reduce((a, b) => a + b, 0) / this.genTimes.length);

            // Rasmni yuklab olish
            const dlT0 = Date.now();
            const imageUrl = res.urls[0];
            const buf = await this.downloadImageBuffer(imageUrl);

            const dlDuration = Date.now() - dlT0;
            this.dlTimes.push(dlDuration);
            if (this.dlTimes.length > 10) this.dlTimes.shift();
            this.state.avgDlMs = Math.round(this.dlTimes.reduce((a, b) => a + b, 0) / this.dlTimes.length);

            // Loyihaga saqlash
            let savedUrl = imageUrl;
            if (this.saveImageFn && buf) {
              const filename = `kadr_${idx + 1}_${Date.now()}.jpg`;
              const saved = await this.saveImageFn(this.state.projectId, filename, buf);
              if (saved && saved.url) savedUrl = saved.url;
            }

            ok = true;
            this.state.done++;
            this.state.madeThisRun++;
            this.madeInCurrentProject++;
            delete this.state.failed[idx];
            this.unusualStreak = 0; // muvaffaqiyatli bo'lsa streak tozalanadi

            this.emitFrameDone({
              projectId: this.state.projectId,
              index: idx,
              url: savedUrl
            });

            // Har 15 ta rasmda avtomatik yangi ichki loyiha ochish (Google anomaliya hisoblagichini nollash)
            if (this.madeInCurrentProject >= 15 && this.queue.length > 0) {
              this.madeInCurrentProject = 0;
              this.state.message = "Google cheklovidan himoyalanish: yangi loyiha ochilmoqda…";
              this.emitState();
              await this.rotateProject(this.currentProjectBaseName);
            }
            break;
          }

          // Xatoliklarni boshqarish
          const kind = res?.kind || 'other';
          const errMsg = res?.error || 'Rasm yaratilmadi';

          if (kind === 'unusual') {
            const pauseSec = UNUSUAL_PAUSES[Math.min(this.unusualStreak, UNUSUAL_PAUSES.length - 1)];
            this.unusualStreak++;
            this.state.pauseUntil = Date.now() + pauseSec * 1000;
            this.state.message = `Google sekinlashtirdi (shubhali faollik). ${pauseSec} sekund kutilmoqda…`;
            if (this.state.parallel > 1) {
              this.state.parallel = 1; // Avtomatik 1 taga tushirib xavfsiz rejimga o'tish
            }
            this.emitState();

            // Kutish vaqtida fon rejimida sahifani yangilab, toza reCAPTCHA va yangi loyiha ochamiz
            (async () => {
              try {
                await new Promise(r => setTimeout(r, 2000));
                await cdp.reload();
                await this.rotateProject(this.currentProjectBaseName);
              } catch {}
            })();

            continue;
          }

          if (kind === 'daily') {
            this.state.message = "Kunlik kvota tugadi. Boshqa modelni tanlang yoki ertaga davom eting.";
            this.state.warn = true;
            this.stopRequested = true;
            break;
          }

          if (kind === 'rate') {
            await new Promise(r => setTimeout(r, 15000));
            continue;
          }

          if (kind === 'recaptcha' || kind === 'expired') {
            await cdp.reload();
            for (let w = 0; w < 15; w++) {
              await new Promise(r => setTimeout(r, 800));
              const st = await cdp.status();
              if (st.realCaptured || st.recaptcha) break;
            }
            continue;
          }

          if (kind === 'policy') {
            this.state.failed[idx] = "Flow rad etdi: taqiqlangan mazmun (content policy)";
            break;
          }

          // Boshqa xatolik bo'lsa bir marta qayta urinish
          if (attempt === 0) {
            await new Promise(r => setTimeout(r, 3000));
            continue;
          }

          this.state.failed[idx] = errMsg;
          break;
        } catch (e) {
          if (attempt === 0) {
            await new Promise(r => setTimeout(r, 3000));
            continue;
          }
          this.state.failed[idx] = String(e.message || e);
          break;
        }
      }

      if (!ok && !this.state.failed[idx]) {
        this.state.failed[idx] = "Javob kelmadi";
      }

      this.state.working = this.state.working.filter(i => i !== idx);
      this.emitState();
    }
  }

  async downloadImageBuffer(url) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (res.ok) {
        return Buffer.from(await res.arrayBuffer());
      }
    } catch {}

    // Fallback: brauzer ichidagi window.__fc.bytes orqali olish
    try {
      const code = `(async () => {
        const r = await window.__fc.bytes(${JSON.stringify(url)}, 30000);
        return JSON.stringify(r);
      })()`;
      const resTxt = await cdp.eval(code, true);
      const j = JSON.parse(resTxt);
      if (j && j.b64) {
        return Buffer.from(j.b64, 'base64');
      }
    } catch {}

    return null;
  }

  async stop() {
    this.stopRequested = true;
    this.queue = [];
    this.state.running = false;
    this.state.working = [];
    this.state.pauseUntil = 0;
    this.state.message = "To'xtatildi";
    try {
      await cdp.eval('window.__fc && window.__fc.abort && window.__fc.abort()');
    } catch {}
    this.emitState();
  }

  async retryFailed(frames = [], aspectInfo, modelCode) {
    if (this.state.running) return;
    const failedIndices = Object.keys(this.state.failed).map(Number);
    if (!failedIndices.length) return;
    aspectInfo = aspectInfo || this.lastAspect || ASPECT_MAP['16:9'];
    modelCode = modelCode || this.lastModel || this.state.model || 'BELUGA';

    this.state.failed = {};
    const todo = frames.map((f, i) => ({ ...f, index: i })).filter(f => failedIndices.includes(f.index));
    this.queue = [...todo];
    this.stopRequested = false;
    this.unusualStreak = 0;
    this.state.running = true;
    this.state.warn = false;
    this.state.working = [];
    this.state.message = 'Rasmlar yaratilmoqda…';
    this.emitState();

    try {
      await cdp.connect();
      await this.ensureProject(this.currentProjectBaseName);
      const workers = [];
      const concurrency = Math.min(this.state.parallel, Math.max(1, this.queue.length));
      for (let i = 0; i < concurrency; i++) {
        if (i > 0) await new Promise(r => setTimeout(r, 2000));
        workers.push(this.workerLoop(aspectInfo, modelCode));
      }
      await Promise.all(workers);
    } catch (e) {
      this.state.message = String(e.message || e);
      this.state.warn = true;
    } finally {
      this.state.running = false;
      this.state.working = [];
      if (!this.state.warn) {
        const failCount = Object.keys(this.state.failed).length;
        this.state.message = failCount > 0 ? `${this.state.done}/${this.state.total} tayyor, ${failCount} ta xato` : 'Barcha rasmlar tayyor!';
      }
      this.emitState();
    }
  }
}

module.exports = new FlowEngine();
