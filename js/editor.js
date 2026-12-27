/* Editor de guion paginado sobre contenteditable. Core hace el paginado; aquí solo se dibuja. */
(function () {
  const { TYPES, PAPER, layout, linesOf, mk, show, uid } = Core, LH = 16, GAP = 28;
  const ENTER = { scene: 'action', action: 'action', character: 'dialogue', paren: 'dialogue', dialogue: 'action', transition: 'scene', shot: 'action', act: 'scene' };
  const TAB_FULL = { scene: 'action', action: 'character', character: 'paren', paren: 'dialogue', dialogue: 'paren', transition: 'scene', shot: 'action', act: 'scene' };
  const TAB_EMPTY = { action: 'character', character: 'transition', transition: 'scene', scene: 'action', paren: 'dialogue', dialogue: 'paren', shot: 'action', act: 'scene' };
  const ORDER = ['scene', 'action', 'character', 'paren', 'dialogue', 'transition', 'shot', 'act'];

  class Editor {
    constructor(host, opt) {
      this.opt = opt; this.blocks = [mk('scene', '')]; this.undoS = []; this.redoS = []; this.z = 1; this.last = null; this.lay = null; this.hits = [];
      host.innerHTML = '<div class="desk"><div class="fit"><div class="roll"><div class="sheets" aria-hidden="true"></div><div class="ed" contenteditable="true" role="textbox" aria-multiline="true" spellcheck="true" lang="es"></div></div></div></div>';
      this.desk = host.querySelector('.desk'); this.fit = host.querySelector('.fit'); this.roll = host.querySelector('.roll'); this.sheets = host.querySelector('.sheets'); this.ed = host.querySelector('.ed');
      this.ed.setAttribute('aria-label', opt.label || 'Guion');
      this.pop = document.createElement('div'); this.pop.className = 'pop'; this.pop.hidden = true; host.append(this.pop);
      const on = (e, f) => this.ed.addEventListener(e, f.bind(this));
      on('beforeinput', this.before); on('input', this.input); on('keydown', this.key);
      on('compositionstart', () => { const r = this.sel(); if (r && r.a.i !== r.b.i) this.replace(r.a, r.b, ''); this.comp = true; });
      on('compositionend', () => { this.comp = false; this.input(); });
      on('paste', e => { e.preventDefault(); this.paste(e.clipboardData.getData('text/plain')); });
      on('copy', this.copy); on('cut', e => { this.copy(e); const r = this.sel(); if (r) this.replace(r.a, r.b, ''); });
      on('dragstart', e => e.preventDefault()); on('drop', e => e.preventDefault());
      on('blur', () => setTimeout(() => this.hidePop(), 150));
      this.selH = () => { if (document.activeElement === this.ed) { const r = this.sel(); if (r) { this.last = r; this.mark(); opt.onsel && opt.onsel(this); } } };
      document.addEventListener('selectionchange', this.selH);
      this.pop.addEventListener('pointerdown', e => { e.preventDefault(); const b = e.target.closest('button'); if (b) this.accept(+b.dataset.i); });
      this.desk.addEventListener('scroll', () => this.hidePop(), { passive: true });
      this.ro = new ResizeObserver(() => this.zoom()); this.ro.observe(this.desk);
    }
    destroy() { document.removeEventListener('selectionchange', this.selH); this.ro.disconnect(); }
    load(bl, keep) { this.blocks = bl.length ? bl.slice() : [mk('scene', '')]; if (!keep) { this.undoS = []; this.redoS = []; this.last = null; } this.render(); }
    page() { return PAPER[this.opt.fmt().paper || 'carta']; }

    /* ---- dibujar ---- */
    render() {
      const ed = this.ed, bl = this.blocks, k = ed.children;
      while (ed.childNodes.length !== k.length) [...ed.childNodes].forEach(n => n.nodeType !== 1 && n.remove());
      let a = 0; while (a < k.length && a < bl.length && k[a]._b === bl[a]) a++;
      let z = 0; while (z < k.length - a && z < bl.length - a && k[k.length - 1 - z]._b === bl[bl.length - 1 - z]) z++;
      while (k.length > a + z) k[a].remove();
      const f = document.createDocumentFragment();
      for (let i = a; i < bl.length - z; i++) { const d = document.createElement('div'); this.paint(d, bl[i]); f.append(d); }
      ed.insertBefore(f, k[a] || null);
      this.paginate(); this.mark();
    }
    paint(d, b) { d._b = b; d._k = null; d.className = 'b ' + b.t + (d === this._cur ? ' cur' : ''); if (b.x) d.textContent = b.x; else d.innerHTML = '<br>'; }
    paginate() {
      const fmt = this.opt.fmt(), P = this.page(), lay = this.lay = layout(this.blocks, fmt), k = this.ed.children;
      const extra = P.h - lay.L * LH + GAP; let n = 0, first = true, y0 = 0; const labels = [];
      const top = (pg, y) => pg * (P.h + GAP) + 96 + y * LH;
      this.blocks.forEach((b, i) => {
        const el = k[i], br = lay.brk.get(i) || [], T = TYPES[b.t]; let mt = first ? 0 : T.sb * LH, H = 0, sh = '';
        first = false;
        const pts = []; let off = 0;
        br.forEach(q => {
          const g = (lay.L - q.y) * LH + extra + (q.cont ? LH : 0);
          if (q.k === 0) mt = g; else { const h = q.k * LH + off; pts.push(`0 ${h}px,100% ${h}px,100% ${h + g}px,0 ${h + g}px`); H = h + g; off += g; }
          if (q.more) labels.push([top(q.pg, q.y), fmt.more]); if (q.cont) labels.push([top(q.pg + 1, 0), q.cont + ' ' + fmt.cont]);
        });
        if (H) sh = `polygon(${pts.join(',')})`;
        const num = b.t === 'scene' ? (n++, fmt.num ? (fmt.numBase || 0) + n : '') : '';
        const key = mt + '|' + H + sh + '|' + num + '|' + (b.m && b.m.col || '');
        if (el._k !== key) {
          el._k = key; el.style.marginTop = mt + 'px'; el.classList.toggle('cut', !!H);
          if (H) { el.style.setProperty('--fh', H + 'px'); el.style.setProperty('--fs', sh); }
          if (b.t === 'scene') { el.dataset.n = num; el.dataset.col = b.m && b.m.col || ''; }
        }
      });
      const sig = lay.pages + P.h + JSON.stringify(labels) + fmt.header;
      if (sig !== this._sig) {
        this._sig = sig; const f = document.createDocumentFragment();
        for (let p = 0; p < lay.pages; p++) { const s = document.createElement('div'); s.className = 'sheet'; s.style.cssText = `top:${p * (P.h + GAP)}px;height:${P.h}px`; if (p) { s.dataset.p = p + 1 + '.'; s.dataset.h = fmt.header || ''; } f.append(s); }
        labels.forEach(([y, t]) => { const s = document.createElement('div'); s.className = 'lab'; s.style.top = y + 'px'; s.textContent = t; f.append(s); });
        this.sheets.replaceChildren(f);
        this.roll.style.width = P.w + 'px'; this.H = lay.pages * (P.h + GAP) - GAP; this.roll.style.height = this.ed.style.minHeight = this.H + 'px'; this.zoom();
      }
    }
    zoom(v) {
      if (v !== undefined) this.zv = v;
      const P = this.page(), cw = this.desk.clientWidth - 24; if (cw <= 0) return;
      // si no cabe la hoja entera a buen tamaño, se recortan los márgenes laterales
      const crop = !this.zv && cw / P.w < .85, x0 = crop ? (this.opt.fmt().num ? 80 : 122) : 0, vw = crop ? 744 - x0 : P.w;
      const z = this.z = this.zv || Math.min(crop ? 1 : 1.15, cw / vw);
      this.roll.style.transform = `translateX(${-x0 * z}px) scale(${z})`; this.fit.style.width = Math.min(vw, P.w - x0) * z + 'px'; this.fit.style.height = (this.H || P.h) * z + 'px';
    }
    mark() {
      const i = this.last && this.last.b.i, el = this.ed.children[i];
      if (this._cur !== el) { this._cur && this._cur.classList.remove('cur'); el && el.classList.add('cur'); this._cur = el; }
    }

    /* ---- selección ---- */
    pt(node, off) {
      const ed = this.ed;
      if (node === ed) return off >= ed.children.length ? { i: this.blocks.length - 1, o: this.blocks[this.blocks.length - 1].x.length } : { i: off, o: 0 };
      let d = node; while (d && d.parentNode !== ed) d = d.parentNode; if (!d) return null;
      const r = document.createRange(); r.selectNodeContents(d); r.setEnd(node, off);
      return { i: [...ed.children].indexOf(d), o: r.toString().length };
    }
    sel() {
      const s = getSelection(); if (!s.rangeCount || !this.ed.contains(s.anchorNode)) return null;
      const r = s.getRangeAt(0), a = this.pt(r.startContainer, r.startOffset), b = this.pt(r.endContainer, r.endOffset);
      return a && b && a.i >= 0 && b.i >= 0 ? { a, b } : null;
    }
    setSel(a, b) {
      const at = p => { const d = this.ed.children[Math.min(p.i, this.ed.children.length - 1)], t = d.firstChild; return t && t.nodeType === 3 ? [t, Math.min(p.o, t.length)] : [d, 0]; };
      const s = getSelection(), r = document.createRange(); r.setStart(...at(a)); r.setEnd(...at(b || a)); s.removeAllRanges(); s.addRange(r);
      this.last = { a, b: b || a }; this.mark(); this.opt.onsel && this.opt.onsel(this);
    }
    focus() { this.ed.focus({ preventScroll: true }); const r = this.last || { a: { i: this.blocks.length - 1, o: this.blocks[this.blocks.length - 1].x.length } }; this.setSel(r.a, r.b); }
    reveal(i, topPos) {
      const el = this.ed.children[i]; if (!el) return; const r = el.getBoundingClientRect(), d = this.desk.getBoundingClientRect();
      const br = this.lay.brk.get(i), y = r.top;
      if (topPos) this.desk.scrollTop += y - d.top - 60;
      else if (r.bottom > d.bottom - 40) this.desk.scrollTop += r.bottom - d.bottom + 120; else if (y < d.top + 10 && !br) this.desk.scrollTop += y - d.top - 60;
    }

    /* ---- historial ---- */
    snap(kind) {
      const now = Date.now(), i = this.last && this.last.a.i;
      if (kind === 'type' && this._sk === 'type' && now - this._st < 1200 && i === this._si) { this._st = now; return; }
      this._sk = kind; this._st = now; this._si = i;
      this.undoS.push({ bl: this.blocks.slice(), sel: this.last }); if (this.undoS.length > 300) this.undoS.shift(); this.redoS = [];
    }
    undo(back) {
      const from = back ? this.redoS : this.undoS, to = back ? this.undoS : this.redoS, s = from.pop(); if (!s) return;
      to.push({ bl: this.blocks.slice(), sel: this.last }); this.blocks = s.bl.slice(); this._sk = '';
      this.render(); if (s.sel) { const c = p => ({ i: Math.min(p.i, this.blocks.length - 1), o: p.o }); this.ed.focus({ preventScroll: true }); this.setSel(c(s.sel.a), c(s.sel.b)); this.reveal(this.last.a.i); } this.changed();
    }
    changed() { this.opt.onchange && this.opt.onchange(this); }
    edit(fn, a, b) { this.snap('op'); fn(this.blocks); if (!this.blocks.length) this.blocks.push(mk('scene', '')); this.render(); if (a) { this.setSel(a, b); this.reveal(a.i); } this.changed(); }

    /* ---- entrada ---- */
    before(e) {
      const t = e.inputType, r = this.sel(); if (!r) return; this.last = r;
      const flat = r.a.i === r.b.i, col = flat && r.a.o === r.b.o;
      if (t === 'historyUndo' || t === 'historyRedo') { e.preventDefault(); return this.undo(t === 'historyRedo'); }
      if (t === 'insertParagraph' || t === 'insertLineBreak') { e.preventDefault(); return this.enter(r); }
      if (t.startsWith('format') || t === 'insertFromDrop' || t === 'insertFromPaste') return e.preventDefault();
      if (this.comp) return;
      if (t.startsWith('delete')) {
        if (!flat) { e.preventDefault(); return this.replace(r.a, r.b, ''); }
        if (!col) return;
        const b = this.blocks, i = r.a.i;
        if (/Backward/.test(t) && r.a.o === 0) {
          e.preventDefault(); if (!i) return; const o = b[i - 1].x.length;
          this.edit(bl => { if (!bl[i].x) bl.splice(i, 1); else if (!bl[i - 1].x) bl.splice(i - 1, 1); else bl.splice(i - 1, 2, { ...bl[i - 1], x: bl[i - 1].x + bl[i].x }); }, { i: i - 1, o });
        } else if (/Forward/.test(t) && r.a.o === b[i].x.length) {
          e.preventDefault(); if (!b[i + 1]) return;
          this.edit(bl => { if (!bl[i].x) bl.splice(i, 1); else bl.splice(i, 2, { ...bl[i], x: bl[i].x + bl[i + 1].x }); }, { i, o: r.a.o });
        } else if (b[i].t === 'paren' && b[i].x === '()' && /Backward/.test(t)) { e.preventDefault(); this.edit(bl => { bl[i] = mk('dialogue', ''); }, { i, o: 0 }); }
        return;
      }
      if (t === 'insertText' && !flat) { e.preventDefault(); this.replace(r.a, r.b, e.data || ''); }
    }
    input() {
      const k = this.ed.children, bl = this.blocks;
      if (k.length !== bl.length || this.ed.childNodes.length !== k.length || [...k].some((d, i) => d._b !== bl[i])) { // el navegador cambió la estructura
        const r = this.sel(); this.snap('op');
        this.blocks = [...this.ed.childNodes].map(d => { const t = ORDER.find(x => d.classList && d.classList.contains(x)) || 'action'; return mk(t, d.textContent.replace(/\u00a0/g, ' '), d._b && d._b.id, d._b && d._b.m); });
        if (!this.blocks.length) this.blocks.push(mk('scene', '')); this.ed.textContent = ''; this.render(); if (r) this.setSel(r.a, r.b); return this.changed();
      }
      const r = this.sel(); if (!r) return; const i = r.a.i, d = k[i], b = bl[i];
      const x = d.textContent.replace(/[\u00a0\n]/g, ' ').replace(/\u200b/g, '');
      if (x === b.x) return;
      this.snap('type');
      let nb = { ...b, x };
      if (b.t === 'action' && /^(int|ext)\.\s?$/i.test(x)) nb = mk('scene', x);
      bl[i] = nb; d._b = nb;
      if (!this.comp) { if (nb.t !== b.t || d.childNodes.length > 1 || !x) { this.paint(d, nb); this.setSel(r.a); } }
      this.last = r; this.paginate(); this.changed(); this.suggest();
    }
    replace(a, b, txt) {
      this.edit(bl => { const A = bl[a.i], B = bl[b.i]; bl.splice(a.i, b.i - a.i + 1, { ...A, x: A.x.slice(0, a.o) + txt + B.x.slice(b.o) }); }, { i: a.i, o: a.o + txt.length });
    }
    enter(r) {
      if (!this.pop.hidden && this.pi >= 0 && this.accept(this.pi, true)) return;
      this.hidePop();
      if (r.a.i !== r.b.i || r.a.o !== r.b.o) { this.replace(r.a, r.b, ''); r = { a: r.a, b: r.a }; }
      const { i, o } = r.a, b = this.blocks[i];
      if (!b.x) return this.setType(b.t === 'action' ? 'scene' : 'action');
      const end = o >= b.x.length || (b.t === 'paren' && o >= b.x.length - 1);
      if (!end) { const tail = b.t === 'scene' || b.t === 'character' ? ENTER[b.t] : b.t; return this.edit(bl => { bl.splice(i, 1, { ...b, x: b.x.slice(0, o).trimEnd() }, mk(o === 0 ? b.t : tail, b.x.slice(o).trimStart(), o === 0 ? uid() : undefined)); }, { i: i + 1, o: 0 }); }
      let me = b; if (b.t === 'action' && Core.reTrans.test(b.x)) me = mk('transition', b.x);
      this.edit(bl => { bl[i] = me; bl.splice(i + 1, 0, mk(ENTER[me.t], '')); }, { i: i + 1, o: 0 }); this.suggest();
    }
    setType(t) {
      const r = this.last || this.sel(); if (!r) return; const a = r.a.i, z = r.b.i;
      this.edit(bl => {
        for (let i = a; i <= z; i++) {
          let x = bl[i].x; if (t === 'paren' && !/^\(/.test(x)) x = '(' + x + ')'; else if (bl[i].t === 'paren' && t !== 'paren') x = x.replace(/^\(|\)$/g, '');
          bl[i] = mk(t, x, bl[i].id, t === 'scene' ? bl[i].m : undefined);
        }
      }, a === z ? { i: a, o: t === 'paren' ? Math.max(1, this.blocks[a].x ? r.a.o + 1 : 1) : r.a.o } : r.a, a === z ? undefined : r.b);
      this.ed.focus({ preventScroll: true }); this.suggest();
    }
    key(e) {
      if (e.isComposing) return; const m = e.ctrlKey || e.metaKey, open = !this.pop.hidden;
      if (open) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = this.items.length; this.pi = (this.pi + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; return this.drawPop(); }
        if (e.key === 'Escape') { e.preventDefault(); return this.hidePop(); }
        if (e.key === 'Tab' && !e.shiftKey && this.pi >= 0 && this.accept(this.pi, true)) return e.preventDefault();
      }
      if (e.key === 'Tab') {
        e.preventDefault(); const r = this.sel(); if (!r) return; const i = r.b.i, b = this.blocks[i];
        if (e.shiftKey) return this.setType(ORDER[(ORDER.indexOf(b.t) + ORDER.length - 1) % ORDER.length]);
        if (!b.x || b.x === '()') return this.setType(TAB_EMPTY[b.t]);
        const nt = TAB_FULL[b.t]; this.edit(bl => bl.splice(i + 1, 0, mk(nt, nt === 'paren' ? '()' : '')), { i: i + 1, o: nt === 'paren' ? 1 : 0 }); return this.suggest();
      }
      if (m && !e.altKey && e.key.toLowerCase() === 'z') { e.preventDefault(); return this.undo(e.shiftKey); }
      if (m && !e.altKey && e.key.toLowerCase() === 'y') { e.preventDefault(); return this.undo(true); }
      if (m && /^[biu]$/i.test(e.key)) return e.preventDefault();
      if (e.altKey && !m && /^Digit[1-8]$/.test(e.code)) { e.preventDefault(); return this.setType(ORDER[+e.code.slice(5) - 1]); }
    }
    text(a, b) { const s = this.blocks.slice(a.i, b.i + 1).map(z => ({ ...z })); s[s.length - 1].x = s[s.length - 1].x.slice(0, b.o); s[0].x = s[0].x.slice(a.o); return s; }
    copy(e) { const r = this.sel(); if (!r) return; e.preventDefault(); const s = this.text(r.a, r.b); e.clipboardData.setData('text/plain', s.length === 1 ? s[0].x : Core.fountain(s).trim()); }
    paste(t) {
      const r = this.sel() || this.last; if (!t || !r) return; t = t.replace(/\r\n?/g, '\n');
      if (!t.trim().includes('\n')) return this.replace(r.a, r.b, t.replace(/\n/g, ''));
      const add = Core.parse(t).blocks; if (!add.length) return;
      this.edit(bl => {
        const A = bl[r.a.i], B = bl[r.b.i], out = [], h = A.x.slice(0, r.a.o), tl = B.x.slice(r.b.o);
        if (h) out.push({ ...A, x: h }); out.push(...add); if (tl) out.push(mk(B.t, tl)); bl.splice(r.a.i, r.b.i - r.a.i + 1, ...out);
      }); const i = Math.min(this.blocks.length - 1, r.a.i + add.length - (r.a.o ? 0 : 1)); this.setSel({ i, o: this.blocks[i].x.length }); this.reveal(i);
    }

    /* ---- sugerencias ---- */
    suggest() {
      const r = this.sel(); if (!r || this.comp) return this.hidePop(); const b = this.blocks[r.a.i];
      if (r.a.o !== b.x.length) return this.hidePop();
      this.items = (this.opt.suggest ? this.opt.suggest(b, r.a.i, this) : []).slice(0, 8); if (!this.items.length) return this.hidePop();
      this.pi = b.x ? 0 : -1; this.drawPop();
      const el = this.ed.children[r.a.i].getBoundingClientRect(), h = this.pop.parentNode.getBoundingClientRect(), ph = this.pop.offsetHeight;
      const T = TYPES[b.t]; let y = el.bottom - h.top + 4; if (y + ph > h.height) y = Math.max(0, el.top - h.top - ph - 4);
      this.pop.style.top = y + 'px'; this.pop.style.left = Math.max(4, Math.min(h.width - this.pop.offsetWidth - 4, el.left - h.left)) + 'px';
    }
    drawPop() { this.pop.hidden = false; this.pop.replaceChildren(...this.items.map((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.tabIndex = -1; b.textContent = s.l || s.x; if (i === this.pi) b.className = 'on'; return b; })); }
    hidePop() { this.pop.hidden = true; this.pi = -1; }
    accept(i, byKey) {
      const s = this.items[i], r = this.sel() || this.last; this.hidePop(); if (!s || !r) return false; const k = r.a.i, b = this.blocks[k];
      if (byKey && Core.up(s.x) === Core.up(b.x)) return false;
      this.edit(bl => { bl[k] = { ...b, x: s.x }; }, { i: k, o: s.x.length }); if (s.more) this.suggest(); return true;
    }

    /* ---- escenas ---- */
    scenes() { return Core.scenes(this.blocks, this.lay); }
    move(id, before) { // antes de la escena `before`, o al final
      const sc = this.scenes(), a = sc.find(s => s.b.id === id); if (!a || id === before) return;
      this.edit(bl => { const cut = bl.splice(a.i, a.end - a.i); let t = before ? bl.findIndex(b => b.id === before) : bl.length; if (t < 0) t = bl.length; bl.splice(t, 0, ...cut); });
      this.go(id);
    }
    take(id) { const a = this.scenes().find(s => s.b.id === id); if (!a) return null; const cut = this.blocks.slice(a.i, a.end); this.last = null; this.edit(bl => bl.splice(a.i, a.end - a.i)); return cut; }
    insert(add) { // después de la escena donde está el cursor
      const sc = this.scenes(), at = this.last ? this.last.b.i : this.blocks.length - 1; const s = sc.filter(q => q.i <= at).pop();
      const only = this.blocks.length === 1 && !this.blocks[0].x, t = only ? 0 : s ? s.end : this.blocks.length;
      this.edit(bl => bl.splice(t, only ? 1 : 0, ...add)); this.last = { a: { i: t, o: 0 }, b: { i: t, o: 0 } }; this.reveal(t, true);
    }
    go(id) { const i = this.blocks.findIndex(b => b.id === id); if (i < 0) return; this.reveal(i, true); const o = this.blocks[i].x.length; this.last = { a: { i, o }, b: { i, o } }; if (matchMedia('(hover:hover)').matches) this.focus(); else this.mark(); }
    meta(id, patch) { const i = this.blocks.findIndex(b => b.id === id); if (i < 0) return; const m = { ...this.blocks[i].m, ...patch }; for (const k in m) if (m[k] === '' || m[k] == null) delete m[k]; const nb = { ...this.blocks[i], m }; this.blocks[i] = nb; const el = this.ed.children[i]; el._b = nb; this.paginate(); this.changed(); }

    /* ---- buscar ---- */
    find(q) { const r = []; if (q) { const n = q.toLocaleLowerCase('es'); this.blocks.forEach((b, i) => { const h = b.x.toLocaleLowerCase('es'); let o = -1; while ((o = h.indexOf(n, o + 1)) >= 0) r.push({ i, o, n: q.length }); }); } return this.hits = r; }
    showHit(h) {
      if (!h) return; this.reveal(h.i); this.last = { a: { i: h.i, o: h.o }, b: { i: h.i, o: h.o + h.n } }; this.mark();
      if (window.Highlight && CSS.highlights) { const t = this.ed.children[h.i].firstChild, r = document.createRange(); r.setStart(t, h.o); r.setEnd(t, h.o + h.n); CSS.highlights.set('hit', new Highlight(r)); }
    }
    swap(list, to) { this.edit(bl => [...list].reverse().forEach(h => { const b = bl[h.i]; bl[h.i] = { ...b, x: b.x.slice(0, h.o) + to + b.x.slice(h.o + h.n) }; })); }
  }
  Editor.ORDER = ORDER; window.Editor = Editor;
})();
