// Interfeysga beriladigan xavfsiz funksiyalar. Kalitlarning o'zi hech qachon interfeysga qaytmaydi.
const { contextBridge, ipcRenderer } = require("electron");
const call = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld("turon", {
  version: () => call("app:version"),
  update: () => call("app:update"),
  settings: { get: () => call("settings:get"), set: patch => call("settings:set", patch) },
  keys: {
    list: () => call("keys:list"), add: (provider, key) => call("keys:add", provider, key),
    remove: id => call("keys:remove", id), test: id => call("keys:test", id)
  },
  ai: {
    generate: (model, body) => call("ai:generate", model, body), tts: opts => call("ai:tts", opts), onWait: fn => { const h = (e, d) => fn(d); ipcRenderer.on("ai:wait", h); return () => ipcRenderer.removeListener("ai:wait", h); }, elevenVoices: () => call("ai:elevenVoices"), elevenTts: opts => call("ai:elevenTts", opts), freeImage: opts => call("ai:freeImage", opts),
    text: opts => call("ai:text", opts), image: opts => call("ai:image", opts), findLogo: opts => call("ai:findLogo", opts), describe: opts => call("ai:describe", opts), video: opts => call("ai:video", opts)
  },
  stock: { search: opts => call("stock:search", opts) },
  flow: {
    open: projectId => call("flow:open", projectId),
    target: projectId => call("web:target", projectId),
    status: () => call("flow:status"),
    start: opts => call("flow:start", opts),
    stop: () => call("flow:stop"),
    retry: opts => call("flow:retry", opts),
    signIn: () => call("flow:signIn"),
    signInDone: () => call("flow:signInDone"),
    openWindow: () => call("flow:openWindow"),
    openExtension: opts => call("flow:openExtension", opts),
    stopExtensionWatcher: () => call("flow:stopExtensionWatcher"),
    copyPrompts: frames => call("flow:copyPrompts", frames),
    getLatestBatch: () => call("flow:getLatestBatch"),
    importLatestBatch: projectId => call("flow:importLatestBatch", projectId),
    front: () => call("flow:front"),
    onState: fn => { const h = (e, d) => fn(d); ipcRenderer.on("flow:state", h); return () => ipcRenderer.removeListener("flow:state", h); },
    onFrameDone: fn => { const h = (e, d) => fn(d); ipcRenderer.on("flow:frameDone", h); return () => ipcRenderer.removeListener("flow:frameDone", h); },
    onImageUrl: fn => { const h = (e, d) => fn(d); ipcRenderer.on("flow:imageUrl", h); return () => ipcRenderer.removeListener("flow:imageUrl", h); },
    onImage: fn => { const h = (e, d) => fn(d); ipcRenderer.on("flow:image", h); return () => ipcRenderer.removeListener("flow:image", h); }
  },
  speech: { align: opts => call("speech:align", opts), words: opts => call("speech:words", opts), geminiText: opts => call("speech:geminiText", opts), getModel: lang => call("speech:getModel", lang), onProgress: fn => { const h = (e, d) => fn(d); ipcRenderer.on("speech:progress", h); return () => ipcRenderer.removeListener("speech:progress", h); } },
  projects: {
    list: () => call("projects:list"), load: id => call("projects:load", id),
    save: p => call("projects:save", p), remove: id => call("projects:delete", id)
  },
  media: {
    import: (projectId, kind, multiple) => call("media:import", projectId, kind, multiple),
    save: (projectId, name, buffer) => call("media:save", projectId, name, buffer),
    fromUrl: (projectId, url) => call("media:fromUrl", projectId, url),
    folder: (projectId, kind) => call("media:folder", projectId, kind)
  },
  export: { pick: name => call("export:pick", name), mux: job => call("export:mux", job) },
  shell: { open: url => call("shell:open", url), show: file => call("shell:show", file) }
});
