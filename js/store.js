/* Guardado: base de datos del artefacto si existe; si no, localStorage de este navegador. */
(function () {
  const PRE = 'gx:', raw = v => typeof v === 'function' ? v() : v, clone = o => JSON.parse(JSON.stringify(o));
  // imágenes locales: IndexedDB, que tiene mucho más espacio que localStorage
  const idb = (mode, fn) => new Promise((y, n) => { const q = indexedDB.open('sala-de-guion', 1); q.onupgradeneeded = () => q.result.createObjectStore('img'); q.onerror = () => n(q.error); q.onsuccess = () => { const t = q.result.transaction('img', mode), v = fn(t.objectStore('img')); t.oncomplete = () => { q.result.close(); y(v && v.result); }; t.onerror = t.onabort = () => { q.result.close(); n(t.error || new Error('Sin espacio')); }; }; });
  const S = {
    imgs: new Map(),
    async loadImgs() { try { const v = {}; await idb('readonly', o => { o.openCursor().onsuccess = e => { const c = e.target.result; if (c) { S.imgs.set(c.key, c.value); c.continue(); } }; }); } catch (e) {} },
    async keepImg(id, url) { await idb('readwrite', o => o.put(url, id)); S.imgs.set(id, url); },
    // imagen → data URL, para que el respaldo la lleve dentro
    async imgData(id) { if (S.imgs.has(id)) return S.imgs.get(id); try { const b = await (await fetch('/_blob/' + id)).blob(); return /^image\//.test(b.type) ? await new Promise(y => { const f = new FileReader(); f.onload = () => y(f.result); f.readAsDataURL(b); }) : null; } catch (e) { return null; } },
    db: null, assets: null, dl: null, mode: 'local', pend: new Map(), fly: new Map(), tm: new Map(), onstate: () => {}, err: '',
    async open(tell) {
      await S.loadImgs(); if (window.STANDALONE) { try { navigator.storage.persist(); } catch (e) {} return; }
      // dentro de claude.ai el puente puede tardar en aparecer: se espera antes de quedarse en local
      if (/^http/.test(location.protocol)) for (let i = 0; i < 50 && !(window.claude && window.claude.use); i++) await new Promise(y => setTimeout(y, 100));
      const c = window.claude; if (!c || !c.use) { S.why = 'sin puente'; return; }
      const t = setTimeout(() => tell('Sigue conectando con tus datos guardados. Puede tardar un minuto…'), 10000);
      const use = n => Promise.resolve(c.use(n)).catch(() => null);
      S.ready = use('assets').then(a => S.assets = a); use('downloads').then(d => S.dl = d);
      S.db = await use('db'); clearTimeout(t); if (S.db) S.mode = 'db'; else S.why = 'sin base de datos';
    },
    state() { S.onstate(S.err ? 'err' : S.pend.size || S.fly.size ? 'busy' : 'ok'); },
    // copia inmediata de lo que aún no confirma la base de datos: sobrevive a un cierre brusco
    note(path, o) { if (S.mode === 'db') try { localStorage.setItem('gj:' + path, JSON.stringify({ t: Date.now(), o })); } catch (e) {} },
    async recover() {
      if (S.mode !== 'db') return 0; const ks = []; let n = 0;
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('gj:')) ks.push(k); } } catch (e) { return 0; }
      for (const k of ks) try {
        const path = k.slice(3), j = JSON.parse(localStorage.getItem(k)); if (!j) continue;
        const now = await S.db.doc(path).get(), d = now.exists ? now.data() : null;
        if (d && d.u > j.t || JSON.stringify(d) === JSON.stringify(j.o)) { localStorage.removeItem(k); continue; }
        S.pend.set(path, j.o); await S.flush(path); if (S.err && S.last === 'invalid_argument') { S.pend.delete(path); S.err = ''; localStorage.removeItem(k); } else n++;
      } catch (e) {}
      return n;
    },
    // sube a la cuenta los proyectos que quedaron solo en este navegador; no borra nada local hasta confirmarlo
    async migrate() {
      if (S.mode !== 'db') return 0; let n = 0;
      for (const [id, p] of S.locals('projects')) {
        const b = 'projects/' + id; if ((await S.db.doc(b).get()).exists) continue;
        const all = [...['items', 'scripts', 'drafts'].flatMap(c => S.locals(b + '/' + c).map(([i, o]) => [b + '/' + c + '/' + i, o])), [b, p]];
        for (const [path, o] of all) {
          for (const k of ['photo', 'src']) { const du = S.imgs.get(o[k]) || o[k]; if (/^data:image\//.test(du || '') && S.assets) { const [h, d] = du.split(','), u = Uint8Array.from(atob(d), x => x.charCodeAt(0)); o[k] = (await S.assets.upload(new Blob([u], { type: h.slice(5).split(';')[0] }))).id; } }
          await S.db.doc(path).set(clone(o));
        }
        all.forEach(([path]) => localStorage.removeItem(PRE + path)); n++;
      }
      return n;
    },
    put(path, obj) { S.pend.set(path, obj); S.note(path, raw(obj)); clearTimeout(S.tm.get(path)); if (S.mode === 'db') S.tm.set(path, setTimeout(() => S.flush(path), 900)); else S.flush(path); S.state(); },
    async flush(path) {
      if (S.fly.has(path) || !S.pend.has(path)) return;
      const o = raw(S.pend.get(path)); S.pend.delete(path);
      const run = (async () => {
        try {
          if (S.mode === 'db') { if (o === null) await S.db.doc(path).delete(); else await S.db.doc(path).set(clone(o)); }
          else if (o === null) localStorage.removeItem(PRE + path); else localStorage.setItem(PRE + path, JSON.stringify(o));
          S.err = ''; if (S.mode === 'db' && !S.pend.has(path)) try { localStorage.removeItem('gj:' + path); } catch (e) {}
        } catch (e) {
          if (!S.pend.has(path)) S.pend.set(path, o);
          const c = S.last = e && e.code; S.err = e && e.name === 'QuotaExceededError' || c === 'quota_exceeded' ? 'No queda espacio: descarga un respaldo y borra imágenes o proyectos.' : c === 'invalid_argument' ? 'No se pudo guardar: el guion es demasiado largo para un solo documento o no tienes permiso de edición.' : 'Sin conexión. Se reintentará solo.';
          if (c !== 'invalid_argument' && c !== 'quota_exceeded' && !(e && e.name === 'QuotaExceededError')) S.tm.set(path, setTimeout(() => S.flush(path), 6000));
        }
      })();
      S.fly.set(path, run); await run; S.fly.delete(path); S.state();
      if (S.pend.has(path) && !S.err) S.flush(path);
    },
    flushAll() { return Promise.all([...S.pend.keys()].map(p => S.flush(p))); },
    now(path) { return S.pend.has(path) ? raw(S.pend.get(path)) : undefined; },
    locals(col) { const r = [], p = PRE + col + '/'; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(p) && !k.slice(p.length).includes('/')) r.push([k.slice(p.length), JSON.parse(localStorage.getItem(k))]); } } catch (e) { S.err = 'Este navegador no permite guardar datos.'; } return r; },
    async get(path) {
      const n = S.now(path); if (n !== undefined) return n && clone(n);
      if (S.fly.has(path)) await S.fly.get(path);
      if (S.mode === 'db') { const s = await S.db.doc(path).get(); return s.exists ? clone(s.data()) : null; }
      try { return JSON.parse(localStorage.getItem(PRE + path)); } catch (e) { return null; }
    },
    async list(col) { if (S.mode === 'db') { const s = await S.db.collection(col).get(); return s.docs.map(d => [d.id, clone(d.data())]); } return S.locals(col); },
    // cb(pares, definitivo)
    watch(col, cb, fail) {
      if (S.mode !== 'db') { cb(S.locals(col), true); return () => {}; }
      return S.db.collection(col).onSnapshot(s => cb(s.docs.map(d => [d.id, d.data()]), !s.metadata.fromCache), e => fail && fail(e));
    },
    watchDoc(path, cb, fail) {
      if (S.mode !== 'db') { S.get(path).then(o => cb(o, true)); return () => {}; }
      return S.db.doc(path).onSnapshot(s => { if (!S.pend.has(path) && !S.fly.has(path)) cb(s.exists ? clone(s.data()) : null, !s.metadata.fromCache); }, e => fail && fail(e));
    },
    busy(path) { return S.pend.has(path) || S.fly.has(path); },

    /* imágenes */
    async image(file) {
      const u = URL.createObjectURL(file);
      try {
        const im = await new Promise((y, n) => { const i = new Image(); i.onload = () => y(i); i.onerror = () => n(new Error('Ese archivo no es una imagen que el navegador pueda abrir.')); i.src = u; });
        const max = 1600, k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, im.width * k | 0); c.height = Math.max(1, im.height * k | 0); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        if (S.mode !== 'db') { const id = 'im-' + Core.uid(); await S.keepImg(id, c.toDataURL('image/jpeg', .82)); return id; }
        if (!S.assets) throw new Error('Solo quien puede editar este proyecto puede subir imágenes.');
        const b = await new Promise(y => c.toBlob(y, 'image/jpeg', .85)); return (await S.assets.upload(b, { type: 'image/jpeg' })).id;
      } finally { URL.revokeObjectURL(u); }
    },
    src: id => S.imgs.get(id) || (/^im-/.test(id) ? '' : /^data:image\//.test(id) ? id : /^[\w-]{8,64}$/.test(id) ? '/_blob/' + id : ''),
    async save(filename, data) {
      if (window.claude && window.claude.use) {
        if (!S.dl) throw new Error('Las descargas no están disponibles en esta vista. Abre la página en claude.ai.');
        try { await S.dl.save({ filename, data }); return true; } catch (e) { if (e.code === 'declined') return false; throw new Error('No se pudo descargar el archivo. Inténtalo otra vez.'); }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return true;
    }
  };
  addEventListener('visibilitychange', () => document.hidden && S.flushAll()); addEventListener('pagehide', () => S.flushAll());
  window.Store = S;
})();
